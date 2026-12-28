// A pretend Anthropic and a pretend llama-server on this computer, and a page that talks to the server half of the rooms: for the tests of the voice.
// No test here says a word to anybody else, and every key is made up.
import crypto from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { openVault } from '../../../server/vault/vault.mjs';
import { create } from '../server.mjs';

/** Made up, and put together from pieces, so that nobody who looks for keys in this project finds one. */
export const KEY = ['sk', 'pretend', 'Zq7xW'.repeat(9)].join('-');
export const QUESTION = Object.freeze({ system: 'You lend your voice to invented people.', user: 'Visitor: Whose piano was it?\n\nWHO ANSWERS\nMARGO.', most: 60 });
export const NOON = new Date(2026, 11, 24, 12, 0).getTime(), MINUTE = 60_000;
export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const until = async (is) => { for (let i = 0; i < 200; i++) { if (await is()) return; await sleep(10); } throw new Error(`never came true: ${is}`); };

/** What Claude would say, as the documentation shows it. */
export const message = (text = 'MARGO: Ines won it at cards, love.', more = {}) => ({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 90, cache_creation_input_tokens: 0, cache_read_input_tokens: 1200, output_tokens: 14 }, ...more });
export const wrong = (type, text = 'x', details) => ({ type: 'error', error: { type, message: text, ...(details && { details }) }, request_id: 'req_1' });
export const completion = (text = 'MARGO: At number nine, love.', more = {}) => ({ choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: text }, ...more }], usage: { prompt_tokens: 1000, completion_tokens: 12, total_tokens: 1012 }, timings: { cache_n: 900, prompt_n: 100 } });

/** A certificate that somebody has made for themselves: the name is right, and nobody vouches for it. @returns {{key:string, cert:string}} */
export function selfMade(name) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const der = (tag, ...parts) => { const body = Buffer.concat(parts.map((part) => Buffer.from(part))), n = body.length; return Buffer.concat([Buffer.from(n < 128 ? [tag, n] : n < 256 ? [tag, 0x81, n] : [tag, 0x82, n >> 8, n & 255]), body]); };
  const list = (...parts) => der(0x30, ...parts), how = list(der(0x06, [0x2b, 0x65, 0x70])), who = list(der(0x31, list(der(0x06, [0x55, 0x04, 0x03]), der(0x0c, name))));
  const others = der(0xa3, list(list(der(0x06, [0x55, 0x1d, 0x11]), der(0x04, list(der(0x82, name))))));
  const said = list(der(0xa0, der(0x02, [2])), der(0x02, [1]), how, who, list(der(0x17, '260101000000Z'), der(0x17, '460101000000Z')), who, publicKey.export({ type: 'spki', format: 'der' }), others);
  const whole = list(said, how, der(0x03, [0], crypto.sign(null, said, privateKey))).toString('base64').match(/.{1,64}/g).join('\n');
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }), cert: `-----BEGIN CERTIFICATE-----\n${whole}\n-----END CERTIFICATE-----\n` };
}
/** A server on 127.0.0.1 that answers as `site.next` says and remembers everything it was told. next(request, response, seen) or { status, json, headers }
 *  @param {{key:string, cert:string}|null} [proof] with one it speaks https */
export async function pretend(t, next = { json: message() }, proof = null) {
  const site = { next, seen: [], gone: 0 };
  const server = (proof ? https : http).createServer(proof ?? {}, async (request, response) => {
    const parts = [];
    for await (const part of request) parts.push(part);
    const text = Buffer.concat(parts).toString(), seen = { method: request.method, path: request.url, headers: request.headers, text, body: text ? JSON.parse(text) : null };
    site.seen.push(seen);
    response.on('close', () => { if (!response.writableFinished) site.gone++; });
    const is = typeof site.next === 'function' ? await site.next(seen, response, request) : site.next;
    if (is) response.writeHead(is.status ?? 200, { 'content-type': 'application/json', ...is.headers }).end(typeof is.body === 'string' ? is.body : JSON.stringify(is.json));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => { server.closeAllConnections(); server.close(); });
  site.port = server.address().port;
  site.server = server;
  return site;
}
/** llama-server: healthy, and `next` answers what is asked. */
export const llama = async (t, next = { json: completion() }) => {
  const talk = { next }, site = await pretend(t, (seen, response, request) => (seen.path === '/health' ? { json: { status: 'ok' } } : typeof talk.next === 'function' ? talk.next(seen, response, request) : talk.next));
  return Object.assign(site, { talk, asked: () => site.seen.filter(({ path }) => path !== '/health') });
};

/** The server half of the rooms with a vault of its own that writes no file, and a clock that stands still until somebody moves it. */
export async function house(t, { site = null, folder = null, vault = null, limits = {}, now = NOON, policy = {}, where = `http://anthropic.example.net:${site?.port ?? 1}/v1/messages` } = {}) {
  const own = vault ?? await openVault({ folder }), clock = { now }, log = [], looked = [];
  const ctx = {
    vault: async () => own, log: (text) => log.push(String(text)), folder: new URL('..', import.meta.url).pathname,
    policy: { checkUrl: (text) => new URL(text), resolvePublic: async (name) => { looked.push(name); return { address: '127.0.0.1', family: 4 }; }, ...policy },
  };
  const half = create(ctx, { now: () => clock.now, limits: { wait: 900, ...limits }, where });
  t.after(() => half.close());
  return { half, vault: own, clock, log, looked, page: () => page(half) };
}
/** A page of the city, as far as the server can see it. */
export function page(half) {
  const heard = [], waiting = new Map(), leave = [];
  let hear = null, n = 0;
  const ws = {
    open: true, closed: null,
    onMessage(fn) { hear = fn; }, onClose(fn) { leave.push(fn); },
    send(text) { heard.push(text); const said = JSON.parse(text); waiting.get(said.id)?.(said); },
    close(code) { ws.closed = code; hangUp(); },
  };
  function hangUp() { if (!ws.open) return; ws.open = false; for (const fn of leave) fn(1000); }
  half.attach(ws);
  const say = (words) => new Promise((ok) => { const id = `q${++n}`; waiting.set(id, ok); hear(JSON.stringify({ ...words, id }), false); });
  return {
    ws, heard, hangUp, say, raw: (data, binary = false) => hear(data, binary),
    ask: (more) => say({ ask: 'voice', ...QUESTION, ...more }),
    state: () => heard.map((text) => JSON.parse(text)).filter(({ voice }) => voice).at(-1)?.voice,
  };
}
/** The visitor has chosen, put in a key where one is needed, said a sentence to Margo and switched it on. */
export async function switchedOn(t, { site, way = 'claude', ...more }) {
  const at = await house(t, { site, ...more }), one = at.page();
  await one.say({ voice: 'set', way, ...(way === 'local' && { port: site.port }) });
  if (way === 'claude') await one.say({ voice: 'key', key: KEY });
  const tried = await one.say({ voice: 'try', text: 'Good evening.' }), on = await one.say({ voice: 'set', on: true });
  if (!on.ok) throw new Error(`it is not on: ${JSON.stringify([tried, on])}`);
  (site.asked?.() ?? site.seen).splice(0);
  site.seen.splice(0);
  return { ...at, one };
}
