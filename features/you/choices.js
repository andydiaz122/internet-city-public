// The board of taste: a yes or no to one thing, or a choice between two. Every mark of a thing (a kind, a length, a source) gets a weight of its own, which starts
// at nothing and moves with each choice; a single thing also has the mark "yes" for people who say yes more often than others.
import { bell, chanceOf, odds, within } from './normal.js';

/** Second thing minus first thing; for a single thing its marks and "yes". */
export function marksOf({ marks }) {
  const x = new Map(), add = (list, by) => list.forEach((m) => x.set(m, (x.get(m) ?? 0) + by));
  if (marks.length === 2) { add(marks[0], -1); add(marks[1], 1); } else { add(marks[0], 1); x.set('yes', 1); }
  return [...x].filter(([, by]) => by !== 0);
}
/** @param {{shares:Object<string,number>, tuning:{prior:number, edge:number}}} o shares: how many people say yes, or take the second thing; one half where nothing is published */
export function createChoices({ shares = {}, tuning }) {
  const start = tuning.prior ** 2, base = ({ id }) => within(shares[id] ?? 0.5, tuning.edge);
  const both = (p) => { const q = within(p, tuning.edge); return [1 - q, q]; };
  /** One step of learning per choice (the usual one for a logistic model whose weights are uncertain). */
  function follow(rows, answers) {
    const weight = new Map(), doubt = new Map();
    return rows.map((row, i) => {
      const x = marksOf(row), plain = odds(base(row)), push = x.reduce((s, [m, by]) => s + (weight.get(m) ?? 0) * by, 0), loose = x.reduce((s, [m, by]) => s + (doubt.get(m) ?? start) * by * by, 0);
      if (answers[i] !== undefined) {
        const p = chanceOf(plain + push);
        for (const [m, by] of x) { const left = 1 / (1 / (doubt.get(m) ?? start) + p * (1 - p) * by * by); doubt.set(m, left); weight.set(m, (weight.get(m) ?? 0) + left * (answers[i] - p) * by); }
      }
      return both(chanceOf(plain + push / Math.sqrt(1 + Math.PI * loose / 8)));
    });
  }
  function invent(rows, toss) {
    const taste = new Map(), own = (m) => { if (!taste.has(m)) taste.set(m, tuning.prior * bell(toss)); return taste.get(m); };
    return rows.map((row) => (toss() < chanceOf(odds(base(row)) + marksOf(row).reduce((s, [m, by]) => s + own(m) * by, 0)) ? 1 : 0));
  }
  return { has: () => true, behind: (row, rows) => rows.length, stranger: (row) => both(base(row)), follow, invent };
}
