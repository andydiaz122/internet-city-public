// The board of words: one picture of all five-step lines at once. Every line is a piece of a normal curve, and the curves hang together, so an answer to one
// line moves the guess for all the others. On top of that the picture learns how this person uses the five steps (often the outer ones, or always the middle).
import { bell, chances, pieces } from './normal.js';

const CLASS = [2, 1, 0, 1, 2]; // outer, inner, middle
const LEAST = 0.05; // no line is ever quite certain
/** Nothing is thought less likely than `floor`, and the five still add up to one. */
export const lift = (p, floor) => p.map((x) => floor + (1 - 5 * floor) * x);

/** @param {{ids:string[], shares:number[][], related:number[][], tuning:{spread:number, width:number, steps:number, floor:number}}} o
 *  shares: per line how many people give each of the five answers; related: how the lines hang together (1 on the diagonal) */
export function createPicture({ ids, shares, related, tuning }) {
  const at = new Map(ids.map((id, i) => [id, i])), curves = shares.map(pieces), root = lower(related), size = ids.length;
  let kept = begin();
  function begin() { return { order: [], steps: [], weight: ids.map(() => new Float64Array(size)), cov: related.map((row) => Float64Array.from(row)) }; }

  /** How much every earlier answer weighs for each line of `order`. It does not depend on the answers, so the same way through the lines is worked out once. */
  function plan(order) {
    const same = order.slice(0, kept.order.length).every((j, t) => j === kept.order[t]);
    if (!same) kept = begin();
    for (const j of order.slice(kept.order.length)) kept = { ...kept, order: [...kept.order, j], steps: [...kept.steps, step(kept, j)] };
    return kept.steps.slice(0, order.length);
  }
  /** Takes line j as known from here on. */
  function step({ weight, cov }, j) {
    const row = Float64Array.from(cov[j]), mine = Float64Array.from(weight[j]), v = curves[j].size;
    for (let i = 0; i < size; i++) {
      const g = row[i] / (row[j] + 1e-6);
      for (let h = 0; h < size; h++) { weight[i][h] -= g * mine[h]; cov[i][h] -= g * row[h]; }
      weight[i][j] += g;
    }
    return { line: j, mine, open: Math.max(LEAST, row[j]), wide: Math.sqrt(Math.max(LEAST, 1 - (1 - row[j]) / (v * v))) };
  }
  /** The chances of every line, each from the answers before it. Only the last answer may still be open. */
  function follow(lines, answers) {
    const steps = plan(lines.map(({ id }) => at.get(id))), seen = [0, 0, 0], due = [0, 0, 0], place = new Float64Array(size);
    let off = 0;
    return steps.map(({ line, mine, open, wide }, t) => {
      let mid = 0;
      for (let h = 0; h < t; h++) mid += mine[steps[h].line] * place[steps[h].line];
      const { borders, places, size: v } = curves[line], a = answers[t], plain = chances(borders, mid / v, wide * (t ? tuning.spread : 1));
      const own = t ? chances(borders, mid / v, wide * tuning.spread * Math.sqrt((tuning.width + off) / (tuning.width + t))) : plain;
      const used = own.map((p, i) => p * (tuning.steps + seen[CLASS[i]]) / (tuning.steps + due[CLASS[i]])), sum = used.reduce((x, y) => x + y, 0);
      if (a) {
        place[line] = places[a - 1]; off += (place[line] - mid) ** 2 / open; seen[CLASS[a - 1]]++;
        lift(plain, tuning.floor).forEach((p, i) => { due[CLASS[i]] += p; });
      }
      return lift(used.map((p) => p / sum), tuning.floor);
    });
  }
  /** Answers of a made-up person whose lines hang together as they do among people. */
  function invent(lines, toss) {
    const e = ids.map(() => bell(toss)), all = root.map((row, i) => { let z = 0; for (let k = 0; k <= i; k++) z += row[k] * e[k]; return 1 + [1, 2, 3, 4].filter((b) => z > curves[i].borders[b]).length; });
    return lines.map(({ id }) => all[at.get(id)]);
  }
  return { has: ({ id }) => at.has(id), behind: (line, lines) => lines.length, stranger: ({ id }) => lift(shares[at.get(id)], tuning.floor), follow, invent };
}

/** The lower triangle L with L * L' = m. */
function lower(m) {
  const root = m.map((row) => new Float64Array(row.length));
  for (let i = 0; i < m.length; i++) for (let j = 0; j <= i; j++) {
    let s = m[i][j];
    for (let k = 0; k < j; k++) s -= root[i][k] * root[j][k];
    root[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-6)) : s / root[j][j];
  }
  return root;
}
