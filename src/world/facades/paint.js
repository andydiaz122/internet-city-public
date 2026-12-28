// Turns the colours of the plan into tints. A tint multiplies what the surface already looks like: on paint it is the colour itself, on
// stone with a colour of its own it has to be the ratio between the wanted colour and that one.
import { linear } from '../../geometry/colour.js';

export function painter(surfaces) {
  return (material, hex, k = 1) => {
    const s = surfaces[material] || {}, own = s.tintMask || s.tinted ? null : s.average || s.colour;
    return linear(hex).map((v, i) => Math.min(2, Math.max(0, (v * k) / (own ? Math.max(0.02, own[i]) : 1))));
  };
}

/** Woodwork may not look like a link: strong blues and violets lose most of their colour and turn to slate. */
export function sober(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), hi = Math.max(...c), lo = Math.min(...c);
  if (c[2] !== hi || hi - lo < 60 || c[2] - c[1] < 45) return hex;
  const grey = (hi + lo) / 2;
  return `#${c.map((v) => Math.round((grey + (v - grey) * 0.34) * 0.72).toString(16).padStart(2, '0')).join('')}`;
}

const MASONRY = { brownstone: 'brownstone', tenement: 'brick', castiron: 'metal_painted', limestone: 'limestone', warehouse: 'brick', modern: 'metal_painted', painted: 'brick_painted', library: 'limestone', temple: 'limestone', cinema: 'stucco' };
// The plan names colours as they look on paper. In full sun old stone and brick are deeper, and brick is redder than its name.
const DEPTH = { brownstone: [0.44, 0.49, 0.5], brick: [0.75, 0.69, 0.65] };

/** Material and tint of a building's street wall, the same for everybody who builds a piece of it. */
export function wallOf(spec, surfaces, hex = spec.colours.wall) {
  const material = MASONRY[spec.style] || 'stucco', deep = DEPTH[material] || [1, 1, 1];
  return { material, tint: painter(surfaces)(material, hex).map((v, i) => v * deep[i]) };
}
