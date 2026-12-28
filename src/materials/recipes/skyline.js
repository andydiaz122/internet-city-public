// Buildings nobody walks up to: a few quads each, with their windows calculated. One of them is a computer. Every wall carries
//   uv     metres from its left edge and above the ground
//   tint   the wall
//   far    [kind (see WALL), height of a storey, width of a window's bay, seed 0..1]
// No shadow map reaches out here. The sun stands still, so a wall works out for itself what falls into the reveal of a window, beside a pier and
// under a sill, and that is what makes a painted grid a house.
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  attribute, clamp, dot, float, floor, fract, fwidth, hash, max, min, mix, mod, normalViewGeometry, normalWorldGeometry, positionWorld, sin, smoothstep, step, time, uv, varying, vec2, vec3,
} from 'three/tsl';
import { SUN_DIRECTION } from '../../engine/sky.js';

/** trays: drives in a rack, a lamp on each. holes: a sheet of metal with sockets in it, plugged if the seed is not 0. frieze: what lies in the shadow of a
 *  cornice, `storey` high; the seed is how far the cornice stands out. */
export const WALL = { masonry: 0, glass: 1, plain: 2, trays: 3, holes: 4, frieze: 5 };
/** What is left of a colour where the sun does not come and only the sky does. */
export const SHADE = [0.27, 0.3, 0.37];

export default {
  skyline({ paint, clouds }) {
    const m = new MeshStandardNodeMaterial();
    const far = varying(attribute('far', 'vec4')).setInterpolation('flat');
    const { x: kind, y: storey, z: bay, w: seed } = far;
    const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5)).toVar();
    const masonry = is(WALL.masonry), glass = is(WALL.glass), trays = is(WALL.trays), holes = is(WALL.holes), frieze = is(WALL.frieze);
    const size = vec2(bay, storey), at = uv().div(size).toVar(), cell = floor(at).toVar(), here = fract(at).mul(size).toVar(); // metres inside the cell
    const soft = clamp(fwidth(uv()).mul(0.7), 0.01, 3).toVar(); // what is smaller than a pixel melts into the wall
    const own = (n) => hash(seed.mul(9973).add(n * 31)), chance = (n) => hash(cell.x.add(cell.y.mul(211)).add(seed.mul(9973)).add(normalWorldGeometry.x.round().mul(41)).add(n * 57));
    const band = (v, a, b, s) => smoothstep(float(a).sub(s), float(a).add(s), v).mul(smoothstep(float(b).sub(s), float(b).add(s), v).oneMinus());
    const box = (p, a, b) => band(p.x, a.x, b.x, soft.x).mul(band(p.y, a.y, b.y, soft.y));

    // Metres the sun's ray moves along the wall for each metre it comes nearer.
    const n = normalWorldGeometry, S = SUN_DIRECTION, facing = dot(n, vec3(...S.toArray())), sunny = smoothstep(0.02, 0.1, facing).toVar();
    const slant = vec2(n.z.mul(S.x).sub(n.x.mul(S.z)), S.y).div(max(facing, 0.1)).toVar();
    const shaded = (colour, shadow) => colour.mul(mix(vec3(1), vec3(...SHADE), shadow));

    // Punched windows with a sash, shops at the foot of a house, or glass from edge to edge above a spandrel.
    const shop = step(cell.y, 0.5).mul(masonry), x0 = mix(bay.mul(mix(mix(0.2, 0.31, own(1)), 0.09, shop)), 0.08, glass), low = vec2(x0, storey.mul(mix(0.25, 0.14, shop))).toVar(), high = vec2(bay.sub(x0), storey.mul(mix(0.79, 0.985, glass))).toVar();
    const window = box(here, low, high).mul(masonry.add(glass)).toVar();
    const inReveal = box(here.add(slant.mul(mix(0.34, 0.1, glass))), low, high).oneMinus().mul(sunny);
    const drawn = step(0.6, chance(1)).mul(step(mix(0.25, 0.85, chance(2)), here.y.sub(low.y).div(high.y.sub(low.y)))); // a blind, more or less down
    const middle = low.y.add(high.y).mul(0.5), sash = box(here, low.add(0.08), high.sub(0.08)).mul(band(here.y, middle.sub(0.045), middle.add(0.045), soft.y).oneMinus()).oneMinus();
    const room = mix(vec3(0.02, 0.023, 0.028).mul(mix(0.5, 1.7, chance(10))), vec3(0.4, 0.36, 0.28).mul(mix(0.6, 1.1, chance(5))), drawn);
    const pane = shaded(mix(room, mix(vec3(0.5, 0.47, 0.4), vec3(0.035, 0.04, 0.036), step(0.45, own(2))), sash), inReveal);
    const mirror = paint.mul(1.9).add(0.1); // coated glass, a different coat on every tower

    // What a mason adds: sills, lintels, a course of stone every few storeys, and on some houses piers that run up between the windows.
    const stone = mix(paint.mul(1.25), vec3(0.47, 0.42, 0.34), 0.7), ear = vec2(0.13, 0);
    const sill = box(here, vec2(low.x, low.y.sub(0.2)).sub(ear), vec2(high.x, low.y).add(ear)), head = box(here, vec2(low.x, high.y).sub(ear), vec2(high.x, high.y.add(0.3)).add(ear));
    const course = step(mod(cell.y, floor(mix(3, 7, own(5)))), 0.5).mul(band(here.y, -1, 0.34, soft.y));
    const underSill = box(here.add(slant.mul(0.13)), vec2(low.x, low.y.sub(0.2)).sub(ear), vec2(high.x, low.y).add(ear)).mul(step(here.y, low.y.sub(0.2)));
    const piers = step(0.5, own(4)), between = band(here.x, low.x.sub(0.12), high.x.add(0.12), soft.x), besidePier = between.mul(band(here.x.add(slant.x.mul(0.34)), low.x.sub(0.12), high.x.add(0.12), soft.x).oneMinus());
    const wall = shaded(mix(paint.mul(mix(1, 0.78, piers.mul(between))), stone, max(max(sill, head), course)), max(underSill, besidePier.mul(piers)).mul(sunny));
    const house = mix(mix(wall, pane, window), mix(paint, mirror, window), glass);
    // Brackets carry a cornice. The wall behind them is in its shadow, but they reach out of it into the sun.
    const under = storey.sub(here.y), bracket = band(here.x.div(bay), 0.36, 0.64, soft.x.div(bay)).mul(step(under, storey.mul(0.78))).mul(step(0.3, seed));
    const reached = smoothstep(seed.mul(0.35).mul(slant.y).sub(soft.y), seed.mul(0.35).mul(slant.y).add(soft.y), under).oneMinus();
    const eaves = mix(shaded(paint, max(sunny, 0.35)), shaded(stone, max(reached.mul(sunny), sunny.oneMinus().mul(0.2))), bracket);

    // The computer. A tray has a rim, a dark grille and its lamp at the right, or below if it stands upright.
    const upright = step(bay, 2.4), rim = min(size.mul(0.2), vec2(0.5)), face = box(here, vec2(0.13), size.sub(0.13));
    const grille = box(here, rim.add(vec2(0, upright.mul(0.7))), size.sub(rim).sub(vec2(upright.oneMinus().mul(0.95), 0)));
    const lampAt = mix(vec2(bay.sub(0.72), storey.mul(0.5)), vec2(bay.mul(0.5), 0.68), upright);
    const mask = box(here, lampAt.sub(mix(vec2(0.44, 0.86), vec2(0.4, 0.42), upright)), lampAt.add(mix(vec2(0.44, 0.86), vec2(0.4, 0.42), upright))); // a lamp needs something dark around it to be seen by day
    const metal = paint.mul(mix(0.8, 1.12, chance(3)));
    const tray = mix(vec3(0.008), mix(metal, metal.mul(0.26), max(grille, mask)), face);
    const lamp = (dy, r) => smoothstep(float(r).mul(0.35), max(float(r), soft.x.mul(1.4)), here.sub(lampAt).sub(vec2(0, dy)).length()).oneMinus();
    const beat = (k, speed) => step(0.42, fract(time.mul(mix(0.25, speed, chance(k))).add(chance(k + 1))));
    const power = lamp(upright.oneMinus().mul(0.4), 0.34).mul(step(chance(6), 0.9)), busy = lamp(upright.oneMinus().mul(-0.4), 0.34).mul(upright.oneMinus()).mul(beat(7, 4)).mul(step(chance(9), 0.7));
    // A socket is dark, or somebody has plugged a cable into it.
    const pick = chance(12), cable = mix(mix(mix(vec3(0.7, 0.44, 0.03), vec3(0.55, 0.05, 0.03), step(0.4, pick)), vec3(0.07, 0.32, 0.1), step(0.62, pick)), vec3(0.5), step(0.8, pick));
    const plugged = step(chance(11), 0.62).mul(step(0.001, seed)).mul(box(here, size.mul(0.33), size.mul(0.67)));
    const sheet = mix(paint, mix(vec3(0.008), cable, plugged), box(here, size.mul(0.23), size.mul(0.77)));

    // Soot in broad patches, bricks of more than one firing, and what every sill lets run down the wall.
    const run = band(here.x, low.x, high.x, soft.x.add(0.15)).mul(smoothstep(low.y.sub(1.1), low.y.sub(0.2), here.y)).mul(step(here.y, low.y.sub(0.2))).mul(masonry).mul(chance(14));
    const weather = mix(0.74, 1.14, clouds(47).r).mul(mix(0.86, 1.12, clouds(9).g)).mul(mix(0.93, 1.05, clouds(2.3).b)).mul(run.mul(0.22).oneMinus());
    m.colorNode = mix(mix(mix(mix(paint, house, masonry.add(glass)), eaves, frieze), tray, trays), sheet, holes).mul(weather);
    m.roughnessNode = mix(mix(float(0.86), 0.5, trays.add(holes)), 0.1, window);
    m.metalnessNode = window.mul(glass).mul(0.92);
    // No two panes hang quite straight, so each shows another piece of the sky.
    m.normalNode = normalViewGeometry.add(vec3(chance(20).sub(0.5), chance(21).sub(0.5), 0).mul(window).mul(mix(0.03, 0.07, glass))).normalize();
    const lit = step(0.975, chance(4)); // by day a lamp behind a window is hardly more than a guess
    m.emissiveNode = vec3(1, 0.62, 0.28).mul(lit).mul(window).mul(0.06).add(vec3(0.16, 1, 0.4).mul(power).add(vec3(1, 0.5, 0.06).mul(busy)).mul(trays).mul(2.2));
    m.userData.castShadow = false;
    return m;
  },

  /** Red lamps on masts, for pilots. tint = colour, slow and never quite together. */
  mast_light({ paint }) {
    const m = new MeshStandardNodeMaterial({ color: 0x120404, roughness: 0.6 });
    const own = hash(floor(positionWorld.x.mul(0.37)).add(floor(positionWorld.z.mul(0.21)).mul(31)));
    m.emissiveNode = paint.mul(smoothstep(0.2, 0.9, sin(time.mul(mix(1.7, 2.3, own)).add(own.mul(6.28))))).mul(3.4);
    m.userData.castShadow = false;
    return m;
  },
};
