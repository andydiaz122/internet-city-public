// Reads single files out of a ZIP by the names in its table of contents. Nothing is unpacked as a whole and nothing is written anywhere:
// only the end of the file, its table, and the pieces that were asked for are ever looked at.
export const MOST = 120 * 2 ** 20; // bytes a file may have after inflating; a history of ten years is smaller
const END = 0x06054b50, ENTRY = 0x02014b50, LOCAL = 0x04034b50, TAIL = 65_557, FULL = 0xffffffff;

export class ZipError extends Error {}
const view = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());
/** A name that leads out of the archive, or a link to somewhere else, is not read. */
const honest = (name, mode) => name !== '' && !name.startsWith('/') && !name.includes('\\') && !/^[a-z]:/i.test(name) && !name.split('/').includes('..') && (mode & 0xf000) !== 0xa000;

/** @param {Blob} blob  @returns {Promise<{name:string, size:number, bytes:()=>Promise<Uint8Array>}[]>} */
export async function openZip(blob, { most = MOST } = {}) {
  const start = Math.max(0, blob.size - TAIL), tail = await view(blob, start, blob.size);
  let at = tail.byteLength - 22;
  while (at >= 0 && tail.getUint32(at, true) !== END) at--;
  if (at < 0) throw new ZipError('This ZIP is not whole. Download it once more.');
  const count = tail.getUint16(at + 10, true), size = tail.getUint32(at + 12, true), from = tail.getUint32(at + 16, true);
  if (count === 0xffff || size === FULL || from === FULL) throw new ZipError('This ZIP is larger than can be read here. Take the single file out of it and bring that one.');
  if (from + size > blob.size) throw new ZipError('This ZIP is not whole. Download it once more.');
  const table = await view(blob, from, from + size), names = new TextDecoder(), found = [];
  for (let i = 0, p = 0; i < count && p + 46 <= table.byteLength && table.getUint32(p, true) === ENTRY; i++) {
    const [flags, method] = [table.getUint16(p + 8, true), table.getUint16(p + 10, true)], [packed, plain] = [table.getUint32(p + 20, true), table.getUint32(p + 24, true)];
    const [n, extra, comment] = [table.getUint16(p + 28, true), table.getUint16(p + 30, true), table.getUint16(p + 32, true)], mode = table.getUint32(p + 38, true) >>> 16, local = table.getUint32(p + 42, true);
    const name = names.decode(new Uint8Array(table.buffer, table.byteOffset + p + 46, n));
    p += 46 + n + extra + comment;
    if (!name.endsWith('/') && honest(name, mode)) found.push({ name, size: plain, bytes: () => read({ blob, name, flags, method, packed, plain, local, most }) });
  }
  return found;
}

async function read({ blob, name, flags, method, packed, plain, local, most }) {
  if (flags & 1) throw new ZipError(`“${name}” is locked with a password.`);
  if (plain > most) throw new ZipError(`“${name}” is too large to be read here.`);
  const head = await view(blob, local, local + 30);
  if (head.byteLength < 30 || head.getUint32(0, true) !== LOCAL) throw new ZipError('This ZIP is damaged.');
  const begin = local + 30 + head.getUint16(26, true) + head.getUint16(28, true), body = blob.slice(begin, begin + packed);
  if (method === 0) return new Uint8Array(await body.arrayBuffer());
  if (method !== 8) throw new ZipError(`“${name}” is packed in a way that cannot be read here.`);
  return inflate(body, name, most);
}
/** The table can say anything about the size, so what really comes out is counted. */
async function inflate(body, name, most) {
  const reader = body.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > most) { reader.cancel().catch(() => {}); throw new ZipError(`“${name}” is too large to be read here.`); }
      parts.push(value);
    }
  } catch (error) { throw error instanceof ZipError ? error : new ZipError(`“${name}” is damaged.`); }
  const all = new Uint8Array(size);
  parts.reduce((at, part) => { all.set(part, at); return at + part.length; }, 0);
  return all;
}
