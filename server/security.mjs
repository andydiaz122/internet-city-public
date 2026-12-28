// Who may talk to this program, and what the page may do. Any web page can send requests to 127.0.0.1, and so can any
// other program that serves pages on this computer, so nothing is answered just because it comes from here.
import { randomBytes, timingSafeEqual } from 'node:crypto';

const CONTENT = {
  'default-src': "'self'",
  'script-src': "'self' 'wasm-unsafe-eval'",
  'style-src': "'self' 'unsafe-inline'",
  'img-src': "'self' data: blob:",
  // blob: and data: only name bytes the page already has, no line to anywhere is opened for them. The city needs both:
  // the pictures inside the models are read back from blobs, those of the visitors' clothes are written into the bundle.
  'connect-src': "'self' blob: data:",
  'worker-src': "'self' blob:",
  'media-src': "'self' blob:",
  'frame-src': 'https: http:',
  'frame-ancestors': "'none'",
  'base-uri': "'none'",
  'form-action': "'none'",
  'object-src': "'none'",
};
// Off for this page and therefore for every frame in it, whatever a frame's own attributes say.
const DEVICES_OFF = ['camera', 'microphone', 'geolocation', 'payment', 'usb', 'serial', 'bluetooth', 'hid', 'midi', 'display-capture'];

/** Sent with every answer. There is no Cross-Origin-Embedder-Policy: with it no ordinary site could be shown in a frame. */
export const HEADERS = Object.freeze({
  'content-security-policy': Object.entries(CONTENT).map(([what, from]) => `${what} ${from}`).join('; '),
  'permissions-policy': DEVICES_OFF.map((device) => `${device}=()`).join(', '),
  // No site is told that it is shown in a city. (One that looks finds "http://127.0.0.1:4646" in location.ancestorOrigins, and nothing
  // more.) YouTube's player refuses to work without being told, so that one frame carries referrerpolicy="strict-origin" itself.
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'cross-origin-resource-policy': 'same-origin',
  // A page that opened the city in a window gets no hold on it. Windows that framed sites open keep working.
  'cross-origin-opener-policy': 'same-origin-allow-popups',
  server: 'InternetCity', // how a second copy recognises the first
});
/** What a refusal carries: not even the name of this program. */
export const REFUSAL = Object.freeze({ 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin', 'cache-control': 'no-store', 'content-length': 0, connection: 'close' });

const LASTS = 180 * 24 * 3600; // seconds that a browser keeps the cookie, counted anew at each visit
const DOOR = 'door=';
/** The words in an address such as "/?skip&door=…", and the address without them. The rest stays letter by letter: "?skip" must not become "?skip=". */
export function takeWords(address) {
  const [where, ...more] = address.split('?'), parts = more.join('?').split('&').filter(Boolean), rest = parts.filter((part) => !part.startsWith(DOOR));
  return { words: parts.filter((part) => part.startsWith(DOOR)).map((part) => part.slice(DOOR.length)), rest: rest.length ? `${where}?${rest.join('&')}` : where };
}

/** 127.0.0.1 belongs to every account and every program of this computer, so the city opens only for whoever has started it: that one has read
 *  the word in the address, and gets a cookie for it.
 *  @param {number} port the one we listen on
 *  @param {{secret?:string, word?:string, lasting?:boolean}} o  secret: of the cookie, from an earlier start; word: new at every start;
 *    lasting: the next start will know the secret as well, so the browser may keep the cookie */
export function createGate(port, { secret = randomBytes(32).toString('hex'), word = randomBytes(16).toString('hex'), lasting = false } = {}) {
  // The address that is printed, and no other: while we are closed, "localhost" may lead to one more stranger, at [::1] (port.mjs), and a cookie for that
  // name would go there as well.
  const ourName = `127.0.0.1:${port}`;
  // Cookies are shared by all ports of a host, so the name carries ours: two cities must not overwrite each other's.
  const name = `internet_city_${port}`;
  const same = (text, right) => { const given = Buffer.from(text), wanted = Buffer.from(right); return given.length === wanted.length && timingSafeEqual(given, wanted); };

  /** Refuses names that merely lead to 127.0.0.1, which is how a foreign site would pose as this one. */
  const knownHost = (request) => request.headersDistinct.host?.length === 1 && request.headers.host === ourName;
  const hasSession = (request) => String(request.headers.cookie || '').split(';').some((pair) => {
    const at = pair.indexOf('=');
    return at > 0 && pair.slice(0, at).trim() === name && same(pair.slice(at + 1).trim(), secret);
  });
  /** What the browser says about where the request comes from. Both signs may be there; then both must be right. */
  function fromOurPage(request) {
    const { origin, host, 'sec-fetch-site': site } = request.headers;
    if (origin !== undefined && origin !== `http://${host}`) return false;
    if (site !== undefined && site !== 'same-origin') return false;
    return origin !== undefined || site !== undefined;
  }

  return {
    secret, word, knownHost,
    /** For the start page: whoever types its address comes from no page of ours. */
    hasSession,
    isWord: (text) => same(text, word),
    /** For /api/ and for websockets. */
    admits: (request) => knownHost(request) && hasSession(request) && fromOurPage(request),
    session: `${name}=${secret}`,
    cookie: `${name}=${secret}; Path=/; HttpOnly; SameSite=Strict${lasting ? `; Max-Age=${LASTS}` : ''}`,
  };
}
