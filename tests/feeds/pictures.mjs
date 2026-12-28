// The smallest files that still are pictures, put together byte by byte: each says that it is 640 x 360 large.

/** Texts and lists of numbers, one behind the other. */
export const bytes = (...parts) => Buffer.concat(parts.map((p) => (typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p))));
/** A number with its largest byte first, and with its smallest first. */
const be = (n, size = 4) => { const b = Buffer.alloc(size); b.writeUIntBE(n, 0, size); return b; };
export const le = (n, size) => { const b = Buffer.alloc(size); b.writeUIntLE(n, 0, size); return b; };

export const png = (w, h) => bytes([0x89], 'PNG\r\n\x1a\n', be(13), 'IHDR', be(w), be(h), [8, 6, 0, 0, 0], be(0));
export const PICTURES = {
  'image/png': png(640, 360), 'image/gif': bytes('GIF89a', le(640, 2), le(360, 2), Buffer.alloc(20)),
  'image/jpeg': bytes([0xff, 0xd8, 0xff, 0xe0], be(16, 2), 'JFIF\0', Buffer.alloc(9), [0xff, 0xff, 0xc4], be(4, 2), [0, 0], [0xff, 0xc2], be(17, 2), [8], be(360, 2), be(640, 2), Buffer.alloc(12)),
  'image/webp': bytes('RIFF', le(30, 4), 'WEBPVP8X', le(10, 4), Buffer.alloc(4), le(639, 3), le(359, 3)),
  'image/avif': bytes(be(24), 'ftypmif1', be(0), 'mif1avif', be(20), 'ispe', be(0), be(512), be(360), be(20), 'ispe', be(0), be(640), be(360)),
};
