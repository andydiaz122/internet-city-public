// Parts that many buildings share are made once per size.
const made = new Map();

/** once('sill 1.10', () => geometry) returns the same geometry every time. Numbers in keys: use n3. */
export function once(key, make) {
  if (!made.has(key)) made.set(key, make());
  return made.get(key);
}
export const n3 = (v) => (v || 0).toFixed(3);
