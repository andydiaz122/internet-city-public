// The door for the city's own window (docs/WEB.md, "The app"). Chrome fetches the files of such a window itself and says that no page
// asked for them: "sec-fetch-site: none", and not a navigation. A web page cannot send a request like that, and somebody who types the
// address sends a navigation. A program can, so the door also has the system look who is there (caller.mjs). It admits nothing else, and
// passes it on to the ordinary door (main.mjs), which has to refuse it.
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { PAGES } from '../page.mjs';
import { HEADERS, REFUSAL } from '../security.mjs';
import { showOutside } from './chrome.mjs';

export const NAME = 'Internet City';
const HERE = '127.0.0.1', MANIFEST = '/.well-known/manifest.webmanifest', ICON = '/icon-256.png', CHECK = '/check', OUTSIDE = '/outside';
const KEPT = 300_000; // ms a line may rest before it is closed: a new one has to be looked at first
const PASSED_ON = ['accept', 'range', 'if-range', 'if-none-match'];
// What the window may do and give to the pages in it. Camera, microphone and place are left out, so no page in it can get them.
const MAY = ['cross-origin-isolated', 'controlled-frame', 'fullscreen', 'autoplay', 'gamepad', 'encrypted-media', 'picture-in-picture', 'clipboard-write'];

/** What Chrome wants to know before it installs a window. The files themselves are always the ones the city has right now. */
const manifest = JSON.stringify({
  name: NAME, short_name: NAME, version: '1.0.0', id: '/', scope: '/', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff',
  icons: [{ src: ICON, sizes: '256x256', type: 'image/png', purpose: 'any' }],
  permissions_policy: Object.fromEntries(MAY.map((what) => [what, ['self']])),
});

/** @param {{port:number, city:number, cookie:string, address:string, isWindow:(socket:net.Socket)=>boolean|Promise<boolean>, outside?:(url:string)=>void}} o  port: ours, the one the window was installed from;
 *    city: the port of the ordinary door; cookie: what opens that one; the window never sees it; address: of the window, isolated-app://…/;
 *    isWindow: whether the Chrome of the window is at the other end of a line; outside: shows an address in the visitor's usual browser
 *  @returns {Promise<{port:number, close():Promise<void>}>} */
export async function openDoor({ port, city, cookie, address, isWindow, outside = showOutside }) {
  const icon = await fs.readFile(new URL('./icon-256.png', import.meta.url)), sockets = new Set();
  const server = http.createServer({ requireHostHeader: false, headersTimeout: 10_000, requestTimeout: 30_000, keepAliveTimeout: KEPT }, receive);
  server.on('upgrade', upgrade);
  server.on('connection', (socket) => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)); });
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, HERE, ok); });
  const own = server.address().port, line = `ws://${HERE}:${own}`;
  const looks = new WeakMap(); // line -> what the look at its other end said. Once is enough, a line does not change hands

  const knownHost = (request) => request.headersDistinct.host?.length === 1 && request.headers.host === `${HERE}:${own}`;
  const byChrome = ({ headers }) => headers['sec-fetch-site'] === 'none' && headers['sec-fetch-mode'] !== 'navigate' && headers.origin === undefined;
  const isWindowAt = (socket) => { if (!looks.has(socket)) looks.set(socket, (async () => isWindow(socket))().catch(() => false)); return looks.get(socket); };
  const answer = (response, type, body, headers = policy(HEADERS)) => { response.writeHead(200, { ...headers, 'content-type': type, 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body) }).end(body); };
  /** The window talks to the city through us, so its page has to be allowed to. */
  const policy = (headers) => ({ ...headers, 'content-security-policy': headers['content-security-policy']?.replace("connect-src 'self'", `connect-src 'self' ${line}`) });
  const head = `<head>\n<link rel="manifest" href="${MANIFEST}">\n<meta name="city-line" content="${line}">`;

  async function receive(request, response) {
    if (!knownHost(request) || !byChrome(request) || !['GET', 'HEAD'].includes(request.method) || !await isWindowAt(request.socket)) { response.writeHead(403, REFUSAL).end(); return; }
    if (response.destroyed) return; // whoever asked has gone in the meantime
    const where = request.url.split('?')[0];
    if (where === MANIFEST) answer(response, 'application/manifest+json', manifest);
    else if (where === ICON) answer(response, 'image/png', icon);
    else if (where === CHECK) answer(response, 'text/html; charset=utf-8', `<!doctype html>\n${head}\n<title>${NAME}</title>\n</head>`);
    else if (where === OUTSIDE) leadOutside(request, response);
    else passOn(request, response, Object.hasOwn(PAGES, where));
  }
  /** A window opened from ours would belong to its own Chrome, where the visitor is a stranger to every site. */
  function leadOutside(request, response) {
    const url = URL.parse(new URL(request.url, `http://${HERE}`).searchParams.get('url'));
    if (!url || !/^https?:$/.test(url.protocol) || request.method !== 'GET') { response.writeHead(400, REFUSAL).end(); return; }
    outside(url.href);
    response.writeHead(204, policy(HEADERS)).end();
  }

  const toCity = (request) => ({ host: HERE, port: city, method: request.method, path: request.url });
  const asOurs = () => ({ host: `${HERE}:${city}`, 'sec-fetch-site': 'same-origin', cookie });
  function passOn(request, response, isPage) {
    const headers = { ...asOurs(), ...Object.fromEntries(PASSED_ON.filter((name) => request.headers[name] && !(isPage && name !== 'accept')).map((name) => [name, request.headers[name]])) };
    const asked = http.request({ ...toCity(request), headers }, (from) => {
      const { 'set-cookie': _, ...rest } = from.headers;
      if (!isPage) { response.writeHead(from.statusCode, policy(rest)); from.pipe(response); return; }
      const pieces = [];
      from.on('data', (piece) => pieces.push(piece));
      from.on('end', () => answer(response, rest['content-type'], Buffer.concat(pieces).toString('utf8').replace('<head>', head), policy(HEADERS)));
    });
    asked.on('error', () => { if (response.headersSent) response.destroy(); else response.writeHead(502, REFUSAL).end(); });
    response.on('close', () => asked.destroy());
    asked.end();
  }

  /** Only our own window gets a line to the city. Chrome names the page that asks, and no page can pose as another. */
  async function upgrade(request, socket, first) {
    socket.on('error', () => socket.destroy());
    if (!knownHost(request) || `${request.headers.origin}/` !== address || !await isWindowAt(socket)) { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); return; }
    if (socket.destroyed) return;
    const passed = Object.entries(request.headers).filter(([name]) => name === 'connection' || name === 'upgrade' || name.startsWith('sec-websocket-'));
    const headers = [...passed, ...Object.entries({ ...asOurs(), origin: `http://${HERE}:${city}` })];
    const further = net.connect(city, HERE, () => {
      further.write(`GET ${request.url} HTTP/1.1\r\n${headers.map((pair) => pair.join(': ')).join('\r\n')}\r\n\r\n`);
      if (first.length) further.write(first);
      further.pipe(socket).pipe(further);
    });
    sockets.add(further);
    further.once('close', () => { sockets.delete(further); socket.destroy(); });
    further.on('error', () => further.destroy());
    socket.once('close', () => further.destroy());
  }

  return {
    port: own,
    async close() { const closed = new Promise((ok) => server.close(ok)); for (const socket of sockets) socket.destroy(); await closed; },
  };
}
