// The Timeline runs towards a clock. A brick tower stands in the row behind the hoarding, on the axis of the street, and shows whoever walks
// here the time on their own watch. The first thing a computer's clock can count from is carved under it.
// Frame: x to the right for somebody who looks at it, y = 0 the road, z = 0 the front of the tower, which reaches WIDE metres back.
import { BufferAttribute, Matrix4, Mesh } from 'three/webgpu';
import { mergeParts } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { turned } from '../../geometry/shapes.js';
import { modillion } from '../facades/crowns.js';
import { seamed } from '../facades/metalroof.js';
import { painter, wallOf } from '../facades/paint.js';
import { Sculpt, arc, archSteps, surround, sweep } from '../facades/sculpt.js';
import { inscribe } from '../facades/styles/library.js';
import { piercedWall } from '../facades/walls.js';

export const WIDE = 7;
const W = WIDE / 2, PIER = 0.95, PROUD = 0.28; // the corners stand this much in front of the walls between them
export const DIAL = { y: 21.7, radius: 2.25, out: 0.2 };
const Y = { band: 17.1, dials: 17.7, table: 25, bells: 26.1, eaves: 30.2, foot: 31, bend: 32.1, tip: 38.4 };

/** The three sides anybody sees, each in a frame of its own: x from -W to W, the wall in z = 0. */
const SIDES = [{ x: 0, z: 0, ry: 0 }, { x: W, z: -W, ry: Math.PI / 2 }, { x: -W, z: -W, ry: -Math.PI / 2 }];
/** A line in plan around those three sides, `out` metres in front of the walls. */
const around = (out = 0) => [[-W - out, -WIDE], [-W - out, out], [W + out, out], [W + out, -WIDE]];

/** What the rain washes off a ledge at height `y` and leaves on the wall below it. */
const soot = (y, down) => ({ x: [], y: [y - down], at: (_, h) => (h > y ? 0.5 : 0.5 * Math.max(0, 1 - (y - h) / down)) });

/** @param batch placed where the tower stands  @param ctx {materials, signs} */
export function raiseClock(batch, ctx) {
  const { surfaces } = ctx.materials.kit, paint = painter(surfaces), wall = wallOf({ style: 'tenement', colours: { wall: '#8a4229' } }, surfaces);
  const STONE = paint('limestone', '#b9ab92'), LIGHT = paint('limestone', '#cdbfa6'), SLAT = paint('limestone', '#5d584d'), DARK = paint('limestone', '#1d1b19'), GILT = paint('limestone', '#d9a437'), PATINA = [0.74, 0.62, 0.6];
  const brick = new Sculpt(), stone = new Sculpt(), light = new Sculpt(), copper = new Sculpt(), slats = new Sculpt(), night = new Sculpt();

  SIDES.forEach((side, n) => {
    const at = batch.at(side), own = new Sculpt(), trim = new Sculpt(), dark = new Sculpt(), wood = new Sculpt();
    for (const s of [-1, 1]) own.block(s < 0 ? -W : W - PIER, s < 0 ? -W + PIER : W, 0, Y.table, 0, PROUD, 'flr');
    // The shaft: a stair climbs in it, so its windows are slits.
    const slits = n ? [] : [5.5, 8.9, 12.2].map((y) => ({ x: 0, y, w: 0.86, h: 2, rise: 0.43 }));
    at.add('brick', piercedWall({ x0: -W, x1: W, y0: 0, y1: Y.band, openings: slits, reveal: 0.4, stains: soot(Y.band, 2.4) }), { ...wall, grime: 0.12 });
    for (const { y, w, h } of slits) {
      dark.block(-w / 2, w / 2, y, y + h, -0.36, -0.36, 'f');
      trim.block(-w / 2 - 0.2, w / 2 + 0.2, y - 0.2, y, -0.2, 0.14, 'flrtu');
      surround([[0, 0], [0, 0.07], [0.22, 0.07], [0.22, 0]], [[-w / 2, y + 1.2], ...arc(w / 2, 0.43, 8, { y: y + 1.57 }), [w / 2, y + 1.2]], { into: trim });
    }
    if (!n) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.86; own.block(x - 0.17, x + 0.17, Y.band - 0.95, Y.band - 0.3, 0, PROUD - 0.04, 'flru').block(x - 0.43, x + 0.43, Y.band - 0.3, Y.band, PROUD - 0.04, PROUD - 0.04, 'f'); }
    // The storey of the dials: a plate of stone between the piers, a round moulding on it.
    at.add('brick', piercedWall({ x0: -W, x1: W, y0: Y.dials, y1: Y.bells, openings: [], stains: soot(Y.table, 1.6) }), { ...wall, grime: 0.18 });
    if (!n) {
      const a = W - PIER - 0.02;
      stone.block(-a, a, DIAL.y - 2.9, DIAL.y + 2.9, 0, 0.09, 'flrtu');
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) light.block(x * 2.02 - 0.24, x * 2.02 + 0.24, DIAL.y + y * 2.3 - 0.24, DIAL.y + y * 2.3 + 0.24, 0.09, 0.18, 'flrtu');
      const circle = Array.from({ length: 36 }, (_, i) => { const t = -Math.PI / 2 + (i * Math.PI) / 18; return [Math.sin(t) * DIAL.radius, DIAL.y + Math.cos(t) * DIAL.radius]; });
      surround([[0, 0.02], [0, 0.26], [0.08, 0.3], [0.2, 0.24], [0.3, 0.09]], circle, { into: stone, closed: true, round: true, soft: 0.5 });
    }
    // A row of corbels carries the bell chamber.
    const block = modillion(0.42, 0.36, 0.26);
    if (n) for (let i = 0; i <= 11; i++) { const x = (i / 11 - 0.5) * (WIDE + 0.1); trim.block(x - 0.13, x + 0.13, Y.table, Y.table + 0.42, 0, 0.34, 'flru'); }
    else for (let i = 0; i <= 11; i++) at.add('limestone', block, { x: (i / 11 - 0.5) * (WIDE + 0.1), y: Y.table + 0.42, tint: STONE, grime: 0.24 });
    // The bell chamber: three arches a side, slats against the rain.
    const arches = [-1, 0, 1].map((i) => ({ x: i * 1.82, y: Y.bells + 0.35, w: 1.22, h: 3.15, rise: 0.61 }));
    at.add('brick', piercedWall({ x0: -W, x1: W, y0: Y.bells, y1: Y.eaves, openings: arches, reveal: 0.42 }), { ...wall, grime: 0.12 });
    for (const { x, y, w, h, rise } of arches) {
      const a = w / 2, spring = y + h - rise;
      dark.block(x - a, x + a, y, y + h, -0.5, -0.5, 'f');
      for (let i = 0; i < 8; i += n ? 2 : 1) { const y0 = y + 0.05 + i * 0.39; wood.quad([x - a, y0, -0.16], [x + a, y0, -0.16], [x + a, y0 + 0.3, -0.42], [x - a, y0 + 0.3, -0.42], [0, 0.66, 0.75], [0, 0], [w, 0], [w, 0.4], [0, 0.4]); }
      trim.block(x - a - 0.14, x + a + 0.14, y - 0.18, y, -0.2, 0.12, 'ftu');
      if (!n) surround([[0, 0], [0, 0.09], [0.2, 0.09], [0.2, 0]], arc(a, rise, archSteps(w, rise), { x, y: spring }), { into: trim, round: true });
      for (const s of [-1, 1]) trim.block(x + s * (a + 0.15) - 0.16, x + s * (a + 0.15) + 0.16, spring - 0.2, spring, -0.1, 0.12, 'flrtu');
    }
    const bracket = modillion(0.5, 0.5, 0.2);
    for (let i = 0; i <= 8; i++) {
      const x = (i / 8 - 0.5) * (WIDE - 0.1);
      if (n) trim.block(x - 0.1, x + 0.1, Y.eaves - 0.14, Y.eaves + 0.36, 0, 0.45, 'flru'); else at.add('limestone', bracket, { x, y: Y.eaves + 0.36, tint: STONE, grime: 0.2 });
    }
    at.add('brick', own.build(), { ...wall, grime: 0.1 });
    at.add('limestone', trim.build(), { tint: STONE, grime: 0.2 });
    at.add('limestone', wood.build(), { tint: SLAT, grime: 0.2 });
    at.add('limestone', dark.build(), { tint: DARK });
  });
  brick.block(-W, W, Y.dials, Y.eaves, -WIDE, 0, 'b');
  batch.add('brick', brick.build(), { ...wall, grime: 0.2 });

  const ring = (profile, y, out = 0) => sweep(profile, around(out), { into: stone, y, caps: false });
  ring([[0, 0], [0.1, 0.02], [0.1, 0.16], [0.26, 0.24], [0.3, 0.42], [0.3, 0.52], [0, 0.6]], Y.band, 0);
  ring([[0, 0], [0.36, 0.02], [0.36, 0.2], [0.46, 0.3], [0.56, 0.48], [0.56, 0.58], [0, 0.7]], Y.table + 0.42);
  ring([[0, 0], [0.05, 0], [0.05, 0.34], [0.5, 0.38], [0.5, 0.52], [0.62, 0.62], [0.72, 0.78], [0.72, 0.86], [0, 0.96]], Y.eaves);
  // A stone at each corner of the roof.
  for (const x of [-1, 1]) for (const z of [0, -WIDE]) {
    const cx = x * (W + 0.18), cz = z ? z : 0.18, y = Y.eaves + 0.84, a = 0.36, tip = [cx, y + 2.1, cz];
    stone.block(cx - a, cx + a, y, y + 0.95, cz - a, cz + a, 'flrb').block(cx - a - 0.07, cx + a + 0.07, y + 0.95, y + 1.08, cz - a - 0.07, cz + a + 0.07, 'flrbu');
    const foot = [[cx - a, y + 1.08, cz + a], [cx + a, y + 1.08, cz + a], [cx + a, y + 1.08, cz - a], [cx - a, y + 1.08, cz - a]];
    foot.forEach((p, i) => stone.quad(p, foot[(i + 1) % 4], tip, tip, [[0, 0.33, 0.94], [0.94, 0.33, 0], [0, 0.33, -0.94], [-0.94, 0.33, 0]][i], [0, 0], [0.7, 0], [0.35, 1], [0.35, 1]));
  }

  // The roof: copper, long green, with a kick at its foot.
  const slope = (half, y) => [[-half, y, -W + half], [half, y, -W + half], [half, y, -W - half], [-half, y, -W - half]], rings = [slope(W + 0.35, Y.foot), slope(W - 0.55, Y.bend), slope(0.12, Y.tip)];
  for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; seamed(copper, rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], { every: i === 2 ? 20 : 0.72, rib: 0.07 }); copper.bar(rings[k][i], rings[k + 1][i], 0.16, 0.16, [0, 1, 0]); }
  // A gable with a small window in the front slope, for whoever oils the vane.
  const g = { y: Y.bend + 0.5, z: -0.82 };
  light.block(-0.62, 0.62, g.y, g.y + 1.25, g.z - 1.2, g.z, 'flr').sheet([[-0.86, 1.2], [0.86, 1.2], [0, 2.1]], [0, g.y, g.z + 0.08], [1, 0, 0], [0, 1, 0]);
  night.block(-0.3, 0.3, g.y + 0.2, g.y + 1.15, g.z + 0.08, g.z + 0.08, 'f'); // so far out that the two never flicker into each other, seen from the square
  for (const s of [-1, 1]) copper.quad(...(s < 0 ? [[-0.95, g.y + 1.1, g.z - 1.6], [-0.95, g.y + 1.1, g.z + 0.14], [0, g.y + 2.2, g.z + 0.14], [0, g.y + 2.2, g.z - 1.6]] : [[0.95, g.y + 1.1, g.z + 0.14], [0.95, g.y + 1.1, g.z - 1.6], [0, g.y + 2.2, g.z - 1.6], [0, g.y + 2.2, g.z + 0.14]]), [s * 0.757, 0.653, 0], [0, 0], [1.7, 0], [1.7, 1.45], [0, 1.45]);

  batch.add('limestone', stone.build(), { tint: STONE, grime: 0.16 });
  batch.add('limestone', light.build(), { tint: LIGHT, grime: 0.1 });
  batch.add('limestone', night.build(), { tint: DARK });
  batch.add('copper_patina', copper.build(), { tint: PATINA, grime: 0.3 });
  // The vane is the pointer everybody follows here.
  const y = Y.tip, vane = new Sculpt(), arrow = [[0, 0], [0, 1.62], [1.16, 0.47], [0.68, 0.43], [0.94, -0.18], [0.62, -0.3], [0.37, 0.31]].map(([a, b]) => { const c = Math.SQRT1_2, q = b - 0.75; return [(a * c - q * c) * 0.95, (a * c + q * c) * 0.95]; });
  vane.sheet(arrow, [0.1, y + 1.7, -W + 0.03], [1, 0, 0], [0, 1, 0]).sheet(arrow.map(([a, b]) => [-a, b]), [0.1, y + 1.7, -W - 0.03], [-1, 0, 0], [0, 1, 0]);
  batch.add('limestone', vane.build(), { tint: GILT });
  batch.add('limestone', turned([[0.2, -0.3], [0.09, 0], [0.24, 0.16], [0.3, 0.36], [0.22, 0.56], [0.05, 0.66], [0.035, 2.6]], 8), { y, z: -W, tint: GILT });

  ctx.signs.add(batch, { width: 2 * DIAL.radius, height: 2 * DIAL.radius, y: DIAL.y, z: DIAL.out - 0.06, sharpness: 120 }, drawDial);
  batch.add('limestone', new Sculpt().slab(-1.7, 1.7, 14.95, 15.85, 0, 0.12, 0.05).build(), { tint: LIGHT, grime: 0.14 });
  inscribe(ctx, batch, { text: '1 JAN 1970', y: 15.4, z: 0.128, high: 0.6, wide: 3, ink: '#2e281e' });
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
/** Milk glass in an iron frame. The strokes are heavy: from the square a numeral is six pixels high. */
function drawDial(g, w, h) {
  const R = w / 2, disc = (r, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
  g.translate(R, h / 2);
  disc(R - 0.5, '#1b1815'); disc(R * 0.945, '#fbf4e0');
  g.strokeStyle = 'rgba(60,50,34,.22)'; g.lineWidth = 1.4; // the joints of the glass
  for (let i = 0; i < 12; i++) { const t = ((i + 0.5) * Math.PI) / 6; g.beginPath(); g.moveTo(Math.sin(t) * R * 0.5, Math.cos(t) * R * 0.5); g.lineTo(Math.sin(t) * R * 0.94, Math.cos(t) * R * 0.94); g.stroke(); }
  g.strokeStyle = g.fillStyle = '#100e0c';
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * 0.5, 0, 7); g.stroke();
  for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); g.fillRect(i % 5 ? -1.4 : -4.2, -R * 0.95, i % 5 ? 2.8 : 8.4, R * (i % 5 ? 0.055 : 0.085)); g.restore(); }
  g.font = `bold ${R * 0.31}px "Times New Roman", serif`;
  ROMAN.forEach((text, i) => { g.save(); g.rotate((i * Math.PI) / 6); g.translate(0, -R * 0.69); g.scale(Math.min(0.95, (R * 0.4) / g.measureText(text).width), 1.12); g.lineWidth = 3.4; g.strokeText(text, 0, 0); g.fillText(text, 0, 0); g.restore(); });
}

// ---- the hands ----
const UNMOVED = new Matrix4(), TURN = 2 * Math.PI, JUMP = 0.55; // seconds the long hand takes from one minute to the next
/** Where the hands stand at this moment on the visitor's own clock: radians from XII, the way they turn. The long one waits for the full minute and
 *  then jumps, a little too far and back, as the hands of clocks do that get the time over a wire. */
export function handsAt(date) {
  const minutes = date.getHours() * 60 + date.getMinutes(), since = (date.getSeconds() + date.getMilliseconds() / 1000) / JUMP;
  const late = since < 1 ? (1 - since) ** 2 * Math.cos(since * 7.5) : 0;
  return { hour: ((minutes % 720) / 720) * TURN, minute: ((minutes % 60) / 60) * TURN - (late * TURN) / 60 };
}

/** A hand that points up: a tapering blade with a ring in it, and a tail that keeps it in balance. */
function blade(long, wide, z) {
  const m = new Sculpt(), t = 0.05, up = [[-wide * 0.5, 0], [wide * 0.5, 0], [wide * 0.62, long * 0.52], [wide * 1.15, long * 0.66], [wide * 0.5, long * 0.8], [0, long], [-wide * 0.5, long * 0.8], [-wide * 1.15, long * 0.66], [-wide * 0.62, long * 0.52]];
  const tail = [[-wide * 0.5, 0], [-wide * 0.95, -long * 0.24], [0, -long * 0.29], [wide * 0.95, -long * 0.24], [wide * 0.5, 0]];
  for (const shape of [up, tail]) m.sheet(shape, [0, 0, z + t], [1, 0, 0], [0, 1, 0]);
  return m.build();
}

/** Both hands and their shadows on the glass in one mesh. They are few points, so they are simply turned here.
 *  @returns {{mesh:Mesh, set(date:Date):void}} */
export function createHands(materials) {
  const INK = linear('#14120f'), SHADE = linear('#8d8472'), flat = (hand, z, tint) => ({ geometry: hand === 'hour' ? blade(1.28, 0.2, z) : blade(1.98, 0.13, z), tint, hand });
  const Z = 0.03, parts = [flat('hour', Z, SHADE), flat('minute', Z + 0.006, SHADE), flat('hour', 0.1, INK), flat('minute', 0.17, INK), { geometry: turned([[0.2, 0], [0.2, 0.26], [0.12, 0.3], [0.0001, 0.3]], 12).rotateX(Math.PI / 2), tint: INK, hand: null }];
  const geometry = mergeParts(parts.map(({ geometry: g, tint }) => ({ geometry: g, matrix: UNMOVED, tint, grime: 0.05 })));
  const rest = geometry.attributes.position.array.slice(), at = geometry.attributes.position = new BufferAttribute(rest.slice(), 3), spans = [];
  let from = 0;
  parts.forEach(({ geometry: g, hand }, i) => { const to = from + g.attributes.position.count; if (hand) spans.push({ from, to, hand, fall: i < 2 ? (i ? 0.13 : 0.08) : 0 }); from = to; });
  const mesh = new Mesh(geometry, materials.get('metal_painted'));
  mesh.name = 'clock-hands';
  mesh.castShadow = false;
  mesh.userData.bake = false;
  let shown = null;
  return {
    mesh,
    set(date) {
      const now = handsAt(date);
      if (shown && Math.abs(now.minute - shown.minute) < 1e-4 && now.hour === shown.hour) return;
      shown = now;
      for (const { from: a, to: b, hand, fall } of spans) {
        const c = Math.cos(now[hand]), s = Math.sin(now[hand]);
        // The sun stands behind the left shoulder of whoever looks at the dial: shadows fall to the right and a little farther down.
        for (let i = a; i < b; i++) { const x = rest[i * 3], y = rest[i * 3 + 1]; at.setXY(i, x * c + y * s + fall, y * c - x * s - fall * 1.19); }
      }
      at.needsUpdate = true;
    },
  };
}
