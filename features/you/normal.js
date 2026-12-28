// The little that the forecasts need to know about the normal curve.

/** Share of a normal curve below x (Abramowitz and Stegun 26.2.17, right to seven places). */
export function below(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x)), rest = 0.3989422804014327 * Math.exp(-x * x / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - rest : rest;
}
/** The x below which the share p lies. */
export function placeOf(p) {
  let low = -8, high = 8;
  for (let i = 0; i < 60; i++) { const x = (low + high) / 2; if (below(x) < p) low = x; else high = x; }
  return (low + high) / 2;
}
const height = (x) => (Number.isFinite(x) ? 0.3989422804014327 * Math.exp(-x * x / 2) : 0);

/** Five shares as five pieces of a normal curve. @returns borders (six, the outer ones endless) and for each step its middle place on the curve, in units of its own spread */
export function pieces(shares) {
  const borders = [-Infinity]; let sum = 0;
  for (const p of shares.slice(0, 4)) borders.push(placeOf(sum += p));
  borders.push(Infinity);
  const middle = shares.map((p, i) => (height(borders[i]) - height(borders[i + 1])) / p), size = Math.sqrt(shares.reduce((s, p, i) => s + p * middle[i] ** 2, 0));
  return { borders, places: middle.map((m) => m / size), size };
}
/** The chances of the five steps when the curve has moved to `mid` and has become `spread` wide. */
export function chances(borders, mid, spread) {
  const under = borders.map((b) => (b === -Infinity ? 0 : b === Infinity ? 1 : below((b - mid) / spread)));
  return under.slice(1).map((u, i) => Math.max(0, u - under[i]));
}
/** A seeded source of numbers from 0 to 1 (mulberry32), so that everything made up here can be made again. */
export function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** One number from the standard normal curve, from two throws. */
export const bell = (toss) => Math.sqrt(-2 * Math.log(1 - toss())) * Math.cos(2 * Math.PI * toss());
export const odds = (p) => Math.log(p / (1 - p));
export const chanceOf = (x) => 1 / (1 + Math.exp(-x));
export const within = (p, edge) => Math.min(1 - edge, Math.max(edge, p));
