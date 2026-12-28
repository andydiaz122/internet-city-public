// Surfaces from assets/surfaces that cover whole walls and floors, drawn so that they never visibly repeat.
// surface.json decides how:
//   "unit": [width, height] and "bond"   laid by hand: every brick, block or flag shows one picked at random from the picture;
//                                        bond 0.5 shifts every other row by half a unit, "mirror" also turns some of them round
//   "drift": size or [across, up]        poured or grown: two pieces of the picture meet along cloudy borders, which should run along
//                                        the grain where there is one
// Both also know "gain" (the picture is stored darker, so pale spots keep their detail) and "vary": {tone, hue} per unit.
// "maskAs": "reflectance" means orm.b holds how much of the reflected light takes the paint colour. Divided by the albedo it is a tint
// mask that survives filtering; a plain one gives every chip a white rim and makes far brick walls pale.
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  dFdx, dFdy, dot, float, floor, fract, hash, int, mix, mod, normalMap, normalWorldGeometry, positionWorld, select, smoothstep, texture, uint, uv, vec2, vec3,
} from 'three/tsl';
import surfaces from 'virtual:surfaces';

const LUMINANCE = vec3(0.2126, 0.7152, 0.0722);
const FAR = 4096; // keeps cell numbers positive before they become a seed

/** The n-th repeatable random number of a cell, 0..1. */
const chance = (cell, n) => hash(uint(int(cell.x).add(FAR)).add(uint(int(cell.y).add(FAR)).mul(8192)).add(uint(n * 67108864 + n * 977)));

/** Glaze as it comes from the kiln: no two tiles lie in one plane, so each has a gleam of its own, and it is never a mirror. `least` is the
 *  smallest roughness, `tilt` the slope of a tile, `joint` the light that is left in the joints. */
const GLAZE = { glazed_tile: { least: 0.32, tilt: 0.05, joint: 0.62 } };

function files(kit, name, s) {
  const map = (file, srgb) => (file ? kit.load(`/assets/surfaces/${name}/${file}`, { srgb }) : null);
  return { albedo: map(s.albedo, true), normal: map(s.normal), orm: map(s.orm), roughness: map(s.roughnessMap) };
}

/** The picture is an atlas of units. Every brick, block or flag of the wall shows a random one, some of them mirrored. */
function laid(kit, name, s) {
  const [w, h] = s.unit, bond = s.bond ?? 0, vary = { tone: 0.06, hue: 0.02, ...s.vary };
  const columns = Math.round(s.tile / w), rows = Math.round(s.tile / h);
  const at = uv(), row = floor(at.y.div(h)).toVar(), along = at.x.div(w).sub(mod(row, 2).mul(bond)).toVar();
  const cell = vec2(floor(along), row).toVar();
  const flip = s.mirror ? select(chance(cell, 4).lessThan(0.5), -1, 1).toVar() : float(1);
  const inside = vec2(fract(along).sub(0.5).mul(flip).add(0.5), fract(at.y.div(h)));
  const pick = vec2(floor(chance(cell, 0).mul(columns)), floor(chance(cell, 1).mul(rows))).toVar();
  const there = vec2(pick.x.add(mod(pick.y, 2).mul(bond)).add(inside.x).mul(w), pick.y.add(inside.y).mul(h)).div(s.tile).toVar();
  const turn = vec2(flip, 1), dx = dFdx(at).mul(turn).div(s.tile).toVar(), dy = dFdy(at).mul(turn).div(s.tile).toVar();
  const maps = files(kit, name, s), glaze = GLAZE[name];
  const look = (map) => texture(map, there).grad(dx, dy);
  // Units smaller than a pixel must not sparkle, so their own tone fades out with distance.
  const pixel = dx.length().max(dy.length()).mul(s.tile);
  const near = smoothstep(h * 0.9, h * 0.25, pixel);
  const tone = chance(cell, 2).sub(0.5).mul(2 * vary.tone).mul(near).add(1);
  const hue = chance(cell, 3).sub(0.5).mul(2 * vary.hue).mul(near);
  const slope = glaze && vec2(chance(cell, 5), chance(cell, 6)).sub(0.5).mul(glaze.tilt).mul(near);
  return finish(kit, s, maps, look, vec3(hue.add(1), 1, hue.oneMinus()).mul(tone), turn, glaze && { ...glaze, slope });
}

/** Two pieces of the picture, chosen by slow clouds, so no blemish comes back at a regular distance. */
function drifting(kit, name, s) {
  const at = uv().div(s.tile).toVar(), dx = dFdx(at).toVar(), dy = dFdy(at).toVar();
  const [across, up = across] = [s.drift].flat();
  const cloud = texture(kit.noise, at.div(vec2(across, up).mul(5.3))).r.mul(6).toVar(), piece = floor(cloud).toVar();
  const place = (n) => vec2(hash(uint(n.add(11))), hash(uint(n.add(97))));
  const one = at.add(place(piece)).toVar(), two = at.add(place(piece.add(1))).toVar();
  const blend = smoothstep(0.32, 0.68, fract(cloud)).toVar();
  const look = (map) => mix(texture(map, one).grad(dx, dy), texture(map, two).grad(dx, dy), blend);
  return finish(kit, s, files(kit, name, s), look, vec3(1));
}

/** Tint, weather and dirt exactly as standard() in library.js applies them, for maps read in one of the two ways above. */
function finish(kit, s, maps, look, unitTone, turn = vec2(1), glaze = null) {
  const m = new MeshStandardNodeMaterial();
  const orm = maps.orm ? look(maps.orm).toVar() : null, picture = look(maps.albedo).rgb.toVar();
  const part = (!orm ? float(1) : s.maskAs === 'reflectance' ? orm.b.div(dot(picture, LUMINANCE).max(0.004)).sub(0.03).div(0.92).clamp(0, 1) : orm.b).toVar();
  const wear = s.weather ?? 1, { clouds, paint, grime } = kit;
  const broad = clouds(19).r.toVar(), medium = clouds(3.1).g.toVar();
  const splash = smoothstep(0.75, 0.1, positionWorld.y.add(medium.mul(0.35))).mul(select(normalWorldGeometry.y.abs().lessThan(0.5), 0.34, 0)).mul(wear);
  const dirt = smoothstep(0.15, 0.85, grime.mul(1.35).add(medium.sub(0.5).mul(grime.mul(1.4).min(0.8)))).max(splash).clamp(0, 1).toVar();
  const variation = mix(1 - 0.13 * wear, 1 + 0.13 * wear, broad).mul(mix(1 - 0.07 * wear, 1 + 0.07 * wear, medium));
  const own = picture.mul(s.gain ?? 1).mul(mix(vec3(1), unitTone, part)).mul(glaze ? mix(glaze.joint, 1, part) : 1);
  m.colorNode = own.mul(mix(vec3(1), paint, s.tintMask ? part : float(1))).mul(variation).mul(mix(vec3(1), vec3(0.4, 0.35, 0.3), dirt));
  const rough = (maps.roughness ? look(maps.roughness).g : orm ? orm.g : float(1)).mul(s.roughness ?? 1);
  m.roughnessNode = mix(rough, float(0.95), dirt.mul(0.6)).clamp(glaze?.least ?? 0.04, 1);
  m.metalnessNode = float(s.metalness ?? 0).mul(float(1).sub(dirt.mul(0.7)));
  if (orm) m.aoNode = orm.r;
  if (maps.normal) m.normalNode = normalMap(glaze ? look(maps.normal).xyz.add(vec3(glaze.slope, 0)) : look(maps.normal), turn.mul(s.normalScale ?? 1));
  if (s.average) m.userData.bounce = s.average; // what the bounced light takes its colour from
  return m;
}

const pattern = (s) => (s.albedo && s.unit ? laid : s.albedo && s.drift ? drifting : null);

export default Object.fromEntries(Object.entries(surfaces)
  .filter(([, s]) => pattern(s))
  .map(([name, s]) => [name, (kit) => pattern(s)(kit, name, s)]));
