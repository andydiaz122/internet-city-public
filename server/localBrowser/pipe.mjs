// Talks to Chrome over two pipes (its file descriptors 3 and 4): JSON messages, each ended by a zero byte.

/** Something about the private browser went wrong. `message` is written for the visitor, `code` for programs. */
export class BrowserError extends Error {
  constructor(code, message, more) { super(message, more); this.name = 'BrowserError'; this.code = code; }
}

const PATIENCE = 30_000; // ms. On a computer with far too much to do Chrome was once silent for 28 seconds and then went on

/** @param {number} [usual]  ms Chrome gets for an answer when a command does not say how long */
export function createPipe(toChrome, fromChrome, usual = PATIENCE) {
  const waiting = new Map(), listeners = new Map();
  let lastId = 0, over = null, parts = [];

  function take(text) {
    const message = JSON.parse(text);
    if (!message.id) {
      // A listener that throws must not take the city's server down with it.
      for (const fn of [...(listeners.get(message.sessionId || '') || [])]) {
        try { fn(message.method, message.params); } catch (error) { console.error(`private browser, ${message.method}:`, error); }
      }
      return;
    }
    const asked = waiting.get(message.id);
    if (!asked) return;
    waiting.delete(message.id);
    clearTimeout(asked.timer);
    if (message.error) asked.fail(new BrowserError('protocol', `${asked.method}: ${message.error.message}`));
    else asked.ok(message.result);
  }
  fromChrome.on('data', (chunk) => {
    let from = 0;
    for (let end = chunk.indexOf(0); end >= 0; end = chunk.indexOf(0, from)) {
      parts.push(chunk.subarray(from, end));
      from = end + 1;
      const text = (parts.length === 1 ? parts[0] : Buffer.concat(parts)).toString('utf8');
      parts = [];
      take(text);
    }
    if (from < chunk.length) parts.push(chunk.subarray(from));
  });

  /** Nothing more will come: everybody who still waits is told why. */
  function end(error) {
    if (over) return;
    over = error;
    for (const { fail, timer } of waiting.values()) { clearTimeout(timer); fail(error); }
    waiting.clear();
    listeners.clear();
  }
  for (const pipe of [toChrome, fromChrome]) pipe.on('error', () => end(new BrowserError('gone', 'The private browser stopped.')));

  /** One command and its answer. `session` is a page; without it the browser itself is meant. */
  function send(method, params = {}, session = '', patience = usual) {
    if (over) return Promise.reject(over);
    return new Promise((ok, fail) => {
      const id = ++lastId;
      const timer = setTimeout(() => { waiting.delete(id); fail(new BrowserError('slow', `${method} took too long.`)); }, patience);
      waiting.set(id, { ok, fail, method, timer });
      toChrome.write(`${JSON.stringify({ id, method, params, sessionId: session || undefined })}\0`);
    });
  }

  return {
    send,
    /** Hears every event of one session: fn(method, params). Returns a function that ends it. */
    on(session, fn) {
      if (!listeners.has(session)) listeners.set(session, new Set());
      const set = listeners.get(session);
      set.add(fn);
      return () => { set.delete(fn); if (!set.size && listeners.get(session) === set) listeners.delete(session); };
    },
    forget(session) { listeners.delete(session); },
    end,
    get over() { return over; },
  };
}
