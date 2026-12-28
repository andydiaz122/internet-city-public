// The baked textures of the ground: grain of the stones, laid setts, and the net of cracks in old asphalt.
// Colours are stored as square roots, so dark stones keep their steps in 8 bits; the materials square them again.
import { abs, atan, cos, float, floor, fract, min, mix, select, smoothstep, sqrt, uv, vec2, vec3, vec4 } from 'three/tsl';
import { paint, sheet } from './bake.js';
import { cellHash, cells, clouds, slope } from './noise.js';

export const GRAIN = 1.4; // metres covered by the grain sheets
export const SETTS = { size: 1.68, rows: 14, columns: 8 }; // courses 12 cm wide, stones 21 cm long
export const ARCS = { size: 2.6, lanes: 2, rows: 26, stones: 13, rise: 0.27 }; // segmental arcs, 1.3 m wide
export const CRACKS = 3.6;
export const GRAVEL = 1.5;

export const sheets = {
  grain: sheet(2048, 'ground-grain'), // r granite, g concrete, b bluestone, a pits and pores
  relief: sheet(2048, 'ground-relief'), // rg slope of granite and concrete, ba slope of split bluestone
  setts: sheet(2048, 'ground-setts'), // rgb stone, a height
  settsRelief: sheet(2048, 'ground-setts-relief'), // rg slope, b joint, a random number of the stone
  arcs: sheet(2048, 'ground-arcs'),
  arcsRelief: sheet(2048, 'ground-arcs-relief'),
  cracks: sheet(1024, 'ground-cracks'), // r distance to a crack, g finer cracks, b tone of the piece, a distance to a spot of gum
  gravel: sheet(1024, 'ground-gravel'), // rg slope, b brightness, a how much of a stone
};

const whole = (x, y = x) => vec2(x, y);

function granite(at) {
  const a = cells(at.mul(520), whole(520), float(11)), b = cells(at.mul(230), whole(230), float(77));
  // feldspar, quartz, black mica: most crystals pale, some grey, few nearly black
  const fine = select(a.z.lessThan(0.17), 0.1, select(a.z.lessThan(0.5), 0.5, select(a.z.lessThan(0.9), 0.74, 1)));
  const large = select(b.z.lessThan(0.1), 0.25, select(b.z.greaterThan(0.86), 1, 0.66));
  return mix(fine, large, 0.38).mul(mix(0.86, 1.1, clouds(at, whole(9), { octaves: 4, salt: 5 })));
}
const concreteHeight = (at) => clouds(at, whole(170), { octaves: 3, gain: 0.7, salt: 21 }).mul(0.0011)
  .add(clouds(at, vec2(260, 9), { octaves: 2, salt: 31 }).mul(0.0007)) // strokes of the broom that finished it
  .add(clouds(at, whole(7), { octaves: 4, salt: 41 }).mul(0.004));
const pores = (at) => { const c = cells(at.mul(74), whole(74), float(301)); return smoothstep(0.07, 0.17, c.x.add(select(c.z.lessThan(0.86), 1, 0))); };
/** The stones in concrete that feet have laid bare: [how much of one, how bright]. */
const aggregate = (at) => {
  const c = cells(at.mul(128), whole(128), float(401)), size = fract(c.z.mul(57.3)).mul(0.26).add(0.14);
  return vec2(smoothstep(size, size.mul(0.7), c.x).mul(select(c.z.lessThan(0.42), 1, 0)), select(fract(c.z.mul(91.7)).lessThan(0.55), 0.3, 1));
};
/** Bluestone is hardened sand that splits along its bed. Most of a flag is an even face of fine grain; here and there a
 *  thin leaf of stone has broken away and left a ragged little step. */
const leafed = (at) => {
  const bed = clouds(at, vec2(3, 4), { octaves: 2, gain: 0.4, salt: 61 }).mul(6).add(clouds(at, whole(31), { octaves: 4, gain: 0.62, salt: 52 }).sub(0.5).mul(0.9)).toVar();
  return { level: floor(bed).add(smoothstep(0.86, 1, fract(bed))), where: smoothstep(0.52, 0.68, clouds(at, whole(5), { octaves: 2, salt: 57 })), low: smoothstep(0.55, 1, fract(bed).oneMinus()) };
};
const sand = (at) => clouds(at, whole(300), { octaves: 3, gain: 0.75, salt: 71 });
const cleft = (at) => {
  const { level, where } = leafed(at);
  return level.mul(where).mul(0.0013).add(clouds(at, whole(8), { octaves: 3, salt: 63 }).mul(0.005)).add(sand(at).mul(0.0008));
};

/** One stone in a course: how far inside it we are and its height over the joint. cell -0.5..0.5, size in metres;
 *  `dressing` (metres) pushes the outline in and out, because every stone was split by hand. */
function sett({ cell, size, limit }, random, dressing) {
  const to = size.mul(0.5).sub(abs(cell.mul(size))).add(dressing).toVar(), round = random.mul(0.012).add(0.01);
  const d = select(to.x.lessThan(round).and(to.y.lessThan(round)), round.sub(round.sub(to).length()), min(to.x, to.y)).min(limit.add(dressing).add(0.002)).sub(random.mul(0.0025).add(0.0035)).toVar();
  // Worn heads: highest in the middle, each set a little askew in its bed.
  const face = smoothstep(-0.001, 0.006, d), head = smoothstep(0, 0.04, d).mul(0.0045), askew = cell.x.mul(random.sub(0.5)).add(cell.y.mul(fract(random.mul(7)).sub(0.5))).mul(0.007);
  return { d, face, height: face.mul(float(0.0055).add(random.mul(0.003)).add(head).add(askew)) };
}

function courses(at) {
  const row = at.x.mul(SETTS.rows), r = floor(row), shift = cellHash(vec2(r, 0), whole(SETTS.rows), 3);
  const along = at.y.mul(SETTS.columns).add(shift), wobble = (k) => cellHash(vec2(r, k), whole(SETTS.rows, SETTS.columns), 9).sub(0.5).mul(0.36);
  // Joints wander, so no two stones in a course have the same length.
  const c0 = floor(along), f0 = fract(along), left = wobble(c0), right = wobble(c0.add(1)).add(1);
  const before = f0.lessThan(left), after = f0.greaterThan(right);
  const c = select(before, c0.sub(1), select(after, c0.add(1), c0));
  const lo = c.add(wobble(c)), hi = c.add(1).add(wobble(c.add(1))), length = hi.sub(lo);
  const cell = vec2(fract(row).sub(0.5), along.sub(lo).div(length).sub(0.5));
  return { cell, size: vec2(SETTS.size / SETTS.rows, length.mul(SETTS.size / SETTS.columns)), id: vec2(r, c), period: whole(SETTS.rows, SETTS.columns), limit: float(1) };
}

function arcs(at) {
  const width = ARCS.size / ARCS.lanes, rise = ARCS.rise, radius = (width * width / 4 + rise * rise) / (2 * rise), span = Math.asin(width / 2 / radius);
  const lane = at.x.mul(ARCS.lanes), x = fract(lane).sub(0.5).mul(width), y = at.y.mul(ARCS.size), bow = sqrt(float(radius * radius).sub(x.mul(x))).sub(radius - rise);
  const deep = ARCS.size / ARCS.rows, v = y.sub(bow).div(deep), r = floor(v), odd = r.mod(2);
  const angle = atan(x, y.sub(r.add(0.5).mul(deep)).add(radius - rise)); // joints point at the centre of their own arc
  const u = angle.div(span).mul(0.5).add(0.5).mul(ARCS.stones).add(odd.mul(0.5)), c = floor(u).clamp(0, odd.add(ARCS.stones - 1)); // what is left over at the seam of two arcs is mortar, not a splinter
  return { cell: vec2(u.sub(c).sub(0.5), fract(v).sub(0.5)), size: vec2((2 * span * radius) / ARCS.stones, cos(angle).mul(deep)), id: vec2(c.add(floor(lane).mul(32)), r), period: whole(64, ARCS.rows), limit: float(0.5).sub(abs(fract(lane).sub(0.5))).mul(width) };
}

function laid(layout, grainScale) {
  const dressing = (at) => clouds(at, whole(30 * grainScale), { octaves: 3, gain: 0.6, salt: 83 }).sub(0.5).mul(0.013);
  const height = (at) => {
    const s = layout(at), id = cellHash(s.id, s.period, 5), one = sett(s, id, dressing(at));
    return one.height.add(clouds(at, whole(48 * grainScale), { octaves: 4, gain: 0.62, salt: 81 }).mul(one.face.mul(0.0024).add(0.0026)));
  };
  const at = uv(), s = layout(at), id = cellHash(s.id, s.period, 5), hue = cellHash(s.id, s.period, 6), one = sett(s, id, dressing(at));
  // Basalt and granite from several quarries: blue-grey, warm grey, now and then a rusty one.
  const stone = mix(vec3(0.145, 0.165, 0.195), vec3(0.285, 0.29, 0.295), hue).mul(mix(0.68, 1.34, id)).toVar();
  const rusty = mix(stone, vec3(0.25, 0.17, 0.125), select(hue.greaterThan(0.9), 0.75, 0));
  const speck = cells(at.mul(420 * grainScale), whole(420 * grainScale), float(501)).z;
  const face = rusty.mul(mix(0.66, 1.3, speck)).mul(mix(0.72, 1.22, clouds(at, whole(16 * grainScale), { octaves: 5, gain: 0.6, salt: 91 }))).mul(mix(0.7, 1, smoothstep(0.001, 0.012, one.d)));
  const dust = vec3(0.098, 0.094, 0.088).mul(mix(0.45, 1.5, clouds(at, whole(110 * grainScale), { octaves: 3, gain: 0.7, salt: 95 })));
  const colour = mix(dust, face, one.face);
  return {
    colour: vec4(sqrt(colour), height(at).mul(40).clamp(0, 1)),
    relief: (texels, metres) => vec4(slope(height, at, 1 / texels, metres, 0.9), one.face, id),
  };
}

/** Trodden soil with stones of three sizes in it: [height in metres, how much of a stone, its brightness]. */
const gravel = (at) => {
  const crooked = at.add(vec2(clouds(at, whole(26), { octaves: 2, salt: 311 }), clouds(at, whole(26), { octaves: 2, salt: 351 })).sub(0.5).mul(0.02));
  let height = clouds(at, whole(11), { octaves: 5, gain: 0.6, salt: 301 }).mul(0.014), stone = float(0), tone = float(0.5);
  for (const [count, share, salt] of [[96, 0.4, 321], [44, 0.24, 331], [21, 0.1, 341]]) {
    const c = cells(crooked.mul(count), whole(count), float(salt)), body = smoothstep(0.02, 0.2, c.y.min(float(0.5).sub(c.x))).mul(select(c.z.lessThan(share), 1, 0)), size = GRAVEL / count;
    height = height.add(body.mul(size * 0.3));
    stone = mix(stone, 1, body);
    tone = mix(tone, fract(c.z.mul(91.7)), body);
  }
  return vec3(height, stone, tone);
};

let painted = null;
/** Bakes every sheet once per renderer; takes a few milliseconds. */
export function paintSheets(renderer) {
  if (painted === renderer) return;
  painted = renderer;
  const at = uv(), bared = aggregate(at);
  paint(renderer, sheets.grain, vec4(
    granite(at),
    mix(mix(0.62, 1, clouds(at, whole(190), { octaves: 3, gain: 0.7, salt: 21 })), bared.y, bared.x.mul(0.6)).mul(mix(0.8, 1, clouds(at, whole(6), { octaves: 5, salt: 24 }))).mul(mix(0.42, 1, pores(at))),
    mix(0.74, 1, clouds(at, vec2(4, 5), { octaves: 6, gain: 0.6, salt: 66 })).mul(mix(0.74, 1, smoothstep(0.25, 0.75, sand(at)))).mul(mix(0.66, 1, cells(at.mul(620), whole(620), float(611)).z)).mul(mix(1, 0.86, leafed(at).where.mul(leafed(at).low))),
    clouds(at, whole(23), { octaves: 4, salt: 99 }),
  ));
  const graniteHeight = (p) => clouds(p, whole(110), { octaves: 3, gain: 0.65, salt: 7 }).mul(0.0026);
  const rough = slope((p) => graniteHeight(p).add(concreteHeight(p)).mul(0.6), at, 1 / 2048, GRAIN), bed = slope(cleft, at, 1 / 2048, GRAIN);
  paint(renderer, sheets.relief, vec4(rough, bed));
  const straight = laid(courses, 1), curved = laid(arcs, 2);
  paint(renderer, sheets.setts, straight.colour);
  paint(renderer, sheets.settsRelief, straight.relief(1024, SETTS.size));
  paint(renderer, sheets.arcs, curved.colour);
  paint(renderer, sheets.arcsRelief, curved.relief(2048, ARCS.size));
  const pit = gravel(at);
  paint(renderer, sheets.gravel, vec4(
    slope((p) => gravel(p).x, at, 1 / 1024, GRAVEL),
    mix(mix(0.2, 0.42, clouds(at, whole(60), { octaves: 4, gain: 0.7, salt: 305 })), mix(0.3, 1, pit.z), pit.y),
    pit.y,
  ));
  const bent = (k, salt) => at.add(vec2(clouds(at, whole(k), { octaves: 4, salt }), clouds(at, whole(k), { octaves: 4, salt: salt + 40 })).sub(0.5).mul(0.62 / k)); // old asphalt breaks into angular pieces, it does not curl
  const big = cells(bent(9, 201).mul(15), whole(15), float(901)), small = cells(bent(17, 203).mul(34), whole(34), float(951));
  // Chewing gum trodden flat: about one spot per square metre, no two of a size, measured from its middle.
  const trodden = at.add(vec2(clouds(at, whole(70), { octaves: 2, salt: 207 }), clouds(at, whole(70), { octaves: 2, salt: 247 })).sub(0.5).mul(0.006));
  const spots = cells(trodden.mul(9), whole(9), float(777)), gum = spots.x.mul(CRACKS / 9 / 0.026).div(fract(spots.z.mul(37)).mul(0.7).add(0.55)).add(select(spots.z.lessThan(0.8), 1, 0)).clamp(0, 1);
  paint(renderer, sheets.cracks, vec4(big.y.mul(CRACKS / 15 / 0.05).clamp(0, 1), small.y.mul(CRACKS / 34 / 0.03).clamp(0, 1), big.z, gum));
}
