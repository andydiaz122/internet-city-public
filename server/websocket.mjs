// The server side of a websocket (RFC 6455), small enough to read in one sitting. No extensions.
import { createHash } from 'node:crypto';

const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const TEXT = 1, BINARY = 2, CLOSE = 8, PING = 9, PONG = 10;
const HEARTBEAT = 20_000;
const GOODBYE = 2000; // ms the other side has to hang up as well
const PIECES = 1000; // of one message. Empty ones weigh nothing in bytes but take up memory
export const UNREAD = 65_536; // bytes: whoever keeps asking "are you there?" without reading the answers is hung up on
export const QUESTIONS = 100; // and so is whoever asks or answers that more often between two heartbeats: a browser and a city need one of each
const CRUMB = 1024; // bytes

/** What has come and is not read yet. It is joined only when there is enough for the next step, because a photo comes in hundreds of pieces, or when
 *  a thousand crumbs lie about: each of them takes a hundred times its own room. */
export function createPile() {
  let pieces = [], size = 0, crumbs = 0;
  const whole = () => { if (pieces.length > 1) pieces = [Buffer.concat(pieces, size)]; crumbs = 0; return pieces[0]; };
  return {
    whole,
    add(data) { pieces.push(data); size += data.length; if (data.length < CRUMB && ++crumbs >= PIECES) whole(); },
    /** The first so many bytes have been read. */
    drop(bytes) { const rest = whole().subarray(bytes); pieces = rest.length ? [rest] : []; size = rest.length; },
    get size() { return size; },
  };
}

function frame(op, payload) {
  const n = payload.length;
  const head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
  if (n >= 126) {
    head[0] = 0x80 | op;
    if (n < 65536) { head[1] = 126; head.writeUInt16BE(n, 2); } else { head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  }
  return Buffer.concat([head, payload]);
}

/** Answers the upgrade request. Returns null (and closes the socket) when it is not a proper websocket request.
 *  Nothing is read before onMessage has been called, so no first words are lost while a part of the city is still starting.
 *  @param {{maxMessage?:number}} o  in bytes; whoever sends more is hung up on
 *  @returns {null|{send(data:string|Buffer):boolean, onMessage(fn:(data:string|Buffer, isBinary:boolean)=>void):void, onClose(fn:(code:number)=>void):void, close(code?:number, reason?:string):void, readonly buffered:number, readonly open:boolean}} */
export function accept(req, socket, head, { maxMessage = 1 << 20 } = {}) {
  const key = req.headers['sec-websocket-key'];
  if (req.method !== 'GET' || String(req.headers.upgrade).toLowerCase() !== 'websocket' || req.headers['sec-websocket-version'] !== '13' || !/^[+/0-9A-Za-z]{22}==$/.test(key || '')) {
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    return null;
  }
  const answer = createHash('sha1').update(key + MAGIC).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${answer}\r\n\r\n`);
  socket.setNoDelay(true);
  socket.setTimeout(0);

  const onMessage = new Set(), onClose = new Set(), pile = createPile();
  if (head?.length) pile.add(Buffer.from(head));
  let wanted = 2; // bytes in the pile that make the next step possible
  let parts = [], partsSize = 0, kind = 0, open = true, answered = true, asked = 0, ended = null;

  const finish = (code) => {
    if (!open) return;
    open = false;
    ended = code;
    clearInterval(heartbeat);
    for (const fn of onClose) fn(code);
  };
  const close = (code = 1000, reason = '') => {
    if (!open) return;
    const text = Buffer.from(reason).subarray(0, 120), body = Buffer.alloc(2 + text.length);
    body.writeUInt16BE(code, 0);
    text.copy(body, 2);
    socket.write(frame(CLOSE, body));
    letGo();
    finish(code);
  };
  const letGo = () => {
    socket.end();
    socket.resume(); // its end is noticed only by reading
    setTimeout(() => socket.destroy(), GOODBYE).unref();
  };
  const heartbeat = setInterval(() => {
    if (!answered) { socket.destroy(); return finish(1006); }
    answered = false; asked = 0;
    socket.write(frame(PING, Buffer.alloc(0)));
  }, HEARTBEAT);
  heartbeat.unref();

  function handle(fin, op, payload) {
    if ((op === PING || op === PONG) && ++asked > QUESTIONS) { socket.destroy(); return finish(1006); } // no goodbye: it would leave them two seconds to go on
    if (op === PING) return socket.writableLength > UNREAD ? socket.destroy() : socket.write(frame(PONG, payload));
    if (op === PONG) { answered = true; return undefined; }
    if (op === CLOSE) return close(payload.length >= 2 ? payload.readUInt16BE(0) : 1000);
    if (op === TEXT || op === BINARY) {
      if (parts.length) return close(1002, 'message inside a message');
      kind = op;
    } else if (op !== 0 || !kind) return close(1002, 'unknown frame');
    parts.push(payload);
    partsSize += payload.length;
    if (partsSize > maxMessage || parts.length > PIECES) return close(1009, 'message too big');
    if (!fin) return undefined;
    const whole = parts.length === 1 ? parts[0] : Buffer.concat(parts), binary = kind === BINARY;
    parts = []; partsSize = 0; kind = 0;
    // We are inside the socket's own event: an error that got out of here would end the whole program.
    try { for (const fn of onMessage) fn(binary ? whole : whole.toString('utf8'), binary); } catch (error) {
      console.error('websocket:', error.stack || error);
      return close(1011, 'Something went wrong in the city.');
    }
    return undefined;
  }

  function read() {
    while (open && pile.size >= wanted) {
      const waiting = pile.whole(), more = (bytes) => { wanted = bytes; };
      const fin = Boolean(waiting[0] & 0x80), op = waiting[0] & 0x0f, masked = Boolean(waiting[1] & 0x80);
      let length = waiting[1] & 0x7f, at = 2;
      if (waiting[0] & 0x70 || !masked) return close(1002, 'bad frame');
      if (op >= 8 && (length > 125 || !fin)) return close(1002, 'bad control frame');
      if (length === 126) { if (pile.size < 4) return more(4); length = waiting.readUInt16BE(2); at = 4; }
      else if (length === 127) {
        if (pile.size < 10) return more(10);
        const long = waiting.readBigUInt64BE(2);
        if (long > BigInt(maxMessage)) return close(1009, 'message too big');
        length = Number(long); at = 10;
      }
      if (length > maxMessage) return close(1009, 'message too big');
      const end = at + 4 + length;
      if (pile.size < end) return more(end);
      const mask = waiting.subarray(at, at + 4), payload = Buffer.from(waiting.subarray(at + 4, end));
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      pile.drop(end); wanted = 2;
      handle(fin, op, payload);
    }
    return undefined;
  }

  socket.pause();
  socket.on('data', (data) => {
    if (!open) return;
    pile.add(data);
    read();
  });
  // Whoever says nothing more is gone, also without a goodbye. Else they would keep their place until the next heartbeat.
  socket.on('end', () => { read(); if (open) { letGo(); finish(1006); } });
  socket.on('error', () => finish(1006));
  socket.on('close', () => finish(1006));

  return {
    /** false: the connection is closed. Look at `buffered` before sending pictures and drop them when it grows. */
    send(data) {
      if (!open) return false;
      socket.write(typeof data === 'string' ? frame(TEXT, Buffer.from(data)) : frame(BINARY, data));
      return true;
    },
    onMessage(fn) {
      onMessage.add(fn);
      socket.resume();
      if (pile.size) setImmediate(read);
    },
    /** Also for a part of the city that was still starting when the other side went. */
    onClose(fn) { if (open) onClose.add(fn); else queueMicrotask(() => fn(ended)); },
    close,
    get buffered() { return socket.writableLength; },
    get open() { return open; },
  };
}
