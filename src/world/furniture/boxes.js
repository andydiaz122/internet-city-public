// Boxes that take things or give things: the mailbox (SMTP), the litter bin (/dev/null) and the newspaper boxes.
import { box, tube, turned } from '../../geometry/shapes.js';
import { linear, scaleTint } from '../../geometry/colour.js';
import { Prefab, remember, stamp } from './prefab.js';
import { arc, bead, curve, join, lerp, roundedRect, sheet, shutLine, slab, spread } from './sheet.js';
import { INK, enamel, fitted, line, paragraph, weathered } from './lettering.js';
import { coffeeCup, fallenLeaves, stickers } from './smallthings.js';

const flat = (outline, z = 0) => outline.map(([x, y]) => [x, y, z]);
const facingFront = (path) => path.map(() => [0, 0, 1]);
const BLACK = linear('#141413');

// ---- Mailbox -------------------------------------------------------------------------------------------------
const RED = '#6b1a15', POST_RED = linear(RED);
const MAIL = { w: 0.56, d: 0.5, foot: 0.2, shoulder: 0.98 };

function mailbox(b) {
  const r = MAIL.w / 2, shape = [[-r, MAIL.foot], [r, MAIL.foot], ...arc(0, MAIL.shoulder, r, 0, Math.PI, 18)];
  b.add('metal_painted', slab(shape, { depth: MAIL.d, bevel: 0.012 }), { tint: POST_RED });
  // Rolled seams where the round top meets front and back.
  for (const ry of [0, Math.PI]) b.at({ ry }).add('metal_painted',
    bead(flat(shape.slice(1), MAIL.d / 2 - 0.006), facingFront(shape.slice(1)), 0.022, 0.012), { tint: POST_RED });
  // Feet: four cast legs with pads, bolted down.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.add('metal_painted', box(0.055, MAIL.foot + 0.03, 0.055, { base: true, bevel: 0.008 }),
      { x: x * (r - 0.035), z: z * (MAIL.d / 2 - 0.035), tint: POST_RED, grime: 0.35 });
    b.add('metal_painted', box(0.1, 0.014, 0.1, { base: true, bevel: 0.004 }),
      { x: x * (r - 0.03), z: z * (MAIL.d / 2 - 0.03), tint: scaleTint(POST_RED, 0.6), grime: 0.7 });
  }
  // The drawer: a hood, a drop door that stands out from the front, a bar to pull.
  const front = MAIL.d / 2;
  b.add('rubber', slab(roundedRect(0.4, 0.17, 0.02, 3), { depth: 0.004, back: false }), { y: 1.045, z: front + 0.003, tint: BLACK });
  const door = sheet((x, y) => [x, y, front + 0.012 + 0.036 * Math.sin(((y - 0.965) / 0.16) * Math.PI * 0.62)], [-0.19, 0.19],
    spread(0.965, 1.125, 5));
  b.add('metal_painted', door, { tint: POST_RED });
  for (const s of [-1, 1]) b.add('metal_painted', slab([[0, 0.965], [0.012, 0.965], [0.047, 1.06], [0.045, 1.125], [0, 1.125]], { depth: 0.006 }),
    { x: s * 0.19, z: front, ry: -Math.PI / 2, tint: POST_RED });
  b.add('metal_painted', bead([[-0.215, 1.142, front], [0.215, 1.142, front]], facingFront([0, 1]), 0.024, 0.034), { tint: POST_RED });
  b.add('chrome', tube([[-0.12, 1.02, front + 0.03], [-0.115, 1.02, front + 0.068], [0.115, 1.02, front + 0.068], [0.12, 1.02, front + 0.03]], 0.0065,
    { sides: 6 }), { tint: [0.8, 0.76, 0.7], grime: 0.45 });
  // The postman's door below, with its hinge and lock.
  const gap = roundedRect(0.45, 0.52, 0.02, 3, 0, 0.55);
  b.add('seam', shutLine(flat(gap, front), facingFront(gap), 0.005, { closed: true }));
  for (const y of [0.38, 0.72]) b.add('metal_painted', turned([[0, -0.035], [0.01, -0.035], [0.01, 0.035], [0, 0.035]], 7),
    { x: -0.232, y, z: front + 0.004, tint: POST_RED });
  b.add('chrome', turned([[0.016, 0], [0.016, 0.005], [0.01, 0.008], [0, 0.008]], 10),
    { x: 0.19, y: 0.6, z: front, rx: Math.PI / 2, tint: [1, 0.72, 0.36], grime: 0.5 });
}

export function buildMailbox(b, item, ctx, rng) {
  remember(ctx, 'mailbox', () => new Prefab(mailbox)).place(b);
  const z = MAIL.d / 2 + 0.002;
  stamp(ctx, 'smtp', { width: 0.42, height: 0.12, sharpness: 420 },
    (g, w, h) => { fitted(g, 'SMTP', w / 2, h / 2 + 0.3, w - 1.6, h, { colour: '#efe2c2', weight: '700', spacing: 0.08, rim: RED }); }).add(b,
    { y: 0.875, z: z - 0.001 });
  stamp(ctx, 'smtp side', { width: 0.4, height: 0.16, sharpness: 300 }, (g, w, h) => {
    line(g, 'SMTP', w / 2, 5, 8.6, { colour: '#efe2c2', weight: '700', spacing: 0.08, rim: RED });
    line(g, 'Simple Mail, carried on foot', w / 2, 12.4, 2.7, { colour: '#e5d3ab', weight: '600', rim: RED });
  });
  for (const s of [-1, 1]) stamp(ctx, 'smtp side', {}, null).add(b, { x: s * (MAIL.w / 2 + 0.001), y: 0.72, ry: (s * Math.PI) / 2 });
  stamp(ctx, 'collections', { width: 0.21, height: 0.27, sharpness: 760 }, (g, w, h) => {
    enamel(g, w, h, { field: '#efe8d6', edge: '#2a2622', radius: 0.9, border: 0.16, gap: 0.6 });
    line(g, 'Times of collection', w / 2, 3, 1.75, { weight: '700' });
    g.fillStyle = INK; g.fillRect(2, 4.6, w - 4, 0.12);
    [['Port', 'Hour'], ['25', '09.00'], ['465', '13.30'], ['587', '17.45'], ['Bulk', 'never'],
      ['Reply all', 'please do not']].forEach(([a, c], i) => {
      line(g, a, 2.4, 6.6 + i * 2.35, i ? 1.6 : 1.3, { align: 'left', weight: i ? '' : '600' });
      line(g, c, w - 2.4, 6.6 + i * 2.35, i ? 1.6 : 1.3, { align: 'right', weight: i ? '600' : '600' });
    });
    g.fillRect(2, 20.6, w - 4, 0.12);
    paragraph(g, 'Undeliverable letters come back with a long explanation.', 2.2, 22.4, w - 4.4, 1.3);
  }).add(b, { x: -0.03, y: 0.55, z: z + 0.001 });
  stickers(b, ctx, rng, { low: 0.33, high: 0.4, width: 0.3, z, chance: 1 });
  fallenLeaves(b, rng, 5, (u, v) => ({ x: (u - 0.5) * 0.7, y: 0.006, z: (v - 0.4) * 0.8 }));
  return { obstacle: { w: 0.6, d: 0.58 } };
}

// ---- Litter bin ----------------------------------------------------------------------------------------------
const BIN_GREEN = linear('#22382f');
const bow = curve([[0.09, 0.225], [0.3, 0.232], [0.6, 0.262], [0.82, 0.305], [0.86, 0.318]]);

function bin(b) {
  const bars = 22, half = 0.0215;
  const bar = join([[sheet((u, y) => [u * half, y, bow(y)], [-1, 1], [0.09, 0.3, 0.52, 0.7, 0.86])],
    ...[-1, 1].map((s) => [sheet((u, y) => [s * half, y, bow(y) - (s > 0 ? u : 1 - u) * 0.007], [0, 1], [0.09, 0.3, 0.52, 0.7, 0.86])])]);
  for (let i = 0; i < bars; i++) b.add('metal_painted', bar, { ry: (i / bars) * Math.PI * 2, tint: BIN_GREEN });
  const ring = (y, r, h, t = 0.012) => turned([[r - t, y], [r, y], [r + 0.004, y + h / 2], [r, y + h], [r - t, y + h]], 26);
  b.add('metal_painted', ring(0.855, 0.325, 0.03, 0.03), { tint: BIN_GREEN });
  b.add('metal_painted', ring(0.42, 0.249, 0.024), { tint: BIN_GREEN });
  b.add('metal_painted', turned([[0.24, 0], [0.24, 0.02], [0.2, 0.05], [0.2, 0.075], [0.236, 0.085], [0.236, 0.105], [0, 0.105]], 22),
    { tint: BIN_GREEN, grime: 0.4 });
  b.add('rubber', turned([[0.21, 0.1], [0.215, 0.45], [0.27, 0.84]], 20), { tint: linear('#1b1c1a') });
  // The bag folded over the rim, and what is in it.
  const bag = (a, v) => {
    const crease = 0.007 * Math.sin(a * 7) + 0.004 * Math.sin(a * 13 + 1), r = lerp(0.302, 0.262, v) + crease * v;
    return [Math.sin(a) * r, lerp(0.888, 0.72, v ** 1.4) + crease * 0.6, Math.cos(a) * r];
  };
  b.add('rubber', sheet(bag, spread(0, Math.PI * 2, 30), [0, 0.12, 0.45, 1]), { tint: linear('#22241f') });
  b.add('rubber', turned([[0.27, 0.72], [0.12, 0.735], [0, 0.74]], 12), { tint: linear('#2a2823') });
  const crumpled = (a, v) => {
    const r = Math.sin(v) * (0.05 + 0.009 * Math.sin(a * 3 + v * 5));
    return [Math.sin(a) * r, 0.045 - Math.cos(v) * 0.045, Math.cos(a) * r];
  };
  const scrap = sheet(crumpled, spread(0, Math.PI * 2, 8), spread(0.25, Math.PI - 0.05, 4));
  const scraps = [[0.06, 0.05, 1, '#d9d2c0'], [-0.1, 0.02, 1.25, '#b9a98a'], [0.02, -0.12, 1.1, '#c9c4b6'], [-0.05, 0.13, 0.9, '#9a3f2c'],
    [0.14, -0.04, 1.1, '#cfc7b1']];
  for (const [x, z, s, t] of scraps) b.add('rubber', scrap, { x, y: 0.735, z, s, ry: x * 40, tint: linear(t) });
  // Hood on three legs.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3;
    b.add('metal_painted', tube([[Math.sin(a) * 0.305, 0.86, Math.cos(a) * 0.305], [Math.sin(a) * 0.31, 1.0, Math.cos(a) * 0.31],
      [Math.sin(a) * 0.29, 1.08, Math.cos(a) * 0.29]], 0.009, { sides: 6 }), { tint: BIN_GREEN });
  }
  b.add('metal_painted', turned([[0.29, 1.062], [0.335, 1.06], [0.342, 1.072], [0.33, 1.088], [0.25, 1.135], [0.14, 1.17], [0.05, 1.182], [0.03, 1.2],
    [0.034, 1.215], [0, 1.228]], 26), { tint: BIN_GREEN });
  b.add('rubber', turned([[0, 1.066], [0.3, 1.064]].reverse(), 20), { tint: BLACK });
}

export function buildBin(b, item, ctx, rng) {
  const c = b.at({ ry: rng.range(-0.12, 0.12) });
  remember(ctx, 'bin', () => new Prefab(bin)).place(c);
  const plate = stamp(ctx, 'dev null', { width: 0.3, height: 0.135, sharpness: 560 }, (g, w, h) => {
    enamel(g, w, h, { field: '#ece4cf', edge: '#23382f', radius: 1.6, border: 0.3, gap: 0.7 });
    fitted(g, '/dev/null', w / 2, 5.6, w - 5, 6, { font: 'Menlo, Monaco, monospace', weight: '700', colour: '#1c2b25' });
    fitted(g, 'What goes in does not come back', w / 2, 10.4, w - 5, 2, { weight: '600', colour: '#1c2b25' });
  });
  // One plate between each pair of legs, so that the name can be read from the road and from either way along the pavement.
  // It lies on the bars, which are straight between 0.52 and 0.7 and lean outward there.
  const laid = remember(ctx, 'bin plate', () => plate.laid((x, y) => {
    const h = 0.61 + y, r = lerp(bow(0.52), bow(0.7), (h - 0.52) / 0.18) + 0.0035; return [Math.sin(x / r) * r, h, Math.cos(x / r) * r];
  }));
  for (const turn of [0, 1, 2]) c.add(plate.material, laid, { ry: (turn * Math.PI * 2) / 3 });
  if (rng.chance(0.4)) {
    const a = rng.range(0, 6), r = rng.range(0.42, 0.55);
    coffeeCup(b, ctx, { x: Math.sin(a) * r, y: 0.036, z: Math.cos(a) * r, ry: a * 2, rz: 1.62 });
  }
  fallenLeaves(b, rng, 4, (u, v) => { const a = u * 6.28, r = 0.28 + v * 0.25; return { x: Math.sin(a) * r, y: 0.006, z: Math.cos(a) * r }; });
  return { obstacle: { w: 0.68, d: 0.68 } };
}

// ---- Newspaper boxes -----------------------------------------------------------------------------------------
const PAPERS = [
  { id: 'rss', colour: '#b35a1c', title: 'RSS', sub: 'Everything, in order, for free', ink: '#fbeed3', font: 'Rockwell, serif', head: 'Really Simple',
    lead: 'Old format still works', text: 'Readers who left in 2013 find everything where they put it.' },
  { id: 'digest', colour: '#2d4a3e', title: 'The Daily Digest', sub: 'Unsubscribing takes ten days', ink: '#f0e6cb',
    font: '"Hoefler Text", Didot, serif', head: 'The Daily Digest', lead: 'You missed nothing',
    text: 'Experts agree that yesterday can be skipped without harm.' },
  { id: 'patch', colour: '#c9b26a', title: 'Patch Notes', sub: 'Weekly', ink: '#2a241a', font: 'Futura, sans-serif', head: 'Patch Notes',
    lead: 'Minor fixes', text: 'The door now opens the way it should. Various other doors no longer do.' },
  { id: 'classified', colour: '#6f2b26', title: 'Classifieds', sub: 'Free, take one', ink: '#f3e8d0', font: '"American Typewriter", serif',
    head: 'Classifieds', lead: 'Domain, never used', text: 'Bought at two in the morning for a very good idea. One owner.' },
];

function newsbox(b) {
  const W = 0.44, side = [[-0.2, 0.36], [0.2, 0.36], [0.215, 0.4], [0.215, 0.79], [0.135, 1.14], [0.1, 1.17], [-0.2, 1.17]];
  const tilt = Math.atan2(0.08, 0.35);
  b.add('metal_painted', slab(side, { depth: W, bevel: 0.01 }), { ry: -Math.PI / 2, slot: 'body' });
  b.add('metal_painted', box(0.3, 0.34, 0.26, { base: true, bevel: 0.012 }), { y: 0.03, slot: 'body', grime: 0.35 });
  b.add('metal_painted', box(0.42, 0.034, 0.4, { base: true, bevel: 0.008 }), { slot: 'body', grime: 0.6 });
  // Door with window: frame, dark inside, glass, bar.
  const door = b.at({ y: 0.965, z: 0.177, rx: -tilt });
  const opening = roundedRect(0.33, 0.25, 0.015, 2);
  door.add('metal_painted', slab(roundedRect(0.4, 0.33, 0.02, 3), { holes: [opening], depth: 0.014, bevel: 0.003, back: false }),
    { z: 0.008, slot: 'body' });
  door.add('rubber', slab(opening, { depth: 0.002, back: false }), { z: 0.001, tint: linear('#16130f') });
  door.add('car_glass', slab(opening, { depth: 0.001, back: false }), { z: 0.012, tint: [0.03, 0.03, 0.03], grime: 0.1 });
  door.add('chrome', tube([[-0.13, -0.146, 0.012], [-0.125, -0.146, 0.04], [0.125, -0.146, 0.04], [0.13, -0.146, 0.012]], 0.007, { sides: 6 }),
    { tint: [0.85, 0.82, 0.76], grime: 0.5 });
  // Coin head, slot and return.
  b.add('metal_painted', box(0.17, 0.13, 0.2, { base: true, bevel: 0.012 }), { x: 0.115, y: 1.168, z: 0.0, slot: 'body' });
  b.add('chrome', box(0.07, 0.085, 0.004, { bevel: 0.0015 }), { x: 0.115, y: 1.235, z: 0.101, tint: [0.75, 0.72, 0.68], grime: 0.5 });
  b.add('rubber', box(0.003, 0.03, 0.003), { x: 0.115, y: 1.248, z: 0.103, tint: BLACK });
  b.add('rubber', box(0.03, 0.02, 0.003), { x: 0.115, y: 1.212, z: 0.103, tint: BLACK });
  const seam = roundedRect(0.35, 0.29, 0.015, 2, 0, 0.58);
  b.add('seam', shutLine(flat(seam, 0.215), facingFront(seam), 0.004, { closed: true }));
}

function frontPage(paper) {
  return (g, w, h) => {
    const rng = { v: 7, next() { this.v = (this.v * 16807) % 2147483647; return this.v / 2147483647; } };
    g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, w, h);
    fitted(g, paper.head, w / 2, 3.1, w - 3, 3.9, { font: paper.font, weight: '700' });
    g.fillStyle = INK; g.fillRect(1.2, 5.5, w - 2.4, 0.14); g.fillRect(1.2, 6.9, w - 2.4, 0.08);
    line(g, 'Late edition', 1.4, 6.2, 0.85, { align: 'left' }); line(g, 'Price: your attention', w - 1.4, 6.2, 0.85, { align: 'right' });
    fitted(g, paper.lead, w / 2, 9, w - 3.4, 2.7, { font: '"Times New Roman", serif', weight: '700' });
    g.fillStyle = '#8f8a7d';
    g.fillRect(1.4, 11, w * 0.46, 8.2);
    g.fillStyle = '#5d584d';
    g.beginPath();
    g.moveTo(1.4, 19.2);
    g.lineTo(6, 14);
    g.lineTo(9, 17);
    g.lineTo(12, 13);
    g.lineTo(1.4 + w * 0.46, 18);
    g.lineTo(1.4 + w * 0.46, 19.2);
    g.fill();
    paragraph(g, paper.text, w * 0.46 + 2.6, 11.8, w * 0.54 - 4, 1.22, { font: '"Times New Roman", serif' });
    g.fillStyle = 'rgba(30,26,20,.55)';
    for (const x of [1.4, w * 0.5 + 1]) for (let y = 20.6; y < h - 0.8; y += 0.78) g.fillRect(x, y,
      (w * 0.5 - 2.4) * (0.82 + 0.18 * rng.next()), 0.3);
    weathered(g, w, h, () => rng.next(), { strength: 0.5 });
  };
}

export function buildNewsbox(b, item, ctx, rng) {
  const prefab = remember(ctx, 'newsbox', () => new Prefab(newsbox));
  const others = PAPERS.slice(1).sort((p, q) => rng() - 0.5), row = [PAPERS[0], ...others].slice(0, rng.int(2, 3));
  if (rng.chance(0.5)) row.push(row.shift());
  const gap = 0.5, tilt = Math.atan2(0.08, 0.35);
  row.forEach((paper, i) => {
    const c = b.at({ x: (i - (row.length - 1) / 2) * gap + rng.range(-0.015, 0.015), z: rng.range(-0.05, 0.04), ry: rng.range(-0.09, 0.09),
      rz: rng.range(-0.012, 0.012) });
    prefab.place(c, {}, { body: linear(paper.colour) });
    const news = c.at({ y: 0.965, z: 0.177, rx: -tilt });
    stamp(ctx, `front page ${paper.id}`, { width: 0.3, height: 0.24, sharpness: 720 }, frontPage(paper)).add(news,
      { y: -0.004, z: 0.0035, rz: rng.range(-0.03, 0.03) });
    stamp(ctx, `newsbox ${paper.id}`, { width: 0.33, height: 0.22, sharpness: 520 }, (g, w, h) => {
      fitted(g, paper.title, w / 2, 8.4, w - 2.4, paper.title.length < 5 ? 11.5 : 7,
        { font: paper.font, weight: '700', colour: paper.ink, rim: paper.colour });
      line(g, paper.sub, w / 2, 17, 2.2, { colour: paper.ink, weight: '600', rim: paper.colour });
    }).add(c, { y: 0.585, z: 0.2165 });
    stamp(ctx, `newsbox side ${paper.id}`, { width: 0.32, height: 0.14, sharpness: 300 },
      (g, w, h) => fitted(g, paper.title, w / 2, h / 2, w - 1.6, h * 0.7, { font: paper.font, weight: '700', colour: paper.ink, rim: paper.colour }));
    for (const s of [-1, 1]) stamp(ctx, `newsbox side ${paper.id}`, {}, null).add(c, { x: s * 0.2212, y: 0.7, ry: (s * Math.PI) / 2 });
    if (rng.chance(0.6)) stickers(c, ctx, rng, { low: 0.42, high: 0.5, width: 0.22, z: 0.216, chance: 1 });
  });
  fallenLeaves(b, rng, 6, (u, v) => ({ x: (u - 0.5) * 1.6, y: 0.006, z: (v - 0.5) * 0.8 }));
  return { obstacle: { w: row.length * gap, d: 0.5 } };
}
