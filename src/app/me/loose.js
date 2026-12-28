// A visitor without a vault: the same as openMe(), but only in this page's memory. For labs and tests.
import { openMe } from '../me.js';

/** What openMe() takes as `connect`. Whoever connects again finds what was left there. */
export function looseVault() {
  const heard = new Map();
  const all = (kind) => [...heard.values()].filter((e) => e.kind === kind).sort((a, b) => b.at - a.at);
  const answers = {
    start: () => ({ kinds: Object.fromEntries([...heard.values()].map(({ kind }) => [kind, all(kind)])), kept: false, trouble: '' }),
    all: ({ kind }) => all(kind),
    change({ put, remove }) { for (const e of put) heard.set(`${e.kind} ${e.id}`, e); for (const { kind, id } of remove) heard.delete(`${kind} ${id}`); return put.map(() => true); },
    sources: () => [],
    erase: () => { heard.clear(); return null; },
  };
  return () => {
    const line = new EventTarget(), say = (words) => queueMicrotask(() => line.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify(words) })));
    queueMicrotask(() => queueMicrotask(() => line.dispatchEvent(new Event('open'))));
    return Object.assign(line, { readyState: 1, close() {}, send(text) { const message = JSON.parse(text); say({ n: message.n, ok: answers[message.do]?.(message) ?? null }); } });
  };
}
/** @param {object} given what is known at the start: { name: 'Ada', door: [{…}] } */
export async function looseMe(given = {}) {
  const me = await openMe({ connect: looseVault() });
  for (const [kind, value] of Object.entries(given)) if (Array.isArray(value)) me.putMany(kind, value, { source: 'walking' }); else me.put(kind, value);
  return me;
}
