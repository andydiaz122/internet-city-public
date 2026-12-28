// Everything this program itself asks the internet goes through here: at most six questions at a time, and the same question
// asked again before its answer is there joins the first one.
import { fetchJson, safeFetch } from './fetch.mjs';

/** An error whose message a visitor may read. `status` is the HTTP status the city's page gets. */
export class CityError extends Error {
  constructor(status, code, message) { super(message); this.name = 'CityError'; this.status = status; this.code = code; }
}

/** turn(work): runs at most `most` pieces of work at once, the others wait in line, first come, first served. */
export function createTurnstile({ most, line = 200 }) {
  const waiting = [];
  let busy = 0;
  return async function turn(work) {
    if (busy < most) busy++;
    else {
      if (waiting.length >= line) throw new CityError(503, 'busy', 'The city is looking up too many things at once. Try again in a moment.');
      await new Promise((go) => waiting.push(go)); // whoever leaves hands their place on, so `busy` stays as it is
    }
    try { return await work(); } finally {
      const next = waiting.shift();
      if (next) next(); else busy--;
    }
  };
}

/** share(key, work): while work for this key is running, everybody who asks gets the same promise. */
export function createSharing() {
  const running = new Map();
  return function share(key, work) {
    if (!running.has(key)) running.set(key, (async () => work())().finally(() => running.delete(key)));
    return running.get(key);
  };
}

/** @param {{policy?:object, most?:number, pictures?:number}} o  policy: { checkUrl, resolvePublic }, only tests bring their own
 *  @returns {{safeFetch:typeof safeFetch, fetchJson:typeof fetchJson, fetchPicture:typeof safeFetch}} the same functions as in fetch.mjs, but
 *    in line. fetchPicture leaves some places free: a wall of slow pictures must not keep an address waiting that somebody has typed */
export function createLookups({ policy, most = 6, pictures = 4 } = {}) {
  const turn = createTurnstile({ most }), turnForPictures = createTurnstile({ most: pictures }), share = createSharing();
  const inLine = (name, go) => (url, options = {}) => {
    const ask = () => turn(() => go(url, { ...(policy && { policy }), ...options }));
    // Whoever brings rules of their own about where it may lead gets an answer of their own, not one that other rules let through.
    return options.policy ? ask() : share(`${name} ${url} ${JSON.stringify(options)}`, ask);
  };
  const fetchPage = inLine('page', safeFetch);
  return { safeFetch: fetchPage, fetchJson: inLine('json', fetchJson), fetchPicture: (url, options) => turnForPictures(() => fetchPage(url, options)) };
}

/** Gives up waiting after `ms`. The work itself goes on; whoever asks again may find it done. */
export async function within(ms, work, message) {
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new CityError(504, 'timeout', message)), ms); });
  timer.unref(); // a limit must not keep the program alive once the city has closed
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}
