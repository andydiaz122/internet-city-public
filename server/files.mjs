// Sends files: the city's textures and models are large, so they are streamed, sent again only when they changed, and
// sound and film can be asked for in pieces.
import fs from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', map: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', wasm: 'application/wasm', bin: 'application/octet-stream', glb: 'model/gltf-binary', gltf: 'model/gltf+json',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', svg: 'image/svg+xml', ico: 'image/x-icon', ktx2: 'image/ktx2', hdr: 'image/vnd.radiance', exr: 'image/x-exr',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac', mp4: 'video/mp4', webm: 'video/webm', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf',
};
export const typeOf = (file) => TYPES[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream';

/** The file behind an address such as /assets/sky/sky.hdr, or null. Only ordinary files inside `folder` exist: no way up,
 *  no names that begin with a dot, no links that lead out.
 *  @param {string} folder  @param {string} rest the part of the address behind the folder's own, still encoded */
export async function findFile(folder, rest) {
  let name;
  try { name = decodeURIComponent(rest); } catch { return null; }
  if (name.split('/').some(isHidden)) return null;
  try {
    // Where the name really leads decides, whatever tricks it was written with.
    const home = await fs.realpath(folder), file = await fs.realpath(path.join(home, name)), inside = path.relative(home, file);
    if (path.isAbsolute(inside) || inside.split(path.sep).some(isHidden)) return null;
    return (await fs.stat(file)).isFile() ? file : null;
  } catch { return null; } // there is none
}
const isHidden = (step) => step === '' || step.startsWith('.'); // also "." and ".."

/** One piece of a file as "Range: bytes=..." asks for it. null: send everything; false: there is no such piece. */
function piece(range, size) {
  const [, from, to] = String(range).match(/^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i) || [];
  if (from === undefined || (from === '' && to === '')) return null; // not understood, or several pieces at once
  if (from === '') return Number(to) === 0 || size === 0 ? false : { start: Math.max(0, size - Number(to)), end: size - 1 };
  const start = Number(from), end = to === '' ? size - 1 : Math.min(Number(to), size - 1);
  if (to !== '' && Number(to) < start) return null;
  return start >= size ? false : { start, end };
}
const lists = (header, etag) => header.trim() === '*' || header.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag);

/** Answers with a file. `headers` are the ones every answer carries plus the caller's own. */
export async function sendFile(request, response, file, headers = {}) {
  const handle = await fs.open(file);
  try {
    const { size, mtimeMs } = await handle.stat(), etag = `"${size.toString(36)}-${Math.round(mtimeMs * 1000).toString(36)}"`;
    // no-cache: keep it, but ask each time whether it is still the same. That question never leaves this computer.
    const all = { 'content-type': typeOf(file), 'cache-control': 'no-cache', etag, 'accept-ranges': 'bytes', ...headers };
    const { range, 'if-range': unless, 'if-none-match': known } = request.headers;
    if (known !== undefined && lists(known, etag)) { response.writeHead(304, all).end(); return; }
    const part = range === undefined || (unless !== undefined && unless !== etag) ? null : piece(range, size);
    if (part === false) { response.writeHead(416, { ...all, 'content-range': `bytes */${size}`, 'content-length': 0 }).end(); return; }
    const { start, end } = part || { start: 0, end: size - 1 };
    response.writeHead(part ? 206 : 200, { ...all, 'content-length': end - start + 1, ...(part && { 'content-range': `bytes ${start}-${end}/${size}` }) });
    if (request.method === 'HEAD' || size === 0) { response.end(); return; }
    await pipeline(handle.createReadStream({ start, end, highWaterMark: 256 * 1024, autoClose: false }), response);
  } catch (error) {
    if (!GONE.has(error.code)) throw error; // the visitor walked on before the file had arrived
  } finally { await handle.close(); }
}
const GONE = new Set(['ERR_STREAM_PREMATURE_CLOSE', 'ECONNRESET', 'EPIPE', 'ERR_STREAM_DESTROYED', 'ERR_STREAM_WRITE_AFTER_END']);
