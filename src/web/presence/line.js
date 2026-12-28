// A websocket that comes back by itself, with longer pauses the longer it takes.
const PAUSES = [500, 1000, 2000, 4000, 8000, 15_000, 30_000]; // ms
const PATIENCE = 10_000; // ms until a connection must stand
const STEADY = 10_000; // ms a connection must have lasted before the pauses start small again
const SILENCE = 35_000; // ms without a word; the server asks for a sign of life every 10 s
const CHECK = 5_000;

/** @param {{connect:(path:string, again:boolean)=>WebSocket|Promise<WebSocket>, path:string, onMessage:(text:string)=>void, onLost:()=>void, now:()=>number, pauses?:number[]}} o
 *  connect may return a socket or promise one, and may fail in any way; again: this is not the first try. onLost is called after every try that ended. */
export function createLine({ connect, path, onMessage, onLost, now, pauses = PAUSES }) {
  let socket = null, state = 'connecting', attempt = 0, failures = 0, atLeast = 0, heardAt = 0, checkedAt = now(), timer = null;

  function dial() {
    const mine = ++attempt, current = () => mine === attempt;
    let candidate = null, openedAt = null;
    state = 'connecting';
    const limit = setTimeout(() => end(), PATIENCE);
    const end = () => {
      clearTimeout(limit);
      if (!current()) return;
      attempt++; // whatever this socket still says is of no interest
      socket = null;
      hangUp(candidate);
      if (openedAt !== null && now() - openedAt > STEADY) failures = 0;
      const pause = Math.max(atLeast, pauses[Math.min(failures, pauses.length - 1)]) * (0.8 + Math.random() * 0.4);
      failures++; atLeast = 0;
      state = 'waiting';
      timer = setTimeout(dial, pause);
      onLost();
    };
    const opened = () => {
      if (!current() || openedAt !== null) return;
      clearTimeout(limit);
      openedAt = heardAt = now();
      socket = candidate;
      state = 'open';
    };
    Promise.resolve().then(() => connect(path, failures > 0)).then((got) => {
      if (!current()) return hangUp(got);
      if (typeof got?.addEventListener !== 'function') return end();
      candidate = got;
      candidate.addEventListener('open', opened);
      candidate.addEventListener('message', ({ data }) => { if (current() && typeof data === 'string') { heardAt = now(); onMessage(data); } });
      candidate.addEventListener('close', end);
      candidate.addEventListener('error', end);
      if (candidate.readyState === 1) opened();
      else if (candidate.readyState > 1) end();
      return undefined;
    }, end);
    line.drop = end;
  }

  const line = {
    /** 'connecting' | 'open' | 'waiting' | 'closed' */
    get state() { return state; },
    /** Returns false when it could not be sent. Nothing is kept for later: old steps and old words are of no use. */
    send(message) {
      if (state !== 'open' || socket.readyState !== 1) return false;
      try { socket.send(JSON.stringify(message)); return true; } catch { return false; }
    },
    /** The next pause lasts at least this long. */
    wait(ms) { atLeast = ms; },
    drop() {},
    close() {
      state = 'closed';
      attempt++;
      clearTimeout(timer);
      clearInterval(watch);
      hangUp(socket);
      socket = null;
    },
  };
  // A server that hangs does not close its sockets. When this check itself comes late, the computer slept and nobody is to blame.
  const watch = setInterval(() => {
    const t = now();
    if (t - checkedAt > 3 * CHECK) heardAt = t;
    checkedAt = t;
    if (state === 'open' && t - heardAt > SILENCE) line.drop();
  }, CHECK);
  dial();
  return line;
}

function hangUp(socket) {
  try { socket?.close?.(1000); } catch { /* it was never open */ }
}
