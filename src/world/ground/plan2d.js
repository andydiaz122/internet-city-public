// Cutting flat outlines: lists of [a, b] points, counter-clockwise seen from above, convex unless said otherwise.
const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

export function area(outline) {
  let sum = 0;
  for (let i = 0; i < outline.length; i++) { const p = outline[i], q = outline[(i + 1) % outline.length]; sum += p[0] * q[1] - q[0] * p[1]; }
  return sum / 2;
}

export function centre(outline) {
  let a = 0, b = 0;
  for (const p of outline) { a += p[0]; b += p[1]; }
  return [a / outline.length, b / outline.length];
}

/** The part of `outline` on the left of the line p -> q. */
export function leftOf(outline, p, q) {
  const out = [];
  for (let i = 0; i < outline.length; i++) {
    const c = outline[i], d = outline[(i + 1) % outline.length], sc = side(p, q, c), sd = side(p, q, d);
    if (sc >= 0) out.push(c);
    if ((sc > 0 && sd < 0) || (sc < 0 && sd > 0)) { const k = sc / (sc - sd); out.push([c[0] + (d[0] - c[0]) * k, c[1] + (d[1] - c[1]) * k]); }
  }
  return tidy(out);
}

/** What two convex outlines share. */
export function common(outline, other) {
  let left = outline;
  for (let i = 0; i < other.length && left.length > 2; i++) left = leftOf(left, other[i], other[(i + 1) % other.length]);
  return left;
}

/** `outline` without `hole`, as a list of convex pieces. */
export function without(outline, hole) {
  const pieces = [];
  let rest = outline;
  for (let i = 0; i < hole.length && rest.length > 2; i++) {
    const p = hole[i], q = hole[(i + 1) % hole.length], outside = leftOf(rest, q, p);
    if (outside.length > 2) pieces.push(outside);
    rest = leftOf(rest, p, q);
  }
  return rest.length > 2 ? pieces : [outline];
}

/** Drop points that lie on top of each other and outlines too small to be a stone. */
function tidy(outline) {
  const out = outline.filter((p, i) => { const q = outline[(i + 1) % outline.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
  return out.length > 2 && area(out) > 1e-5 ? out : [];
}

/** Moves every edge inward by `d`; returns nothing when the stone is too narrow for that. */
export function inset(outline, d) {
  let left = outline;
  for (let i = 0; i < outline.length && left.length > 2; i++) {
    const p = outline[i], q = outline[(i + 1) % outline.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const n = [(-(q[1] - p[1]) / l) * d, ((q[0] - p[0]) / l) * d];
    left = leftOf(left, [p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]]);
  }
  return left;
}

export const rectangle = (a0, b0, a1, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
export const turned = (outline, angle) => { const c = Math.cos(angle), s = Math.sin(angle); return outline.map(([a, b]) => [a * c - b * s, a * s + b * c]); };
export const polar = (r, angle) => [Math.cos(angle) * r, Math.sin(angle) * r];
