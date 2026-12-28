// The sign writer: painted, gilded and raised names. Drawing units are centimetres, as everywhere in ctx.signs.
import { random } from '../../geometry/random.js';
import { fitText } from '../../materials/signs.js';

/** Typefaces by the kind of shop that would order them. {} is the size. */
export const FACES = {
  grotesque: '700 {}px "Gill Sans"',
  gill: '600 {}px "Gill Sans"',
  futura: '500 {}px Futura',
  futuraBold: '700 {}px Futura',
  condensed: '{}px "DIN Condensed"',
  din: '{}px "DIN Alternate"',
  clarendon: '700 {}px "Superclarendon"',
  rockwell: '700 {}px Rockwell',
  didot: '700 {}px Didot',
  bodoni: '700 {}px "Bodoni 72"',
  caslon: '{}px "Big Caslon"',
  baskerville: '600 {}px Baskerville',
  copperplate: '700 {}px Copperplate',
  engraved: '{}px "Academy Engraved LET"',
  hoefler: '900 {}px "Hoefler Text"',
  optima: '700 {}px Optima',
  typewriter: '600 {}px "American Typewriter"',
  painter: '{}px SignPainter',
  script: '700 {}px "Snell Roundhand"',
  brush: 'italic {}px "Brush Script MT"',
  savoye: '{}px "Savoye LET"',
  chalk: '{}px Chalkduster',
  chalkboard: '700 {}px "Chalkboard SE"',
  hand: '700 {}px "Bradley Hand"',
  marker: '{}px "Marker Felt"',
  phosphate: '{}px Phosphate',
  impact: '{}px Impact',
  rounded: '{}px "Arial Rounded MT Bold"',
  helvetica: '700 {}px "Helvetica Neue"',
  avenir: '700 {}px "Avenir Next"',
  avenirCondensed: '700 {}px "Avenir Next Condensed"',
  times: '400 {}px "Times New Roman"',
  verdana: '700 {}px Verdana',
  menlo: '700 {}px Menlo',
  comic: '700 {}px "Comic Sans MS"',
  trebuchet: '700 {}px "Trebuchet MS"',
  luminari: '{}px Luminari',
  palatino: '700 {}px Palatino',
  charter: '900 {}px Charter',
};

/** Signs are ordered as "NAME  what they do": the loud part and the quiet part. */
export function splitName(sign) {
  const m = /^([^a-z]{4,}?)\s+([a-z].*)$/.exec(sign.trim());
  return m ? { name: m[1].trim(), trade: m[2].trim() } : { name: sign.trim(), trade: '' };
}

function gold(g, y0, y1) {
  const s = g.createLinearGradient(0, y0, 0, y1);
  [['#fff3c4', 0], ['#e9be5a', 0.3], ['#a8741f', 0.52], ['#f3d27c', 0.6], ['#c48f31', 0.82], ['#8a5a17', 1]].forEach(([c, t]) => s.addColorStop(t, c));
  return s;
}

/** One line of lettering, centred at x, y.
 *  style 'gilt': gold leaf with a dark block shade; 'shade': flat paint with a block shade; 'line': paint with a thin outline; 'plain'. */
export function paintLine(g, text, { face = 'gill', x, y, w, h, ink = '#f4efe2', shade = 'rgba(0,0,0,.55)', style = 'plain', spacing = 0.06, seed = text }) {
  g.save();
  const size = fitText(g, text, FACES[face] || FACES.gill, w, h, spacing);
  g.translate(x + (spacing * size) / 2, y); // letter spacing trails the last letter
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const drop = size * 0.075;
  if (style === 'gilt' || style === 'shade') {
    g.fillStyle = shade;
    for (let i = 6; i > 0; i--) g.fillText(text, -(drop * i) / 6, (drop * i) / 6);
  }
  if (style === 'gilt') {
    g.strokeStyle = '#2a1a08';
    g.lineWidth = size * 0.035;
    g.strokeText(text, 0, 0);
    g.fillStyle = gold(g, -size * 0.4, size * 0.4);
  } else g.fillStyle = ink;
  if (style === 'line') {
    g.strokeStyle = shade;
    g.lineWidth = size * 0.06;
    g.strokeText(text, 0, 0);
  }
  g.fillText(text, 0, 0);
  g.restore();
  return size;
}

/** Text at a fixed size with the middle of its ink at x, y: for paint that has to lie exactly behind solid letters. */
export function paintInk(g, text, { face = 'gill', size, spacing = 0, ink, x, y }) {
  g.save();
  g.font = (FACES[face] || FACES.gill).replace('{}', size.toFixed(2));
  g.letterSpacing = `${(spacing * size).toFixed(2)}px`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const m = g.measureText(text);
  g.fillStyle = ink;
  g.fillText(text, x - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  g.restore();
}

/** The same colour with less light on it. */
export const dimmed = (hex, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).join(',')})`;

/** Years of weather: flecks of paint gone, and a few vertical runs. Only touches what is already painted. */
export function age(g, w, h, amount, seed) {
  if (amount <= 0) return;
  const r = random('age-' + seed);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 9 * amount * Math.max(1, w / 100); i++) {
    g.fillStyle = `rgba(35,26,16,${r.range(0.03, 0.12)})`;
    const x = r.range(0, w), t = r.range(0.5, 2.4);
    g.fillRect(x, 0, t, h * r.range(0.3, 1));
  }
  for (let i = 0; i < 60 * amount * Math.max(1, w / 100); i++) {
    g.fillStyle = r.chance(0.6) ? `rgba(30,24,18,${r.range(0.12, 0.4)})` : `rgba(235,225,205,${r.range(0.1, 0.3)})`;
    g.fillRect(r.range(0, w), r.range(0, h), r.range(0.15, 0.9), r.range(0.15, 0.6));
  }
  g.restore();
}

/** The name over a shop, straight on the painted board. Trade in smaller letters at both ends or below. */
export function paintFascia(ctx, b, { sign, width, height, look, seed, aged = 0.6, tall = false, ...place }) {
  const { name, trade } = splitName(sign), l = look.lettering;
  ctx.signs.add(b, { width, height, sharpness: 200, ...place }, (g, w, h) => {
    const base = { ink: l.ink, style: l.style, shade: l.shade, seed };
    if (trade) {
      const words = trade.split(/\s*&\s*/),
        both = words.length > 1;
      const middle = w * (both ? 0.56 : 0.66), side = (w - middle) / 2;
      paintLine(g, name, { ...base, face: l.face, spacing: l.spacing, x: both ? w / 2 : middle / 2 + w * 0.02, y: h * 0.52, w: middle * 0.94, h: h * 0.9 });
      const small = {
        ...base,
        face: l.second || 'script',
        style: l.style === 'gilt' ? 'gilt' : 'plain',
        spacing: 0.01,
        w: side * 0.86,
        h: h * 0.5,
        y: h * 0.52,
      };
      if (both) {
        paintLine(g, words[0], { ...small, x: side * 0.52 });
        paintLine(g, words[1], { ...small, x: w - side * 0.52 });
      } else paintLine(g, trade, { ...small, w: side * 1.8, h: h * 0.62, x: w - side * 0.98 });
    } else
      paintLine(g, name, {
        ...base,
        face: l.face,
        spacing: l.spacing,
        x: w / 2,
        y: h * 0.52,
        w: w * 0.86,
        h: h * (l.size || (/[a-z]/.test(name) ? 0.8 : tall ? 1.28 : 0.98)),
      });
    age(g, w, h, aged, seed);
  });
}
