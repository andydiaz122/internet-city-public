// Three small drawings in ink: where two guesses lay beside an answer, a row of squares for every question of a board, and a stretch of a line for something that is only known roughly.
const INK = '#000', GREY = '#555', FONT = '"Times New Roman",Times,serif';
const label = (k, x, y, text, anchor = 'middle', fill = GREY) => k.svg('text', { x, y, 'text-anchor': anchor, 'font-family': FONT, 'font-size': 15, fill }, text);
const picture = (k, { width, height, alt, style = 'display:block;max-width:100%;height:auto;margin:0 0 .5em;' }, ...parts) => k.svg('svg', { viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': alt, style }, ...parts.flat(9).filter(Boolean));
const LINE = { left: 34, right: 366, y: 34 };

/** The line from one end of the answers to the other: my guess above it, the stranger's below, the answer as a full circle on it.
 *  @param {{steps:string[], mine:number, other:number, you:number}} o  steps: what stands at the ends and between; the rest from 0 to 1 */
export function guessLine(k, { steps, mine, other, you }) {
  const at = (v) => LINE.left + (LINE.right - LINE.left) * v, ends = (v) => (v < 0.12 ? 'start' : v > 0.88 ? 'end' : 'middle'), { y } = LINE;
  const pin = (v, up) => k.svg('path', { d: `M${at(v)} ${y + up * 3}l-5 ${up * 9}h10z`, fill: up < 0 ? INK : '#fff', stroke: INK, 'stroke-width': 1 });
  return picture(k, { width: 400, height: 84, alt: `On a line from ${steps[0]} to ${steps.at(-1)}: my guess at ${Math.round(100 * mine)} of 100, a stranger’s at ${Math.round(100 * other)}, your answer at ${Math.round(100 * you)}` },
    k.svg('path', { d: `M${LINE.left} ${y}H${LINE.right}`, stroke: INK, 'stroke-width': 1 }),
    steps.map((_, i) => k.svg('path', { d: `M${at(i / (steps.length - 1))} ${y - 4}v8`, stroke: INK, 'stroke-width': 1 })),
    pin(mine, -1), pin(other, 1), k.svg('circle', { cx: at(you), cy: y, r: 5, fill: INK }),
    label(k, at(mine) + (ends(mine) === 'start' ? -5 : ends(mine) === 'end' ? 5 : 0), y - 17, 'my guess', ends(mine)), label(k, at(other) + (ends(other) === 'start' ? -5 : ends(other) === 'end' ? 5 : 0), y + 26, 'a stranger’s', ends(other)),
    steps.length > 1 && [label(k, LINE.left - 10, y + 5, steps[0], 'end', INK), label(k, LINE.right + 10, y + 5, steps.at(-1), 'start', INK)]);
}

const CELL = 15, SQUARE = 10, ROW = 40; // px; so many questions to a row
/** Two rows of squares, one column for every question: full where that guess was right or nearer, half where it was a toss.
 *  @param {{city:number, stranger:number}[]} right */
export function squares(k, right, { verdictAt = 0 } = {}) {
  const lines = Math.ceil(right.length / ROW), left = 92, width = left + Math.min(ROW, right.length) * CELL + 8, height = lines * 46, x = (i) => left + (i % ROW) * CELL, top = (i) => Math.floor(i / ROW) * 46;
  const cell = (i, y, v) => [k.svg('rect', { x: x(i) + 0.5, y: y + 0.5, width: SQUARE, height: SQUARE, fill: '#fff', stroke: INK, 'stroke-width': 1 }), v > 0 && k.svg('rect', { x: x(i) + 0.5, y: y + 0.5, width: SQUARE * v, height: SQUARE, fill: INK })];
  return picture(k, { width, height, alt: `${right.length} questions, in the order asked` },
    Array.from({ length: lines }, (_, l) => [label(k, 0, l * 46 + 12, 'The city', 'start'), label(k, 0, l * 46 + 31, 'A stranger', 'start')]),
    right.map((r, i) => [cell(i, top(i) + 2, r.city), cell(i, top(i) + 21, r.stranger)]),
    verdictAt > 0 && verdictAt < right.length && verdictAt % ROW > 0 && k.svg('path', { d: `M${x(verdictAt) - 2} ${top(verdictAt - 1)}v36`, stroke: INK, 'stroke-width': 1, 'stroke-dasharray': '2 2' }));
}

/** Compared with others: the middle stroke is their average, the line ends three steps (standard deviations) away on both sides; grey is where the visitor probably stands.
 *  @param {{low:number, middle:number, high:number}} o  in steps from the average */
export function besideOthers(k, { low, middle, high }) {
  const width = 200, y = 10, at = (v) => width / 2 + (Math.max(-3, Math.min(3, v)) * width) / 6.4;
  return picture(k, { width, height: 20, style: 'display:inline-block;vertical-align:-.25em;width:min(200px,36vw);height:auto;', alt: `Between ${low.toFixed(1)} and ${high.toFixed(1)} steps from the average of others, most likely ${middle.toFixed(1)}` },
    k.svg('path', { d: `M4 ${y}H${width - 4}`, stroke: INK, 'stroke-width': 1 }),
    k.svg('rect', { x: at(low), y: y - 4, width: Math.max(2, at(high) - at(low)), height: 8, fill: '#bbb' }),
    k.svg('path', { d: `M${width / 2} ${y - 8}v16`, stroke: INK, 'stroke-width': 1 }),
    k.svg('path', { d: `M${at(middle)} ${y - 6}v12`, stroke: INK, 'stroke-width': 3 }));
}
