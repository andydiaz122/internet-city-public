// Pictures on a sheet: always whole, never cropped or stretched.

/** Puts pictures into rows as wide as the column. Of all ways to divide them the one that shows them largest wins, of equal ones the first.
 *  @param {number[]} ratios width / height of each  @param {number} most about the greatest height for all rows together
 *  @returns {{width:number, height:number, places:{x:number, y:number, w:number, h:number}[]}} */
export function arrange(ratios, width, most, gap = 8) {
  let best = null;
  const n = Math.min(ratios.length, 10);
  for (let way = 0; way < 1 << (n - 1); way++) { // each bit says whether a new row begins behind that picture
    const rows = [[0]];
    for (let i = 1; i < n; i++) if (way & (1 << (i - 1))) rows.push([i]); else rows.at(-1).push(i);
    const gaps = (rows.length - 1) * gap, sums = rows.map((row) => row.reduce((s, i) => s + ratios[i], 0));
    const full = rows.map((row, r) => (width - (row.length - 1) * gap) / sums[r]), tall = full.reduce((a, b) => a + b, 0);
    let shrink = Math.min(1, (most - gaps) / tall);
    if (shrink > 0.9) shrink = 1; // almost as wide as the column would look like a mistake
    if (shrink <= 0) continue;
    const heights = full.map((h) => h * shrink), area = rows.reduce((s, row, r) => s + sums[r] * heights[r] ** 2, 0);
    if (!best || area > best.area * (1 + 1e-9)) best = { area, rows, heights };
  }
  if (!best) return { width: 0, height: 0, places: ratios.map(() => ({ x: 0, y: 0, w: 0, h: 0 })) };
  const places = [];
  let y = 0, wide = 0;
  best.rows.forEach((row, r) => {
    let x = 0;
    for (const i of row) { places.push({ x, y, w: ratios[i] * best.heights[r], h: best.heights[r] }); x += ratios[i] * best.heights[r] + gap; }
    wide = Math.max(wide, x - gap);
    y += best.heights[r] + gap;
  });
  return { width: wide, height: y - gap, places };
}

const kept = new Map(), PATIENCE = 20_000, MOST = 60;
/** Loads a picture once for everybody who draws it. Resolves with null when it does not come: a sheet is shown without it then. */
export function loadPicture(address) {
  let coming = kept.get(address);
  if (coming) return coming;
  coming = new Promise((ok) => {
    const image = new Image(), timer = setTimeout(() => done(null), PATIENCE);
    const done = (result) => { clearTimeout(timer); if (!result) kept.delete(address); ok(result); };
    image.decoding = 'async';
    image.onload = () => done(image.naturalWidth && image.naturalHeight ? image : null);
    image.onerror = () => done(null);
    image.src = address;
  });
  kept.set(address, coming);
  if (kept.size > MOST) kept.delete(kept.keys().next().value);
  return coming;
}

/** All pictures of a sheet by their address. @returns {Promise<Map<string, HTMLImageElement|null>>} */
export async function loadPictures(urls, imageUrl) {
  const unique = [...new Set(urls)];
  return new Map(await Promise.all(unique.map(async (url) => [url, await loadPicture(imageUrl(url))])));
}
