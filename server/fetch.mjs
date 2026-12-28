// Reads a public page or feed within strict limits. Every hop is checked and the connection goes to the checked address.
import http from 'node:http';
import https from 'node:https';
import zlib from 'node:zlib';
import { PolicyError, checkUrl, resolvePublic } from './urlPolicy.mjs';

export const USER_AGENT = 'Mozilla/5.0 (compatible; InternetCity/0.1)';
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
// The site's own papers are wrong, so no browser would open it either. Other complaints may only mean that Node knows fewer issuers than Chrome.
const UNPROVEN = new Set(['CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'ERR_TLS_CERT_ALTNAME_INVALID', 'DEPTH_ZERO_SELF_SIGNED_CERT']);
const UNPACK = { gzip: zlib.createGunzip, 'x-gzip': zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress };

export class FetchError extends Error {
  constructor(code, message) { super(message); this.name = 'FetchError'; this.code = code; }
}

function once(url, address, { headers, maxBytes, signal, headersOnly, firstPart }) {
  return new Promise((ok, fail) => {
    const request = (url.protocol === 'https:' ? https : http).request(url, {
      method: 'GET', agent: false, signal,
      headers: { 'user-agent': USER_AGENT, accept: '*/*', 'accept-encoding': 'gzip, deflate, br', 'accept-language': 'en', ...headers },
      lookup: (_host, options, done) => (options.all ? done(null, [address]) : done(null, address.address, address.family)),
    }, (response) => {
      const { statusCode: status, headers: got } = response;
      if (headersOnly || REDIRECTS.has(status)) { response.destroy(); return ok({ status, headers: got, body: Buffer.alloc(0) }); }
      const unpack = UNPACK[String(got['content-encoding'] || '').trim().toLowerCase()];
      const stream = unpack ? response.pipe(unpack()) : response;
      const parts = [];
      let size = 0;
      const hangUp = () => { response.destroy(); stream.destroy(); }; // the unpacker too: a few bytes can keep it busy for a minute
      const stop = (error) => { hangUp(); fail(error); };
      stream.on('data', (part) => {
        size += part.length;
        if (size > maxBytes && !firstPart) return stop(new FetchError('too_big', 'That page is too big.'));
        parts.push(part);
        if (size > maxBytes) { hangUp(); ok({ status, headers: got, body: Buffer.concat(parts).subarray(0, maxBytes) }); }
      });
      stream.on('end', () => ok({ status, headers: got, body: Buffer.concat(parts) }));
      stream.on('error', stop);
      response.on('error', stop);
    });
    request.on('error', fail);
    // 101 is no answer but another kind of line, and nobody has asked for one.
    request.on('upgrade', (_answer, socket) => { socket.destroy(); fail(new FetchError('unreachable', `${url.hostname} could not be reached.`)); });
    request.end();
  });
}

/** @param {string|URL} input
 *  @param {{timeout?:number, maxBytes?:number, headers?:object, redirects?:number, headersOnly?:boolean, firstPart?:boolean, policy?:{checkUrl:Function, resolvePublic:Function}}} o
 *    firstPart: of an answer above maxBytes the beginning will do; otherwise it is an error
 *  @returns {Promise<{status:number, headers:object, url:string, body:Buffer}>} url is where the redirects ended */
export async function safeFetch(input, { timeout = 8000, maxBytes = 3_000_000, headers = {}, redirects = 5, headersOnly = false, firstPart = false, policy = { checkUrl, resolvePublic } } = {}) {
  const signal = AbortSignal.timeout(timeout);
  // A look-up cannot be called off, and it may never end. Whoever waits gets an answer in time all the same.
  const late = new Promise((_, fail) => { signal.addEventListener('abort', () => fail(signal.reason), { once: true }); });
  late.catch(() => {});
  const ask = async (at) => once(at, await policy.resolvePublic(at.hostname), { headers, maxBytes, signal, headersOnly, firstPart });
  let url = policy.checkUrl(String(input));
  for (let hop = 0; ; hop++) {
    let answer;
    try { answer = await Promise.race([ask(url), late]); } catch (error) {
      if (error instanceof PolicyError || error instanceof FetchError) throw error;
      if (signal.aborted) throw new FetchError('timeout', `${url.hostname} did not answer in time.`);
      if (UNPROVEN.has(error.code)) throw new FetchError('unproven', `${url.hostname} cannot prove that it is ${url.hostname}: its certificate is ${error.code === 'CERT_HAS_EXPIRED' ? 'out of date' : 'not valid'}. The city does not go in.`);
      throw new FetchError('unreachable', `${url.hostname} could not be reached.`);
    }
    const next = answer.headers.location;
    if (!REDIRECTS.has(answer.status) || !next) return { ...answer, url: url.href };
    if (hop >= redirects) throw new FetchError('redirects', `${url.hostname} keeps sending us elsewhere.`);
    let target;
    try { target = new URL(next, url).href; } catch { throw new FetchError('redirects', `${url.hostname} sent us to an address that does not exist.`); }
    url = policy.checkUrl(target);
  }
}

/** Reads JSON. Throws a FetchError with `status` when the answer is not a success. */
export async function fetchJson(url, options = {}) {
  const answer = await safeFetch(url, { ...options, headers: { accept: 'application/json', ...options.headers } });
  if (answer.status < 200 || answer.status > 299) {
    const error = new FetchError('refused', `${new URL(answer.url).hostname} answered with ${answer.status}.`);
    error.status = answer.status;
    throw error;
  }
  try { return JSON.parse(answer.body.toString('utf8')); }
  catch { throw new FetchError('not_json', `${new URL(answer.url).hostname} answered with something unexpected.`); }
}
