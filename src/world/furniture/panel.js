// The poster case that carries a post: a slim lit case on a cast foot, and on The Timeline what was in fashion in the year it stands in
// (cases.js). The pane is exactly flat, nothing stands in front of it.
import { BufferAttribute } from 'three/webgpu';
import { Mesher, turned } from '../../geometry/shapes.js';
import { placement } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { ARMS, yearAt } from '../plan.js';
import { Prefab, remember, stamp } from './prefab.js';
import { arc, bead, curve, roundedRect, sheet, shutLine, slab, spread, unit } from './sheet.js';
import { CREAM, line } from './lettering.js';
import { sheetUv } from './caseposters.js';
import { drawMap, drawNotice, onMap } from './citymap.js';
import { steelCase, timberCase } from './cases.js';

const PANE = { width: 1.18, height: 2.1 };
const LIGHT = 0.026; // lit margin between the pane and its frame
const OPEN = { w: PANE.width + 2 * LIGHT, h: PANE.height + 2 * LIGHT };
const CASE = { w: 1.37, d: 0.15, low: 0.388, high: 2.87, rise: 0.055 };
const MIDDLE = 0.5 + PANE.height / 2; // height of the middle of the pane
const RECESS = 0.064; // how far the glass lies in front of the middle of the case
const BODY = linear('#22302b'), BRASS = [1.25, 0.86, 0.42], LAMP = [1.75, 1.42, 0.98];

const rect = (w, h, y = 0) => [[-w / 2, y - h / 2], [w / 2, y - h / 2], [w / 2, y + h / 2], [-w / 2, y + h / 2]];

function outline(grow = 0) {
  const x = CASE.w / 2 + grow, r = 0.075, low = CASE.low - grow, high = CASE.high + grow;
  const crown = spread(x - r, -(x - r), 10).slice(1, -1).map((u) => [u, high + CASE.rise * (1 - (u / (x - r)) ** 2)]);
  return [
    ...arc(x - 0.03, low + 0.03, 0.03, -Math.PI / 2, 0, 2), ...arc(x - r, high - r, r, 0, Math.PI / 2, 5), ...crown,
    ...arc(-(x - r), high - r, r, Math.PI / 2, Math.PI, 5), ...arc(-(x - 0.03), low + 0.03, 0.03, Math.PI, 1.5 * Math.PI, 2),
  ];
}
const outward = (path) => path.map((p, i) => {
  const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]; return unit([b[1] - a[1], a[0] - b[0], 0]);
});

/** The lit margin, brightest right beside the poster. */
function litMargin() {
  const m = new Mesher(), dim = [];
  const inner = rect(PANE.width, PANE.height), outer = rect(OPEN.w, OPEN.h);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    m.quad([...outer[i], 0], [...outer[j], 0], [...inner[j], 0], [...inner[i], 0], [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1]);
    dim.push(1, 1, 1, 0.42, 1, 1, 1, 0.42, 1, 1, 1, 0, 1, 1, 1, 0);
  }
  const g = m.build();
  g.setAttribute('color', new BufferAttribute(new Float32Array(dim), 4));
  return g;
}

function foot() {
  const halfWidth = curve([[0.03, 0.43], [0.07, 0.4], [0.16, 0.335], [0.3, 0.305], [0.44, 0.3]]);
  const halfDepth = curve([[0.03, 0.2], [0.07, 0.165], [0.16, 0.095], [0.3, 0.064], [0.44, 0.06]]);
  const q = 0.42, bow = (c) => Math.sign(c) * Math.abs(c) ** q;
  return sheet((t, y) => [bow(Math.cos(t)) * halfWidth(y), y, -bow(Math.sin(t)) * halfDepth(y)], spread(0, Math.PI * 2, 28),
    [0.03, 0.05, 0.08, 0.13, 0.21, 0.32, 0.41], { flip: true });
}

function build(b) {
  b.add('metal_painted', slab(outline(), { holes: [rect(OPEN.w, OPEN.h, MIDDLE)], depth: CASE.d, bevel: 0.011 }), { tint: BODY });
  // A pillowed crown sheds the rain; a thin gap shows where the front opens.
  const over = outline().slice(3, 24).map(([x, y]) => [x, y - 0.002, 0]);
  b.add('metal_painted', bead(over, outward(over), CASE.d - 0.02, 0.016, { steps: 4 }), { tint: BODY });
  const round = outline().map(([x, y]) => [x, y, 0.03]);
  b.add('seam', shutLine(round, outward(round), 0.004));
  // A brass line follows the opening on both faces.
  const frame = rect(OPEN.w + 0.016, OPEN.h + 0.016, MIDDLE);
  const loop = frame.flatMap(([x, y], i) => {
    const [a, c] = frame[(i + 1) % 4];
    return [[x, y, 0], [x + (a - x) * 0.004, y + (c - y) * 0.004, 0], [x + (a - x) * 0.996, y + (c - y) * 0.996, 0]];
  });
  for (const ry of [0, Math.PI]) b.at({ ry }).add('chrome', bead(loop, loop.map(() => [0, 0, 1]), 0.012, 0.004, { closed: true }),
    { z: CASE.d / 2, tint: BRASS, grime: 0.25 });
  // Dark inside, so no daylight falls through the case.
  b.add('metal_painted', slab(rect(OPEN.w, OPEN.h, MIDDLE), { depth: 0.1 }), { tint: linear('#11110f') });

  b.add('metal_painted', foot(), { tint: BODY, grime: 0.12 });
  b.add('metal_painted', slab(roundedRect(0.98, 0.5, 0.05, 3), { depth: 0.03, bevel: 0.006, back: false }),
    { y: 0.015, rx: -Math.PI / 2, tint: BODY, grime: 0.45 });
  const bolt = turned([[0.016, 0], [0.016, 0.009], [0, 0.0095]], 6);
  for (const x of [-0.42, 0.42]) for (const z of [-0.19, 0.19]) b.add('chrome', bolt, { x, y: 0.03, z, tint: [0.16, 0.15, 0.14], grime: 1 });
  // Service side: two hinges, a lock, slots that let the lamps breathe.
  for (const y of [0.9, 2.3]) b.add('metal_painted', turned([[0, -0.045], [0.011, -0.045], [0.011, 0.045], [0, 0.045]], 8),
    { x: -CASE.w / 2 - 0.004, y, z: 0.03, tint: BODY });
  b.add('chrome', turned([[0.011, 0], [0.011, 0.002], [0, 0.0024]], 10),
    { x: CASE.w / 2, y: 1.45, z: 0.045, rz: -Math.PI / 2, tint: [0.62, 0.45, 0.24], grime: 0.7 });
  for (let i = 0; i < 4; i++) b.add('rubber', slab(rect(0.07, 0.006), { depth: 0.002, back: false }),
    { x: CASE.w / 2, y: 0.52 + i * 0.016, z: -0.02, ry: Math.PI / 2, tint: linear('#0b0c0b') });
}

// While no post is shown the pane carries a printed sheet; without that recipe it is plain dark glass.
const PANES = ['case_poster', 'page_glass', 'window_glass'];

function posterPane(n) {
  const m = new Mesher(), uv = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => sheetUv(n, u, v));
  m.quad(...rect(PANE.width, PANE.height).map(([x, y]) => [x, y, 0]), [0, 0, 1], ...uv);
  return m.build();
}

const HOLE = rect(OPEN.w, OPEN.h, MIDDLE);
/** From which year on a kind of case was put up, the latest first. */
const FASHIONS = [[2019, 'steel', (b) => steelCase(b, CASE, HOLE)], [2011, 'cast', build], [0, 'timber', (b) => timberCase(b, CASE, HOLE)]];

export function buildPanel(b, item, ctx) {
  const number = Math.round((item.s ?? 0) / 8) * 2 + (item.side > 0 ? 1 : 0), sheetNumber = (number * 5 + (number >> 2)) % 6,
    known = ctx.materials.names();
  const year = item.arm === 'timeline' ? yearAt(item.s) : 2015, [, fashion, make] = FASHIONS.find(([from]) => year >= from);
  remember(ctx, `panel ${fashion}`, () => new Prefab(make)).place(b);
  b.add('panel_light', remember(ctx, 'panel margin', litMargin), { y: MIDDLE, z: RECESS, tint: LAMP });
  const pane = { matrix: placement({ y: MIDDLE, z: RECESS }), width: PANE.width, height: PANE.height };
  b.add(PANES.find((name) => known.includes(name)), remember(ctx, `panel pane ${sheetNumber}`, () => posterPane(sheetNumber)),
    { matrix: pane.matrix, tint: item.paper ? item.paper.toArray() : [1, 1, 1] });

  // Header strip and small print. The strip is free for a title: `header` says where it is.
  const street = ARMS[item.arm]?.name || 'X Square';
  const header = { matrix: placement({ y: 2.76, z: CASE.d / 2 + 0.001 }), width: 1.2, height: 0.12 };
  stamp(ctx, `panel header ${street} ${number}`, { width: header.width, height: header.height, sharpness: 330 }, (g, w, h) => {
    g.fillStyle = '#17211d'; g.beginPath(); g.roundRect(0, 0, w, h, 1.2); g.fill();
    line(g, street, 3, h / 2 + 0.2, 6.4, { colour: CREAM, align: 'left', spacing: 0.02 });
    line(g, `No. ${number}`, w - 3, h / 2 + 0.3, 4.6, { colour: '#c9a765', align: 'right', spacing: 0.04 });
  }).add(b, { matrix: header.matrix });
  stamp(ctx, 'panel small print', { width: 1.0, height: 0.04, sharpness: 420 }, (g, w, h) => {
    g.fillStyle = '#17211d';
    g.beginPath();
    g.roundRect(0, 0, w, h, 0.6);
    g.fill(); // on a strip of its own, so it fades with distance instead of breaking up
    line(g, 'Words belong to their authors. The city only pays for the light.', w / 2, h / 2 + 0.1, 2.3,
      { colour: '#a89f84', weight: '600', spacing: 0.06 });
  }).add(b, { y: 0.4255, z: CASE.d / 2 + 0.001 });

  // The back: a street map on every other case, a public notice on the rest.
  const back = b.at({ ry: Math.PI }), isMap = number % 4 < 2;
  const poster = stamp(ctx, isMap ? 'city map' : 'public notice', { width: OPEN.w, height: OPEN.h, sharpness: isMap ? 620 : 420 },
    isMap ? drawMap : drawNotice);
  poster.add(back, { y: MIDDLE, z: RECESS - 0.01 });
  if (isMap) {
    const e = item.matrix.elements, [mx, my] = onMap(e[12], e[14], poster.width * 100);
    back.add('metal_painted', turned([[0.013, 0], [0.012, 0.0015], [0, 0.002]], 14),
      { x: mx / 100 - poster.width / 2, y: MIDDLE + poster.height / 2 - my / 100, z: RECESS - 0.009, rx: Math.PI / 2, tint: linear('#c8261c') });
  }
  back.add('car_glass', remember(ctx, 'panel cover', () => { const m = new Mesher(); m.fan(rect(OPEN.w, OPEN.h)); return m.build(); }),
    { y: MIDDLE, z: RECESS, tint: [0.02, 0.025, 0.022], grime: 0.04 });

  return { page: { ...pane, header }, obstacle: { w: CASE.w, d: 0.42 } };
}
