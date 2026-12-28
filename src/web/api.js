// What the page asks of the small program that serves it (server/routes.mjs). Every question has a time limit, and every
// failure is an ApiError whose message can be shown to a visitor as it is.
const LIMIT = { site: 35_000, shot: 65_000, archive: 45_000, usual: 30_000, renew: 5000, file: 15_000 }; // ms, a little longer than the program itself waits

export class ApiError extends Error {
  constructor(code, message) { super(message); this.name = 'ApiError'; this.code = code; }
}

/** The start page renews the cookie of whoever has one. Who has none is not let in by asking: that takes the address with the word (server/security.mjs). */
export const renew = () => fetch('/', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(LIMIT.renew) });

/** @param {(answer:Response)=>Promise<any>} read turns a good answer into what the caller wants */
async function ask(path, query, read, limit = LIMIT.usual) {
  const words = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined && value !== null));
  try {
    const answer = await fetch(`/api/${path}?${words}`, { signal: AbortSignal.timeout(limit) });
    if (answer.ok) return await read(answer);
    const said = await answer.json().catch(() => null);
    if (said?.error?.message) throw new ApiError(said.error.code, said.error.message);
    // The program gives no reasons to strangers, and now this page is one.
    if (answer.status === 403) throw new ApiError('session', 'The city does not know this page any more. In this browser, open the address that was printed where the city was started, then try once more.');
    throw new ApiError('broken', 'The city answered with something unexpected.');
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === 'TimeoutError') throw new ApiError('timeout', 'That took too long. Try again in a moment.');
    if (error instanceof SyntaxError) throw new ApiError('broken', 'The city answered with something unexpected.');
    throw new ApiError('closed', 'The city does not answer any more. Start it again, then try once more.');
  }
}
const json = (answer) => answer.json();

/** What is at an address and how it may be shown: SiteInfo in docs/WEB.md. A quick answer does not wait for the private browser;
 *  when it is `unsure`, ask again without haste. */
export const site = (url, { quick = false } = {}) => ask('site', { url, ...(quick && { quick: 'yes' }) }, json, LIMIT.site);

/** A still picture of a page. contentHeight: how tall the whole page is, in CSS pixels at that width.
 *  @returns {Promise<{bitmap:ImageBitmap, contentHeight:number}>} */
export const shot = (url, { width, height } = {}) => ask('shot', { url, w: width, h: height }, async (answer) => {
  const picture = await answer.blob();
  const bitmap = await createImageBitmap(picture).catch(() => { throw new ApiError('broken', 'The picture of that page could not be read.'); });
  return { bitmap, contentHeight: Number(answer.headers.get('x-content-height')) || bitmap.height };
}, LIMIT.shot);

/** Where this page may load somebody else's picture from, so that a canvas may use it. */
export const imageUrl = (url) => `/api/image?${new URLSearchParams({ url })}`;

/** @returns {Promise<{posts:object[]}>} source: bluesky, hackernews or mastodon */
export const feed = (source, params = {}) => ask(`feed/${encodeURIComponent(source)}`, params, json);
export const post = (url) => ask('post', { url }, json);
/** @param {string} of for example "x:jack", "bluesky:bsky.app", "github:torvalds" */
export const profile = (of) => ask('profile', { of }, json);

/** The copy of a page that the Internet Archive made closest to a year. @returns {Promise<{url:string, date:string, year:number}>} */
export const archive = (url, year) => ask('archive', { url, year }, json, LIMIT.archive);

/** Does a program answer at this address on the visitor's own computer? Nobody but the visitor's browser ever reads what it says. */
export const listens = async (url) => {
  const { port, protocol } = new URL(url);
  return (await ask('local', { port: port || (protocol === 'https:' ? 443 : 80) }, json)).answers;
};

/** What the server half of a part of the city (features/<name>/server.mjs) says to one of its words: an object, or a Blob when it answers with a file.
 *  @param {number} [limit] ms, for the few that may take longer than usual */
export const part = (name, word, query = {}, { limit } = {}) => ask(`feature/${name}/${word}`, query, (answer) => (/json/.test(answer.headers.get('content-type')) ? answer.json() : answer.blob()), limit);

/** A file from features/<name>/data/, for example data('goals', 'careers.json'). */
export async function data(name, file) {
  const answer = await fetch(`/features/${name}/data/${file}`, { signal: AbortSignal.timeout(LIMIT.file) }).catch(() => null);
  if (!answer?.ok) throw new ApiError('broken', 'Something this part of the city needs is not there.');
  return /json$/.test(file) ? answer.json() : answer.blob();
}

/** Has the program throw away its pictures of pages, its answers and the private browser's cookies. */
export const forget = () => ask('forget', {}, json, LIMIT.site);

/** Opens an address in the visitor's usual browser. Only the app has to ask for that. */
export const outside = (url) => fetch(`/outside?${new URLSearchParams({ url })}`);

/** Where the program listens. The files of the app come through Chrome itself, so its page has to be told (server/app.mjs). */
const line = () => document.querySelector('meta[name="city-line"]')?.content || `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}`;
/** A websocket to the program, such as socket('/api/presence'). When it closes, event.reason says why in words. */
export const socket = (path) => new WebSocket(`${line()}${path.startsWith('/api/') ? path : `/api/${path.replace(/^\//, '')}`}`);
