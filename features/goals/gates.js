// The arithmetic of a way with several gates: how likely one person gets through, given published shares and what the person told.
// No data, no words and no chance numbers: the same input always gives the same output.

const ROOT = Math.sqrt(2 * Math.PI), LEAST = 1e-9;
const height = (x) => Math.exp(-x * x / 2) / ROOT;

/** Share of a bell curve that lies below x. (Hart 1968 in the form of West 2005, exact to 14 places.) */
export function normal(x) {
  const a = Math.abs(x);
  if (a > 37) return x > 0 ? 1 : 0;
  const top = (((((0.0352624965998911 * a + 0.700383064443688) * a + 6.37396220353165) * a + 33.912866078383) * a + 112.079291497871) * a + 221.213596169931) * a + 220.206867912376;
  const low = ((((((0.0883883476483184 * a + 1.75566716318264) * a + 16.064177579207) * a + 86.7807322029461) * a + 296.564248779674) * a + 637.333633378831) * a + 793.826512519948) * a + 440.413735824752;
  const above = Math.exp(-a * a / 2) * (a < 7.07106781186547 ? top / low : 1 / (ROOT * (a + 1 / (a + 2 / (a + 3 / (a + 4 / (a + 0.65)))))));
  return x > 0 ? 1 - above : above;
}
const poly = (list, x) => list.reduce((sum, c) => sum * x + c, 0);
const A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], B = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572, 1];
const C = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], D = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416, 1];
/** The place on the bell curve below which the share p lies. (Acklam, then one step of Halley.) */
export function inverse(p) {
  if (!(p > 0 && p < 1)) throw new RangeError('A share must lie between 0 and 1.');
  const tail = (q) => { const x = Math.sqrt(-2 * Math.log(q)); return poly(C, x) / poly(D, x); }, q = p - 0.5;
  const x = p < 0.02425 ? tail(p) : p > 0.97575 ? -tail(1 - p) : poly(A, q * q) * q / poly(B, q * q);
  const off = (normal(x) - p) / height(x);
  return x - off / (1 + x * off / 2);
}

function solve(matrix, right) {
  const n = right.length, rows = matrix.map((row, i) => [...row, right[i]]);
  for (let c = 0; c < n; c++) {
    let best = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(rows[i][c]) > Math.abs(rows[best][c])) best = i;
    [rows[c], rows[best]] = [rows[best], rows[c]];
    for (let i = 0; i < n; i++) if (i !== c) { const f = rows[i][c] / rows[c][c]; for (let k = c; k <= n; k++) rows[i][k] -= f * rows[c][k]; }
  }
  return rows.map((row, i) => row[n] / row[i]);
}
/** What each of several overlapping answers is worth at one gate.
 *  @param {{id:string, test:boolean, r:number, sd:number}[]} inputs  r: link with the verdict, sd: how far r moves between settings
 *  @param {(a:object, b:object)=>number} overlap  @param {{withoutTest:number, withTest:number}} cap  largest R to be believed
 *  @returns {{weights:Object<string,number>, R:number, sd:number, dropped:string[]}} */
export function weigh(inputs, overlap, cap) {
  const dropped = [];
  for (let keep = [...inputs]; keep.length;) {
    const w = solve(keep.map((a) => keep.map((b) => (a === b ? 1 : overlap(a, b)))), keep.map((q) => q.r));
    const wrong = keep.filter((q, i) => w[i] * q.r < 0); // it would count against its own evidence: it says nothing the others do not say
    if (wrong.length) { const out = wrong.reduce((a, b) => (Math.abs(b.r) < Math.abs(a.r) ? b : a)); dropped.push(out.id); keep = keep.filter((q) => q !== out); continue; }
    const R = Math.sqrt(w.reduce((sum, v, i) => sum + v * keep[i].r, 0));
    if (!(R > LEAST)) break;
    const less = Math.min(1, cap[keep.some((q) => q.test) ? 'withTest' : 'withoutTest'] / R);
    return { weights: Object.fromEntries(keep.map((q, i) => [q.id, w[i] * less])), R: R * less, sd: Math.hypot(...keep.map((q, i) => w[i] / R * q.sd)), dropped };
  }
  return { weights: {}, R: 0, sd: 0, dropped };
}

const curves = new Map();
function curve(n) { // points and weights for sums over the bell curve
  if (!curves.has(n)) { const reach = Math.min(5, 3 + n / 9), x = Array.from({ length: n }, (_, i) => (n > 1 ? 2 * reach * i / (n - 1) - reach : 0)), w = x.map(height), sum = w.reduce((a, b) => a + b, 0); curves.set(n, { x, w: w.map((v) => v / sum) }); }
  return curves.get(n);
}
/** Without a common part there is one sum per gate, and it can be fine: with 11 points a strict examination (few repeaters pass) came out wrong by up to 6 of 100. */
const sizeFor = (common) => (common > 0 ? 11 : 41);
function rising(f, low, high, steps) { // where a rising f passes 0
  for (let i = 0; i < steps; i++) { const middle = (low + high) / 2; if (f(middle) < 0) low = middle; else high = middle; }
  return (low + high) / 2;
}
/** Within the tries of one person: 'sit' is the share that sits again after a failure, 'most' how many tries there are. */
const inTheEnd = (q, sit, most) => (most === 1 ? q : most === 2 ? q + (1 - q) * sit * q : q / (1 - (1 - q) * sit));

/** Sets the bar of every gate so that the crowd that stands there passes at the published rate. That crowd is what the gates before
 *  have left: its known part (mean and spread) and its unknown lasting part (points u) are carried from gate to gate.
 *  @param {{first:number, again?:number|null, end?:number|null, likeness:number, R:number, own?:number, sit?:number}[]} gates  first: share at the
 *    first try; again: share of repeaters; end: share in the end; likeness: of two tries of one person, where 'again' is unknown
 *  @param {number[][]} together  spread that the known parts of two gates have in common; on the diagonal R times R
 *  @param {{common:number, points?:number}} o  common: how much of the unknown is lasting and the same at all gates */
export function setBars(gates, together, { common, points = sizeFor(common) }) {
  if (!(common >= 0 && common < 1)) throw new RangeError('What is shared between gates must lie between 0 and 1.');
  if (!gates.every((q) => [q.first, q.again ?? 0.5, q.end ?? 0.5].every((p) => p > 0 && p < 1))) throw new RangeError('A share must lie between 0 and 1.');
  const u = curve(common > 0 ? points : 1), v = curve(points), n = gates.length;
  const crowd = u.w.map((weight) => ({ weight, mean: new Array(n).fill(0), spread: together.map((row) => [...row]) }));
  const bars = gates.map((gate, g) => {
    const open = 1 - together[g][g], lasting = Math.sqrt(open * common), all = crowd.reduce((sum, c) => sum + c.weight, 0);
    const share = (t) => { let sum = 0; crowd.forEach((c, j) => { sum += c.weight * normal((c.mean[g] + lasting * u.x[j] - t) / Math.sqrt(open * (1 - common) + c.spread[g][g])); }); return sum / all; };
    const bar = { t: -rising((m) => share(-m) - gate.first, -9, 9, 48), open, lasting, own: 0, sit: 1, most: gate.again == null ? 1 : gate.end == null ? 2 : Infinity };
    const passing = (own, sit, most) => crowd.map((c, j) => { // per point u: the share that passes, and where on the curve of 'known plus own' it stands
      const wide = Math.sqrt(c.spread[g][g] + open * own), luck = Math.sqrt(Math.max(LEAST, open * (1 - common - own))); let q = 0, first = 0, second = 0;
      v.x.forEach((x, k) => { const p = v.w[k] * inTheEnd(normal((c.mean[g] + lasting * u.x[j] + wide * x - bar.t) / luck), sit, most); q += p; first += p * x; second += p * x * x; });
      return { q, first: first / q, second: second / q, wide };
    });
    const total = (own, sit, most) => passing(own, sit, most).reduce((sum, p, j) => sum + crowd[j].weight * p.q, 0) / all, room = 0.999 - common;
    if (gate.own != null) bar.own = Math.min(gate.own, room);
    else if (gate.again != null) bar.own = rising((own) => gate.again - (total(own, 1, 2) - gate.first) / (1 - gate.first), 0, room, 16);
    else bar.own = Math.min(room, Math.max(0, (gate.likeness - together[g][g] - open * common) / open));
    if (bar.most === Infinity) bar.sit = gate.sit ?? rising((sit) => total(bar.own, sit, Infinity) - gate.end, 0, 1, 24);
    if (g < n - 1) leave(crowd, g, bar.most === 1 ? null : passing(bar.own, bar.sit, bar.most), { u, bar, common });
    return bar;
  });
  return { bars, common, points };
}
/** The crowd that has passed gate g. One known part was selected on; the others follow it by regression. */
function leave(crowd, g, passed, { u, bar, common }) {
  crowd.forEach((c, j) => {
    const s = c.spread[g][g]; let q, up, less;
    if (passed) { const p = passed[j]; q = p.q; up = s / p.wide * p.first || 0; less = (s / p.wide) ** 2 * (p.second - p.first ** 2 - 1) || 0; }
    else { const wide = Math.sqrt(s + bar.open * (1 - common)), a = (c.mean[g] + bar.lasting * u.x[j] - bar.t) / wide; q = normal(a); const i = height(a) / Math.max(q, 1e-300); up = s / wide * i; less = -((s / wide) ** 2) * i * (i + a); }
    c.weight *= q;
    if (s < LEAST) return;
    const lean = c.spread.map((row) => row[g] / s);
    c.mean = c.mean.map((m, h) => m + lean[h] * up);
    c.spread = c.spread.map((row, h) => row.map((x, k) => x + lean[h] * lean[k] * less));
  });
}

/** One person on this way.
 *  @param {number[]} known  per gate: weights times answers  @param {{shift?:number[], failed?:number[]}} o  shift: what the person does about
 *    it, in standard deviations; failed: tries already lost at this gate
 *  @returns {{gates:{first:number, end:number}[], whole:number}} */
export function pass({ bars, common, points }, known, { shift = [], failed = [] } = {}) {
  if (known.length !== bars.length || !known.every(Number.isFinite)) throw new RangeError('One finite number per gate is needed.');
  const u = curve(common > 0 ? points : 1), v = curve(points); let me = u.w, whole = 1;
  const gates = bars.map((bar, g) => {
    const ahead = known[g] + (shift[g] || 0) - bar.t, lost = failed[g] || 0, own = Math.sqrt(bar.open * bar.own), luck = Math.sqrt(Math.max(LEAST, bar.open * (1 - common - bar.own))), rest = Math.sqrt(bar.open * (1 - common));
    let was = 0, first = 0, end = 0;
    me = me.map((weight, j) => {
      const a = ahead + bar.lasting * u.x[j]; let here = 1, f = 0, e = 0;
      if (bar.most === 1 && !lost) f = e = normal(a / rest);
      else { here = 0; v.x.forEach((x, k) => { const q = normal((a + own * x) / luck), w = v.w[k] * (1 - q) ** lost; here += w; f += w * q; e += w * inTheEnd(q, bar.sit, bar.most); }); }
      was += weight * here; first += weight * f; end += weight * e;
      return weight * e;
    });
    whole *= end / was;
    return { first: first / was, end: end / was };
  });
  return { gates, whole };
}

const PRIMES = [[5, 7], [11, 13], [17, 19], [29, 31], [37, 41], [43, 47], [53, 59], [61, 67], [71, 73], [79, 83]];
function halton(i, base) { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); } return r; }
const within = (x, low, high) => Math.min(Math.max(x, low), high);
/** The honest range: the same calculation again and again, with every uncertain number moved by a fixed sequence.
 *  @param {object[]} gates  as for setBars, each with sd (of R); already with 'own' and 'sit' of the middle calculation
 *  @param {number[]} standing  per gate: where the person stands on the known part, in standard deviations
 *  @param {{common:number[], reliability:number, group:number, draws:number, points?:number, shift?:number[], failed?:number[]}} o
 *    group: how many people like this one the published share is worth
 *  @returns {{gates:{low:number, high:number}[], whole:{low:number, high:number}}} the 10th and the 90th of 100 results */
export function range(gates, together, standing, { common, reliability, group, draws, points, shift = [], failed = [] }) {
  if (gates.length > PRIMES.length) throw new RangeError(`A way has at most ${PRIMES.length} gates.`);
  const root = Math.sqrt(reliability), runs = [];
  for (let i = 1; i <= draws; i++) {
    const at = (base) => inverse(within(halton(i, base), 0.002, 0.998)), miss = Math.sqrt(1 - reliability) * at(2), part = common[0] + (common[1] - common[0]) * within(halton(i, 3), 0.002, 0.998), lift = 2 * halton(i, 23);
    // a link never turns round (below 0): if it did, a better answer would lower an end of the range
    const R = gates.map((q, g) => (q.R > 0 ? within(q.R / root + q.sd * at(PRIMES[g][0]), 0, 0.8) : 0));
    const moved = gates.map((q, g) => ({ ...q, first: 1 / (1 + Math.exp(-Math.log(q.first / (1 - q.first)) - at(PRIMES[g][1]) / Math.sqrt(group * q.first * (1 - q.first)))), own: Math.min(q.own, 0.97 - part) }));
    const way = setBars(moved, together.map((row, g) => row.map((s, h) => (s ? s * R[g] * R[h] / (gates[g].R * gates[h].R) : 0))), { common: part, points });
    runs.push(pass(way, R.map((r, g) => (r ? r * (root * standing[g] + miss) : 0)), { shift: shift.map((s) => s * lift), failed }));
  }
  const ends = (list) => { const s = list.sort((a, b) => a - b); return { low: s[Math.floor(0.1 * draws)], high: s[Math.floor(0.9 * draws)] }; };
  return { gates: gates.map((_, g) => ends(runs.map((r) => r.gates[g].end))), whole: ends(runs.map((r) => r.whole)) };
}
