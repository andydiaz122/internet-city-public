// What pictures and sounds carry along besides themselves: where they were taken, with what, by whom, and how they were made.
const FINE = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'pHYs', 'bKGD', 'sBIT', 'hIST', 'sPLT', 'cICP']);

function* jpeg(b) {
  for (let at = 2; at + 4 <= b.length && b[at] === 0xff;) {
    const mark = b[at + 1], length = b.readUInt16BE(at + 2);
    if (mark === 0xda) return;
    if ((mark >= 0xe1 && mark <= 0xef && mark !== 0xe2 && mark !== 0xee) || mark === 0xfe) yield mark === 0xfe ? 'a comment' : `hidden notes (APP${mark - 0xe0})`;
    at += 2 + length;
  }
}
function* png(b, inside) {
  for (let at = 8; at + 8 <= b.length;) {
    const length = b.readUInt32BE(at), name = b.toString('latin1', at + 4, at + 8);
    if (!FINE.has(name)) yield `hidden notes (${name})`;
    at += 12 + length;
    if (name === 'IEND') { if (!inside && at < b.length) yield 'something hidden behind its end'; return; }
  }
}
function* webp(b) {
  for (let at = 12, end = Math.min(b.length, 8 + b.readUInt32LE(4)) > 12 ? Math.min(b.length, 8 + b.readUInt32LE(4)) : b.length; at + 8 <= end;) {
    const name = b.toString('latin1', at, at + 4), length = b.readUInt32LE(at + 4);
    if (name === 'EXIF' || name === 'XMP ') yield `hidden notes (${name.trim()})`;
    at += 8 + length + (length % 2);
  }
}
/** @param {{inside?:boolean}} o  inside: other things follow the picture, because it lies in another file
 *  @returns {string[]} what a file of this kind should not carry */
export function notesIn(bytes, { inside = false } = {}) {
  const is = (text, at = 0) => bytes.toString('latin1', at, at + text.length) === text;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return [...jpeg(bytes)];
  if (is('\x89PNG')) return [...png(bytes, inside)];
  if (is('RIFF') && is('WEBP', 8)) return [...webp(bytes)];
  if (is('ID3')) return ['hidden notes (ID3)'];
  return [];
}
