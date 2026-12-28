// Windows of a row house: tall ones with curtains and a cat, barred ones in the basement, and the wide one a website runs in.
import { linear, scaleTint } from '../../../geometry/colour.js';
import { addPlants } from '../../plants.js';
import { recess } from '../doors.js';
import { bladeSign } from '../fixtures.js';
import { ball } from '../goods/parts.js';
import { grille } from '../ironwork.js';
import { frame, lathe, once, sawn, slab } from '../kit.js';
import { raisedWord } from '../letters3d.js';
import { card, lit } from '../room.js';
import { pageWindow, shopWindow } from '../windows.js';
import { hood } from './stonework.js';

export const F = 0.06; // window frames

export const PAGE_SET = 0.2, SASH_SET = 0.15, PROUD = 0.03;

/** Curtains and other signs of life right behind the glass; y0..y0+h is the clear height of the window. */
export function curtains(s, { x, w, y, h, z }) {
  const { b, r } = s, how = r.pick(['drapes', 'drapes', 'nets', 'half', 'blind', 'blind']), o = { light: 0.5, day: 0.5 };
  if (how === 'drapes') {
    const tint = linear(r.pick(['#a8605a', '#7f8a6a', '#c9b48a', '#6f7f8a', '#d9cdb4'])), dw = w * 0.27;
    for (const q of [-1, 1]) card(b, 'drape', dw, h, { x: x + q * (w / 2 - dw / 2), y, z, tint: scaleTint(tint, 1.7), ...o });
  }
  if (how === 'nets') for (const q of [-1, 1]) card(b, 'net', w * 0.47, h, { x: x + q * w * 0.265, y, z, ...o });
  if (how === 'half') {
    card(b, 'net', w, h * 0.5, { x, y, z, ...o });
    lit(b, slab(w, 0.014, 0.014), { x, y: y + h * 0.5, z, tint: [0.7, 0.5, 0.2], metal: 0.8, rough: 0.3 });
  }
  if (how === 'blind') {
    const k = r.pick([0.28, 0.42, 0.6]);
    card(b, 'blind', w, h * k, { x, y: y + h * (1 - k), z, light: 0.42, day: 0.5 });
  }
  if (s.cat && how !== 'half' && how !== 'nets') {
    cat(b, { x: x + w * 0.2, y: y - 0.0, z: z - 0.16, tint: s.cat });
    s.cat = null;
  }
}

const EAR = () => sawn([[-0.02, 0], [0.02, 0], [0.004, 0.042], [-0.004, 0.042]], 0.012);

function cat(b, { x, y, z, tint }) {
  const o = { tint, light: 0.5, day: 0.7, rough: 1 }, v = b.at({ x, y, z, ry: -0.5 });
  lit(v, lathe('cat-body', [[0, 0], [0.085, 0.01], [0.1, 0.06], [0.085, 0.15], [0.055, 0.23], [0.035, 0.27], [0, 0.28]], 10), { ...o, sz: 1.15 });
  lit(v, ball(0.056, 9), { ...o, y: 0.31, z: 0.035 });
  for (const q of [-1, 1]) lit(v, once('ear', [], EAR), { ...o, x: q * 0.032, y: 0.345, z: 0.03, rz: -q * 0.2 });
}

/** Tall parlour window with its stone surround, sill on brackets and a small hood. */
export function parlourWindow(s, b, { x, w }, { ends = true, flowers = false } = {}) {
  const { L, stone, r, sash } = s, { y, h } = L.parlour, t = { tint: stone.tint, grime: 0.08 };
  shopWindow(b, r, { x, w, y0: y, y1: y + h, z: -SASH_SET, f: F, paint: sash, cols: s.panes, rows: 2, bar: 0.034 });
  b.add('wood_painted', slab(w - 2 * F, 0.05, 0.05, 0.008), { x, y: y + h / 2, z: -SASH_SET + 0.022, tint: sash, grime: 0.05 });
  b.add(
    stone.material,
    frame('architrave', [[0.115, -0.02], [0.115, 0.045], [0.09, 0.055], [0.07, 0.04], [0.02, 0.034], [0, 0.02], [0, -0.03]], w - 0.012, h - 0.012),
    { x, y: y + h / 2, ...t },
  );
  b.add(stone.material, slab(w + 0.34, 0.085, 0.2, 0.014), { x, y: y - 0.07, z: 0.07, ...t, grime: 0.18 });
  if (ends)
    for (const q of [-1, 1])
      b.add(
        stone.material,
        once('sill-block', [], () => sawn([[0, 0], [0.09, 0.03], [0.12, 0.09], [0.12, 0.13], [0, 0.13]], 0.09)),
        { x: x + q * (w / 2 + 0.06), y: y - 0.24, ry: -Math.PI / 2, ...t },
      );
  if (s.crown !== 'arch') hood(b, { x, y: y + h + 0.1, w: w + 0.24, out: 0.05, stone, k: 0.78 });
  if (flowers) addPlants(b, { kind: 'windowbox', length: w - 0.12, seed: `${s.spec.seed}-box${Math.round(x)}`, x, y: y - 0.0275, z: 0.055 });
}

/** Half-sunk window behind bars. */
export function basementWindow(s, b, { x, w, y, h }) {
  const { r, stone, iron } = s;
  shopWindow(b, r, { x, w, y0: y, y1: y + h, z: -0.13, f: 0.045, paint: s.sash, cols: 2, bar: 0.03 });
  // Somebody lives down there, or it is a dark cellar; either way a closed box.
  const home = r.chance(0.6),
    dim = { light: home ? 0.32 : 0.07, day: 0.2 },
    v = b.at({ x, y, z: -0.165 }); // it begins where the frame ends, so no daylight falls in between
  lit(v, recess(w, h, 0.6, true), { tint: home ? [0.6, 0.5, 0.36] : [0.3, 0.27, 0.24], ...dim });
  card(v, home ? 'parlour' : 'empty', w, h, { z: -0.6, part: [0.05, 0.25, 0.35, 0.62], ...dim });
  if (home) card(v, r.pick(['net', 'blind']), w, h, { z: -0.02, light: 0.26, day: 0.4 });
  b.add('metal_painted', grille(w - 0.02, h), { x, y, z: 0.0, tint: iron, grime: 0.2 });
  b.add(stone.material, slab(w + 0.22, 0.07, 0.13, 0.01), { x, y: y - 0.034, z: 0.04, tint: stone.tint, grime: 0.35 });
  b.add(stone.material, slab(w + 0.26, 0.14, 0.08, 0.01), { x, y: y + h + 0.07, z: 0.03, tint: stone.tint, grime: 0.12 });
}

/** The page of a stoop house runs in its parlour window: wide, with a moulded frame and the name on the frieze above it. */
export function pageBay(s) {
  const { b, ctx, L, stone, spec } = s, p = L.page, W = p.w + 2 * F, H = p.h + 2 * F, y0 = p.y - H / 2, y1 = p.y + H / 2, t = { tint: stone.tint, grime: 0.08 };
  pageWindow(b, p, {
    f: F,
    paint: s.sash,
    wash: stone.tint,
    depth: PAGE_SET,
    picture: { messenger: 'hall', arxiv: 'books', home: 'parlour' }[spec.site],
    down: p.y - L.floor,
  });
  b.add(
    stone.material,
    frame('page-architrave', [[0.13, -0.02], [0.13, 0.05], [0.1, 0.07], [0.07, 0.05], [0.03, 0.045], [0, 0.028], [0, -0.02]], W - 0.012, H - 0.012),
    { x: p.x, y: p.y, ...t },
  );
  b.add(stone.material, slab(W + 0.46, 0.1, 0.26, 0.016), { x: p.x, y: y0 - 0.17, z: 0.1, ...t, grime: 0.16 });
  for (const q of [-0.5, -0.17, 0.17, 0.5])
    b.add(
      stone.material,
      once('sill-block', [], () => sawn([[0, 0], [0.09, 0.03], [0.12, 0.09], [0.12, 0.13], [0, 0.13]], 0.09)),
      { x: p.x + q * W * 0.98, y: y0 - 0.35, ry: -Math.PI / 2, ...t },
    );
  const frieze = [y1 + 0.13, 3.86], h = frieze[1] - frieze[0];
  b.add('wood_painted', slab(W + 0.24, h, 0.05, 0.008), { x: p.x, y: (frieze[0] + frieze[1]) / 2, z: 0.03, tint: s.sash, grime: 0.06 });
  const word = raisedWord(spec.sign, {
    face: { messenger: 'gill', arxiv: 'baskerville', home: 'copperplate' }[spec.site] || 'caslon',
    height: Math.min(0.3, h * 0.92),
    depth: 0.022,
    spacing: 0.14,
    maxWidth: W * 0.8,
  });
  b.add('brass', word.geometry, { x: p.x, y: (frieze[0] + frieze[1]) / 2, z: 0.054, tint: [1.25, 1.1, 0.8] });
  hood(b, { x: p.x, y: 3.85, w: W + 0.24, out: 0.09, stone, k: 0.8 });
  if (spec.site === 'messenger')
    bladeSign(b, ctx, {
      x: p.x - L.side * (W / 2 + 0.24),
      y: 2.9,
      z: 0.02,
      shape: 'round',
      reach: 0.66,
      paint: s.sash,
      draw: (g, w, hh) => {
        g.fillStyle = '#f0e6cf';
        g.fillRect(w * 0.22, hh * 0.32, w * 0.56, hh * 0.36);
        g.strokeStyle = '#7a3a2a';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(w * 0.22, hh * 0.32);
        g.lineTo(w * 0.5, hh * 0.54);
        g.lineTo(w * 0.78, hh * 0.32);
        g.stroke();
      },
    });
}
