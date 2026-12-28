// Names: over the shop, on the hanging sign, in gold on the glass and on the papers stuck to it.
import { linear, mixTint } from '../../geometry/colour.js';
import { tube } from '../../geometry/shapes.js';
import { bladeSign, notice } from './fixtures.js';
import { BOARDS } from './fronts.js';
import { once, post, rod, slab } from './kit.js';
import { DESIGNS } from './layout.js';
import { age, dimmed, paintFascia, paintInk, paintLine, splitName } from './lettering.js';
import { neonWord, raisedWord } from './letters3d.js';
import { lit } from './room.js';

const METALS = { gilt: ['brass', [1.25, 1.1, 0.8]], plain: ['metal_painted', null] };

/** The part of a front that carries the name. On an arched front that is the head of the widest arch. */
function boardOf(L) {
  if (L.design === 'arch') {
    const bay = [...L.bays].sort((p, q) => q.w - p.w)[0], base = L.bands.top + DESIGNS.arch.frame;
    return { x: bay.x, y0: base + 0.08, y1: base + Math.min(0.38, bay.w * 0.3) - 0.05, z: -0.292, lean: 0, width: bay.w * 0.66 };
  }
  const [y0, y1] = L.bands.fascia, [z, lean] = BOARDS[L.design] || BOARDS.timber, first = L.piers[0].w, last = L.piers.at(-1).w;
  return { x: (first - last) / 2, y0, y1, z, lean, width: L.length - first - last - 0.24 };
}

export function writeName(s, text = s.spec.sign) {
  const { b, ctx, L, look } = s, l = look.lettering;
  if (!text) return;
  if (look.closed === 'hoarding') {
    siteBoard(s, text);
    return;
  }
  const board = boardOf(L), h = board.y1 - board.y0, { x, width } = board;
  if (h < 0.1) return;
  const place = { x, y: (board.y0 + board.y1) / 2, z: board.z + board.lean / 2 + 0.003, rx: Math.atan2(board.lean, h) };
  const { name, trade } = splitName(text);
  if (L.design === 'steel') {
    standingLetters(s, name, trade, board);
    return;
  }
  if (l.how === 'paint') {
    paintFascia(ctx, b, {
      sign: text,
      width: Math.min(width, 11),
      height: h - 0.02,
      look,
      seed: s.spec.seed,
      aged: 0.4 + look.worn,
      tall: L.design === 'arch',
      ...place,
    });
    return;
  }

  const capitals = !/[a-z]/.test(name),
    size = Math.min(h * (capitals ? 1.18 : 0.98), 0.6);
  const at = trade ? x - width * 0.14 : x, room = (trade ? 0.68 : 0.9) * width;
  if (l.how === 'raised') {
    const word = raisedWord(name, { face: l.face, height: size, depth: 0.035, spacing: l.spacing, maxWidth: room });
    const [material, tint] = METALS[l.style] || METALS.plain;
    b.add(material, word.geometry, { ...place, x: at, z: place.z - 0.002, tint: tint || linear(l.ink), grime: 0.04 });
  } else {
    const word = neonWord(name, { face: l.face, height: size * 0.94, spacing: l.spacing, maxWidth: room });
    lit(b, word.geometry, { ...place, x: at, z: place.z + 0.022, tint: mixTint(linear(l.tube), [1, 1, 1], 0.25), glow: 3.6, light: 0 });
    // Behind every tube the same letter in dull paint: that is the sign by day.
    ctx.signs.add(b, { width: word.width + 0.08, height: h - 0.02, sharpness: 170, ...place, x: at }, (g, W, H) => {
      paintInk(g, name, { face: l.face, size: word.em * 100, spacing: l.spacing, ink: dimmed(l.ink, 0.34), x: W / 2, y: H / 2 });
      age(g, W, H, 0.6, name);
    });
  }
  if (!trade) return;
  ctx.signs.add(b, { width: width * 0.27, height: h * 0.6, sharpness: 220, ...place, x: x + width * 0.36 }, (g, W, H) => {
    const ink = l.how === 'neon' ? '#f6e6c8' : l.ink;
    paintLine(g, trade, { face: l.second, ink, style: l.style === 'gilt' ? 'gilt' : 'plain', x: W / 2, y: H / 2, w: W * 0.94, h: H * 0.95, spacing: 0.01 });
  });
}

const HANGS_BELOW = /[gjpqy,;]/;

/** Letters on a steel front stand on the edge of its canopy: on the board behind it they would be small, and from the sidewalk the
 *  canopy would hide their feet. A rail carries them, because letters with tails cannot stand by themselves. */
function standingLetters(s, name, trade, { x, y0, width }) {
  const { b, L, look } = s, l = look.lettering, size = L.wide ? 0.95 : 0.54, depth = L.wide ? 0.09 : 0.05, top = y0 + 0.055, z = 0.52;
  const word = raisedWord(name, { face: l.face, height: size, depth, spacing: l.spacing, maxWidth: width * (trade ? 0.64 : L.wide ? 0.6 : 0.84) });
  const second = trade ? raisedWord(trade, { face: l.second, height: word.em * 0.9, depth, spacing: l.spacing, maxWidth: width * 0.26 }) : null;
  const gap = word.em * 0.5, whole = word.width + (second ? gap + second.width : 0), rail = top + (HANGS_BELOW.test(name + trade) ? word.em * 0.24 : 0.035);
  const paint = { tint: linear(l.ink), grime: 0.08 }, iron = { tint: [0.05, 0.05, 0.055], grime: 0.2 };
  b.add('metal_painted', word.geometry, { x: x - whole / 2 + word.width / 2, y: rail - word.base, z, ...paint });
  if (second) b.add('metal_painted', second.geometry, { x: x + whole / 2 - second.width / 2, y: rail - second.base, z, ...paint });
  b.add('metal_painted', slab(whole + 0.08, 0.022, 0.022), { x, y: rail + 0.008, z: z - 0.012, ...iron });
  const feet = Math.max(2, Math.round(whole / 1.1));
  for (let i = 0; i < feet; i++)
    b.add('metal_painted', post(0.02, rail - top + 0.02, 0.02), { x: x - whole / 2 + (whole * i) / (feet - 1), y: top - 0.012, z: z - 0.012, ...iron });
}

/** A diamond with a man digging: every unfinished homepage had one. */
function digger(g, x, y, r) {
  g.save();
  g.translate(x, y);
  const diamond = (k) => {
    g.beginPath();
    g.moveTo(0, -r * k);
    g.lineTo(r * k, 0);
    g.lineTo(0, r * k);
    g.lineTo(-r * k, 0);
    g.closePath();
    g.fill();
  };
  g.fillStyle = '#1c1a16';
  diamond(1);
  g.fillStyle = '#e8a01c';
  diamond(0.9);
  g.fillStyle = g.strokeStyle = '#1c1a16';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const line = (width, ...p) => {
    g.lineWidth = r * width;
    g.beginPath();
    p.forEach(([px, py], i) => (i ? g.lineTo(px * r, py * r) : g.moveTo(px * r, py * r)));
    g.stroke();
  };
  g.beginPath();
  g.arc(-0.02 * r, -0.44 * r, 0.1 * r, 0, 7);
  g.fill();
  line(0.15, [-0.08, -0.26], [-0.2, 0.06]);
  line(0.1, [-0.2, 0.06], [-0.02, 0.2], [-0.12, 0.42]);
  line(0.1, [-0.2, 0.06], [-0.34, 0.24], [-0.4, 0.42]);
  line(0.08, [-0.08, -0.24], [0.12, -0.06], [0.2, 0.04]);
  line(0.05, [-0.06, -0.02], [0.34, 0.22]);
  g.beginPath();
  g.moveTo(0.16 * r, 0.44 * r);
  g.quadraticCurveTo(0.34 * r, 0.1 * r, 0.54 * r, 0.44 * r);
  g.fill();
  g.restore();
}

/** What a building site paints when nobody is looking: plywood, house paint, and hazard stripes. */
function siteBoard(s, text) {
  const bay = s.L.bays.find((o) => o.kind === 'window'),
    w = Math.min(3.3, bay.w * 0.74),
    h = 0.8,
    v = s.b.at({ x: bay.x - 0.12, y: 2.3, z: -0.028, rz: -0.014 });
  v.add('plywood', slab(w, h, 0.02, 0.003), { grime: 0.3 });
  for (const q of [-1, 1]) for (const k of [-1, 1]) v.add('steel', slab(0.022, 0.022, 0.008), { x: q * (w / 2 - 0.06), y: k * (h / 2 - 0.05), z: 0.0135 });
  const [first, rest] = text.split(/\s+(?=SINCE)/);
  s.ctx.signs.add(v, { width: w - 0.01, height: h - 0.01, z: 0.0115, sharpness: 170 }, (g, W, H) => {
    g.fillStyle = '#dfae22';
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(0, 0, W, 9);
    g.rect(0, H - 9, W, 9);
    g.clip();
    g.fillStyle = '#1f1c18';
    for (let x = -10; x < W + 10; x += 16)
      for (const y of [0, H - 9]) {
        g.beginPath();
        g.moveTo(x, y + 9);
        g.lineTo(x + 8, y + 9);
        g.lineTo(x + 17, y);
        g.lineTo(x + 9, y);
        g.fill();
      }
    g.restore();
    const ink = '#1c1a16', face = s.look.lettering.face, middle = W - 104;
    paintLine(g, first, { face, ink, x: W / 2, y: H * 0.38, w: middle, h: 27, spacing: 0 });
    if (rest) paintLine(g, rest.toLowerCase(), { face, ink: '#a5281c', x: W / 2, y: H * 0.68, w: middle * 0.62, h: 24, spacing: 0 });
    for (const x of [27, W - 27]) digger(g, x, H / 2, 26);
    age(g, W, H, 1.6, 'site');
  });
}

export function hangingSign(s) {
  const { b, ctx, L, look } = s;
  if (!look.blade) return;
  const [shape, words] = look.blade, page = L.page, ends = [L.piers[0], L.piers.at(-1)], l = look.lettering;
  const pier = page ? ends.sort((p, q) => Math.abs(q.x - page.x) - Math.abs(p.x - page.x))[0] : ends[s.r.int(0, 1)];
  const y = look.awning ? L.bands.fascia[0] + 0.02 : L.bands.fascia[0] - 0.62, z = s.face + (look.awning ? 0.06 : 0);
  if (shape === 'glasses') {
    spectacles(s, pier.x, y, z);
    return;
  }
  const lines = words.split('|'), few = lines.length < 3;
  const draw = (g, w, h) =>
    lines.forEach((t, i) =>
      paintLine(g, t, {
        face: l.face,
        ink: '#f4e6c2',
        style: l.style === 'gilt' ? 'gilt' : 'plain',
        spacing: 0.04,
        x: w / 2,
        y: (h * (i + (few ? 0.75 : 0.5))) / (lines.length + (few ? 0.5 : 0)),
        w: w * (shape === 'round' ? 0.76 : 0.84),
        h: (h * 0.62) / lines.length,
      }),
    );
  bladeSign(b, ctx, { x: pier.x, y, z, shape, paint: shape === 'key' ? [0.75, 0.5, 0.14] : linear(look.board), draw: words ? draw : null });
}

function spectacles(s, x, y, z) {
  const v = s.b.at({ x, y, z }), gold = { tint: [1.2, 1.05, 0.7] };
  const ring = once('giant-lens', [], () =>
    tube(
      Array.from({ length: 20 }, (_, i) => {
        const a = (i / 20) * Math.PI * 2;
        return [0, Math.sin(a) * 0.2, Math.cos(a) * 0.2];
      }),
      0.022,
      { sides: 7, closed: true },
    ),
  );
  v.add('iron', rod(0.98, 0.012, 6), { y: 0.42, rx: Math.PI / 2 });
  for (const q of [0.28, 0.74]) {
    v.add('brass', ring, { z: q, ...gold });
    v.add('iron', rod(0.2, 0.004, 4), { y: 0.21, z: q });
  }
  v.add('brass', once('giant-bridge', [], () => tube([[0, 0.05, 0.47], [0, 0.1, 0.51], [0, 0.05, 0.55]], 0.02, { sides: 6 })), gold);
}

/** Papers behind the glass of the windows that are not a page, gilt words on it, a brass plate by the door. */
export function writing(s) {
  const { b, ctx, L, look, r, spec } = s,
    pane = DESIGNS[L.design].pane,
    windows = L.bays.filter((o) => o.kind === 'window'),
    shutter = L.bays.find((o) => o.kind === 'shutter');
  if (look.glass)
    for (const w of windows.slice(0, 2)) {
      ctx.signs.add(b, { width: Math.min(1.7, w.w * 0.8), height: 0.2, x: w.x, y: L.bands.sill + 0.42, z: -pane + 0.004, sharpness: 260 }, (g, W, H) =>
        paintLine(g, look.glass, { face: look.lettering.face, style: 'gilt', x: W / 2, y: H / 2, w: W * 0.95, h: H * 0.8, spacing: 0.06 }),
      );
    }
  look.notices.forEach(([words, paper], i) => {
    const window = windows[i % Math.max(1, windows.length)], bay = window || shutter;
    if (!bay) return;
    const lines = words.split('|').map((t, k, all) => [t, k ? 'gill' : 'grotesque', 0.82 / all.length, k ? '#2a251f' : '#8a2f22']);
    const from = window ? [L.bands.sill + 0.34 + (i % 3) * 0.12, -pane + 0.0015] : [1.95, -0.098];
    notice(b, ctx, {
      w: 0.24,
      h: lines.length < 3 ? 0.19 : 0.33,
      paper,
      lines,
      x: bay.x + (i % 2 ? -1 : 1) * (bay.w / 2 - 0.26 - 0.03 * i),
      y: from[0],
      z: from[1],
      rz: r.range(-0.04, 0.04),
      seed: spec.seed + i,
    });
  });
  if (look.plate) brassPlate(s, look.plate);
}

function brassPlate({ b, ctx, L, face }, [firm, trade, small]) {
  const door = L.bays.find((o) => o.kind === 'door'),
    pier = L.piers.find((p) => Math.abs(p.x - door.x) < (p.w + door.w) / 2 + 0.05),
    v = b.at({ x: pier.x, y: 1.52, z: face + 0.004 });
  v.add('brass', slab(0.34, 0.27, 0.014, 0.005), { z: 0.005, tint: [1.15, 1.05, 0.85] });
  ctx.signs.add(v, { width: 0.32, height: 0.25, z: 0.0135, sharpness: 560 }, (g, W, H) => {
    const line = (text, f, y, w, h, spacing) => paintLine(g, text, { face: f, ink: '#2a1c0a', x: W / 2, y: H * y, w: W * w, h: H * h, spacing });
    line(firm, 'copperplate', 0.24, 0.88, 0.24, 0.04);
    line(trade, 'script', 0.47, 0.6, 0.24, 0);
    small.split('|').forEach((t, i) => line(t, 'baskerville', 0.7 + i * 0.13, 0.8, 0.12, 0.02));
  });
}
