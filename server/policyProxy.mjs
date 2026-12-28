// The only way out for the private Chrome: a proxy on this computer that applies the address rules to every single
// connection (pages, pictures, sockets, redirects, frames) and connects to exactly the address it has checked.
import http from 'node:http';
import net from 'node:net';
import { PolicyError, checkUrl as cityRules, resolvePublic as cityLookup } from './urlPolicy.mjs';

const LIMITS = {
  connect: 10_000, // looking the name up and connecting
  answer: 60_000, // silence allowed while a plain http answer is under way
  tunnel: 300_000, // silence allowed in a tunnel; open sockets say something more often than that
  most: 256, // connections from the browser at the same time
};
const AUTHORITY = /^([a-z0-9._-]+|\[[0-9a-f:.]+\]):(\d{1,5})$/i;
export const OURS = 'x-internet-city-proxy'; // marks the few answers that come from the proxy itself and not from a site
const HOP_BY_HOP = new Set(['connection', 'proxy-connection', 'keep-alive', 'proxy-authorization', 'proxy-authenticate', 'te', 'trailer', 'transfer-encoding', 'upgrade', OURS]);

/** Headers without those that belong to one hop only, as the flat list node:http accepts. */
function endToEnd(raw, drop = []) {
  const named = raw.filter((_, i) => i % 2 && raw[i - 1].toLowerCase() === 'connection').flatMap((v) => v.toLowerCase().split(',').map((s) => s.trim()));
  const out = new Set([...HOP_BY_HOP, ...named, ...drop]);
  return raw.flatMap((name, i) => (i % 2 || out.has(name.toLowerCase()) ? [] : [name, raw[i + 1]]));
}

const inTime = (promise, ms) => {
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('took too long')), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

/** Starts the proxy. `onRefused(host, code)` is told about every connection the rules did not allow.
 *  @param {{checkUrl?:Function, resolvePublic?:Function, limits?:Partial<typeof LIMITS>, onRefused?:Function}} o
 *  @returns {Promise<{port:number, close:()=>Promise<void>}>} */
export async function createPolicyProxy({ checkUrl = cityRules, resolvePublic = cityLookup, limits = {}, onRefused = () => {} } = {}) {
  const limit = { ...LIMITS, ...limits };
  const sockets = new Set(), lookups = new Map();
  const keep = (socket) => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)); return socket; };

  // Thirty pictures from one host arrive together: one lookup answers all of them.
  function addressOf(host) {
    if (!lookups.has(host)) lookups.set(host, Promise.resolve(resolvePublic(host)).finally(() => lookups.delete(host)));
    return inTime(lookups.get(host), limit.connect);
  }
  async function permit(address, host) {
    try {
      const url = checkUrl(address);
      const { address: ip, family } = await addressOf(url.hostname);
      return { url, ip, family, port: Number(url.port) || (url.protocol === 'https:' ? 443 : 80) };
    } catch (error) {
      if (error instanceof PolicyError || error?.name === 'PolicyError') onRefused(host, error.code);
      throw error;
    }
  }
  /** 403 when the rules say no, 502 when the other side could not be reached. */
  const verdict = (error) => (error?.name === 'PolicyError' ? { status: 403, words: 'Forbidden', text: error.message } : { status: 502, words: 'Bad Gateway', text: 'That site could not be reached.' });
  function refuse(res, status, text) {
    if (res.headersSent) return res.destroy();
    res.writeHead(status, { [OURS]: '1', 'content-type': 'text/plain; charset=utf-8', 'content-length': Buffer.byteLength(text), connection: 'close' });
    return res.end(text);
  }
  function refuseTunnel(socket, { status, words }) {
    if (socket.writable) socket.end(`HTTP/1.1 ${status} ${words}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`);
  }

  // Plain http: the browser asks for a whole address and we fetch it.
  async function forward(req, res) {
    req.on('error', () => res.destroy());
    if (!/^http:\/\//i.test(req.url)) { onRefused(String(req.headers.host || ''), 'not_a_proxy_request'); return refuse(res, 403, 'This is not a web server.'); }
    let to, asked;
    try {
      to = await permit(req.url, req.url.slice(7).split('/')[0]);
      asked = new URL(req.url).host; // never the Host header: it could name somebody else
    } catch (error) { const { status, text } = verdict(error); return refuse(res, status, text); }
    if (res.destroyed) return undefined;
    const upstream = http.request({
      host: to.ip, family: to.family, port: to.port, method: req.method, path: to.url.pathname + to.url.search,
      headers: ['Host', asked, ...endToEnd(req.rawHeaders, ['host'])], agent: false, setHost: false, timeout: limit.connect,
    }, (answer) => {
      answer.on('error', () => res.destroy());
      // A site may send a status line or headers that node refuses to repeat; that must not stop the whole server.
      try { res.writeHead(answer.statusCode, answer.statusMessage, endToEnd(answer.rawHeaders)); }
      catch { answer.destroy(); return refuse(res, 502, 'That site answered with something unexpected.'); }
      return answer.pipe(res);
    });
    upstream.on('socket', (socket) => keep(socket).once('connect', () => upstream.setTimeout(limit.answer)));
    upstream.on('timeout', () => upstream.destroy(new Error('took too long')));
    upstream.on('error', () => refuse(res, 502, 'That site could not be reached.'));
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
    return undefined;
  }

  // Everything else (https, sockets): the browser asks for a tunnel to a host and a port.
  async function tunnel(req, client, head) {
    client.on('error', () => client.destroy());
    const [, host, port] = req.url.match(AUTHORITY) || [];
    let to;
    try {
      if (!host) throw new PolicyError('not_an_address', 'That is not a web address.');
      to = await permit(`${port === '80' ? 'http' : 'https'}://${host}:${port}/`, req.url);
    } catch (error) { return refuseTunnel(client, verdict(error)); }
    if (client.destroyed) return undefined;
    const upstream = keep(net.connect({ host: to.ip, family: to.family, port: to.port, noDelay: true }));
    let open = false;
    upstream.setTimeout(limit.connect, () => upstream.destroy(new Error('took too long')));
    upstream.on('error', () => { if (!open) refuseTunnel(client, verdict()); });
    upstream.on('close', () => { if (open) client.destroy(); });
    client.on('close', () => upstream.destroy());
    upstream.once('connect', () => {
      open = true;
      upstream.setTimeout(limit.tunnel);
      client.setTimeout(0);
      client.setNoDelay(true);
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) upstream.write(head);
      upstream.pipe(client);
      client.pipe(upstream);
    });
    return undefined;
  }

  const server = http.createServer({ headersTimeout: 10_000, requestTimeout: 60_000, keepAliveTimeout: 20_000 });
  server.maxConnections = limit.most;
  server.on('connection', keep);
  server.on('request', (req, res) => { forward(req, res).catch(() => refuse(res, 502, 'That site could not be reached.')); });
  server.on('connect', (req, socket, head) => { tunnel(req, socket, head).catch(() => socket.destroy()); });
  server.on('upgrade', (req, socket) => { socket.on('error', () => {}); refuseTunnel(socket, { status: 403, words: 'Forbidden' }); });
  server.on('clientError', (_error, socket) => socket.destroy());
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });

  return {
    port: server.address().port,
    close: () => new Promise((ok) => {
      server.close(() => ok());
      for (const socket of sockets) socket.destroy();
    }),
  };
}
