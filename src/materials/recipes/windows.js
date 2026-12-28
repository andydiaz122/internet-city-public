// Window glass with a room behind it. One flat pane shows, by calculation: the depth of the wall it sits in, a room with
// ceiling, walls, pictures and a lamp, whatever hangs in the window, and on the glass the sky and the other side of the street.
//
//   batch.add('window_glass', pane, { tint, grime, extra: { room, look } })
//   uv     metres from the middle of the window's bottom edge
//   tint   colour of the blind or curtain; without one it colours the glass
//   grime  dirt on the pane
//   room   [window middle minus room middle, sill above the room's floor, room width, room depth] in metres
//   look   [seed 0..65535, what hangs there (see COVER) + how far 0..0.99, kind of room (see ROOM) + lamp 0..0.99, w cm * 1000 + h cm]
// Without `extra` it is a plain pane in front of a dim room.
import { LightingNode, MeshStandardNodeMaterial } from 'three/webgpu';
import {
  Fn, If, abs, attribute, cameraPosition, cameraViewMatrix, cross, dot, exp, float, floor, fract, fwidth, hash, length, materialEnvIntensity, max, min, mix,
  normalWorld, normalWorldGeometry, pmremTexture, positionWorld, reflect, round, select, sign, sin, smoothstep, specularColor, specularColorBlended, specularF90,
  step, texture, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { SUN_COLOUR, SUN_DIRECTION, SUN_STRENGTH } from '../../engine/sky.js';
import { Color } from 'three/webgpu';

export const COVER = { none: 0, shade: 1, slats: 2, drapes: 3, net: 4, half: 5, paper: 6, open: 7 };
export const ROOM = { home: 0, loft: 1, office: 2, empty: 3 };

const SUN = new Color(SUN_COLOUR).multiplyScalar(SUN_STRENGTH);
const sunLight = vec3(SUN.r, SUN.g, SUN.b), toSun = vec3(...SUN_DIRECTION.toArray());
const SKYLIGHT = vec3(0.5, 0.62, 0.8); // light from the open sky on a wall
const DAYLIGHT = vec3(0.105, 0.112, 0.118); // what is left of it on a white wall just inside a window
const LAMPLIGHT = vec3(1.0, 0.68, 0.4);

/** An attribute that may be missing from a mesh; constant over each triangle. */
const perWindow = (name) => Fn((builder) => (builder.hasGeometryAttribute(name) ? varying(attribute(name, 'vec4')).setInterpolation('flat') : vec4(0)))();
const box = (at, half, blur) => { const d = abs(at).sub(half).toVar(); return smoothstep(blur, blur.negate(), max(d.x, d.y)); };
const pickColour = (key, list) => list.slice(1).reduce((c, next, i) => mix(c, vec3(...next), step((i + 1) / list.length, key)), vec3(...list[0]));

const WALLPAPERS = [[0.55, 0.47, 0.34], [0.30, 0.36, 0.27], [0.26, 0.33, 0.40], [0.46, 0.25, 0.16], [0.50, 0.49, 0.46], [0.52, 0.40, 0.15], [0.40, 0.24, 0.24]];
const FACADES = [[0.24, 0.085, 0.05], [0.17, 0.085, 0.055], [0.50, 0.43, 0.32], [0.30, 0.12, 0.07], [0.42, 0.36, 0.28], [0.13, 0.075, 0.05], [0.35, 0.19, 0.11]];

/** The room, by casting the view ray into a box. `at` is on the pane (m), `ray` points inward with z > 0. Returns light. */
const interior = Fn(([at, ray, place, look]) => {
  const known = step(0.5, look.w), seed = look.x, kind = floor(look.z), lamp = mix(float(0.85), fract(look.z), known);
  const w = floor(look.w.div(1000)).div(100), h = look.w.mod(1000).div(100);
  const reach = at.add(ray.xy.div(ray.z).mul(0.24)).toVar(); // where the ray leaves the thickness of the wall
  const W = select(place.z.greaterThan(0.1), place.z, 6), D = select(place.w.greaterThan(0.1), place.w, 5);
  const sill = select(known.greaterThan(0.5), place.y, 1.4), H = select(known.greaterThan(0.5), sill.add(h).add(0.42), 3.4);
  const p = vec3(reach.x.add(place.x), reach.y.add(sill), 0).toVar();
  const slope = vec3(select(abs(ray.x).lessThan(1e-3), 1e-3, ray.x), select(abs(ray.y).lessThan(1e-3), 1e-3, ray.y), ray.z).toVar();
  const tx = sign(slope.x).mul(W).mul(0.5).sub(p.x).div(slope.x), ty = select(slope.y.greaterThan(0), H, 0).sub(p.y).div(slope.y), tz = D.div(slope.z);
  const t = max(min(tx, min(ty, tz)), 0).toVar(), hit = p.add(slope.mul(t)).toVar();
  const flat = step(ty, min(tx, tz)), back = step(tz, min(tx, ty)), up = step(0, slope.y);
  const a = hash(seed.add(11)), b = hash(seed.add(23)), c = hash(seed.add(37));
  const blur = max(fwidth(at.x), fwidth(at.y)).mul(1.5).add(0.006).toVar();

  const paint = pickColour(a, WALLPAPERS).toVar();
  const office = step(1.5, kind).mul(step(kind, 2.5)), loft = step(0.5, kind).mul(step(kind, 1.5));
  paint.assign(mix(paint, vec3(0.52, 0.52, 0.5), office));
  paint.assign(mix(paint, mix(vec3(0.3, 0.19, 0.14), vec3(0.46, 0.44, 0.4), step(0.55, a)), loft)); // bare brick or whitewash
  // Ceiling: plain plaster at home, joists in a loft, a grid with light panels in an office.
  const joist = smoothstep(0.03, 0.06, abs(fract(hit.x.div(0.6)).sub(0.5)).sub(0.36)).mul(smoothstep(0.25, 0.08, blur));
  const tile = fract(hit.xz.div(vec2(0.6, 1.2)).add(0.5));
  const plaster = mix(mix(vec3(0.6, 0.58, 0.53), vec3(0.34, 0.24, 0.16), loft.mul(mix(0.55, 1, joist))), vec3(0.62), office);
  const boards = mix(vec3(0.17, 0.09, 0.045), vec3(0.2, 0.19, 0.18), office);
  const wainscot = smoothstep(blur, blur.negate(), hit.y.sub(0.95)).mul(step(0.6, b)).mul(0.35);
  const side = mix(paint, vec3(0.6), wainscot).toVar();
  side.assign(mix(side, vec3(0.62, 0.6, 0.55), smoothstep(blur.negate(), blur, hit.y.sub(H.sub(0.14))).mul(float(1).sub(loft)))); // cornice of the room
  // On the back wall a door to a brighter or darker passage and two pictures; on the side walls shelves full of things.
  const pictures = box(hit.xy.sub(vec2(W.mul(b.sub(0.5)).mul(0.5), 1.62)), vec2(0.3, 0.38), blur).add(box(hit.xy.sub(vec2(W.mul(c.sub(0.5)).mul(0.6).add(0.9), 1.72)), vec2(0.42, 0.28), blur)).clamp(0, 1);
  const door = box(hit.xy.sub(vec2(W.mul(select(a.greaterThan(0.5), 0.32, -0.32)), 1)), vec2(0.42, 1.05), blur);
  const shelfRow = fract(hit.y.div(0.34)), book = hash(floor(hit.z.div(0.055)).add(floor(hit.y.div(0.34)).mul(97)).add(seed));
  const shelves = box(hit.zy.sub(vec2(b.mul(1.1).add(1.2), 1.05)), vec2(0.75, 1.05), blur).mul(step(0.52, c));
  const books = mix(vec3(0.16, 0.1, 0.07), mix(vec3(0.42, 0.12, 0.07), vec3(0.13, 0.2, 0.24), book).mul(book.add(0.35)), step(0.14, shelfRow).mul(step(shelfRow, book.mul(0.3).add(0.62))));
  const doors = abs(fract(hit.z.sub(b.mul(1.1).add(0.45)).div(0.75)).sub(0.5)), cupboard = mix(vec3(0.2, 0.11, 0.06), vec3(0.36, 0.35, 0.3), step(0.5, a)).mul(mix(1, 0.55, smoothstep(0.47, 0.49, doors)));
  const things = mix(books, cupboard, step(0.8, c));
  const surface = mix(
    mix(mix(side, things, shelves.mul(smoothstep(0.09, 0.03, blur))), mix(mix(side, mix(vec3(0.05), vec3(0.45, 0.35, 0.22), c), pictures.mul(float(1).sub(loft))), vec3(0.05, 0.04, 0.035), door), back),
    mix(boards, plaster, up), flat,
  );

  // Daylight fades into the depth; a lamp makes its own pool.
  const day = exp(hit.z.mul(-0.5)).mul(0.92).add(0.08).mul(mix(1, 0.62, flat.mul(up)));
  const on = step(0.02, lamp), spot = vec3(W.mul(b.sub(0.5)).mul(0.45), H.sub(mix(0.62, 0.3, office)), D.mul(0.42)).toVar();
  // Its shade keeps most of the light off the ceiling, which is all that somebody on the sidewalk sees of a room upstairs.
  const above = flat.mul(up), away = hit.sub(spot), pool = lamp.mul(mix(0.75, 0.36, above)).div(dot(away, away).mul(mix(1, 1.9, above)).add(mix(0.55, 0.38, above)));
  const lampTint = mix(LAMPLIGHT, vec3(0.86, 0.92, 1), office);
  const light = surface.mul(DAYLIGHT.mul(day).add(lampTint.mul(pool))).toVar();
  light.addAssign(vec3(0.9, 0.93, 0.95).mul(office).mul(flat).mul(up).mul(on).mul(box(tile.sub(0.5), vec2(0.42, 0.44), blur.mul(1.2))).mul(step(0.5, fract(floor(hit.z.div(1.2).add(0.5)).mul(0.5)))).mul(lamp).mul(1.2));
  const near = dot(spot.sub(p), slope).div(dot(slope, slope)), miss = length(p.add(slope.mul(near)).sub(spot)), size = mix(0.075, 0.13, a);
  const globe = smoothstep(size.add(blur), size.sub(blur), miss).mul(step(0, near)).mul(step(near, t)).mul(float(1).sub(office)).mul(step(0.4, hash(seed.add(83))));
  light.assign(mix(light, lampTint.mul(lamp).mul(2.4).add(0.04), globe.mul(on)));
  light.addAssign(lampTint.mul(lamp).mul(0.05).mul(exp(miss.mul(-2.6))).mul(step(0, near)).mul(float(1).sub(office)));

  // The thickness of the wall, seen from inside the opening: painted boards that catch daylight.
  const lining = known.mul(max(step(w.mul(0.5), abs(reach.x)), max(step(h, reach.y), step(reach.y, 0))));
  const boardsLit = mix(mix(0.62, 0.34, step(h, reach.y)), 1.0, step(reach.y, 0));
  const deep = min(w.mul(0.5).sub(abs(at.x)).div(abs(ray.x).add(1e-3)), select(ray.y.greaterThan(0), h.sub(at.y), at.y).div(abs(ray.y).add(1e-3))).mul(ray.z).div(0.24).clamp(0, 1);
  return mix(light, vec3(0.62, 0.57, 0.48).mul(DAYLIGHT).mul(boardsLit).mul(mix(1.45, 0.5, deep)).add(lampTint.mul(lamp).mul(0.03)), lining);
});

/** What stands on the window board: a plant, bottles, a lamp, books, now and then a cat. It stands in the daylight, so rgb = its colour;
 *  a = how much it hides, and above 1 how much the shade of a lamp glows. */
const onTheSill = (noise) => Fn(([at, ray, place, look]) => {
  const w = floor(look.w.div(1000)).div(100), kind = floor(look.z), lamp = fract(look.z);
  const key = look.x.add(round(place.x.mul(10)).add(900).mul(131)).toVar(), a = hash(key.add(1)).toVar(), b = hash(key.add(2)).toVar();
  const share = select(kind.lessThan(0.5), 0.46, select(kind.lessThan(1.5), 0.34, select(kind.lessThan(2.5), 0.24, 0.001)));
  const pick = select(look.w.greaterThan(0.5), hash(key).div(share), 9).toVar();
  const tall = mix(float(1), float(2.3), step(place.y, 0.35)).toVar(); // behind a French window things stand on the floor
  const q = at.add(ray.xy.div(ray.z).mul(0.19)).sub(vec2(a.sub(0.5).mul(w).mul(0.6), 0)).div(tall).toVar();
  const blur = max(fwidth(q.x), fwidth(q.y)).add(0.002).toVar(), leaf = texture(noise, q.div(0.42).add(b.mul(7))).g.toVar();
  const colour = vec3(0).toVar(), cover = float(0).toVar(), glow = float(0).toVar();
  const put = (mask, c) => { const m = mask.toVar(); colour.assign(mix(colour, c, m)); cover.assign(max(cover, m)); };
  const blob = (c, r) => { const d = length(q.sub(c).div(r)); return smoothstep(blur.div(0.1).add(1), blur.div(0.1).oneMinus(), d); };
  If(pick.lessThan(0.5), () => {
    const crown = length(q.sub(vec2(0, 0.31)).div(vec2(b.mul(0.09).add(0.13), 0.2))).oneMinus().add(leaf.sub(0.5).mul(1.05)).add(0.08);
    put(box(q.sub(vec2(0, 0.24)), vec2(0.008, 0.1), blur), vec3(0.09, 0.07, 0.03));
    put(smoothstep(blur.mul(-6), blur.mul(6).add(0.04), crown), mix(vec3(0.028, 0.06, 0.022), vec3(0.075, 0.1, 0.035), b).mul(leaf.mul(1.9).add(q.y).add(0.05)));
    put(box(q.sub(vec2(0, 0.065)), vec2(q.y.mul(0.22).add(0.052), 0.065), blur), pickColour(a, [[0.4, 0.16, 0.08], [0.55, 0.53, 0.47], [0.1, 0.17, 0.2]]).mul(q.x.mul(-3).add(0.85)));
  }).ElseIf(pick.lessThan(0.66), () => {
    for (const [x, h, r, c] of [[-0.12, 0.27, 0.036, [0.32, 0.14, 0.03]], [0.0, 0.33, 0.033, [0.05, 0.15, 0.07]], [0.115, 0.2, 0.042, [0.26, 0.33, 0.32]]]) {
      const p = q.sub(vec2(b.mul(0.04).add(x), 0)), high = a.mul(0.05).add(h), wide = smoothstep(high.mul(0.52), high.mul(0.74), p.y).mul(-0.64).add(1).mul(r);
      const shine = smoothstep(0.01, 0.003, abs(p.x.add(wide.mul(0.45)))).mul(0.4), round_ = p.x.div(r).pow2().mul(0.5).oneMinus();
      put(smoothstep(blur, blur.negate(), max(abs(p.x).sub(wide), max(p.y.negate(), p.y.sub(high)))), vec3(...c).mul(round_).add(shine));
    }
  }).ElseIf(pick.lessThan(0.82), () => {
    put(max(box(q.sub(vec2(0, 0.13)), vec2(0.011, 0.13), blur), box(q.sub(vec2(0, 0.012)), vec2(0.07, 0.012), blur)), vec3(0.22, 0.13, 0.05));
    const cloth = box(q.sub(vec2(0, 0.33)), vec2(q.y.sub(0.24).mul(-0.33).add(0.135), 0.09), blur).toVar();
    put(cloth, vec3(0.56, 0.5, 0.38));
    glow.assign(lamp.mul(cloth).mul(q.y.sub(0.33).abs().mul(-3.5).add(1)));
  }).ElseIf(pick.lessThan(0.94), () => {
    const n = floor(q.x.div(0.042)).add(500), tint = hash(n.add(key)), high = hash(n.add(key).add(77)).mul(0.08).add(0.17);
    put(smoothstep(blur, blur.negate(), max(abs(q.x).sub(0.189), q.y.sub(high))).mul(step(0, q.y)), pickColour(tint, [[0.4, 0.1, 0.06], [0.5, 0.45, 0.34], [0.09, 0.16, 0.15], [0.45, 0.3, 0.08], [0.12, 0.1, 0.09]]).mul(mix(0.6, 1, smoothstep(0.5, 0.42, abs(fract(q.x.div(0.042)).sub(0.5))))));
  }).ElseIf(pick.lessThan(1), () => {
    const fur = pickColour(b, [[0.018, 0.018, 0.02], [0.38, 0.18, 0.06], [0.33, 0.31, 0.28]]), head = q.sub(vec2(0.012, 0.272));
    const ear = smoothstep(blur, blur.negate(), abs(abs(head.x).sub(0.036)).sub(head.y.oneMinus().sub(0.908).mul(0.5))).mul(step(0.02, head.y));
    put(max(max(blob(vec2(0, 0.105), vec2(0.082, 0.135)), blob(vec2(0.012, 0.272), vec2(0.06, 0.053))), max(ear, box(q.sub(vec2(0.12, 0.014)), vec2(0.075, 0.014), blur))), fur);
  });
  return vec4(colour, cover.add(glow));
});

/** What hangs in the window. rgb = its share of full brightness, a = how much of the view it covers. */
const covering = Fn(([at, ray, look, grain]) => {
  const seed = look.x, kind = floor(look.y), much = fract(look.y);
  const w = max(floor(look.w.div(1000)).div(100), 0.4), h = max(look.w.mod(1000).div(100), 0.4);
  const q = at.add(ray.xy.div(ray.z).mul(0.075)).toVar();
  const blur = max(fwidth(q.x), fwidth(q.y)).add(0.0015).toVar();
  const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5));
  const a = hash(seed.add(51)), b = hash(seed.add(67));
  const x = abs(q.x).div(w.mul(0.5)), y = q.y.div(h);

  const hem = h.mul(much.oneMinus());
  const shade = smoothstep(blur.negate(), blur, q.y.sub(hem));
  const shadeTone = float(0.93).sub(smoothstep(0.035, 0.028, abs(q.y.sub(hem).sub(0.016))).mul(0.22)).mul(grain.mul(0.1).add(0.95));

  // Slats average out before they get finer than a pixel.
  const pitch = 0.042, row = fract(q.y.div(pitch)), coarse = smoothstep(0.012, 0.004, blur);
  const slats = shade.mul(mix(0.84, mix(0.45, 1, step(0.24, row)), coarse)), slatTone = mix(0.74, mix(0.52, 1, row), coarse);

  // Curtains hang in folds: straight at some windows, at others closed under the rail and swept aside to a tie.
  const tie = 0.36, sweepOut = y.sub(tie).div(1 - tie).clamp(0, 1).oneMinus().pow(1.7), wideOpen = much.mul(0.55).oneMinus();
  const tied = mix(float(0.05), wideOpen, sweepOut).sub(smoothstep(tie, 0, y).mul(0.07));
  const inner = mix(much.oneMinus(), tied, step(0.55, b)).sub(sin(q.y.mul(2.3).add(seed)).mul(0.015));
  const drapes = smoothstep(inner.sub(blur.mul(1.5)), inner.add(blur.mul(1.5)), x);
  const wave = sin(q.x.mul(mix(38, 58, a)).add(sin(q.y.mul(1.7).add(seed)).mul(0.8)).add(grain.mul(3)));
  const folds = mix(0.8, mix(0.56, 1, wave.mul(0.5).add(0.5)), smoothstep(0.05, 0.015, blur));
  const net = mix(0.9, wave.mul(0.12).add(0.88), smoothstep(0.05, 0.015, blur));

  const rail = h.mul(much), half = smoothstep(blur, blur.negate(), q.y.sub(rail));
  // Old newspaper pasted on the inside of the glass.
  const sheet = floor(vec2(q.x.add(floor(q.y.div(0.37)).mul(0.19)).div(0.52), q.y.div(0.37))), news = hash(sheet.x.add(sheet.y.mul(13)).add(seed.add(400)));

  // Whatever hangs in a window hangs in its shadow: darker toward the head and the jambs.
  const gap = w.mul(0.5).sub(abs(q.x)).max(0), hung = exp(gap.mul(-11)).mul(0.3).add(exp(h.sub(q.y).max(0).mul(-5.5)).mul(0.34)).oneMinus();

  const cover = is(1).mul(shade).add(is(2).mul(slats)).add(is(3).mul(drapes)).add(is(4).mul(much)).add(is(5).mul(half)).add(is(6));
  const tone = is(1).mul(shadeTone).add(is(2).mul(slatTone)).add(is(3).add(is(5)).mul(folds)).add(is(4).mul(net)).add(is(6).mul(news.mul(0.4).add(0.55)));
  return vec4(vec3(tone.mul(hung.max(0.35))), cover.clamp(0, 1));
});

/** What a window sees of the street: houses with their own windows, golden trees, sky above the roofs. */
const reflection = (sky, noise) => Fn(() => {
  // Every pane hangs askew, but all panes of a wall have the same houses opposite: directions are those of the wall, only the ray is the pane's.
  const N = vec3(round(normalWorldGeometry.x.mul(8)), 0, round(normalWorldGeometry.z.mul(8)).add(1e-3)).normalize().toVar(), T = vec3(N.z, 0, N.x.negate());
  const V = positionWorld.sub(cameraPosition).normalize(), R = reflect(V, normalWorld).toVar();
  const out = max(dot(R, N), 0.03), square = step(max(abs(positionWorld.x), abs(positionWorld.z)), 23.8);
  const go = vec2(dot(R, T), R.y).div(out).toVar(), from = vec2(dot(positionWorld, T), positionWorld.y);
  const far = from.add(go.mul(mix(20, 46, square))).toVar();
  const blur = max(fwidth(far.x), fwidth(far.y)).clamp(0.05, 3).toVar();
  const lot = far.x.div(7.3).add(400), id = floor(lot), u = fract(lot), pick = hash(id.add(round(N.x.mul(3).add(N.z.mul(7))).add(20)));
  const roof = pick.mul(7.5).add(12.4), house = smoothstep(blur, blur.negate(), far.y.sub(roof));
  const wall = pickColour(hash(id.add(911)), FACADES);
  const bay = vec2(fract(u.mul(3)).sub(0.5).mul(2.43), fract(far.y.sub(4.2).div(3.3)).sub(0.46).mul(3.3));
  const pane = box(bay, vec2(0.52, 0.95), blur).mul(step(4.2, far.y)).mul(step(far.y, roof.sub(0.9)));
  const lit = max(dot(N.negate(), toSun), 0), E = sunLight.mul(lit).add(SKYLIGHT).div(Math.PI);
  const eaves = smoothstep(blur, blur.negate(), abs(far.y.sub(roof.sub(0.35))).sub(0.35)).mul(0.45);
  const front = mix(wall.mul(E).mul(eaves.oneMinus()), mix(vec3(0.03, 0.035, 0.04), vec3(0.16, 0.19, 0.23), hash(floor(far.y.div(3.3)).add(id.mul(5)).add(floor(u.mul(3))))), pane.mul(0.85));
  const shop = mix(front, vec3(0.05, 0.045, 0.04), smoothstep(4.3, 4.1, far.y).mul(0.75));
  const world = mix(sky(R).min(1.1), shop, house).toVar(); // without the glare around the sun, which a dozen panes would throw back at once
  // Trees stand every 8 m, 13 m away on the far side and 3 m away on this one.
  for (const [distance, veil] of [[13.2, 0.9], [3.3, 0.78]]) {
    const p = from.add(go.mul(distance)).toVar(), crown = p.sub(vec2(round(p.x.div(8)).mul(8), 5.9)).div(vec2(2.3, 2.8));
    const clump = texture(noise, p.div(6.1)).g, sprig = texture(noise, p.yx.div(2.9).add(0.3)).g, leaf = texture(noise, p.div(0.83).add(0.6)).g;
    const full = length(crown).oneMinus().mul(2.1).add(clump.sub(0.5).mul(1.5)).add(sprig.sub(0.5).mul(0.9)).add(leaf.sub(0.5).mul(1.1)).toVar();
    const pixel = max(fwidth(p.x), fwidth(p.y)).toVar(), edge = pixel.mul(3).add(0.08).clamp(0.08, 0.8);
    const thick = smoothstep(edge.negate(), edge, full.sub(0.2)), wood = p.x.sub(round(p.x.div(8)).mul(8)).add(sprig.sub(0.5).mul(0.3));
    const trunk = smoothstep(pixel.add(0.02), pixel.negate(), abs(wood).sub(0.13)).mul(step(p.y, 6.2));
    const tone = leaf.mul(0.62).add(sprig.mul(0.4)).add(crown.y.mul(0.2)).sub(0.08).max(0.1);
    world.assign(mix(world, vec3(0.075, 0.055, 0.04).mul(E), trunk.mul(square.oneMinus()).mul(veil)));
    world.assign(mix(world, vec3(0.42, 0.25, 0.06).mul(tone).mul(E.mul(0.85).add(0.045)), thick.mul(square.oneMinus()).mul(veil)));
  }
  return world;
})();

/** Ambient light for the curtain, and our own reflection in place of the ready-made one. */
class PaneLight extends LightingNode {
  constructor(environment, noise) { super(); this.environment = environment; this.noise = noise; }

  setup(builder) {
    const { value } = this.environment;
    const sky = (direction, rough) => pmremTexture(value, direction, float(rough)).mul(materialEnvIntensity);
    builder.context.iblIrradiance.addAssign(sky(normalWorld, 1).mul(Math.PI));
    builder.context.radiance.addAssign(reflection((r) => sky(r, 0.04), this.noise));
  }
}

class WindowGlass extends MeshStandardNodeMaterial {
  constructor(noise) { super(); this.noise = noise; this.mirrorNode = float(0.09); }

  setupEnvironment(builder) {
    const env = super.setupEnvironment(builder);
    return env && env.envNode.isTextureNode ? new PaneLight(env.envNode, this.noise) : env;
  }

  setupSpecular() {
    specularColor.assign(vec3(this.mirrorNode)); // for what the pane mirrors
    specularColorBlended.assign(specularColor.min(0.1).mul(0.2)); // for the sun itself, whose full strength would drown the whole window
    specularF90.assign(1);
  }
}

function windowGlass({ noise, paint, grime }) {
  const m = new WindowGlass(noise);
  const room = perWindow('room'), look = perWindow('look');
  const at = uv(), N = normalWorldGeometry, T = cross(vec3(0, 1, 0), N).normalize();
  const V = positionWorld.sub(cameraPosition).normalize();
  const ray = vec3(dot(V, T), V.y, max(dot(V, N).negate(), 0.035));
  const grain = texture(noise, at.div(0.83).add(look.x.mul(0.37))).g;
  const cover = covering(at, ray, look, grain).toVar();
  const kind = floor(look.y), hole = step(6.5, kind), bare = step(kind, 0.5);
  // Rain washes the middle of a pane; dust stays along the frame.
  const known = step(0.5, look.w), edge = min(floor(look.w.div(1000)).div(200).sub(abs(at.x)), min(at.y, look.w.mod(1000).div(100).sub(at.y)));
  const streaks = texture(noise, vec2(at.x.div(0.62), at.y.div(3.7)).add(look.x.mul(0.29))).r;
  const film = grime.mul(exp(edge.max(0).mul(-13)).mul(known).mul(0.5).add(streaks.mul(0.11)).add(0.04)).mul(hole.oneMinus()).clamp(0, 0.7);
  const things = onTheSill(noise)(at, ray, room, look).toVar(), hidden = things.a.min(1).toVar();
  const behind = interior(at, ray, room, look).mul(hidden.oneMinus()).add(LAMPLIGHT.mul(things.a.sub(1).max(0))).toVar();
  const lamp = fract(look.z);

  m.colorNode = mix(mix(things.rgb.mul(hidden), paint.mul(cover.r).mul(0.8), cover.a), vec3(0.3, 0.28, 0.24), film.mul(0.5));
  m.emissiveNode = behind.mul(cover.a.oneMinus()).mul(mix(vec3(1), paint, bare))
    .add(paint.mul(cover.r).mul(cover.a).mul(LAMPLIGHT).mul(lamp).mul(0.16)).mul(film.mul(0.6).oneMinus());
  m.roughnessNode = mix(film.mul(0.25).add(0.05), float(1), hole);
  m.metalnessNode = float(0);
  // The large panes of lofts, offices and factories: from the sidewalk the upper ones show the open sky, and more of it the nearer to their head.
  const life = floor(look.z), large = step(0.5, life), office = step(1.5, life).mul(step(life, 2.5));
  const head = at.y.div(max(look.w.mod(1000).div(100), 0.4)).clamp(0, 1), aloft = smoothstep(5, 14, positionWorld.y).mul(0.6).add(0.4).mul(large);
  const sheet = hash(look.x.add(round(room.x.mul(10)).add(900).mul(57)).add(5)).sub(0.5).mul(0.24).mul(large).add(1);
  m.mirrorNode = mix(mix(float(0.1), float(0.16), office), mix(float(0.13), float(0.44), head), aloft).mul(sheet).mul(hole.oneMinus());
  // Old glass is never quite flat, and no two panes hang in quite the same plane.
  const wave = texture(noise, at.div(3.4).add(look.x.mul(0.173))).level(4).rg.sub(0.5).mul(0.0055);
  m.normalNode = cameraViewMatrix.transformDirection(N.add(T.mul(wave.x)).add(vec3(0, 1, 0).mul(wave.y)).normalize());
  return m;
}

/** Matt black that mirrors next to nothing, not even at a flat angle. */
class LampBlack extends MeshStandardNodeMaterial {
  setupSpecular() {
    specularColor.assign(vec3(0.013));
    specularColorBlended.assign(specularColor);
    specularF90.assign(0.16);
  }
}

/** A video wall with the current off. Its modules show from close by only. uv in metres. */
function screenOff({ noise }) {
  const m = new LampBlack(), at = uv(), pixel = max(fwidth(at.x), fwidth(at.y)).toVar(), close = smoothstep(0.012, 0.002, pixel);
  const seam = abs(fract(at.div(0.5)).sub(0.5)).sub(0.5).abs(), joint = smoothstep(0, pixel.mul(2).add(0.004), min(seam.x, seam.y)).oneMinus();
  const module = hash(floor(at.x.div(0.5)).add(400).add(floor(at.y.div(0.5)).mul(61))).sub(0.5);
  m.colorNode = vec3(0.0052, 0.0055, 0.0062).mul(module.mul(0.3).sub(joint.mul(0.5)).mul(close).add(1));
  m.roughnessNode = module.mul(0.06).mul(close).add(0.44).add(texture(noise, at.div(1.7)).g.mul(0.06));
  m.metalnessNode = float(0);
  return m;
}

export default { window_glass: windowGlass, screen_off: screenOff };
