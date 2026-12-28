// What the city knows about its visitor, as this page sees it. The truth lies in the vault (server/vault), on the visitor's own
// computer; here is a copy of what the page needs, so that reading is immediate. Changes go to the vault in the background.
import { KINDS, cleanEntry } from './me/kinds.js';

const PATIENCE = 20_000, AGAIN = [500, 1000, 2000, 4000, 8000]; // ms
const SLOW = new Set(['takeAlong', 'bringIn', 'takeOut', 'paper', 'tryPaper']); // passwords and codes take their time on purpose, and a new key means writing everything anew
export class MeError extends Error { constructor(code, message) { super(message); this.name = 'MeError'; this.code = code; } }
/** What is wrong when nothing answers at all. Anything else that `trouble` says comes from the vault itself. */
export const SILENT = 'The city cannot reach your vault right now. What is new is remembered only until you close this page.';
const UNREACHED = new Set(['closed', 'timeout']);

const pack = async (words, blob) => {
  const text = new TextEncoder().encode(JSON.stringify(words)), length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, text.length);
  return new Blob([length.buffer, text, blob]);
};
function unpack(buffer) {
  const length = new DataView(buffer).getUint32(0);
  return [JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))), buffer.slice(4 + length)];
}

/** @param {{connect:(path:string, again:boolean)=>WebSocket|Promise<WebSocket>, now?:()=>number}} o
 *  @returns once the vault has answered, or after a while without it: then the city works, but remembers nothing. */
export async function openMe({ connect, now = Date.now }) {
  const held = new Map(Object.keys(KINDS).map((kind) => [kind, []])), complete = new Set();
  const listeners = new Map(), waiting = new Map();
  const unsaved = new Map(); // what the vault does not have yet: kind and id -> { kind, id, entry }, without an entry when it is to go
  const wanted = new Set(); // kinds somebody has asked for: what could not be had is fetched when the vault answers
  let waitingToAlter = []; // { kind, fn, about }: changes to something nobody has read yet
  let ws = null, n = 0, tries = 0, timer = null, last = 0, over = false, kept = false, trouble = '', place = null, paper = null;
  const moment = () => (last = Math.max(last + 1, now())); // two things never happen at the same one, so their order is clear

  const changed = (kinds) => { for (const kind of new Set(kinds)) for (const fn of listeners.get(kind) || []) try { fn(); } catch (error) { console.error(error); } };
  const worry = (words) => { if (words !== trouble) { trouble = words; changed(['trouble']); } };
  function take(entries) {
    const kinds = new Set(entries.map((e) => e.kind));
    for (const kind of kinds) {
      const mine = entries.filter((e) => e.kind === kind), ids = new Set(mine.map((e) => e.id));
      held.set(kind, [...mine, ...held.get(kind).filter((e) => !ids.has(e.id))].sort((a, b) => b.at - a.at).slice(0, KINDS[kind].most));
    }
    changed(kinds);
  }
  function lose(gone) {
    const kinds = new Set(gone.map((e) => e.kind));
    for (const kind of kinds) { const ids = new Set(gone.filter((e) => e.kind === kind).map((e) => e.id)); held.set(kind, held.get(kind).filter((e) => !ids.has(e.id))); }
    changed(kinds);
  }

  // ---- the line ----
  function ask(words, blob) {
    const line = ws;
    if (line?.readyState !== 1) return Promise.reject(new MeError('closed', trouble || SILENT));
    const number = ++n;
    const answer = new Promise((ok, fail) => {
      const patience = setTimeout(() => { waiting.delete(number); fail(new MeError('timeout', 'Your vault did not answer in time.')); }, SLOW.has(words.do) ? PATIENCE * 3 : PATIENCE);
      waiting.set(number, { ok: (v) => { clearTimeout(patience); ok(v); }, fail: (e) => { clearTimeout(patience); fail(e); } });
    });
    if (blob) pack({ ...words, n: number }, blob).then((whole) => line.send(whole)).catch((error) => waiting.get(number)?.fail(error)); else line.send(JSON.stringify({ ...words, n: number }));
    return answer;
  }
  async function hear({ data }) {
    const [message, file] = typeof data === 'string' ? [JSON.parse(data)] : unpack(data);
    if (message.news) return follow(message.news);
    const asked = waiting.get(message.n);
    waiting.delete(message.n);
    if (message.error) return asked?.fail(new MeError(message.error.code, message.error.message));
    return asked?.ok(file ? new Blob([file], { type: message.ok.type }) : message.ok);
  }
  /** Another page, or the city itself, has changed something. */
  async function follow({ put, removed, file, paused, trouble: words, takenOut, everything, paper: code }) {
    if (put) take(put);
    if (removed) lose(removed);
    if (file) changed(['file']);
    if (paused) changed(['source']);
    if (words !== undefined) worry(words);
    if (code !== undefined) { paper = code; changed(['paper']); }
    if (takenOut || everything) await refresh();
  }
  function known(kind, entries) {
    held.set(kind, entries);
    complete.add(kind);
    const now = waitingToAlter.filter((a) => a.kind === kind);
    waitingToAlter = waitingToAlter.filter((a) => a.kind !== kind);
    for (const { fn, about } of now) try { alter(kind, fn, about); } catch (error) { console.warn(`Not remembered: ${error.message}`); }
  }
  async function refresh() {
    const start = await ask({ do: 'start' }), more = [...wanted].filter((kind) => !(kind in start.kinds));
    ({ kept, place = null, paper = null } = start);
    for (const [kind, entries] of [...Object.entries(start.kinds), ...await Promise.all(more.map(async (kind) => [kind, await ask({ do: 'all', kind })]))]) known(kind, entries);
    worry(start.trouble);
    changed([...complete, 'file', 'source', 'paper']);
  }
  async function dial(again) {
    const line = await connect('/api/me', again);
    line.binaryType = 'arraybuffer';
    await new Promise((ok, fail) => { line.addEventListener('open', ok, { once: true }); line.addEventListener('close', ({ reason }) => fail(new MeError('closed', reason || SILENT)), { once: true }); });
    ws = line;
    line.addEventListener('message', (event) => { hear(event).catch((error) => console.warn(`The vault said something unexpected: ${error.message}`)); });
    line.addEventListener('close', ({ reason }) => {
      ws = null;
      if (!over) worry(reason || SILENT);
      const left = [...waiting.values()];
      waiting.clear();
      for (const { fail } of left) fail(new MeError('closed', reason || SILENT));
      later();
    });
  }
  /** Tries to get through again, a little later every time. What was said while the line was broken comes before what the vault knows. */
  function later() {
    if (!over) timer ??= setTimeout(async () => {
      timer = null;
      try { await dial(true); await save(); await refresh(); tries = 0; } catch (error) { if (!ws) { worry(error instanceof MeError ? error.message : SILENT); later(); } }
    }, AGAIN[Math.min(tries++, AGAIN.length - 1)]);
  }
  /** @returns {Promise<boolean>} whether the vault has everything now */
  async function save() {
    if (!unsaved.size) return true;
    const batch = new Map(unsaved), all = [...batch.values()], put = all.filter((c) => c.entry).map((c) => c.entry);
    unsaved.clear();
    try {
      const answers = await ask({ do: 'change', put, remove: all.filter((c) => !c.entry) });
      await undo(put.filter((_, i) => !answers[i]));
      return true;
    } catch (error) {
      if (!UNREACHED.has(error.code)) throw error;
      // Only what still is as it was meant: something newer may have reached the vault in the meantime.
      for (const [key, change] of batch) if (held.get(change.kind).find((e) => e.id === change.id) === change.entry) unsaved.set(key, change);
      return false;
    }
  }
  /** What the vault does not take, because its source is switched off: here too it is as it was before. */
  async function undo(refused) {
    if (!refused.length) return;
    lose(refused);
    const ids = new Set(refused.map((e) => e.id)), kinds = [...new Set(refused.map((e) => e.kind))];
    take((await Promise.all(kinds.map((kind) => ask({ do: 'all', kind })))).flat().filter((e) => ids.has(e.id)));
  }
  function change(list) {
    for (const one of list) unsaved.set(`${one.kind} ${one.id}`, one);
    const saved = save();
    saved.catch((error) => console.warn(`Not remembered: ${error.message}`));
    return saved;
  }

  try { await dial(false); await refresh(); } catch (error) { worry(error.message); console.warn(`Without a vault: ${error.message}`); if (!ws) later(); }

  const entryOf = (entry) => { const e = cleanEntry(entry, now()); if (!e) throw new MeError('entry', 'The vault does not take that.'); return { ...e, id: e.id ?? crypto.randomUUID() }; };
  function putMany(kind, values, { source = 'you', ids = [], at = [] } = {}) {
    const entries = values.map((value, i) => entryOf({ kind, source, value, id: ids[i], at: at[i] ?? moment() }));
    take(entries);
    return { entries, saved: change(entries.map((entry) => ({ kind, id: entry.id, entry }))) };
  }
  const put = (kind, value, { source, id, at } = {}) => { const { entries, saved } = putMany(kind, [value], { source, ids: [id], at: [at] }); return { entry: entries[0], saved }; };
  function alter(kind, fn, { source = 'you', id = kind } = {}) {
    const value = fn(held.get(kind).find((e) => e.id === id)?.value);
    if (complete.has(kind)) return put(kind, value, { source, id });
    const entry = entryOf({ kind, source, value, id, at: moment() });
    take([entry]);
    wanted.add(kind);
    waitingToAlter.push({ kind, fn, about: { source, id } });
    return { entry, saved: Promise.resolve(false) };
  }
  return {
    /** The value of a kind there is only one of. */
    one: (kind) => held.get(kind)[0]?.value,
    /** The entries of a kind, the newest first: { id, source, at, value }. Kinds without `start` have to be loaded before. */
    all: (kind) => held.get(kind),
    /** Has the vault said which entries of this kind there are? */
    knows: (kind) => complete.has(kind),
    /** Rejects while the vault does not answer. What was asked for comes later then, and is heard by `on`. */
    async load(kind) { wanted.add(kind); if (!complete.has(kind)) known(kind, await ask({ do: 'all', kind })); return held.get(kind); },
    /** Shown at once, saved a moment later. `saved` says whether the vault has it; if not, it is tried again as long as this page is open. */
    put,
    putMany,
    /** For a value of which the rest is to stay as it is: fn(what is there, or undefined) gives the new one. Before the vault has said what is there,
     *  this page shows the new value, and fn is asked once more when it is known. */
    alter,
    remove(kind, id) { lose([{ kind, id }]); return change([{ kind, id }]); },
    /** fn() is called after every change. @param {string} kind or 'file', 'source', 'trouble', 'paper'. Returns a function that stops it. */
    on(kind, fn) { if (!listeners.has(kind)) listeners.set(kind, new Set()); listeners.get(kind).add(fn); return () => listeners.get(kind).delete(fn); },
    sources: () => ask({ do: 'sources' }),
    async takeOut(source) { const count = await ask({ do: 'takeOut', source }); await refresh(); return count; },
    pause: (source, on) => ask({ do: 'pause', source, on }),
    /** @returns {Promise<Blob|null>} */
    file: (name) => ask({ do: 'file', name }),
    keepFile: (name, blob, source) => ask({ do: 'keepFile', name, type: blob.type, source }, blob),
    /** Everything in one file, closed with a password. @returns {Promise<Blob>} */
    takeAlong: (password) => ask({ do: 'takeAlong', password }),
    async bringIn(blob, password) { const answer = await ask({ do: 'bringIn', password }, blob); await refresh(); return answer; },
    /** A new code that opens the vault from a copy of its folder: { code, at }. The city gives it out this one time and does not keep it. */
    makePaper: () => ask({ do: 'paper', on: true }),
    withdrawPaper: () => ask({ do: 'paper', on: false }),
    /** @returns {Promise<boolean>} rejects with words for the visitor when it is another one */
    tryPaper: (code) => ask({ do: 'tryPaper', code }),
    async erase() { unsaved.clear(); waitingToAlter = []; await ask({ do: 'erase' }); await refresh(); },
    close() { over = true; clearTimeout(timer); ws?.close(); },
    /** Is anything written down at all, and what is wrong, in words, if something is? */
    get kept() { return kept; },
    get trouble() { return trouble; },
    /** { folder, keyAt, store }: where the vault and its key lie, or null; and { at } when there is a code on paper, or null. */
    get place() { return place; },
    get paper() { return paper; },
  };
}
