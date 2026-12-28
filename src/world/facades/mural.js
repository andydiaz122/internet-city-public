// Murals on the bare sides of new buildings: one flat colour, one big sign everybody knows from the screen.
import { fitText } from '../../materials/signs.js';
import { weather } from './ads.js';

const POINTER = [
  '#', '##', '#.#', '#..#', '#...#', '#....#', '#.....#', '#......#', '#.......#', '#........#', '#.....#####', '#..#..#', '#.# #..#', '##  #..#', '#    #..#', '     #..#', '      ##',
];

/** Beside the street, a little way down from the edge of the roof. `square`: everybody in the square sees it. */
export function planMural(rng, { d, open, side, street, square }) {
  const height = Math.min(open - 5, 11.5), width = Math.min(d - 3, height * 0.78);
  return { rng, x: street * (d / 2 - width / 2 - 0.9), y: side - 1.1 - height / 2, width, height, paint: square || rng.chance(0.5) ? pointer : progress };
}

const paintedOver = (draw) => (b, signs, { rng, x, y, width, height }, wall) => signs.add(b, { width, height, sharpness: 64, x, y, z: 0.006 }, (g, w, h) => {
  draw(g, w, h);
  weather(g, w, h, rng, { left: (x - width / 2) * 100, top: (y + height / 2) * 100, wall, wear: 0.008, bald: 0.16, edge: 0.05, blots: 7, fade: 0.05, joints: 0.3, mottle: 0.45 });
});

const pointer = paintedOver((g, w, h) => {
  g.fillStyle = '#c2872f'; g.fillRect(0, 0, w, h);
  const size = Math.min((h * 0.7) / POINTER.length, (w * 0.62) / 11), left = (w - size * 9.5) / 2, top = h * 0.07;
  const pixels = (dx, dy, tone) => POINTER.forEach((row, j) => [...row].forEach((c, i) => { if (c !== ' ' && tone(c)) { g.fillStyle = tone(c); g.fillRect(left + (i + dx) * size, top + (j + dy) * size, size + 0.5, size + 0.5); } }));
  pixels(1, 1, () => '#8f5a22');
  pixels(0, 0, (c) => (c === '#' ? '#1d1b1a' : '#efe7d6'));
  words(g, 'YOU ARE HERE', w, h * 0.885, h * 0.13, '#1d1b1a');
});

const progress = paintedOver((g, w, h) => {
  g.fillStyle = '#3d5148'; g.fillRect(0, 0, w, h);
  const x = w * 0.1, y = h * 0.42, wide = w * 0.8, high = h * 0.13, rim = h * 0.014, n = 12, step = (wide - 4 * rim) / n;
  g.fillStyle = '#e9e0cb'; g.fillRect(x, y, wide, high);
  g.fillStyle = '#3d5148'; g.fillRect(x + rim, y + rim, wide - 2 * rim, high - 2 * rim);
  g.fillStyle = '#d99a3c'; for (let i = 0; i < n - 1; i++) g.fillRect(x + 2 * rim + i * step, y + 2 * rim, step * 0.8, high - 4 * rim);
  words(g, '99 %', w, h * 0.22, h * 0.24, '#e9e0cb');
  words(g, 'ALMOST THERE', w, h * 0.68, h * 0.12, '#e9e0cb');
});

function words(g, text, w, y, high, colour) {
  g.fillStyle = colour;
  fitText(g, text, 'bold {}px "Futura"', w * 0.8, high, 0.03);
  g.fillText(text, w / 2, y);
}
