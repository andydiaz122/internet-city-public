// What this part keeps in the vault, and how it is read again. Nothing is remembered here: after every change everything is made anew from the entries, so whatever
// was concluded from an answer goes with it, whoever has removed it.
import { NOBODY } from './forecast.js';
import { pictureFrom } from './known.js';
import { keyOf } from './questions.js';

export const KINDS = ['answer', 'forecast', 'fact', 'import', 'note'];
const SKIPPED = 'you/skipped', ALSO = ['day', 'of', 'days', 'marks'];
const chancesOk = (list, length) => Array.isArray(list) && list.length === length && list.every((p) => Number.isFinite(p) && p > 0 && p <= 1);

/** @param {{me:object, questions:object, changed:()=>void}} o  me: city.me; changed: called after every change in the vault, once for changes that come together */
export function createBook({ me, questions, changed = () => {} }) {
  const { forecasts, items, byId, blockOf } = questions;
  const refused = new Set(); // sources the visitor has switched off in the vault, as far as something was tried
  let made = {}, due = false, ready = false;
  const all = (kind) => (ready ? me.all(kind) ?? [] : []);
  const once = (name, make) => (made[name] ??= make());
  const news = () => { made = {}; if (!due) { due = true; queueMicrotask(() => { due = false; changed(); }); } };
  for (const kind of KINDS) me.on(kind, news);
  me.on('source', () => { refused.clear(); news(); });
  /** Into the vault. A source can be switched off there; then what is new is gone again a moment later, and whoever answers in vain has to read why.
   *  @returns {Promise<boolean>} whether it is there to stay */
  function put(kind, value, about) {
    const { entry, saved } = me.put(kind, value, about);
    return Promise.resolve(saved).then((ok) => {
      const off = ok && !me.all(kind).some((e) => e.id === entry.id);
      if (off !== refused.has(about.source)) { if (off) refused.add(about.source); else refused.delete(about.source); news(); }
      return !off;
    }, () => false); // what failed otherwise stands in me.trouble
  }

  const answers = () => once('answers', () => all('answer').filter(({ value }) => value && byId.has(value.of ?? value.item)));
  const first = () => answers().filter(({ value }) => value.again === undefined);
  function settled(board) {
    return once(`settled ${board}`, () => {
      const has = new Set(first().map(({ value }) => keyOf({ id: value.item, day: value.day }))), seen = new Set(), length = board === 'words' ? 5 : 2;
      return all('forecast').filter(({ value: v }) => v.kind === board && v.outcome !== undefined && v.item?.board === board && byId.has(v.item.id) && has.has(keyOf(v.item)) && chancesOk(v.stranger, length) && chancesOk(v.city, length) && Number.isFinite(v.behind))
        .sort((a, b) => a.value.settledAt - b.value.settledAt || a.at - b.at)
        .flatMap(({ value: { item, at, behind, stranger, city, outcome } }) => {
          if (seen.has(keyOf(item))) return [];
          try { const one = forecasts.settle({ item, at, behind, stranger, city }, outcome); seen.add(keyOf(item)); return [one]; } catch { return []; } // written by an older version of the city, or by hand
        });
    });
  }

  return {
    get ready() { return ready; },
    /** The vault gives these kinds only when asked. Without it the city goes on and remembers nothing; me.trouble says so. */
    async load() { try { await Promise.all(KINDS.map((kind) => me.load(kind))); } catch { /* me.trouble says what is wrong */ } ready = true; news(); },
    get trouble() { return me.trouble || ''; },
    refused: (source) => refused.has(source),
    get known() { return once('known', () => (ready ? pictureFrom(forecasts, items, answers()) : NOBODY)); },
    get scales() { return once('scales', () => forecasts.scales(this.known)); },
    answers, settled, put,
    /** Whether this answer is there. It may have been removed since, or never been taken. */
    holds: ({ item, before }) => answers().some((e) => e.id === (before === undefined ? keyOf(item) : `${item.id} again`)),
    /** The sentence under a board. Only called when somebody looks, and once for every change: it walks the whole way again. */
    verdict: (board, n) => once(`verdict ${board} ${n}`, () => forecasts.board(settled(board).slice(0, n))),
    entries: all,
    facts: (from) => all('fact').filter(({ value }) => String(value.from ?? '').startsWith(from)),
    said: (id) => all('answer').find(({ value }) => value.board === 'interview' && value.item === id) ?? null,
    get skipped() { return once('skipped', () => { const v = all('note').find(({ id }) => id === SKIPPED)?.value; return new Set(Array.isArray(v?.items) ? v.items.map(String) : []); }); },
    /** How many questions of a block are answered, each counted once. */
    count: (block) => once(`count ${block}`, () => new Set(first().filter(({ value }) => blockOf({ id: value.item, of: value.of }) === block && questions.answers(byId.get(value.of ?? value.item)).some((a) => a.value === value.value)).map(({ value }) => value.item)).size),
    /** Lines that were asked a second time: [{ item, first, second }]. */
    twice: () => once('twice', () => answers().filter(({ value }) => value.again !== undefined).flatMap((e) => { const one = first().find(({ value }) => value.item === e.value.item); return one ? [{ item: e.value.item, first: one.value.value, second: e.value.value, at: e.at }] : []; })),

    /** @param locked from forecasts.lock(), made before the question was shown; null when no guess is made */
    keep({ item, board, value, locked, now }) {
      const id = keyOf(item), about = Object.fromEntries(ALSO.filter((key) => item[key] !== undefined).map((key) => [key, item[key]]));
      put('answer', { value, item: item.id, board, ...about }, { source: 'questions', id });
      if (locked) put('forecast', { question: id, kind: board, stranger: locked.stranger, city: locked.city, item: locked.item, behind: locked.behind, at: locked.at, outcome: value, settledAt: now }, { source: 'questions', id });
    },
    keepAgain: ({ item, board, value, before }) => put('answer', { value, item: item.id, board, again: before }, { source: 'questions', id: `${item.id} again` }),
    skip(item) { put('note', { items: [...new Set([...this.skipped, keyOf(item)])].slice(-400) }, { source: 'questions', id: SKIPPED }); },
    unskip() { me.remove('note', SKIPPED); },
    /** One entry goes, and everything that hangs on it: the forecast that was settled with an answer, its second answer, the notes from an interview or a file.
     *  @returns what was removed, for putBack() */
    remove({ kind, id }) {
      const at = (what, name) => all(what).find((e) => e.id === name), entry = at(kind, id);
      if (!entry) return [];
      const { value } = entry, from = kind === 'import' ? `file/${id}` : value.board === 'interview' ? `interview/${value.item}` : null, item = kind === 'answer' && value.board !== 'interview';
      const gone = [entry, ...(from ? all('fact').filter((f) => f.value.from === from) : []), item && value.again === undefined && at('forecast', id), item && value.again === undefined && at('answer', `${value.item} again`)].filter(Boolean);
      for (const e of gone) me.remove(e.kind, e.id);
      return gone;
    },
    putBack: (entries) => { for (const { kind, id, source, at, value } of entries) put(kind, value, { source, id, at }); },
  };
}
