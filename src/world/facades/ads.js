// Painted advertisements on side walls, a hundred years old and thirty years out of date. The paint sits on real bricks:
// it fades and is lost brick by brick, and the joints show through.
import { fitText } from '../../materials/signs.js';

const BRICK = [22.5, 7.5]; // cm, as in assets/surfaces/brick
// [big word in the middle, line above it, line below it]
const ADS = [
  ['MODEMS', 'OLD & NEW', 'REPAIRED WHILE YOU WAIT'],
  ['WEBRINGS', 'ALL SIZES OF', 'JOINED & MENDED'],
  ['GUESTBOOKS', 'BOUND IN CLOTH', 'SIGN ONE TODAY'],
  ['HIT COUNTERS', 'WOUND · SET · RESET', 'YOU ARE VISITOR 000417'],
  ['FRAMES & TABLES', 'FOR EVERY HOME PAGE', 'EST. 1996'],
  ['FAVICONS', 'CUT TO SIZE', 'SIXTEEN TO THE INCH'],
  ['BANNERS', 'HAND PAINTED', '468 x 60 A SPECIALTY'],
  ['DIAL-UP', 'QUIET AFTER THE TONE', 'ONE LINE PER FAMILY'],
  ['BEST VIEWED', 'THIS WALL IS', 'IN 800 x 600'],
  ['RAM', 'FRESH', 'BY THE POUND'],
];
// [ground, letters, small letters]: paint that has been fading toward the wall for decades
const PAINTS = [['#2b2f2c', '#c9bd9f', '#b8a884'], ['#7e6d45', '#3a2f22', '#4a3a28'], ['#5e2a22', '#d0c19d', '#bda978'], ['#39443a', '#cfc6a4', '#c2a765'], ['#b3a88c', '#26332f', '#4c2f26'], [null, '#cdc4ae', '#c1b699']];
const FACES = ['bold {}px "Rockwell"', 'bold {}px "Copperplate"', 'bold {}px "Futura"', '{}px "Phosphate"', 'bold {}px "DIN Condensed"', 'bold {}px "Gill Sans"'];

/** Where an advertisement goes on a side wall that is open for `open` metres below `side`. The part next to the street is what people see. */
export function planAd(rng, { d, open, side, street }) {
  const height = Math.min(open - 1.6, 5.4), width = Math.min(d - 4.2, height * rng.range(1.5, 1.9));
  return { rng, x: street * (d / 2 - width / 2 - 0.7), y: side - 0.8 - height / 2, width, height, paint: paintedAd };
}

/** Paints it on the wall of `b`, plane z = 0. `wall` is the tint of the bricks. */
function paintedAd(b, signs, { rng, x, y, width, height }, wall) {
  const words = rng.pick(ADS), [ground, big, small] = rng.pick(PAINTS), face = rng.pick(FACES), slant = rng.chance(0.3);
  signs.add(b, { width, height, sharpness: 72, x, y, z: 0.006 }, (g, w, h) => {
    if (ground) { g.fillStyle = ground; g.fillRect(0, 0, w, h); g.strokeStyle = small; g.lineWidth = 7; g.strokeRect(16, 16, w - 32, h - 32); }
    const pad = w * 0.075, rows = height > 3.4 ? [[words[1], 0.17, 0.13], [words[0], 0.5, 0.36], [words[2], 0.83, 0.11]] : [[words[0], 0.4, 0.46], [words[1], 0.8, 0.2]];
    for (const [text, at, tall] of rows) {
      const main = text === words[0];
      fitText(g, text, main ? face : FACES[5], w - 2 * pad, h * tall * 1.15, main ? 0.02 : 0.07);
      g.save();
      g.translate(w / 2, h * at);
      if (slant && main) g.transform(1, -0.09, 0, 1, 0, 0);
      if (main && ground) { g.fillStyle = small; g.fillText(text, h * 0.012, h * 0.016); }
      g.fillStyle = main ? big : small;
      g.fillText(text, 0, 0);
      g.restore();
    }
    weather(g, w, h, rng, { left: (x - width / 2) * 100, top: (y + height / 2) * 100, wall });
  });
}

/** Loses paint brick by brick and draws the joints. left/top place the canvas on the wall's own bricks. All as chances or shares:
 *  wear: bricks lost anywhere; bald: in the middle of one of the `blots`; edge: along the border. With `wall`, the tint of the bricks,
 *  the paint that is left fades toward them by at least `fade`. mottle: how much one brick differs from the next. */
export function weather(g, w, h, rng, { left, top, wear = 0.05, bald = 0.26, edge = 0.4, blots = 9, wall = null, fade = 0.1, joints = 0.42, mottle = 1 }) {
  const [bw, bh] = BRICK, bare = Array.from({ length: blots }, () => [rng.range(0, w), rng.range(0, h), rng.range(0.1, 0.32) * Math.min(w, h * 1.6)]);
  const from = Math.floor((top - h) / bh), to = Math.ceil(top / bh), brick = wall && wall.map((v) => Math.round(210 * v ** (1 / 2.2))).join(',');
  for (let row = from; row < to; row++) {
    const shift = (((row % 2) + 2) % 2) * 0.5, y = top - (row + 1) * bh;
    for (let col = Math.floor(left / bw - 1); col < (left + w) / bw + 1; col++) {
      const x = (col + shift) * bw - left, cx = x + bw / 2, cy = y + bh / 2;
      const gone = bare.reduce((s, [px, py, r]) => Math.max(s, 1 - Math.hypot(cx - px, (cy - py) * 1.6) / r), 0);
      const chance = wear + gone * bald + Math.max(0, 1 - Math.min(cx, w - cx, cy, h - cy) / 34) * edge;
      if (rng() < chance) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(x - 0.3, y - 0.3, bw + 0.6, bh + 0.6); continue; }
      g.globalCompositeOperation = 'source-atop';
      if (brick) { g.fillStyle = `rgba(${brick},${Math.min(0.72, fade + gone * 0.55 + rng() * 0.2).toFixed(2)})`; g.fillRect(x, y, bw, bh); }
      const t = (rng() - 0.5) * mottle;
      g.fillStyle = t > 0 ? `rgba(255,240,215,${t * 0.24})` : `rgba(30,18,12,${-t * 0.42})`;
      g.fillRect(x, y, bw, bh);
      g.fillStyle = `rgba(38,28,22,${joints})`;
      g.fillRect(x, y, bw, 1.1); g.fillRect(x, y, 1.1, bh);
    }
  }
  g.globalCompositeOperation = 'source-over';
}
