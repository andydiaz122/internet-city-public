// What the city's page may ask for under /api/, and how a failure is put into words.
import { listens } from './listens.mjs';
import { CityError, createSharing, within } from './lookups.mjs';
import { leftAlone, onlyOutside } from './siteInfo.mjs';

const PICTURES = /^image\/(png|jpeg|gif|webp|avif)$/;
const OTHERS = 25_000, WORDS = 1 << 22; // ms and bytes for the parts in features/
const PATIENCE = { site: 30_000, shot: 60_000, feed: 25_000, post: 25_000, profile: 25_000, image: 25_000, archive: 40_000, local: 5_000, forget: 20_000 }; // ms; the page waits a little longer
const TOO_SLOW = 'That took too long. Try again in a moment.';
const SIZE = { smallest: 200, largest: 2600 };

// The codes of our own errors. Any other from urlPolicy.mjs is about the address (400), and the rest means that the other site is
// the trouble (502): "empty" is an address that is not there in the one case and a page with nothing on it in the other.
const STATUS = new Map(Object.entries({
  400: 'too_long characters not_an_address scheme credentials port ip private bad_year',
  404: 'unknown_host not_found no_copy',
  422: 'outside file program',
  503: 'busy closing no_chrome no_start no_page not_yet gone slow offline archive_offline',
  504: 'timeout stuck',
}).flatMap(([status, codes]) => codes.split(' ').map((code) => [code, Number(status)])));
/** What the parts of the private browser say to each other; the words are not meant for visitors. */
const INWARD = new Set(['protocol', 'script']);
const SILENT = 'The private browser does not answer. Your computer may have too much to do.';
/** A closing websocket has room for 123 bytes, and half a letter at the end would spoil them all. */
function shorten(text) {
  let letters = [...text];
  while (Buffer.byteLength(letters.join('')) > 120) letters = letters.slice(0, -1);
  return letters.join('');
}
const own = (error) => Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599;

/** Any error as { status, code, message }. Our own errors have a lower-case code and words a visitor may read; whatever else
 *  went wrong is a fault in this program, so the visitor gets a plain sentence and `log` the details. */
export function explain(error, log = console.error) {
  const { code, message } = error || {};
  if (typeof code !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(code) || !message || INWARD.has(code)) {
    log(`Something is broken: ${error?.stack || error}`);
    return { status: 500, code: 'broken', message: 'Something went wrong inside the city. The window where it was started says what.' };
  }
  // `status` on a "refused" is what the other site answered; ours would be misread as our own door being shut.
  if (code === 'refused') return { status: error.status === 404 || error.status === 410 ? 404 : 502, code, message };
  return { status: own(error) ? error.status : STATUS.get(code) ?? (error.name === 'PolicyError' ? 400 : 502), code, message: code === 'slow' ? SILENT : message };
}

/** @param {{parts:{get(name:string):Promise<object>}, checkUrl:(text:string)=>URL, site:(url:string, more:{quick:boolean})=>Promise<object>, forget:()=>Promise<void>, features?:string[], log?:Function}} o
 *    features: the names of the parts in features/ that bring a server.mjs along */
export function createRoutes({ parts, checkUrl, site, forget, features = [], log = console.error }) {
  const share = createSharing();
  const text = (query, name) => {
    const value = query.get(name);
    if (!value) throw new CityError(400, 'missing', `The question needs "${name}".`);
    return value;
  };
  const address = (query) => checkUrl(text(query, 'url')).href;
  const pixels = (query, name, usual) => {
    const value = Math.round(Number(query.get(name) || usual));
    if (!Number.isFinite(value)) throw new CityError(400, 'size', 'A width or height has to be a number.');
    return Math.min(SIZE.largest, Math.max(SIZE.smallest, value));
  };
  /** Opening a page in the private browser is reading it, and some sites are never read. */
  const forBrowser = (query) => {
    const url = address(query);
    if (leftAlone(url)) throw new CityError(422, 'outside', onlyOutside(url));
    return { url, width: pixels(query, 'w', 1280), height: pixels(query, 'h', 800) };
  };
  const something = (value) => { if (value === undefined || value === null) throw new Error('a part of the server answered with nothing'); return value; };

  const answers = {
    site: async (query) => ({ json: await site(address(query), { quick: query.get('quick') === 'yes' }) }),
    async shot(query) {
      const wanted = forBrowser(query), browser = await parts.get('browser');
      const { file, contentHeight } = something(await browser.shot(wanted));
      return { file, headers: { 'content-type': 'image/jpeg', 'x-content-height': String(Math.round(Number(contentHeight)) || wanted.height) } };
    },
    async feed(query, source) {
      const feeds = await parts.get('feeds');
      return { json: something(await feeds.feed(source, Object.fromEntries(query))) };
    },
    post: async (query) => { const url = address(query); return { json: something(await (await parts.get('feeds')).post(url)) }; },
    profile: async (query) => { const of = text(query, 'of'); return { json: something(await (await parts.get('feeds')).profile(of)) }; },
    async archive(query) { const url = address(query), year = Number(text(query, 'year')); return { json: something(await (await parts.get('archive')).copy(url, year)) }; },
    async local(query) {
      const port = text(query, 'port');
      if (!/^[1-9]\d{0,4}$/.test(port) || port > 65535) throw new CityError(400, 'port', 'That is not the number of a port.');
      return { json: { answers: await listens(Number(port)) } };
    },
    /** The visitor wants everything forgotten. A GET, because the app's loader knows nothing else; the gate lets only our own page ask. */
    forget: async () => { await forget(); return { json: { ok: true } }; },
    async image(query) {
      const url = address(query), { type, body } = something(await (await parts.get('images')).get(url));
      if (!PICTURES.test(type)) throw new CityError(502, 'not_a_picture', 'That address does not lead to a picture.');
      return { body, headers: { 'content-type': type, 'cache-control': 'private, max-age=86400' } };
    },
  };

  const talks = {
    async stream(query, ws) { const wanted = forBrowser(query); return (await parts.get('browser')).attach(ws, wanted); },
    async presence(_query, ws) { return (await parts.get('presence')).attach(ws); },
    async me(_query, ws) { return (await parts.get('vault')).attach(ws); },
  };
  /** Bytes. Somebody may paste a whole text into a page; what the rules of the street allow is 4096 letters of any script; a vault
   *  that somebody brings along comes in one piece. */
  const longest = { stream: 1 << 20, presence: 1 << 14, me: 1 << 27 };

  /** "/api/feed/bluesky" -> ["feed", "bluesky"]. Only feeds have a second step, and they need it. */
  function read(path, table) {
    const [name, source, ...more] = path.slice('/api/'.length).split('/');
    const fits = Object.hasOwn(table, name) && !more.length && (name === 'feed' ? /^[a-z]{1,30}$/.test(source || '') : source === undefined);
    return fits ? [name, source] : null;
  }
  const unknown = () => new CityError(404, 'no_such_question', 'The city does not know that question.');
  /** "/api/feature/goals/careers" -> { name: "goals", word: "careers" }. Without a word it is the address of its websocket. */
  function readFeature(path) {
    const [, name, word] = path.match(/^\/api\/feature\/([a-z][a-z0-9-]{0,29})(?:\/([a-z][a-z0-9-]{0,29}))?$/) || [];
    return features.includes(name) ? { name, word } : null;
  }
  const lineOf = (path) => { const feature = readFeature(path); return feature?.word ? null : feature; };
  /** Asks one of the parts in features/. It gives the same as our own answers do: { json }, { file, headers } or { body, headers }. */
  async function askFeature({ name, word }, path, asked) {
    const part = await parts.get(`feature:${name}`);
    if (!Object.hasOwn(part.answers || {}, word)) throw unknown();
    return within(part.patience?.[word] ?? OTHERS, share(`${path}?${asked}`, async () => something(await part.answers[word](asked))), TOO_SLOW);
  }

  return {
    /** @returns {Promise<{json?:object, body?:Buffer, file?:string, headers?:object}>} throws errors for explain() */
    answer(path, query) {
      const [name, source] = read(path, answers) || [], feature = readFeature(path);
      if (!name && !feature?.word) throw unknown();
      const asked = new URLSearchParams(query);
      if (asked.get('url')) asked.set('url', address(asked)); // "https://A.com" and "https://a.com/" are one address
      if (feature) return askFeature(feature, path, asked);
      return within(PATIENCE[name], share(`${path}?${asked}`, () => answers[name](asked, source)), TOO_SLOW);
    },
    isTalk: (path) => (read(path, talks) || lineOf(path)) !== null,
    longestMessage: (path) => longest[read(path, talks)?.[0]] ?? WORDS,
    /** Hands an open websocket to its part. When that fails the socket closes with a reason the page can show. */
    async talk(path, query, ws) {
      try {
        const feature = lineOf(path), part = feature && await parts.get(`feature:${feature.name}`);
        if (feature && !part.attach) throw unknown();
        await (feature ? part.attach(ws, query) : talks[read(path, talks)[0]](query, ws));
      } catch (error) {
        const { status, message } = explain(error, log);
        ws.close(status >= 500 ? 1013 : 1008, shorten(message));
      }
    },
  };
}
