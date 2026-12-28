// Pictures that lie inside something else: in a model, or written out as text in a program. A picture that stands alone is looked at by
// itself (pictures.mjs) and has an entry that says where it comes from; one that hides in another file escapes both.
import { notesIn } from './pictures.mjs';

const SMALL = 1000; // bytes: a dot or a little sign for trying something out. What is larger shows something, and somebody made it
const STARTS = [Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.from('RIFF', 'latin1')];

/** A few bytes that happen to look like the start of a photograph are none: its parts have to follow each other until the picture begins. */
function isPhotograph(b) {
  for (let at = 2; at + 4 <= b.length && b[at] === 0xff && b[at + 1] >= 0xc0;) { if (b[at + 1] === 0xda) return true; at += 2 + b.readUInt16BE(at + 2); }
  return false;
}
const isPicture = (b) => (b[0] === 0xff ? isPhotograph(b) : b[0] === 0x89 ? b.toString('latin1', 12, 16) === 'IHDR' : b.toString('latin1', 8, 12) === 'WEBP');

/** @returns {string[]} what the pictures in a file that is no picture itself carry along */
export function notesInside(bytes) {
  const notes = new Set();
  for (const start of STARTS) for (let at = bytes.indexOf(start, 1); at > 0; at = bytes.indexOf(start, at + 1)) if (isPicture(bytes.subarray(at))) for (const what of notesIn(bytes.subarray(at), { inside: true })) notes.add(`${what} in a picture inside it`);
  return [...notes];
}

const WRITTEN = [
  [/(?:\/9j\/|iVBORw0KGgo|UklGR)[A-Za-z0-9+/\s\\]{40,}={0,2}/g, (text) => Buffer.from(text.replace(/\\[nr]|[\\\s]/g, ''), 'base64')],
  [/(?:ffd8ff|89504e470d0a1a0a|52494646)[0-9a-f]{80,}/gi, (text) => Buffer.from(text, 'hex')],
  [/\b(?:255,\s*216,\s*255|137,\s*80,\s*78,\s*71|82,\s*73,\s*70,\s*70)(?:,\s*\d{1,3}){40,}/g, (text) => Buffer.from(text.split(',').map(Number))],
];
/** @param {boolean} known  it is already said where the pictures in this file come from  @returns {Array<{at:number, what:string}>} pictures that are written out as text */
export function picturesInText(text, known = false) {
  const found = [];
  for (const [pattern, read] of WRITTEN) for (const hit of text.matchAll(pattern)) {
    const bytes = read(hit[0]);
    if (!isPicture(bytes)) continue;
    if (bytes.length > SMALL && !known) found.push({ at: hit.index, what: `a picture written as text (${Math.round(bytes.length / 1e3)} kB). Make it a file of its own, so that it can be said where it comes from` });
    for (const what of notesIn(bytes, { inside: true })) found.push({ at: hit.index, what: `${what} in a picture written as text` });
  }
  return found;
}
