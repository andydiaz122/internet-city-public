// A colour as a word, for whoever hears the wardrobe instead of seeing it.
const NAMES = {
  black: '#0b0b0b', charcoal: '#2f3236', grey: '#7d7f82', 'light grey': '#bcbec0', white: '#fafafa', cream: '#ede6d3', beige: '#d2bd9a', sand: '#c9a77c', tan: '#b98a5e',
  'light brown': '#a06c45', brown: '#7a4b2c', 'dark brown': '#4a2d1c', 'deep brown': '#2e1c13', rust: '#a5482a', red: '#c22a2a', 'dark red': '#741f22', orange: '#dd7a2c', mustard: '#c9992e', yellow: '#e8cf4a',
  blond: '#d8b777', copper: '#b0623a', olive: '#6b6a3a', green: '#3f7d46', 'dark green': '#25432f', 'light green': '#a3c39a', teal: '#2f7a7c', 'light blue': '#9dbcd6', blue: '#3a62a8', navy: '#1f2b45', 'slate blue': '#4d5f75',
  purple: '#6b4a86', plum: '#4e2a43', pink: '#dc9fae', rose: '#b8637a',
};
const known = Object.entries(NAMES).map(([name, hex]) => ({ name, at: position(hex) }));

/** Where a colour lies for the eye (OKLab), so that the nearest name is the one people would say. */
function position(hex) {
  const long = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.test(hex) ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex;
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(long.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const isColour = (value) => typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);

/** One name for each colour of a group; the second of two similar ones is numbered. */
export function colourNames(colours) {
  const used = new Map();
  return colours.map((hex) => {
    const [l, a, b] = position(hex);
    const { name } = known.reduce((best, k) => { const d = (l - k.at[0]) ** 2 + (a - k.at[1]) ** 2 * 4 + (b - k.at[2]) ** 2 * 4; return d < best.d ? { d, name: k.name } : best; }, { d: Infinity, name: '' });
    const n = (used.get(name) || 0) + 1;
    used.set(name, n);
    return n > 1 ? `${name} ${n}` : name;
  });
}
