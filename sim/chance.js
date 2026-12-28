// Luck that is drawn by name. The same names always give the same number, in any order and
// in any branch of a play. So one sentence can be changed while the luck of the evening stays.

const FULL = 2 ** 53;
const BETWEEN = '\u001f';

/** 53 bits out of a text (cyrb53 by bryc, public domain). */
export function hash(text, seed = 0) {
  let a = 0xdeadbeef ^ seed;
  let b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/** `const draw = luck('evening-41'); draw('ines', 12, 'who speaks')` gives a number from 0 up to 1. */
export function luck(seed) {
  const start = String(seed);
  const draw = (...names) => hash([start, ...names].join(BETWEEN)) / FULL;
  draw.seed = start;
  /** Luck of its own for one part, so that two parts never share a number by accident. */
  draw.for = (...names) => luck(hash([start, ...names].join(BETWEEN)).toString(36));
  return draw;
}

export const pick = (u, list) => list[Math.min(list.length - 1, Math.floor(u * list.length))];

/**
 * One of the items, each as likely as its weight. Every item draws a number of its own by name, and the shortest
 * wait wins. So one item more or less changes what happens only when it would have won itself.
 */
export function race(draw, what, items, weight = () => 1, nameOf = String) {
  let first;
  let shortest = Infinity;
  for (const item of items) {
    const w = weight(item);
    if (!(w > 0)) continue;
    const wait = -Math.log(1 - draw(what, nameOf(item))) / w;
    if (wait < shortest) { shortest = wait; first = item; }
  }
  return first;
}

/** The order that luck gives a list. The list itself stays as it is. */
export const shuffled = (draw, name, list) =>
  list.map((item, i) => [draw(name, i), item]).sort((x, y) => x[0] - y[0]).map(([, item]) => item);

const LOW = 0.02425;
const A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
const B = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
const C = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
const D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
const along = (list, x) => list.reduce((sum, k) => sum * x + k, 0);

/** A standard normal number out of one even one (Acklam's formula). More luck always gives the larger number. */
export function normal(u) {
  const p = Math.min(1 - 1e-12, Math.max(1e-12, u));
  if (p < LOW) {
    const q = Math.sqrt(-2 * Math.log(p));
    return along(C, q) / (along(D, q) * q + 1);
  }
  if (p > 1 - LOW) return -normal(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return (along(A, r) * q) / (along(B, r) * r + 1);
}

export const lognormal = (u, median, sigma) => median * Math.exp(sigma * normal(u));
