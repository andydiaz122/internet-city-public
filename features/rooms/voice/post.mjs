// One request to one address, within strict limits, for the two ways to a language model. server/fetch.mjs only reads, and follows where it is
// sent; here something private goes out, so it goes to exactly one place or nowhere. Whatever goes wrong, only a word of our own comes out:
// the complaints of Node contain addresses, and an answer may contain anything.
import http from 'node:http';
import https from 'node:https';
import { NoAnswer } from './rules.js';

const LARGEST = 200_000; // bytes of an answer; one sentence with everything around it has about a thousand
const BROKEN = 'The line broke before there was an answer.';
/** What Node calls it when nobody could be reached at all. */
export const UNREACHED = new Set(['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'EHOSTDOWN', 'ENOTFOUND', 'EADDRNOTAVAIL']);

/** Something is wrong with the line and not with the question. `code` is for the backends: 'unreached', 'broken', 'unproven', 'large'. */
export class LineError extends NoAnswer {
  constructor(code, word, why) { super(word, why); this.name = 'LineError'; this.code = code; }
}
const lineError = (error) => {
  if (error instanceof NoAnswer) return error;
  if (UNREACHED.has(error?.code)) return new LineError('unreached', 'busy', 'Nobody could be reached there.');
  if (/^(?:CERT_|ERR_TLS|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_(?:GET|VERIFY)|ERR_SSL)/.test(error?.code ?? '')) return new LineError('unproven', 'refused', 'What answered there could not prove who it is, so nothing was said to it.');
  return new LineError('broken', 'busy', BROKEN);
};

/**
 * @param {URL} url  @param {{address:{address:string, family:number}, method?:string, headers?:object, body?:object|null, signal:AbortSignal}} o
 *   address: where the connection goes, already looked up and checked
 * @returns {Promise<{status:number, json:any}>} json: null when it was not JSON or did not say so. A redirect is a status like any other: nobody follows it
 */
export function send(url, { address, method = 'POST', headers = {}, body = null, signal }) {
  const secure = url.protocol === 'https:', text = body === null ? null : JSON.stringify(body);
  return new Promise((ok, no) => {
    const fail = (error) => no(signal.aborted ? signal.reason : lineError(error));
    if (signal.aborted) return fail();
    const request = (secure ? https : http).request(url, {
      method, signal, agent: false,
      ...(secure && { rejectUnauthorized: true }), // whatever the environment says about it
      headers: { accept: 'application/json', 'accept-encoding': 'identity', ...(text !== null && { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) }), ...headers },
      lookup: (_host, options, done) => (options.all ? done(null, [address]) : done(null, address.address, address.family)),
    }, (response) => {
      const parts = [];
      let size = 0;
      response.on('error', fail);
      response.on('close', () => { if (!response.complete) fail(); });
      response.on('data', (part) => {
        size += part.length;
        if (size > LARGEST) { fail(new LineError('large', 'refused', 'What came back was far too long for one sentence.')); response.destroy(); return; }
        parts.push(part);
      });
      response.on('end', () => { if (response.complete) ok({ status: response.statusCode, json: readJson(response.headers, Buffer.concat(parts)) }); });
    });
    request.on('error', fail);
    request.on('upgrade', (_answer, socket) => { socket.destroy(); fail(); }); // another kind of line, and nobody has asked for one
    request.end(text ?? undefined);
  });
}
function readJson(headers, bytes) {
  if (!/^application\/(?:[\w.-]+\+)?json\b/i.test(headers['content-type'] ?? '') || (headers['content-encoding'] ?? 'identity') !== 'identity') return null;
  try { return JSON.parse(bytes.toString('utf8')); } catch { return null; } // the reason would repeat what was in it
}
