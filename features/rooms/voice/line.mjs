// The line between a page and the door. What a page may say, and what it hears:
//   { ask: 'voice', id, system, user, most }     { id, text, ms } or { id, error, why }      error: one of the five words of rules.js, why: a sentence
//   { voice: 'try', id, text }                   the same: one sentence to Margo, also while the voice is off
//   { voice: 'set', id, way, on, model, port, limit }, { voice: 'key', id, key }, { voice: 'noKey', id }      { id, ok: true } or { id, wrong }
//   { voice: 'last', id }                        { id, last }: the exact texts of the last questions with their answers
//   and at the beginning and whenever something changes                                    { voice: state }, see look() in door.mjs
// A key goes only one way. No answer holds it, and no complaint repeats what was said: a message that makes no sense may be a key gone astray.
import { LIMITS, NoAnswer } from './rules.js';

const isId = (id) => (typeof id === 'string' && id.length <= 100) || Number.isFinite(id);

export function createLine(door, { log }) {
  const acts = {
    set: (_page, given) => door.set(given), key: (_page, { key }) => door.putKey(key), noKey: () => door.takeKey(),
    try: (page, { text }) => asked(door.trial(page, text)), last: () => ({ last: door.last() }),
  };
  const asked = (job) => job.then(({ text, ms, left }) => ({ text, ms, ...(left.length && { left }) }), (error) => { if (error instanceof NoAnswer) return { error: error.word, why: error.message }; throw error; });
  function read(data, binary) {
    if (binary || typeof data !== 'string' || data.length > LIMITS.message) return null;
    try { const message = JSON.parse(data); return message && typeof message === 'object' && isId(message.id) ? message : null; } catch { return null; }
  }
  /** What is wanted: 'ask' or the name of one of the acts, and '' for anything else. A word of the page itself never gets any further, so none can end in the log. */
  const wantOf = (message) => (message?.ask === 'voice' ? 'ask' : typeof message?.voice === 'string' && Object.hasOwn(acts, message.voice) ? message.voice : '');
  const lines = new Set();
  function attach(ws) {
    const page = { running: null }, say = (message) => { if (ws.open !== false) ws.send(JSON.stringify(message)); };
    const deaf = door.onChange((state) => say({ voice: state }));
    lines.add(ws);
    ws.onClose(() => { lines.delete(ws); deaf(); page.running?.stop(new NoAnswer('off', 'The page is gone.')); });
    ws.onMessage(async (data, binary) => {
      const message = read(data, binary), want = wantOf(message);
      if (!want) return;
      let answer;
      try { answer = await (want === 'ask' ? asked(door.ask(page, message)) : acts[want](page, message)); } catch (error) {
        log(`rooms: "${want}" failed: ${error?.code ?? error?.name ?? 'something'}`);
        answer = want === 'ask' || want === 'try' ? { error: 'off', why: 'Something went wrong in the city.' } : { wrong: 'That could not be done. Is your vault open?' };
      }
      say({ id: message.id, ...answer });
    });
    door.open().then(() => say({ voice: door.look() }));
  }
  /** Hangs up on every page. The city does not do it when this half is made anew, and an old line would end at a closed door. */
  const close = () => { for (const ws of [...lines]) ws.close(1001, 'closing'); };
  return { attach, close };
}
