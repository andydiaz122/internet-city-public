// Reads from a file's own first bytes what kind of picture it is and how large. What the sender calls it does not count.

const ascii = (bytes, from, to) => bytes.toString('latin1', from, to);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** @param {Buffer} bytes  @returns {{type:string, width:number, height:number}|null} null: none of PNG, JPEG, GIF, WebP and AVIF, or cut off */
export function pictureKind(bytes) {
  if (bytes.length < 24) return null;
  const size = readSize(bytes);
  return size && size.width > 0 && size.height > 0 ? size : null;
}

function readSize(b) {
  if (b.subarray(0, 8).equals(PNG)) return ascii(b, 12, 16) === 'IHDR' ? { type: 'image/png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) } : null;
  if (/^GIF8[79]a$/.test(ascii(b, 0, 6))) return gif(b);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return jpeg(b);
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return webp(b);
  if (ascii(b, 4, 8) === 'ftyp') return avif(b);
  return null;
}

/** Browsers make a GIF as large as its first frame when that is larger than what the head of the file says. */
function gif(b) {
  const whole = { type: 'image/gif', width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  let at = 13 + (b[10] & 0x80 ? 3 << ((b[10] & 7) + 1) : 0); // behind the head and its table of colours
  while (b[at] === 0x21) { // remarks, each a row of short blocks
    at += 2;
    while (b[at]) at += b[at] + 1;
    at += 1;
  }
  if (b[at] !== 0x2c || at + 9 > b.length) return whole;
  return { ...whole, width: Math.max(whole.width, b.readUInt16LE(at + 1) + b.readUInt16LE(at + 5)), height: Math.max(whole.height, b.readUInt16LE(at + 3) + b.readUInt16LE(at + 7)) };
}

/** A JPEG is a row of segments; the size stands in the one that starts the picture itself. */
function jpeg(b) {
  for (let at = 2; at + 9 < b.length;) {
    if (b[at] !== 0xff) return null;
    const mark = b[at + 1];
    if (mark === 0xff) { at++; continue; } // padding
    if (mark === 0x01 || (mark >= 0xd0 && mark <= 0xd8)) { at += 2; continue; } // stands alone
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { type: 'image/jpeg', width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
    if (mark === 0xd9 || mark === 0xda) return null;
    at += 2 + Math.max(2, b.readUInt16BE(at + 2));
  }
  return null;
}

function webp(b) {
  const type = 'image/webp', kind = ascii(b, 12, 16);
  if (b.length < 30) return null;
  if (kind === 'VP8 ') return { type, width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  if (kind === 'VP8L') { const bits = b.readUInt32LE(21); return b[20] === 0x2f ? { type, width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 } : null; }
  if (kind === 'VP8X') return { type, width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  return null;
}

/** An AVIF may be put together from tiles, each with its own size; the largest is the picture. */
function avif(b) {
  const end = Math.min(b.readUInt32BE(0), b.length, 256), brands = [ascii(b, 8, 12)];
  for (let at = 16; at + 4 <= end; at += 4) brands.push(ascii(b, at, at + 4));
  if (!brands.includes('avif') && !brands.includes('avis')) return null;
  const head = b.subarray(0, 65_536);
  let found = null;
  for (let at = head.indexOf('ispe'); at >= 0 && at + 16 <= head.length; at = head.indexOf('ispe', at + 4)) {
    const width = head.readUInt32BE(at + 8), height = head.readUInt32BE(at + 12);
    if (!found || width * height > found.width * found.height) found = { type: 'image/avif', width, height };
  }
  return found;
}
