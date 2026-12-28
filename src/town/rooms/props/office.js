// The furniture of a room in which somebody has worked for six years.
import { BRASS, CHROME, LEAF, PAPER, bent, cushion, lathe, linear, once, post, scrawl, shade, slab, soft, textLines } from './parts.js';
import { tube } from '../../../geometry/shapes.js';
import { random } from '../../../geometry/random.js';

const OAK = shade('#d9cbb2', 1.9), TOP = 0.74;
const oak = (grime = 0.12, k = 1) => ({ tint: OAK.map((v) => Math.min(2, v * k)), grime });

/** An old writing desk: a board with a green inlay, two stacks of drawers, one of them not quite shut. The one who works here sits at −z. */
function writing_desk(kit, { w = 1.6, d = 0.8 }) {
  kit.add('wood_varnished', slab(w, 0.034, d, 0.007), { y: TOP - 0.018, ...oak(0.1) });
  kit.add('lino', slab(w - 0.16, 0.002, d - 0.16), { y: TOP, tint: linear('#3c4a3f'), grime: 0.1 });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.24), front = -d / 2 + 0.05;
    kit.add('wood_varnished', post(0.42, 0.62, d - 0.12, 0.004), { x, y: 0.085, ...oak(0.16, 0.9) });
    for (const lx of [-0.17, 0.17]) for (const lz of [-1, 1]) kit.add('wood_varnished', post(0.045, 0.09, 0.045, 0.004), { x: x + lx, z: lz * (d / 2 - 0.1), ...oak(0.3, 0.8) });
    let y = 0.1;
    [0.27, 0.16, 0.145].forEach((h, i) => { const out = s < 0 && i === 2 ? 0.055 : 0; kit.add('wood_varnished', slab(0.39, h - 0.012, 0.02, 0.004), { x, y: y + h / 2, z: front + 0.008 - out, ...oak(0.1, 1.05) }); if (out) kit.add('wood_varnished', slab(0.36, h - 0.05, 0.08), { x, y: y + h / 2 - 0.01, z: front + 0.03, ...oak(0.3, 0.7) }); kit.add('polish', bent('drawer pull', [[-0.05, 0, 0], [-0.05, -0.006, -0.022], [0.05, -0.006, -0.022], [0.05, 0, 0]], 0.0045, { corner: 0.012 }), { x, y: y + h / 2 + 0.01, z: front - 0.002 - out, tint: BRASS, grime: 0.45 }); y += h; });
  }
  kit.add('wood_varnished', slab(w - 0.84, 0.4, 0.018), { y: 0.5, z: d / 2 - 0.12, ...oak(0.14, 0.95) });
  kit.add('wood_varnished', slab(w - 0.84, 0.075, d - 0.2, 0.003), { y: TOP - 0.075, z: -0.02, ...oak(0.14, 0.95) });
}

/** A lamp on an arm with two joints, its shade a bell. bright: how strongly */
function arm_lamp(kit, { bright = 1, tint = '#5a1f1c', colour = '#ffb765', strength = 1.5 }) {
  const paint = { tint: linear(tint), grime: 0.1 };
  kit.add('glaze', lathe('lamp foot', [[0.0001, 0], [0.085, 0], [0.088, 0.008], [0.08, 0.02], [0.03, 0.028], [0.014, 0.04], [0.014, 0.06], [0.0001, 0.06]], 28), paint);
  kit.add('polish', once('lamp arm', [], () => tube([[0, 0.05, 0], [0.02, 0.3, -0.06], [0.02, 0.305, -0.055]], 0.006, { sides: 8 })), { tint: CHROME, grime: 0.2 });
  kit.add('polish', once('lamp arm up', [], () => tube([[0.02, 0.3, -0.06], [0.02, 0.46, 0.14]], 0.006, { sides: 8 })), { tint: CHROME, grime: 0.2 });
  for (const p of [[0.02, 0.3, -0.06], [0.02, 0.46, 0.14]]) kit.add('glaze', lathe('joint', [[0.0001, -0.012], [0.013, -0.012], [0.013, 0.012], [0.0001, 0.012]], 12), { x: p[0], y: p[1], z: p[2], rz: Math.PI / 2, ...paint });
  const head = kit.at({ x: 0.02, y: 0.455, z: 0.15, rx: -0.32 });
  const bell = [[0.018, 0.075], [0.026, 0.06], [0.034, 0.035], [0.055, 0.0], [0.074, -0.035], [0.078, -0.05]];
  head.add('glaze', lathe('bell', [...bell].reverse(), 28), { ...paint, clear: true });
  head.add('glow', lathe('bell inside', bell.map(([r, y]) => [r - 0.0025, y - 0.002]), 28), { tint: linear('#ffd9a6'), grime: Math.sqrt((bright * 1.1) / 14) });
  head.add('glow', lathe('bulb', [[0.0001, -0.045], [0.016, -0.038], [0.024, -0.02], [0.018, 0.004], [0.012, 0.02]], 14), { tint: linear('#ffe0b0'), grime: Math.sqrt((bright * 9) / 14) });
  if (bright) head.shine({ at: [0, -0.052, 0], colour: linear(colour), strength: strength * bright, size: 0.06, inner: 0.72, outer: 0.3, leak: 0.03 });
}

/** An upright shelf with folders of six years, a few books, and things that ended up there. o.years: the labels */
function binder_shelf(kit, { w = 1.0, h = 1.98, d = 0.33, rows = 5, years = [2021, 2022, 2023, 2024, 2025, 2026] }) {
  const r = random('binders'), look = { tint: linear('#d9d2c2'), grime: 0.2 };
  for (const s of [-1, 1]) kit.add('wood_painted', post(0.022, h, d, 0.002), { x: s * (w / 2 - 0.011), z: d / 2, ...look });
  kit.add('wood_painted', post(w - 0.04, h, 0.008), { z: 0.004, ...look, grime: 0.3 });
  const step = (h - 0.1) / rows;
  for (let i = 0; i <= rows; i++) kit.add('wood_painted', slab(w - 0.044, 0.022, d - 0.01, 0.002), { y: 0.07 + i * step - (i === rows ? 0.012 : 0), z: d / 2, ...look, rx: 0 });
  kit.add('wood_painted', post(w - 0.044, 0.06, 0.015), { z: d - 0.03, ...look, grime: 0.4 });
  const colours = ['#23272b', '#23272b', '#3b4a63', '#23272b', '#7a2f2a', '#3b4a63', '#4c5a48'];
  for (let row = 1; row < rows; row++) {
    const base = 0.081 + row * step; let x = -w / 2 + 0.035, n = 0;
    const end = w / 2 - 0.03 - (row === 2 ? 0.26 : row === 4 ? 0.12 : r.range(0, 0.16));
    while (x + 0.075 < end) {
      const thick = r.pick([0.05, 0.075, 0.075, 0.075]), tint = linear(r.pick(colours)), lean = x + 0.16 > end ? -0.1 : r.range(-0.004, 0.004), deep = r.range(-0.012, 0.01), label = `${years[Math.min(years.length - 1, Math.floor((4 - row) * 1.55 + n / 4))]}`;
      const at = kit.at({ x: x + thick / 2, y: base, z: 0.165 + deep, rz: lean });
      at.add('fabric', post(thick - 0.003, 0.318, 0.285, 0.004), { tint, grime: 0.16 });
      at.add('polish', once('ring', [], () => tube(Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 6.2832) * 0.0105, Math.sin((i / 12) * 6.2832) * 0.0105, 0]), 0.0022, { sides: 5, closed: true })), { y: 0.05, z: 0.1435, tint: CHROME, grime: 0.2 });
      const name = r.pick(['Offers', 'Payroll', 'Applications', 'Leave', 'Contracts', 'Training', 'A – K', 'L – Z', 'Minutes', 'Insurance']);
      at.print({ width: Math.min(0.045, thick - 0.012), height: 0.15, y: 0.2, z: 0.1432, sharpness: 760, tint: linear(r.chance(0.3) ? '#d8cfae' : '#f2efe6') }, (g, W, H) => {
        g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, W, H); g.strokeStyle = '#9a9a94'; g.lineWidth = 0.05; g.strokeRect(0.2, 0.2, W - 0.4, H - 0.4); g.fillStyle = '#22242a'; g.save(); g.translate(W / 2, H * 0.6); g.rotate(-Math.PI / 2); g.font = '500 1.75px "Helvetica Neue", Arial, sans-serif'; g.fillText(name, 0, 0, H * 0.7); g.restore(); g.font = '700 1.45px "Helvetica Neue", Arial, sans-serif'; g.fillText(label, W / 2, 1.5, W * 0.92);
      });
      x += thick + r.range(0, 0.003); n++;
    }
  }
  // The lowest row: a box of loose things; and a pot that was a present, a cup from a sports day, a stack that lies.
  kit.add('fabric', post(0.42, 0.2, 0.28, 0.006), { x: -0.2, y: 0.082, z: 0.17, tint: linear('#8d7a5a'), grime: 0.3 });
  kit.add('fabric', slab(0.43, 0.035, 0.29, 0.004), { x: -0.2, y: 0.275, z: 0.17, tint: linear('#7d6b4e'), grime: 0.3 });
  for (let i = 0; i < 5; i++) kit.add('wood_painted', slab(0.215, 0.022 + (i % 3) * 0.007, 0.3, 0.002), { x: 0.24 + r.range(-0.01, 0.01), y: 0.1 + i * 0.031, z: 0.17, ry: r.range(-0.06, 0.06), tint: linear(['#b9a06a', '#e9e4d6', '#7c8e98', '#e9e4d6', '#a4553f'][i]), grime: 0.14 });
  const row2 = 0.081 + 2 * step, x2 = w / 2 - 0.15;
  kit.add('glaze', lathe('cup prize', [[0.0001, 0], [0.034, 0], [0.036, 0.012], [0.01, 0.026], [0.009, 0.06], [0.03, 0.08], [0.045, 0.12], [0.049, 0.16], [0.045, 0.16], [0.03, 0.09], [0.0001, 0.082]], 20), { x: x2, y: row2, z: 0.2, tint: linear('#c4a45c'), grime: 0.3 });
  const row4 = 0.081 + 4 * step;
  kit.add('glaze', lathe('small pot', [[0.0001, 0], [0.036, 0], [0.048, 0.075], [0.05, 0.08], [0.044, 0.08], [0.0001, 0.07]], 18), { x: w / 2 - 0.09, y: row4, z: 0.2, tint: linear('#b56a48'), grime: 0.5 });
  for (let i = 0; i < 9; i++) kit.add('glaze', once('succulent', [], () => soft(0.02, 0.075, 0.014, { round: 0.006 })), { x: w / 2 - 0.09, y: row4 + 0.08, z: 0.2, ry: i * 2.4, rx: 0.28 + (i % 3) * 0.22, tint: LEAF.map((v) => v * (0.8 + (i % 3) * 0.2)), grime: 0.35 });
}

/** A steel cabinet with four drawers, the second not shut because of what is in it. */
function filing_cabinet(kit, { h = 1.32, tint = '#8f9891' }) {
  const w = 0.47, d = 0.6, paint = { tint: linear(tint), grime: 0.2 }, each = (h - 0.06) / 4;
  kit.add('metal_painted', post(w, h, d - 0.02, 0.004), { z: -0.01, ...paint });
  for (let i = 0; i < 4; i++) {
    const y = 0.045 + each * (i + 0.5), out = i === 2 ? 0.11 : 0;
    kit.add('metal_painted', slab(w - 0.024, each - 0.016, 0.018, 0.004), { y, z: d / 2 - 0.012 + out, ...paint, grime: 0.16 });
    if (out) { kit.add('metal_painted', slab(w - 0.06, each - 0.08, out + 0.02), { y: y - 0.03, z: d / 2 - 0.02 + out / 2, ...paint, grime: 0.4 }); for (let k = 0; k < 5; k++) kit.add('wood_painted', slab(w - 0.09, 0.22, 0.004), { y: y + 0.035 + (k % 2) * 0.012, z: d / 2 - 0.005 + k * 0.018, rx: 0.05, tint: linear(k % 2 ? '#c8a867' : '#d8bc82'), grime: 0.1 }); }
    kit.add('polish', bent('cabinet pull', [[-0.05, 0, 0], [-0.05, 0, 0.026], [0.05, 0, 0.026], [0.05, 0, 0]], 0.0055, { corner: 0.012 }), { y: y + 0.045, z: d / 2 + out - 0.002, tint: CHROME, grime: 0.35 });
    kit.print({ width: 0.075, height: 0.034, y: y - 0.005, z: d / 2 + out - 0.0018, sharpness: 700 }, (g, W, H) => { g.fillStyle = '#efe9d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a2a2a'; g.font = '500 1.5px "American Typewriter", "Courier New", monospace'; g.fillText(['A – F', 'G – M', 'N – S', 'T – Z'][3 - i], W / 2, H / 2 + 0.1); });
  }
}

/** Cork on which three years of notes hang over one another. */
function pinboard(kit, { w = 1.1, h = 0.75, seed = 'pins' }) {
  const r = random(seed);
  kit.add('fabric', slab(w, h, 0.012), { z: 0.008, tint: linear('#b58a57'), grime: 0.12 });
  for (const [x, y, a, b] of [[0, h / 2, w + 0.03, 0.022], [0, -h / 2, w + 0.03, 0.022], [-w / 2, 0, 0.022, h], [w / 2, 0, 0.022, h]]) kit.add('wood_varnished', slab(a, b, 0.022, 0.004), { x, y, z: 0.011, ...oak(0.12) });
  const pin = (x, y, z, colour) => kit.add('glaze', lathe('pin', [[0.0001, 0], [0.004, 0], [0.0035, 0.005], [0.0055, 0.009], [0.004, 0.0125], [0.0001, 0.013]], 10), { x, y, z, rx: Math.PI / 2, tint: linear(colour), grime: 0.1 });
  const paper = (x, y, a, b, lean, draw, tint) => { const z = 0.0155 + r() * 0.004; kit.print({ width: a, height: b, x, y, z, rz: lean, rx: -0.015, sharpness: 620, tint }, draw); pin(x + r.range(-0.01, 0.01), y + b / 2 - 0.012, z, r.pick(['#c33a2c', '#2f5fa8', '#d8a52c', '#e8e6dc', '#3b7a4a'])); };
  const plain = (heading, colour = '#fbfaf4') => (g, W, H) => { g.fillStyle = colour; g.fillRect(0, 0, W, H); g.fillStyle = '#222'; g.font = `600 ${Math.min(1.5, W * 0.09)}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'left'; g.fillText(heading, W * 0.09, H * 0.1, W * 0.8); textLines(g, r, W * 0.09, H * 0.2, W * 0.8, Math.floor((H * 0.68) / 0.62), { step: 0.62, height: 0.2 }); };
  paper(-0.38, 0.08, 0.21, 0.297, 0.02, plain('Fire drill: who counts whom'));
  paper(-0.16, 0.13, 0.21, 0.297, -0.03, (g, W, H) => { // the year on one page
    g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, W, H); g.fillStyle = '#b3382b'; g.fillRect(0, 0, W, 3); g.fillStyle = '#fff'; g.font = '700 1.7px "Helvetica Neue", Arial, sans-serif'; g.fillText('2026', W / 2, 1.55);
    for (let m = 0; m < 12; m++) for (let day = 0; day < 30; day++) { const x = 1.2 + (m % 4) * 5 + (day % 7) * 0.6, y = 4.6 + Math.floor(m / 4) * 8.2 + Math.floor(day / 7) * 1.05; g.fillStyle = day % 7 > 4 ? '#c9b7b2' : '#8b8b8b'; g.fillRect(x, y, 0.36, 0.5); if (r.chance(0.05)) { g.strokeStyle = '#2b4a9a'; g.lineWidth = 0.12; g.beginPath(); g.arc(x + 0.18, y + 0.25, 0.52, 0, 7); g.stroke(); } }
  });
  paper(0.12, 0.2, 0.15, 0.1, 0.05, (g, W, H) => { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#7fb0cf'); s.addColorStop(0.55, '#e6dcc0'); s.addColorStop(0.56, '#3d7f9a'); s.addColorStop(1, '#1f5b74'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = s; g.fillRect(0.4, 0.4, W - 0.8, H - 0.8); g.fillStyle = '#c9b48a'; g.beginPath(); g.moveTo(9, 5.4); g.quadraticCurveTo(12, 3, 14.6, 5.2); g.lineTo(14.6, 5.8); g.closePath(); g.fill(); });
  paper(0.33, 0.12, 0.21, 0.297, 0.015, plain('Canteen', '#eef3e6'));
  paper(0.1, -0.06, 0.148, 0.21, -0.05, plain('To whom it may concern', '#f7f1d8'));
  for (const [x, y, c] of [[-0.45, -0.24, '#f2d94e'], [-0.34, -0.26, '#f2d94e'], [0.45, -0.22, '#f0a9b8'], [0.27, -0.27, '#a9d4e8'], [-0.02, -0.27, '#f2d94e']]) paper(x, y, 0.076, 0.076, r.range(-0.12, 0.12), (g, W, H) => { g.fillStyle = c; g.fillRect(0, 0, W, H); for (let i = 0; i < 3; i++) scrawl(g, r, 0.8, 2.4 + i * 1.6, W - 2, { size: 0.62, width: 0.09, colour: '#2a2f45' }); });
}

/** Turns the hand of a clock: 1 is once round. */
function turnHand(group, turns) { const a = -turns * Math.PI; group.quaternion.set(0, 0, Math.sin(a), Math.cos(a)).premultiply(group.userData.rest); }

/** A clock one can read. It shows the hour of the story: `hour` as a number, and runs from there. */
function wall_clock(kit, { r = 0.15, hour = 10.3, tint = '#2a2c2e' }) {
  kit.add('glaze', lathe('clock rim', [[r + 0.012, 0], [r + 0.014, 0.03], [r + 0.006, 0.042], [r - 0.004, 0.036], [r - 0.004, 0.012]], 40), { rx: Math.PI / 2, tint: linear(tint), grime: 0.25 });
  kit.print({ width: 2 * r, height: 2 * r, z: 0.013, sharpness: 1000 }, (g, W) => {
    const c = W / 2; g.translate(c, c); g.fillStyle = '#f7f4ea'; g.beginPath(); g.arc(0, 0, c, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = '#1d1f22';
    for (let i = 0; i < 60; i++) { g.save(); g.rotate((i * Math.PI) / 30); g.lineWidth = i % 5 ? 0.14 : 0.42; g.beginPath(); g.moveTo(0, -c * 0.95); g.lineTo(0, -c * (i % 5 ? 0.9 : 0.86)); g.stroke(); g.restore(); }
    g.font = `500 ${c * 0.25}px "Helvetica Neue", Arial, sans-serif`; for (let i = 1; i <= 12; i++) { const a = (i * Math.PI) / 6; g.fillText(`${i}`, Math.sin(a) * c * 0.7, -Math.cos(a) * c * 0.7 + 0.1); }
    g.font = `400 ${c * 0.075}px "Helvetica Neue", Arial, sans-serif`; g.fillText('QUARTZ', 0, c * 0.34);
  });
  const hand = (name, z, wide, long, back, tint2, speed) => kit.at({ z }).moving(name, (k) => k.add('glaze', slab(wide, long + back, 0.0025), { y: (long - back) / 2, tint: linear(tint2), grime: 0.4 }), (group, dt, t) => turnHand(group, (hour + t / 3600) * speed));
  hand('clock hours', 0.018, 0.0105, r * 0.52, 0.02, '#1d1f22', 1 / 12);
  hand('clock minutes', 0.022, 0.0075, r * 0.82, 0.025, '#1d1f22', 1);
  kit.at({ z: 0.0255 }).moving('clock seconds', (k) => k.add('glaze', slab(0.003, r * 0.98, 0.0015), { y: r * 0.32, tint: linear('#c0301f'), grime: 0.3 }), (group, dt, t) => turnHand(group, Math.floor(t) / 60));
  kit.add('clear', once('clock glass', [r], () => lathe('clock glass', [[0.0001, 0.035], [r * 0.6, 0.0335], [r, 0.03]].reverse(), 30)), { rx: Math.PI / 2, tint: [1, 1, 1], grime: 0 });
}

/** Things in frames. o.w, o.h, o.kind: certificate | map | hills | team */
function framed(kit, { w = 0.3, h = 0.4, kind = 'certificate', tint = '#3a332c', seed = 'frame' }) {
  const r = random(seed);
  for (const [x, y, a, b] of [[0, h / 2, w + 0.03, 0.018], [0, -h / 2, w + 0.03, 0.018], [-w / 2 - 0.006, 0, 0.018, h], [w / 2 + 0.006, 0, 0.018, h]]) kit.add('wood_painted', slab(a, b, 0.022, 0.004), { x, y, z: 0.011, tint: linear(tint), grime: 0.2 });
  kit.print({ width: w, height: h, z: 0.006, sharpness: 640 }, (g, W, H) => {
    g.fillStyle = '#f3efe2'; g.fillRect(0, 0, W, H);
    if (kind === 'certificate') { g.strokeStyle = '#a58a4c'; g.lineWidth = 0.25; g.strokeRect(1.6, 1.6, W - 3.2, H - 3.2); g.fillStyle = '#2f3136'; g.font = '600 2.3px Didot, "Bodoni MT", serif'; g.fillText('Certificate', W / 2, H * 0.24); g.font = 'italic 400 1.3px Didot, "Bodoni MT", serif'; g.fillText('for ten years of first aid', W / 2, H * 0.35, W * 0.8); textLines(g, r, W * 0.2, H * 0.47, W * 0.6, 5, { step: 1, height: 0.28 }); scrawl(g, r, W * 0.55, H * 0.84, W * 0.28, { size: 1, width: 0.12 }); g.fillStyle = '#a63b2c'; g.beginPath(); g.arc(W * 0.27, H * 0.82, 1.9, 0, 7); g.fill(); return; }
    if (kind === 'map') { g.fillStyle = '#dfe6e2'; g.fillRect(1, 1, W - 2, H - 2); for (let i = 0; i < 46; i++) { g.fillStyle = r.pick(['#e9e2cc', '#d5dcc0', '#e6d6c0', '#cfd8c4']); const x = r.range(1, W - 7), y = r.range(1, H - 6); g.fillRect(x, y, Math.min(W - 1 - x, r.range(3, 9)), Math.min(H - 1 - y, r.range(2, 7))); } g.strokeStyle = '#f7f5ee'; for (let i = 0; i < 16; i++) { g.lineWidth = r.range(0.25, 0.9); g.beginPath(); if (i % 2) { const y = r.range(2, H - 2); g.moveTo(1, y); g.lineTo(W - 1, y + r.range(-5, 5)); } else { const x = r.range(2, W - 2); g.moveTo(x, 1); g.lineTo(x + r.range(-5, 5), H - 1); } g.stroke(); } g.strokeStyle = '#8fb3c6'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(1, H * 0.7); g.bezierCurveTo(W * 0.3, H * 0.5, W * 0.6, H * 0.95, W - 1, H * 0.62); g.stroke(); for (const [x, y, c] of [[0.3, 0.3, '#c0392b'], [0.62, 0.42, '#c0392b'], [0.46, 0.62, '#2b5a9a']]) { g.fillStyle = c; g.beginPath(); g.arc(W * x, H * y, 0.7, 0, 7); g.fill(); } return; }
    if (kind === 'hills') { const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#c9d3d4'); sky.addColorStop(0.55, '#ecdfc6'); g.fillStyle = sky; g.fillRect(2, 2, W - 4, H - 4); ['#a9b5b0', '#8b9d93', '#6b8073', '#4c6152'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(2, H - 2); g.lineTo(2, H * (0.46 + i * 0.12)); for (let x = 2; x <= W - 2; x += 1) g.lineTo(x, H * (0.44 + i * 0.12) - H * 0.07 * Math.sin(x * (0.13 + i * 0.03) + i * 2) - H * 0.02 * Math.sin(x * 0.5 + i)); g.lineTo(W - 2, H - 2); g.fill(); }); g.fillStyle = '#f7efdd'; g.beginPath(); g.arc(W * 0.7, H * 0.28, H * 0.06, 0, 7); g.fill(); return; }
    g.fillStyle = '#7f8f86'; g.fillRect(1.5, 1.5, W - 3, H - 3); g.fillStyle = '#a9b39c'; g.fillRect(1.5, H * 0.62, W - 3, H * 0.38 - 1.5);
    for (let i = 0; i < 9; i++) { const x = W * (0.13 + i * 0.092), tall = H * r.range(0.36, 0.44), foot = H * 0.9 - (i % 2) * H * 0.06; g.fillStyle = r.pick(['#33475b', '#7a3b2e', '#d9d2c2', '#4d5d56', '#8a6a45']); g.fillRect(x - W * 0.035, foot - tall * 0.8, W * 0.07, tall * 0.8); g.fillStyle = r.pick(['#d9a683', '#c08a64', '#8a5a3c', '#e8bfa0']); g.beginPath(); g.arc(x, foot - tall * 0.9, W * 0.024, 0, 7); g.fill(); }
  });
}

/** A waste basket of wire mesh, half full. */
function basket(kit, { tint = '#2b2e31' }) {
  kit.add('glaze', lathe('basket', [[0.0001, 0.004], [0.115, 0.004], [0.145, 0.3], [0.149, 0.302], [0.149, 0.296], [0.142, 0.296], [0.112, 0.01], [0.0001, 0.01]], 26), { tint: linear(tint), grime: 0.6 });
  const r = random('waste');
  for (let i = 0; i < 9; i++) kit.add('wood_painted', once('crumpled', [i % 3], () => { const n = random(`crumple ${i % 3}`), g = soft(0.09, 0.085, 0.09, { round: 0.04, fine: 2, squash: (p) => { const k = n.range(0.78, 1.12); p[0] *= k; p[1] *= k; p[2] *= k; } }); g.computeVertexNormals(); return g; }), { x: r.range(-0.06, 0.06), y: 0.14 + i * 0.016, z: r.range(-0.06, 0.06), ry: i * 1.7, rx: i, tint: PAPER, grime: 0.06 });
}

/** A coat on its hook, seen from the side as much as from the front. */
function coat_on_hook(kit, { tint = '#4a4f45', scarf = '#a5482f' }) {
  kit.add('polish', bent('coat hook', [[0, 0, 0], [0, -0.01, 0.055], [0, 0.03, 0.075]], 0.006, { corner: 0.02 }), { y: 0, z: 0, tint: BRASS, grime: 0.4 });
  const cloth = { tint: linear(tint), grime: 0.14 };
  const fold = (k, a) => once('coat', [k, a], () => tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [Math.sin(t * 3 + k) * 0.012 * t + a * t, -0.04 - t * 0.98, 0.02 * Math.sin(k + t * 2)]; }), Array.from({ length: 9 }, (_, i) => 0.03 + 0.05 * Math.min(1, i / 2.5) + 0.018 * (i / 8)), { sides: 12 }));
  for (const [x, z, k, a] of [[-0.09, 0.075, 0, -0.05], [0, 0.1, 1.4, 0], [0.09, 0.075, 2.6, 0.05]]) kit.add('fabric', fold(k, a), { x, z, sz: 0.8, ...cloth });
  for (const [x, lean] of [[-0.165, -0.07], [0.165, 0.09]]) kit.add('fabric', once('coat sleeve', [], () => tube([[0, 0, 0], [0.01, -0.25, 0.01], [0, -0.48, 0.03], [0.004, -0.6, 0.035]], [0.052, 0.055, 0.047, 0.043], { sides: 12 })), { x, y: -0.11, z: 0.085, rz: lean, ...cloth });
  kit.add('fabric', cushion(0.3, 0.1, 0.13, { round: 0.045 }), { y: -0.06, z: 0.08, ...cloth });
  kit.add('fabric', once('scarf', [], () => tube([[-0.05, 0.0, 0], [-0.06, -0.3, 0.02], [-0.045, -0.62, 0.012]], [0.034, 0.042, 0.05], { sides: 10 })), { y: -0.02, z: 0.165, sz: 0.4, tint: linear(scarf), grime: 0.1 });
}

export default { writing_desk, framed, arm_lamp, binder_shelf, filing_cabinet, pinboard, wall_clock, basket, coat_on_hook };
