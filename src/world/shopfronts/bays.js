// What fills the bays of a front besides windows: doors with their lobbies, and roller shutters.
import { linear, mixTint, scaleTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { jamb, leaf, threshold, transomLight } from './doors.js';
import { bells, notice } from './fixtures.js';
import { designOf } from './fronts.js';
import { once, post, Shape, slab } from './kit.js';
import { DESIGNS } from './layout.js';
import { leaves } from './leaves.js';
import { age, paintLine } from './lettering.js';
import { card, lit } from './room.js';

const JAMB = 0.05;

const DOOR_KIND = { steel: ['full', 'steel', 'bar'], stone: ['full', 'brass', 'bar'], landmark: ['full', 'brass', 'bar'], deco: ['half', 'steel', 'pull'] };

/** Shop door at the back of a small lobby. Returns where its step lies. */
export function shopDoor(s, bay, { number }) {
  const { b, ctx, L, look, spec } = s, m = DESIGNS[L.design], set = m.set, y1 = L.bands.top + m.frame, head = L.bands.door;
  const [kind, metal, handle] = DOOR_KIND[L.design] || ['half', 'brass', 'pull'], material = designOf(L.design).material;
  const v = b.at({ x: bay.x }), paint = linear(look.door), w = bay.w - 2 * JAMB, double = bay.w > 1.4;
  // Lobby: step, tiled floor, ceiling. Its side walls are the piers.
  v.add('granite', slab(bay.w, 0.05, set + 0.06, 0.008), { y: -0.012, z: -set / 2 + 0.03, tint: [0.8, 0.8, 0.8], grime: 0.3 });
  const steppable = spec.enter && !s.side; // the blue plate covers the lobby floor, a sliver of tiles before it would look like a fault
  if (!steppable)
    card(v, 'chequer', bay.w - 0.08, set - 0.1, {
      y: 0.0145,
      z: -0.03,
      rx: -Math.PI / 2,
      part: [0, 0, Math.min(1, bay.w / 1.2), Math.min(1, set / 1.2)],
      light: 0.1,
      day: 0.8,
      rough: 0.35,
    });
  if (!steppable) {
    const wind = random(`${spec.seed}-leaves${bay.x}`);
    leaves(
      v,
      wind,
      Array.from({ length: wind.int(1, 5) }, () => ({
        x: wind.pick([-1, 1]) * (bay.w / 2 - 0.09 - wind() ** 2 * 0.3),
        y: 0.0145,
        z: -wind.range(0.05, Math.max(0.1, set - 0.08)),
      })),
    );
  }
  v.add('wood_painted', slab(bay.w, 0.03, set - 0.01), { y: y1 - 0.015, z: -set / 2 - 0.005, tint: mixTint(s.paint, [0.8, 0.75, 0.65], 0.3) });
  lit(v, slab(0.16, 0.012, 0.16, 0.004), { y: y1 - 0.036, z: -set / 2, tint: [1, 0.88, 0.66], glow: 2.4 });
  const d = v.at({ z: -set });
  d.add(material, jamb(w, head - JAMB), { tint: s.paint, grime: 0.06 });
  const hand = bay.x > 0 ? -1 : 1;
  if (double)
    for (const q of [-1, 1])
      leaf(d.at({ x: (q * w) / 4, z: -0.012 }), { w: w / 2 - 0.004, h: head - JAMB - 0.006, kind, paint, material, metal, hand: -q, handle, letterbox: q > 0 });
  else leaf(d.at({ z: -0.012 }), { w: w - 0.006, h: head - JAMB - 0.006, kind, paint, material, metal, hand, handle, wear: 0.12 + look.worn * 0.4 });
  if (y1 - head > 0.12) transomLight(d, ctx, { w: bay.w, h: y1 - head, y: head, paint: s.paint, material, number });
  const mat = Math.min(0.42, set + 0.02); // it stays inside the lobby
  if (steppable) threshold(v, w - 0.04, mat, { z: -set + 0.03, y: 0.013 });
  // Opening hours on the glass.
  if (kind !== 'full')
    notice(d, ctx, { w: 0.17, h: 0.22, x: hand * -0.14, y: 1.62, z: -0.026, lines: s.hours, tape: false, seed: spec.seed + 'h', border: '#8d8676' });
  return { x: bay.x, width: w, step: { x: 0, y: 0.045, z: -set + 0.03 + mat / 2, width: w - 0.04, depth: mat } };
}

/** The other door: to the flats upstairs, or the tradesmen's one on a side street. */
export function quietDoor(s, bay, { number, flats = 5 }) {
  const { b, ctx, L, look, r } = s, m = DESIGNS[L.design], set = 0.24, y1 = L.bands.top + m.frame, head = L.bands.door, w = bay.w - 2 * JAMB;
  const v = b.at({ x: bay.x }), paint = linear(bay.kind === 'side' ? look.paint : r.pick(['#2b1a12', '#1d2a24', '#4a1c1c', '#1c2436', '#3b2a18']));
  v.add('granite', slab(bay.w, 0.12, set + 0.16, 0.012), { y: 0.03, z: -set / 2 + 0.06, tint: [0.85, 0.85, 0.85], grime: 0.35 });
  const d = v.at({ y: 0.09, z: -set });
  d.add('wood_painted', jamb(w, head - JAMB - 0.09), { tint: s.paint, grime: 0.1 });
  leaf(d.at({ z: -0.012 }), {
    w: w - 0.006,
    h: head - JAMB - 0.096,
    kind: r.chance(0.5) ? 'panel' : 'arched',
    paint,
    hand: -1,
    handle: 'knob',
    wear: 0.2 + look.worn * 0.4,
  });
  if (y1 - head > 0.12) transomLight(d, ctx, { w: bay.w, h: y1 - head, y: head - 0.09, paint: s.paint, number, bars: r.int(0, 2) });
  v.add('wood_painted', post(bay.w, y1, 0.02), { z: -set - 0.12, tint: [0.02, 0.02, 0.02] }); // the hall behind is dark
  const p = nearestPier(s, bay), names = ['ADMIN', 'ROOT', 'GUEST', 'NOBODY', 'A. COWARD', 'USER 7', 'TEST', 'DAEMON'];
  if (p && p.w > 0.2) bells(b, ctx, { x: p.x, z: standOff(s, p.x, 1.38, 0.055), n: flats, names: Array.from({ length: flats }, () => r.pick(names)) });
}

/** The pier a person looks at for the bell: beside the door, on the side of the handle if it is wide enough. */
function nearestPier(s, bay) {
  const beside = s.L.piers.filter((p) => Math.abs(Math.abs(p.x - bay.x) - (p.w + bay.w) / 2) < 0.02);
  return beside.sort((a, b) => b.w - a.w)[0] || null;
}

/** How far things screwed to a pier stand off: a deco pier has a round nose down its middle, so they sit on studs before it. */
function standOff(s, x, y, half) {
  if (s.L.design !== 'deco') return s.face + 0.002;
  for (const q of [-1, 1]) s.b.add('steel', slab(0.016, 0.016, 0.08), { x: x + q * half, y, z: 0.092, grime: 0.3 });
  return 0.132;
}

const RIB = 0.095;

const slats = (w, h) =>
  once('slats', [w, h], () => {
    const m = new Shape(),
      n = Math.round(h / RIB),
      step = h / n,
      x = w / 2,
      curve = [[0, 0], [0.012, 0.012], [0.017, 0.035], [0.017, 0.055], [0.01, 0.08], [0, RIB]]; // closed, or the lit room shows between the slats
    for (let i = 0; i < n; i++)
      for (let k = 0; k < curve.length - 1; k++) {
        const [z0, y0] = curve[k], [z1, y1] = curve[k + 1], l = Math.hypot(z1 - z0, y1 - y0), a = (i + y0 / RIB) * step, b = (i + y1 / RIB) * step;
        m.quad([-x, a, z0], [x, a, z0], [x, b, z1], [-x, b, z1], [0, -(z1 - z0) / l, (y1 - y0) / l], [-x, a], [x, a], [x, b], [-x, b]);
      }
    return m.build();
  });

const TAGS = [
  ['lol', 'marker', '#c23a6a'], ['brb', 'brush', '#e8e2d2'], ['404', 'impact', '#d8a02a'], ['afk', 'marker', '#3f8a7a'], ['ping?', 'brush', '#d8672f'],
  ['first', 'marker', '#e8e2d2'], ['ctrl+z', 'brush', '#7fb0c0'], ['u up', 'marker', '#c9b0e0'], [':wq', 'menlo', '#e8e2d2'],
];

const STICKERS = [
  ['#f6d23a', '#1c1a16', 'TO LET', 'impact'], ['#c0392b', '#fff', 'SOLD OUT', 'gill'], ['#1c1a16', '#f4efe0', 'moved online', 'typewriter'],
  ['#e9e2d2', '#2a5a4a', 'lost cat.gif', 'marker'], ['#2f6f6a', '#f6efdd', 'WebRing', 'phosphate'], ['#e07a2f', '#1c1a16', 'RSS lives', 'futuraBold'],
  ['#d9cfe6', '#3a2a5a', 'geo<b>cities</b>', 'comic'],
];

/** What slats do to paint: the upper half of each bulge catches the light, the lower half lies in its own shade, and the groove gets hardly any.
 *  The door is level and the writing is not, so this is drawn turned back by `rz`.   y: the middle of the writing above the foot of the door */
function onSlats(g, W, H, { y, rz, step, seed }) {
  const r = random(`${seed}-slats`), slat = step * 100, reach = (W + H) / 2;
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(rz);
  for (let i = Math.floor((y - reach / 100) / step); i * step < y + reach / 100; i++) {
    const groove = (y - i * step) * 100, shade = g.createLinearGradient(0, groove, 0, groove - slat);
    for (const [at, ink] of [[0, 'rgba(12,10,8,.62)'], [0.3, 'rgba(12,10,8,.26)'], [0.5, 'rgba(12,10,8,0)'], [0.72, 'rgba(255,250,235,.2)'], [1, 'rgba(12,10,8,.2)']]) shade.addColorStop(at, ink);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = shade;
    g.fillRect(-reach, groove - slat, 2 * reach, slat);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    for (let x = -reach, l; x < reach; x += l) {
      l = r.range(0.8, 4);
      if (r.chance(0.72)) g.fillRect(x, groove - r.range(0.7, 1.2), l, r.range(1.2, 1.9));
    }
  }
  g.restore();
}

/** Roller shutter, down for good, with everything that has been stuck and sprayed on it since. */
export function shutter(s, bay) {
  const { b, ctx, L, r, look } = s,
    w = bay.w,
    h = L.bands.top + 0.02,
    v = b.at({ x: bay.x, z: -0.12 }),
    grey = linear(r.pick(['#8d8f8c', '#7d8a86', '#a39a88', '#6f7a80', '#94836c']));
  v.add('metal_painted', slats(w - 0.09, h), { tint: grey, grime: 0.22 + look.worn * 0.25 });
  for (const q of [-1, 1]) v.add('metal_painted', post(0.055, h, 0.075), { x: q * (w / 2 - 0.03), z: 0.012, tint: scaleTint(grey, 0.7), grime: 0.2 });
  v.add('metal_painted', slab(w - 0.09, 0.09, 0.05, 0.008), { y: 0.05, z: 0.012, tint: scaleTint(grey, 0.75), grime: 0.45 });
  for (const q of [-0.3, 0.3]) v.add('steel', slab(0.07, 0.085, 0.03, 0.008), { x: q * w, y: 0.075, z: 0.05, grime: 0.2 });
  v.add('metal_painted', post(w, L.bands.fascia[0] - h, 0.34, 0.01), { y: h, z: 0.0, tint: scaleTint(grey, 0.8), grime: 0.25 });
  v.add('granite', post(w, 0.05, 0.4), { y: -0.03, z: -0.02, grime: 0.35 });
  const face = 0.0185, tags = r.int(1, 3);
  for (let i = 0; i < tags; i++) {
    const [t, font, ink] = r.pick(TAGS), tw = r.range(0.8, 1.7), x = r.range(-w / 2 + 0.9, w / 2 - 0.9);
    const y = r.range(0.9, 1.75), rz = r.range(-0.05, 0.16);
    ctx.signs.add(v, { width: tw, height: tw * 0.6, x, y, z: face + 0.0006 * i, rz, sharpness: 210 }, (g, W, H) => {
      const spray = random(`${t}${i}-spray`);
      g.fillStyle = ink;
      for (let k = 0; k < 260; k++) g.fillRect(W * spray.range(0.04, 0.96), H * (0.45 + 0.44 * spray.range(-1, 1) * spray()), spray.range(0.4, 0.9), 0.6); // what misses
      paintLine(g, t, {
        face: font,
        ink,
        style: r.chance(0.5) ? 'line' : 'plain',
        shade: '#1d1b1a',
        x: W / 2,
        y: H * 0.45,
        w: W * 0.86,
        h: H * 0.8,
        spacing: -0.02,
      });
      g.fillStyle = ink;
      for (let k = 0; k < 5; k++) g.fillRect(W * r.range(0.2, 0.8), H * 0.55, 0.7, H * r.range(0.1, 0.4)); // paint runs
      onSlats(g, W, H, { y, rz, step: h / Math.round(h / RIB), seed: `${t}${i}` });
    });
  }
  for (let i = 0; i < r.int(3, 7); i++) {
    const [bg, ink, t, font] = r.pick(STICKERS), sw = r.range(0.11, 0.24);
    ctx.signs.add(
      v,
      {
        width: sw,
        height: sw * r.pick([0.4, 0.62, 0.8]),
        x: r.range(-w / 2 + 0.25, w / 2 - 0.25),
        y: r.range(1.0, 1.9),
        z: face + 0.002 + i * 0.0004,
        rz: r.range(-0.25, 0.25),
        sharpness: 300,
      },
      (g, W, H) => {
        g.fillStyle = bg;
        g.beginPath();
        g.roundRect(0.1, 0.1, W - 0.2, H - 0.2, 0.8);
        g.fill();
        paintLine(g, t.replace(/<.*?>/g, ''), { face: font, ink, x: W / 2, y: H / 2, w: W * 0.84, h: H * 0.62, spacing: 0 });
        age(g, W, H, 1.2, t + i);
      },
    );
  }
}
