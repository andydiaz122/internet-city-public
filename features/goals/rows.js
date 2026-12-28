// The hundred as small figures in rows of ten: in what order they stand, what became of them, and whose way a change has changed.
const RANK = { through: 0, unknown: 1 }, keyOf = ({ fate, at }) => `${fate} ${at}`;

/** Those who got through come first, then those who came farthest. @param {object[]} figures from hundred()  @param {string[]} chain the steps in order */
export function inOrder(figures, chain) {
  const far = (f) => (f.fate in RANK ? RANK[f.fate] : 2 + chain.length - chain.indexOf(f.at));
  return figures.map((f, i) => [f, i]).sort(([a, i], [b, j]) => far(a) - far(b) || i - j).map(([f]) => f);
}

/** How many share a fate, in the same order: { fate, at, many, again }. again: so many of them needed another try on the way. */
export function piles(figures, chain) {
  const found = new Map();
  for (const f of inOrder(figures, chain)) {
    const pile = found.get(keyOf(f)) ?? { fate: f.fate, at: f.at, many: 0, again: 0 };
    found.set(keyOf(f), { ...pile, many: pile.many + 1, again: pile.again + (f.again.length ? 1 : 0) });
  }
  return [...found.values()];
}

/** The same hundred after one thing has changed. As many as possible keep their way; the others are marked with `changed`. No dice: the same two
 *  walks always mark the same ones. */
export function compared(before, after) {
  const left = new Map();
  for (const f of before) left.set(keyOf(f), (left.get(keyOf(f)) ?? 0) + 1);
  return after.map((f) => { const n = left.get(keyOf(f)) ?? 0; left.set(keyOf(f), n - 1); return { ...f, changed: n <= 0 }; });
}

const FIGURE = 'M5 .8a2 2 0 1 1 0 4a2 2 0 0 1 0-4ZM2.7 5.6h4.6q1 0 1 1v5.6H7.1V19H5.4v-5.9h-.8V19H2.9v-6.8H1.7V6.6q0-1 1-1Z';
const WIDE = 13, HIGH = 23, GAP = 11, MARK = '#ffe45c'; // the yellow of a marked word
const LOOK = { through: { fill: '#000' }, unknown: { fill: '#fff', stroke: '#000', 'stroke-width': 0.7 }, stopped: { fill: '#bbb' }, elsewhere: { fill: '#bbb' } };

/** Blocks of ten by five, or ten by ten where there are a thousand. @returns {{x:number, y:number}[]} */
export function places(many) {
  const rows = many > 100 ? 10 : 5, across = many > 100 ? 5 : 2, block = rows * 10;
  return Array.from({ length: many }, (_, i) => { const b = Math.floor(i / block), n = i % block; return { x: (b % across) * (10 * WIDE + GAP) + (n % 10) * WIDE, y: Math.floor(b / across) * (rows * HIGH + GAP) + Math.floor(n / 10) * HIGH }; });
}

/** @param k the kit of a sheet  @param {object[]} figures in the order in which they are to stand  @param {string} says what the picture shows, in words */
export function drawRows(k, figures, says) {
  const at = places(figures.length), right = Math.max(...at.map((p) => p.x)) + WIDE, low = Math.max(...at.map((p) => p.y)) + HIGH;
  return k.svg('svg', { viewBox: `0 0 ${right} ${low}`, role: 'img', 'aria-label': says, style: 'display:block;width:100%;max-width:27em;margin:.2em 0 .9em;' }, figures.map((f, i) => k.svg('g', { transform: `translate(${at[i].x} ${at[i].y})` },
    f.changed ? k.svg('rect', { x: -0.6, y: -0.6, width: 11.2, height: 21, fill: MARK }) : null, k.svg('path', { d: FIGURE, ...LOOK[f.fate] }))));
}
