// The line between the city's page and the vault: one websocket per page. Questions carry a number, and so do their answers.
//   page -> { n, do, … }            text; for files  [4 bytes: length of the words][the same words][the file]
//   page <- { n, ok }  or  { n, error: { code, message } }      a file comes as  [4 bytes: length][{ n, ok }][the file]
//   page <- { news }                what another page, or the city itself, has changed
import { KINDS } from '../../src/app/me/kinds.js';
import { CityError } from '../lookups.mjs';
import { explain } from '../routes.mjs';

const no = (code, message) => new CityError(400, code, message);
const visible = (kind) => Object.hasOwn(KINDS, kind) && !KINDS[kind].secret;
const mustSee = (kind) => { if (!visible(kind)) throw no('kind', 'The vault does not show that.'); return kind; };
const mustHave = (bytes) => { if (!bytes) throw no('file', 'There is no file in that message.'); return bytes; };

/** What a page may ask for. Each gets the message and, if there is one, the file; returning { file, type } sends a file back. */
const ANSWERS = (vault) => ({
  start: () => ({ kinds: Object.fromEntries(Object.keys(KINDS).filter((k) => KINDS[k].start && visible(k)).map((k) => [k, vault.all(k)])), kept: vault.kept, trouble: vault.trouble, place: vault.place, paper: vault.paper }),
  all: ({ kind }) => vault.all(mustSee(kind)),
  /** @returns {boolean[]} for every entry: is it kept? Not when its source is switched off. */
  change({ put = [], remove = [] }) {
    for (const one of [...put, ...remove]) mustSee(one?.kind);
    const kept = vault.putMany(put).map(Boolean);
    for (const { kind, id } of remove) vault.remove(kind, String(id));
    return kept;
  },
  sources: () => vault.sources().map((s) => ({ ...s, kinds: Object.fromEntries(Object.entries(s.kinds).filter(([k]) => visible(k))) })),
  takeOut: ({ source }) => vault.takeOut(String(source)),
  pause: ({ source, on }) => vault.pause(String(source), Boolean(on)),
  file({ name }) { const found = vault.file(String(name)); return found ? { file: found.bytes, type: found.type } : null; },
  keepFile: ({ name, type, source }, bytes) => vault.keepFile(String(name), mustHave(bytes), String(type), String(source)),
  takeAlong: async ({ password }) => ({ file: await vault.takeAlong(password), type: 'application/octet-stream' }),
  bringIn: ({ password }, bytes) => vault.bringIn(mustHave(bytes), password),
  /** on: a new code on paper, which is given back once. off: there is none any more. */
  paper: ({ on }) => (on ? vault.putOnPaper() : vault.withdrawPaper()),
  tryPaper: ({ code }) => vault.tryPaper(code),
  erase: () => vault.erase(),
});

/** The words and the file of a binary message. */
function unpack(data) {
  const length = data.length >= 4 ? data.readUInt32BE(0) : Infinity;
  if (length > data.length - 4) throw no('message', 'That message is cut off.');
  return [data.subarray(4, 4 + length).toString('utf8'), data.subarray(4 + length)];
}
function pack(words, file) {
  const text = Buffer.from(JSON.stringify(words)), length = Buffer.alloc(4);
  length.writeUInt32BE(text.length);
  return Buffer.concat([length, text, file]);
}

/** @returns {(ws)=>void} takes the open line of one page */
export function createLine(vault, { log = console.error } = {}) {
  const answers = ANSWERS(vault);
  return function attach(ws) {
    let busy = false; // with a change this page has asked for: it need not be told
    const stop = vault.onNews((news) => {
      const put = news.put?.filter((e) => visible(e.kind)), removed = news.removed?.filter((e) => visible(e.kind));
      if (busy || (put || removed ? !put?.length && !removed?.length : false)) return;
      ws.send(JSON.stringify({ news: { ...news, put, removed } }));
    });
    ws.onClose(stop);
    ws.onMessage(async (data, binary) => {
      let n = 0;
      try {
        const [text, bytes] = binary ? unpack(data) : [data, null], message = JSON.parse(text);
        n = Number(message?.n) || 0;
        if (!Object.hasOwn(answers, message?.do)) throw no('no_such_question', 'The vault does not know that question.');
        // What answers at once is over before anybody else has a turn, so only slow changes come back as news to the one who asked.
        let job;
        busy = true;
        try { job = answers[message.do](message, bytes); } finally { busy = false; }
        const ok = await job;
        ws.send(ok?.file ? pack({ n, ok: { type: ok.type } }, ok.file) : JSON.stringify({ n, ok: ok ?? null }));
      } catch (error) {
        const { code, message } = explain(error instanceof SyntaxError ? no('message', 'That message makes no sense.') : error, log);
        ws.send(JSON.stringify({ n, error: { code, message } }));
      }
    });
  };
}
