// The city's side of a websocket (RFC 6455). Node has one, but it looks a name up by itself and goes wherever that leads. This one goes only
// to the address that the city's policy has looked up and found to be public, or to a port of this very computer.
import http from 'node:http';
import https from 'node:https';
import { createHash, randomBytes } from 'node:crypto';
import { QUESTIONS, UNREAD, createPile } from '../../../server/websocket.mjs';

const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const TEXT = 1, BINARY = 2, CLOSE = 8, PING = 9, PONG = 10;
const GOODBYE = 2000, HEARTBEAT = 20_000, PIECES = 1000;

export class DialError extends Error { constructor(code, message) { super(message); this.name = 'DialError'; this.code = code; } }

function frame(op, payload) {
  const n = payload.length, long = n < 126 ? 0 : n < 65_536 ? 2 : 8, head = Buffer.alloc(2 + long + 4);
  head[0] = 0x80 | op;
  head[1] = 0x80 | (long === 0 ? n : long === 2 ? 126 : 127);
  if (long === 2) head.writeUInt16BE(n, 2); else if (long === 8) head.writeBigUInt64BE(BigInt(n), 2);
  const mask = randomBytes(4), body = Buffer.from(payload);
  mask.copy(head, 2 + long);
  for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
  return Buffer.concat([head, body]);
}

/** @param {string} address wss://…, or ws:// on this computer (protocol.js readWorldAddress)
 *  @param {{policy:{checkUrl:Function, resolvePublic:Function}, patience?:number, maxMessage?:number}} o
 *  @returns {Promise<{send(data:string|Uint8Array):boolean, onMessage(fn):void, onClose(fn):void, close(code?:number):void, readonly open:boolean, readonly buffered:number}>}
 *    throws a PolicyError or a DialError with words for the visitor. Nothing is read before onMessage has been called. */
export async function dial(address, { policy, patience = 8000, maxMessage = 1_600_000 }) {
  const url = new URL(address.replace(/^ws/, 'http')), here = url.protocol === 'http:' && url.hostname === '127.0.0.1', name = url.host;
  const signal = AbortSignal.timeout(patience);
  const late = new Promise((_, fail) => { signal.addEventListener('abort', () => fail(new DialError('timeout', `${name} did not answer in time.`)), { once: true }); });
  late.catch(() => {});
  // Everything but this computer goes through the same gate as every web page. That refuses http, numbers, odd ports and private names.
  const found = here ? { address: '127.0.0.1', family: 4 } : await Promise.race([policy.resolvePublic(policy.checkUrl(url.href).hostname), late]);
  if (!here && url.protocol !== 'https:') throw new DialError('open_line', 'Only a closed line leads to a world: wss://.');
  const key = randomBytes(16).toString('base64');
  const connected = new Promise((ok, fail) => {
    const request = (here ? http : https).request(url, {
      agent: false, signal, lookup: (_host, options, done) => (options.all ? done(null, [found]) : done(null, found.address, found.family)),
      headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': key },
    });
    request.on('upgrade', (answer, socket, head) => {
      const right = createHash('sha1').update(key + MAGIC).digest('base64');
      if (answer.headers['sec-websocket-accept'] !== right || answer.headers['sec-websocket-extensions']) { socket.destroy(); fail(new DialError('no_world', `There is no world at ${name}.`)); } else ok([socket, head]);
    });
    request.on('response', (answer) => { answer.destroy(); fail(new DialError('no_world', `Something answers at ${name}, but it is not a world.`)); });
    request.on('error', (error) => fail(signal.aborted ? new DialError('timeout', `${name} did not answer in time.`) : new DialError('unreachable', /CERT|SELF_SIGNED|ALTNAME/.test(error.code) ? `${name} cannot prove that it is ${name}. The city does not go in.` : `Nobody answers at ${name}.`)));
    request.end();
  });
  const [socket, head] = await Promise.race([connected, late]);
  return wrap(socket, head, maxMessage);
}

function wrap(socket, head, maxMessage) {
  const onMessage = new Set(), onClose = new Set(), pile = createPile();
  if (head?.length) pile.add(Buffer.from(head));
  let wanted = 2; // bytes in the pile that make the next step possible
  let parts = [], size = 0, kind = 0, open = true, answered = true, asked = 0, ended = null;
  socket.setNoDelay(true);
  socket.setTimeout(0);

  const finish = (code) => {
    if (!open) return;
    open = false;
    ended = code;
    clearInterval(heartbeat);
    for (const fn of onClose) fn(code);
  };
  const close = (code = 1000) => {
    if (!open) return;
    const body = Buffer.alloc(2);
    body.writeUInt16BE(code === 1006 ? 1000 : code);
    socket.write(frame(CLOSE, body));
    socket.end();
    setTimeout(() => socket.destroy(), GOODBYE).unref();
    finish(code);
  };
  const heartbeat = setInterval(() => {
    if (!answered) { socket.destroy(); return finish(1006); }
    answered = false; asked = 0;
    return socket.write(frame(PING, Buffer.alloc(0)));
  }, HEARTBEAT);
  heartbeat.unref();

  function handle(fin, op, payload) {
    if ((op === PING || op === PONG) && ++asked > QUESTIONS) { socket.destroy(); return finish(1006); }
    if (op === PING) return socket.writableLength > UNREAD ? socket.destroy() : socket.write(frame(PONG, payload));
    if (op === PONG) { answered = true; return undefined; }
    if (op === CLOSE) return close(payload.length >= 2 ? payload.readUInt16BE(0) : 1000);
    if (op === TEXT || op === BINARY) { if (parts.length) return close(1002); kind = op; } else if (op !== 0 || !kind) return close(1002);
    parts.push(payload);
    size += payload.length;
    if (size > maxMessage || parts.length > PIECES) return close(1009);
    if (!fin) return undefined;
    const whole = Buffer.concat(parts), binary = kind === BINARY;
    parts = []; size = 0; kind = 0;
    // We are inside the socket's own event: an error that got out of here would end the whole city.
    try { for (const fn of onMessage) fn(binary ? whole : whole.toString('utf8'), binary); } catch (error) { console.error('worlds:', error.stack || error); return close(1011); }
    return undefined;
  }
  function read() {
    while (open && pile.size >= wanted) {
      const waiting = pile.whole(), more = (bytes) => { wanted = bytes; };
      const fin = Boolean(waiting[0] & 0x80), op = waiting[0] & 0x0f;
      let length = waiting[1] & 0x7f, at = 2;
      if (waiting[0] & 0x70 || waiting[1] & 0x80 || (op >= 8 && (length > 125 || !fin))) return close(1002); // a server never masks
      if (length === 126) { if (pile.size < 4) return more(4); length = waiting.readUInt16BE(2); at = 4; }
      else if (length === 127) { if (pile.size < 10) return more(10); const long = waiting.readBigUInt64BE(2); if (long > BigInt(maxMessage)) return close(1009); length = Number(long); at = 10; }
      if (length > maxMessage) return close(1009);
      const end = at + length;
      if (pile.size < end) return more(end);
      const payload = waiting.subarray(at, end);
      pile.drop(end); wanted = 2;
      handle(fin, op, payload);
    }
    return undefined;
  }
  socket.on('data', (data) => { if (open) { pile.add(data); read(); } });
  socket.on('error', () => finish(1006));
  socket.on('close', () => finish(1006));
  socket.pause();

  return {
    send(data) {
      if (!open) return false;
      socket.write(typeof data === 'string' ? frame(TEXT, Buffer.from(data)) : frame(BINARY, data));
      return true;
    },
    onMessage(fn) { onMessage.add(fn); socket.resume(); if (pile.size) setImmediate(read); },
    onClose(fn) { if (open) onClose.add(fn); else fn(ended); },
    close,
    get open() { return open; },
    get buffered() { return socket.writableLength; },
    /** Bytes that have come so far, with everything around them. */
    get received() { return socket.bytesRead; },
  };
}
