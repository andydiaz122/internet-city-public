// Starts the city: builds its page, serves it to this computer only, answers its questions, and ends everything it started.
//   node server/main.mjs [--open] [--no-open] [--town] [--dev] [--port 4646] [--vault folder|none|demo] [--key system|file]
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { buildCity, buildOnce, isStarted } from '../tools/build.mjs';
import { ROOT } from '../tools/bundle.mjs';
import { featuresWith } from '../tools/features.mjs';
import { DAY, createCache, trimFolder } from './cache.mjs';
import { changeDoorSecret, layDoorKeys, readDoorKeys, removeDoorWord } from './doorKeys.mjs';
import { findFile, sendFile } from './files.mjs';
import { createLookups, createTurnstile } from './lookups.mjs';
import { LOCKED, createPages } from './page.mjs';
import { createParts } from './parts.mjs';
import { sayWord, settle } from './port.mjs';
import { createRoutes, explain } from './routes.mjs';
import { HEADERS, REFUSAL, createGate, takeWords } from './security.mjs';
import { siteInfo } from './siteInfo.mjs';
import * as rules from './urlPolicy.mjs';
import { accept } from './websocket.mjs';

// Looking up a name of the internet and reading a file wait in the same row, and usually only four are served at once: a page
// with many slow names would hold up our own files. This has to stand here, before the first of either.
process.env.UV_THREADPOOL_SIZE ||= '16';

const PORT = 4646;
const TIDY = 10 * 60_000; // ms between two looks at .cache/
const PICTURES_KEPT = 7 * DAY; // as long as images.mjs uses them
const JSON_TYPE = { 'content-type': 'application/json; charset=utf-8' };
const PROBES = 2; // pages the private browser opens at once only to see whether it is let in

/** What other files bring along. Tests put their own in place of these. */
const PLANS = ({ checkUrl, resolvePublic, lookups, cacheDir, vault, log }) => ({
  browser: { file: new URL('./localBrowser.mjs', import.meta.url), make: (m) => m.createLocalBrowser({ checkUrl, resolvePublic, cacheDir: path.join(cacheDir, 'shots') }), sorry: 'The private browser is not available right now, so this page can only be opened in your own browser.' },
  feeds: { file: new URL('./feeds/index.mjs', import.meta.url), make: (m) => m.createFeeds({ fetchJson: lookups.fetchJson, safeFetch: lookups.safeFetch, cacheDir: path.join(cacheDir, 'feeds'), policy: { checkUrl, resolvePublic } }), sorry: 'Posts and profiles are not available right now.' },
  images: { file: new URL('./images.mjs', import.meta.url), make: (m) => m.createImages({ safeFetch: lookups.fetchPicture, cacheDir: path.join(cacheDir, 'images'), policy: { checkUrl, resolvePublic } }), sorry: 'Pictures from other sites are not available right now.' },
  archive: { file: new URL('./archive.mjs', import.meta.url), make: (m) => m.createArchive({ fetchJson: lookups.fetchJson, cache: createCache({ dir: path.join(cacheDir, 'archive'), log }) }), sorry: 'Old copies of pages are not available right now.' },
  presence: { file: new URL('./presence.mjs', import.meta.url), make: (m) => m.createPresence(), sorry: 'You cannot see other visitors right now.' },
  vault: { file: new URL('./vault/index.mjs', import.meta.url), make: (m) => m.createVaultPart({ ...vault, log }), sorry: 'The city cannot reach your vault right now.' },
});

/** The parts of the city in features/ may bring a server.mjs along: create(ctx) makes it, and what it can be asked says docs/FEATURES.md. */
const FEATURE_PLANS = ({ root, features, ctxFor }) => Object.fromEntries(features.map((name) => [`feature:${name}`, { file: pathToFileURL(path.join(root, 'features', name, 'server.mjs')), make: (m) => m.create(ctxFor(name)), sorry: 'This part of the city is not available right now.' }]));

/** @param {{port?:number, dev?:boolean, vault?:{folder?:string, keyFolder?:string, key?:string, demo?:boolean}, doorFolder?:string, root?:string, cacheDir?:string, policy?:object, plans?:Function, build?:Function, log?:(text:string)=>void}} o
 *    port 0 takes any free one; vault: where the visitor's own things lie. Without it nothing is written down, so that no test and no
 *    tool can ever open, change or show what belongs to a real person; doorFolder: where the word and the secret of the cookie lie (doorKeys.mjs).
 *    Without it they live only as long as the city; root, cacheDir, policy, plans and build are there for tests
 *  @returns {Promise<{url:string, entry:string|null, cookie:string|null, port:number, already:boolean, kept?:boolean, close():Promise<void>}>} entry: the address with the word
 *    in it, which opens the door; cookie: "name=secret", for programs that need no browser; already: something at that address says it is the city, and
 *    entry and cookie are null unless it is the one that doorFolder knows; kept: the next start will know the cookie */
export async function start({ port: wanted = PORT, dev = false, vault = {}, doorFolder, root = ROOT, cacheDir = path.join(root, '.cache'), policy = {}, plans = PLANS, build = buildCity, log = console.error } = {}) {
  const { checkUrl, resolvePublic } = { ...rules, ...policy };
  const sockets = new Set();
  // requireHostHeader: Node would answer a request without a Host itself, and differently from how we refuse one.
  const server = http.createServer({ requireHostHeader: false, headersTimeout: 10_000, requestTimeout: 30_000, keepAliveTimeout: 10_000 });
  let gate = null;
  const ready = Promise.withResolvers(); // whoever asks earlier waits: a second copy must not find the city before it can find the word
  server.on('request', (request, response) => { ready.promise.then(() => receive(request, response)).catch((error) => fail(request, response, error)); });
  server.on('upgrade', upgrade);
  // Whoever has said nothing gets no answer: a browser opens lines ahead, leaves them, and would tell its page of an error that nobody made.
  server.on('clientError', (_error, socket) => { if (socket.writable && socket.bytesRead) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); else socket.destroy(); });

  const { port, already } = await settle(server, wanted);
  const url = `http://127.0.0.1:${port}`, known = await readDoorKeys(doorFolder, port);
  if (already) {
    // Only our own city answers the word with the secret we know. Whoever else sits there may be another account's city, or something that poses as one.
    const { open } = known, { session } = createGate(port, open), ours = open && await sayWord(port, open.word) === session;
    return { url, entry: ours ? `${url}/?door=${open.word}` : null, cookie: ours ? session : null, port, already, close: async () => {} };
  }
  gate = createGate(port, { secret: known.secret, lasting: Boolean(doorFolder) });
  const kept = Boolean(doorFolder) && await layDoorKeys(doorFolder, port, gate).then(() => true, (error) => { log(`This browser will need the address with the word again after the next start, because nothing could be written into ${doorFolder}: ${error.message}`); return false; });

  const lookups = createLookups({ policy: { checkUrl, resolvePublic } });
  const features = featuresWith('server.mjs', root);
  const ctxFor = (name) => ({
    ...lookups, policy: { checkUrl, resolvePublic }, folder: path.join(root, 'features', name), cacheDir: path.join(cacheDir, 'features', name), log,
    vault: async () => (await parts.get('vault')).vault, identity: async () => (await parts.get('vault')).identity, feature: (other) => parts.get(`feature:${other}`),
  });
  const parts = createParts({ ...plans({ checkUrl, resolvePublic, lookups, cacheDir, vault, log }), ...FEATURE_PLANS({ root, features, ctxFor }) }, { log });
  const cache = createCache({ dir: path.join(cacheDir, 'sites'), log }), probing = createTurnstile({ most: PROBES });
  const probe = async (address) => { const browser = await parts.get('browser'); return probing(() => browser.probe(address)); };
  /** Everything that says who somebody is and where they have been: the vault, answers, pictures of pages, the private browser
   *  with its cookies, and the secret by which the next start would know this browser. */
  async function forget() {
    const erase = async () => (await parts.get('vault')).erase(), erased = Promise.all([erase(), kept && changeDoorSecret(doorFolder)]);
    erased.catch(() => {}); // it is said at the end, when everything else is gone
    cache.forget();
    await parts.renew(['browser', 'feeds', 'images', 'archive', ...features.map((name) => `feature:${name}`)]);
    await trimFolder(cacheDir, { maxBytes: 0 });
    await erased;
    if (features.length) await erase(); // a part that was just closing may have written something down
  }
  const routes = createRoutes({ parts, checkUrl, log, forget, features, site: (address, more) => siteInfo(address, { ...more, fetch: lookups.safeFetch, policy: { checkUrl, resolvePublic }, probe, ancestor: url, cache, log, own: async () => (features.includes('worlds') ? (await parts.get('feature:worlds')).house : null) }) });
  const pages = createPages({ root, build, dev, log }), front = pages.get('/');
  front.refresh();
  // The parts that keep answers and shots throw away what is over themselves, the one for pictures leaves that to us.
  const tidy = () => trimFolder(path.join(cacheDir, 'images'), { maxAge: PICTURES_KEPT }).then(() => trimFolder(cacheDir)).catch((error) => log(`.cache/ could not be tidied: ${error.message}`));
  tidy();
  const tidying = setInterval(tidy, TIDY);
  tidying.unref();

  function answer(request, response, status, headers = {}, body = '') {
    response.writeHead(status, { ...HEADERS, 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body), ...headers });
    response.end(request.method === 'HEAD' ? undefined : body);
  }
  const refuse = (response) => { response.writeHead(403, REFUSAL).end(); };
  /** The visitor gets a sentence. What nobody expected also goes to the log, with its details. */
  function fail(request, response, error) {
    const { status, code, message } = explain(error, log);
    if (response.headersSent) response.destroy(); // half of an answer is out already; a broken line is the only way left to say so
    else answer(request, response, status, JSON_TYPE, JSON.stringify({ error: { code, message } }));
  }

  async function receive(request, response) {
    // Strangers learn nothing, not even why.
    if (!gate.knownHost(request)) return refuse(response);
    if (request.method !== 'GET' && request.method !== 'HEAD') return answer(request, response, 405, { allow: 'GET, HEAD', connection: 'close' });
    const { where, query } = split(request.url);
    const page = pages.get(where);
    if (page) {
      const { words, rest } = takeWords(request.url);
      if (!gate.hasSession(request) && !words.some(gate.isWord)) return answer(request, response, 403, { 'content-type': 'text/html; charset=utf-8' }, LOCKED);
      if (words.length) return answer(request, response, 303, { location: rest, 'set-cookie': gate.cookie }); // so that the word does not stay in the address bar, to be bookmarked or shown around
      await page.refresh();
      return sendFile(request, response, page.index, { ...HEADERS, 'cache-control': 'no-store', 'set-cookie': gate.cookie });
    }
    if (where.startsWith('/api/')) {
      if (!gate.admits(request)) return refuse(response);
      const { json, body, file, headers } = await routes.answer(where, query);
      if (file) return sendFile(request, response, file, { ...HEADERS, ...headers });
      if (body) return answer(request, response, 200, headers, body);
      return answer(request, response, 200, JSON_TYPE, JSON.stringify(json));
    }
    const scripted = [...pages.values()].find(({ script }) => script === where);
    if (scripted) {
      const { source } = await scripted.bundle();
      if (source) return answer(request, response, 200, { 'content-type': 'text/javascript; charset=utf-8' }, source);
    }
    const [, folder, rest] = where.match(/^\/(assets|dist|features\/[a-z][a-z0-9-]{0,29}\/data)\/(.+)$/s) || [];
    const file = folder ? await findFile(folder === 'dist' ? front.outDir : path.join(root, folder), rest) : null;
    if (!file) return answer(request, response, 404, { 'content-type': 'text/plain; charset=utf-8' }, 'There is nothing at this address.');
    return sendFile(request, response, file, HEADERS);
  }

  function upgrade(request, socket, head) {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
    socket.on('error', () => socket.destroy());
    const { where, query } = split(request.url);
    const refusal = !gate?.admits(request) ? '403 Forbidden' : !routes.isTalk(where) ? '404 Not Found' : null;
    if (refusal) socket.end(`HTTP/1.1 ${refusal}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    const ws = refusal ? null : accept(request, socket, head, { maxMessage: routes.longestMessage(where) });
    if (ws) routes.talk(where, query, ws);
    else socket.setTimeout(2000, () => socket.destroy()); // whoever was turned away has to let go of the line as well
  }

  let closing = null;
  const close = () => {
    closing ??= (async () => {
      clearInterval(tidying);
      if (doorFolder) await removeDoorWord(doorFolder, port).catch(() => {}); // while the port is still ours, or it could be the word of the next city
      const closed = new Promise((ok) => server.close(ok));
      await Promise.all([parts.close(), ...[...pages.values()].map((page) => page.settled())]);
      server.closeAllConnections();
      for (const socket of sockets) socket.destroy();
      await closed;
    })();
    return closing;
  };
  ready.resolve();
  return { url, entry: `${url}/?door=${gate.word}`, cookie: gate.session, port, already: false, kept, close, vault: () => parts.get('vault') };
}

function split(address) {
  const at = address.indexOf('?');
  return at < 0 ? { where: address, query: new URLSearchParams() } : { where: address.slice(0, at), query: new URLSearchParams(address.slice(at + 1)) };
}

/** Shows an address in the visitor's own browser. The address opens the door, and every account of this computer can read with which words a program
 *  was started (ps), so on a Mac it goes through the input of one instead. A small file that leads there, as Jupyter writes it, is no way in here:
 *  the browser does not send our strict cookie along when another page has led to us. xdg-open has no input; Windows shows the words to nobody else. */
function openBrowser(address) {
  const onMac = process.platform === 'darwin', [command, ...words] = onMac ? ['osascript', '-'] : process.platform === 'win32' ? ['cmd', '/c', 'start', '', address] : ['xdg-open', address];
  const child = spawn(command, words, { stdio: ['pipe', 'ignore', 'ignore'], detached: true }), sorry = () => console.log('Your browser did not open by itself. Open the address by hand.');
  child.on('error', sorry).on('exit', (code) => { if (code) sorry(); });
  child.stdin.on('error', () => {}).end(onMac ? `open location "${address}"\n` : '');
  child.unref();
}

/** Stay in memory unless the visitor explicitly selects a separate vault folder. */
export async function placeOf(wish, key) {
  if (![undefined, 'system', 'file'].includes(key)) throw new Error('After --key stands "system", for the key store of your system, or "file".');
  const { chosenPlace } = await import('./vault/place.mjs');
  if (wish === 'none' || wish === undefined) return {};
  if (wish === 'demo') return { demo: true };
  return { ...chosenPlace(wish), key };
}

async function run() {
  let options;
  try { options = parseArgs({ options: { open: { type: 'boolean' }, 'no-open': { type: 'boolean' }, town: { type: 'boolean' }, dev: { type: 'boolean' }, port: { type: 'string' }, vault: { type: 'string' }, key: { type: 'string' } } }).values; }
  catch (error) { console.error(`${error.message}\nUsage: npm start -- [--no-open] [--town] [--dev] [--port ${PORT}] [--vault folder|none|demo] [--key system|file]`); process.exitCode = 2; return; }
  const wanted = Number(options.port ?? PORT);
  if (!Number.isInteger(wanted) || wanted < 1024 || wanted > 65535) { console.error('A port is a number from 1024 to 65535.'); process.exitCode = 2; return; }

  let vault;
  try { vault = await placeOf(options.vault, options.key); } catch (error) { console.error(error.message); process.exitCode = 2; return; }

  // A fault in one corner, such as a page that ends in the wrong moment, must not close the whole city.
  for (const kind of ['uncaughtException', 'unhandledRejection']) process.on(kind, (error) => console.error('Something broke, the city stays open.', error));
  let city = null, asked = 0;
  const leave = async () => {
    // Ctrl+C under npm arrives twice at once; only somebody who presses it again later wants to be rid of us right away.
    if (asked) { if (Date.now() - asked > 700) process.exit(1); return; }
    asked = Date.now();
    setTimeout(() => process.exit(1), 9000).unref();
    await city?.close();
    process.exit(0);
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, leave);

  city = await start({ port: wanted, dev: options.dev, vault, doorFolder: vault.keyFolder, build: options.dev ? buildCity : buildOnce });
  const entry = options.town ? city.entry?.replace('/?', '/town?') : city.entry;
  if (entry) console.log(`The ${options.town ? 'town' : 'city'} is ${city.already ? 'already ' : ''}open at ${entry}${city.port === wanted ? '' : ` (port ${wanted} belongs to another program)`}`);
  // No address here: a browser that was let in before would hand its cookie to whoever sits there.
  else console.log(`Port ${city.port} is taken by a program that says it is the city, but this start does not know it.\nIf you have started it yourself, open the address that was printed there. If not, do not open it, and start a city of your own at another port: npm start -- --port 4700`);
  if (!city.already) console.log(`To come back in the same browser, ${city.url}${options.town ? '/town' : ''} is enough${city.kept ? ', also after the city was started again. Open it only while the city is running: at other times another program may be waiting there.' : ' until the city closes.'}`);
  await city.vault?.().catch((error) => console.error(error.message));
  if (options.open && !options['no-open'] && entry) openBrowser(entry);
}

if (isStarted(import.meta.url)) run().catch((error) => { console.error(`The city could not open: ${error.message}`); process.exitCode = 1; });
