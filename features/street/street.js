// What hangs where, and what follows when the visitor opens, keeps or refuses something. No picture and no page in here: page.js shows
// what this says. Everything about the visitor lies in the vault and is read from there anew after each change, also when it is emptied.
import { ELSE } from './choose.js';
import { alike, chooseDay, closeDay, openDay, remember } from './day.js';
import { hostOf, once, tidy } from './item.js';
import { SETTINGS, altered, dayAfter, dayOf, ruleAbout, whoOf, wishesFrom } from './wishes.js';

const AGAIN = 2500, ENOUGH = 25_000, SOON = 60_000, LATER = 3 * 3_600_000, SETTLED = 500; // ms: between two questions while shelves are on their way; when to choose from what is there; when to try again after a failure, and after a success; how long a wish has to stand still
const AT_A_TIME = 60; // items that are looked at between two pictures
const PAUSE = 1200; // a key that is pressed twice must not hit the next poster as well
export const FEWER = 14; // days a subject stays away
const NEEDED = ['rule', 'signal', 'seen', 'note'];
const short = (text, most) => String(text ?? '').slice(0, most);

/** @param {{me:object, ask:(word:string, query?:object)=>Promise<object>, group:string, places:object[], changed:(what:'hung'|'said', ids?:string[])=>void, now?:()=>number, wait?:(fn:()=>void, ms:number)=>any}} o
 *    changed: 'hung' with the places where something else hangs now, 'said' when only words on the pages are different */
export function createStreet({ me, ask, group, places, changed, now = Date.now, wait = setTimeout, breathe = () => new Promise((ok) => setTimeout(ok)) }) {
  let shelves = [], items = [], day = null, hung = null, state = 'waiting', busyUntil = new Map(), began = 0, own = false, over = false, basis = '', turnNo = 0, wishNo = 0, noted = true, losses = 0;
  const noteId = () => `street/${day}/${group}`, note = () => me.all('note').find((e) => e.id === noteId())?.value;
  const wishes = () => wishesFrom({ rules: me.all('rule'), signals: me.all('signal'), notes: me.all('note') });
  /** What a choice rests on besides the shelves: the asked subjects and the slider. When the visitor changes them the whole street is chosen anew. */
  const basisOf = (w) => JSON.stringify([w.asked.map((i) => i.subject).sort(), w.surprise]);
  const ids = (choice) => choice.hung.map((x) => `${x.place.id} ${x.item.id}`).join();
  const at = (id) => hung?.hung.find((x) => x.place.id === id) ?? null;
  /** Our own entries call our own listeners, too; those need no second look. */
  const quietly = (work) => { own = true; try { return work(); } finally { own = false; } };

  /** What was chosen for today, without what a rule has forbidden since. */
  const open = () => openDay(note(), day, places, wishes().rules);
  function set(next) {
    const before = new Map((hung?.hung ?? []).map((x) => [x.place.id, x.item.id])), after = new Map((next?.hung ?? []).map((x) => [x.place.id, x.item.id]));
    hung = next;
    const other = places.map((p) => p.id).filter((id) => before.get(id) !== after.get(id));
    for (const id of other) busyUntil.set(id, now() + PAUSE);
    changed('hung', other);
  }
  /** @param {{anew?:boolean, lost?:boolean}} o  lost: the note about today is gone. Either the vault was emptied, and then it is written down
   *    once more, or nothing from walking may be kept, and then writing it down again would go on for ever. */
  function choose({ anew = false, lost = false } = {}) {
    const w = wishes(), listOf = (seen) => (Array.isArray(seen?.list) ? seen.list : []), list = listOf(me.one('seen'));
    const next = chooseDay({ items, places, wishes: w, seen: list, day, seed: `street ${group}`, before: anew ? null : hung });
    basis = basisOf(w);
    state = 'chosen';
    losses = lost && ids(next) === ids(hung) ? losses + 1 : 0;
    if (losses > 1) { noted = false; return changed('said'); }
    if (hung && ids(next) === ids(hung) && next.gone.length === hung.gone.length) changed('said'); else set(next);
    if (!noted) return;
    // Only what is new is written down: with two pages open each would answer the other for ever.
    const entry = { ...closeDay(next), basis }, more = (before) => remember(before, next.hung, day), differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
    try {
      quietly(() => {
        if (differs(entry, note())) me.put('note', entry, { source: 'walking', id: noteId() });
        if (differs(more(list), list)) me.alter('seen', (seen) => ({ list: more(listOf(seen)) }), { source: 'walking' });
        // What hung holds words of other people, so it is kept no longer than it is of use.
        for (const old of me.all('note').filter((e) => /^street\/\d{4}-/.test(e.id) && e.id.slice(7, 17) < dayAfter(day, -1))) me.remove('note', old.id);
      });
    } catch (error) { console.warn(`What hangs today could not be written down: ${error.message}`); }
  }

  /** There is one line of questions, and the newest one goes on with it. */
  const later = (ms) => { const mine = ++turnNo; wait(() => { if (mine === turnNo) fetchShelves(); }, ms); };
  /** Asks for the shelves until all have come. What came is chosen from once, when it is complete or has taken long enough. */
  async function fetchShelves() {
    if (over) return;
    const mine = ++turnNo;
    began ||= now();
    let waiting = 0;
    try {
      const said = await ask('shelves', now() - began > ENOUGH ? { enough: 1 } : {});
      waiting = Number(said?.waiting) || 0;
      if (Array.isArray(said?.shelves) && said.shelves.length) {
        const list = said.shelves.filter((s) => s && s.id), raw = list.flatMap((s) => (Array.isArray(s.items) ? s.items : [])), clean = [];
        for (let i = 0; i < raw.length; i += AT_A_TIME) { clean.push(...raw.slice(i, i + AT_A_TIME).map(tidy).filter(Boolean)); await breathe(); }
        if (over || mine !== turnNo) return;
        shelves = list; if (clean.length) items = once(clean);
      } else if (!waiting) throw new Error('The shelves came back empty.');
      if (state === 'unreachable') state = hung ? 'chosen' : 'waiting';
    } catch { waiting = 0; if (!items.length) state = 'unreachable'; }
    if (over || mine !== turnNo) return;
    if (items.length && (!hung || basisOf(wishes()) !== basis)) choose({ anew: true }); else if (items.length && !waiting && hung.hung.length < places.length) choose(); else changed('said');
    if (waiting) return later(AGAIN);
    began = 0;
    later(state === 'unreachable' ? SOON : LATER);
  }

  /** Something in the vault is different: a rule, a wish, or everything is gone. */
  function reconsider(kind) {
    if (own || over || !day) return;
    if (!hung) return changed('said');
    const stored = note(), kept = openDay(stored, day, places);
    if (kept && ids(kept) !== ids(hung)) { basis = stored.basis ?? ''; set(kept); } // another page of the city was faster
    if (!kept && noted) { if (items.length) return choose({ anew: true, lost: true }); set(null); state = 'waiting'; return later(0); }
    if (basisOf(wishes()) === basis) return kind === 'rule' ? choose() : changed('said');
    const mine = ++wishNo; // a slider says a lot while it is drawn
    wait(() => { if (mine === wishNo && !over && items.length && hung && basisOf(wishes()) !== basis) choose({ anew: true }); }, SETTLED);
    return changed('said');
  }
  /** At midnight, or after the computer has slept, it is another day. */
  function turn() {
    const today = dayOf(now());
    if (today === day) return;
    day = today; began = 0; noted = true; losses = 0;
    const kept = note(), old = open();
    basis = old ? kept.basis ?? '' : '';
    set(old);
    state = old ? 'chosen' : 'waiting';
  }

  const signalId = (item, what) => `street/${what}/${day}/${short(item.id, 200)}`;
  const signal = (item, what, more = {}) => {
    const value = { item: short(item.id, 200), what, title: short(item.title, 160), ...(item.subject && { subject: item.subject }), shelf: item.shelf, ...more };
    return quietly(() => me.put('signal', value, { source: 'walking', id: signalId(item, what) }));
  };
  const saved = (item) => me.all('signal').find((e) => e.value?.what === 'saved' && e.value.item === short(item.id, 200));
  const ready = (id) => { const x = at(id); return x && !(now() < (busyUntil.get(id) ?? 0)) ? x : null; };
  const rule = (value) => { const same = (e) => e.value && ['what', 'of', 'name'].every((k) => String(e.value[k]).toLowerCase() === String(value[k]).toLowerCase()); for (const e of me.all('rule').filter(same)) quietly(() => me.remove('rule', e.id)); return me.put('rule', value, { source: 'you' }); };

  return {
    async start() {
      day = dayOf(now());
      const loaded = await Promise.allSettled(NEEDED.map((kind) => me.load(kind)));
      for (const kind of NEEDED) me.on(kind, () => reconsider(kind));
      me.on('trouble', () => changed('said'));
      const kept = note(), old = open();
      if (old) { basis = kept.basis ?? ''; state = 'chosen'; set(old); }
      fetchShelves();
      return loaded.every((l) => l.status === 'fulfilled');
    },
    stop() { over = true; },
    turn: () => { const was = day; turn(); if (was !== day) fetchShelves(); },
    get state() { return state; }, get day() { return day; }, get shelves() { return shelves; }, get items() { return items; }, get hung() { return hung?.hung ?? []; },
    places, rules: () => me.all('rule').filter((e) => e.value && !(e.value.what === 'more' && e.value.of === 'subject')),
    at, wishes, saved: (id) => Boolean(at(id) && saved(at(id).item)),

    /** The visitor goes in. @returns the address, or null when there is nothing to open */
    open(id) { const x = at(id); if (!x) return null; signal(x.item, 'opened'); changed('said'); return x.item.url; },
    /** Standing before something for more than a moment. */
    stayed(id, seconds) { const x = at(id), before = x && me.all('signal').find((e) => e.id === signalId(x.item, 'stayed'))?.value.seconds; if (x) signal(x.item, 'stayed', { seconds: Math.round(Math.min(600, seconds + (before || 0))) }); },
    /** Never this author again. The poster goes at once. @returns the name, or null while the place is still changing */
    less(id) { const x = ready(id); if (!x) return null; signal(x.item, 'less'); rule(ruleAbout.author(x.item)); return whoOf(x.item).name; },
    lessAbout(subject) { rule(ruleAbout.subject(subject, dayAfter(day, FEWER))); },
    moreAbout(subject) { for (const e of me.all('rule').filter((e) => e.value?.of === 'subject' && e.value.what !== 'more' && String(e.value.name).toLowerCase() === subject.toLowerCase())) quietly(() => me.remove('rule', e.id)); rule(ruleAbout.more(subject)); },
    noMore(subject) { for (const e of me.all('rule').filter((e) => e.value?.what === 'more' && e.value.of === 'subject' && String(e.value.name).toLowerCase() === subject.toLowerCase())) me.remove('rule', e.id); },
    /** @returns {boolean|null} whether it is kept now */
    keep(id) { const x = ready(id); if (!x) return null; const before = saved(x.item); if (before) quietly(() => me.remove('signal', before.id)); else signal(x.item, 'saved', { url: x.item.url.length <= 400 ? x.item.url : `https://${hostOf(x.item.url)}/`, from: short(whoOf(x.item).name, 80) }); changed('said'); return !before; },
    kept: () => me.all('signal').filter((e) => e.value?.what === 'saved' && e.value.url).map((e) => ({ id: e.id, at: e.at, ...e.value })),
    unkeep(entryId) { me.remove('signal', entryId); },
    takeBack(ruleId) { me.remove('rule', ruleId); },
    /** Places by lot out of 15. */
    surprise(n) { me.alter('note', altered({ surprise: n }), { id: SETTINGS }); },
    /** A word that walking has taught the city counts no more, until it is met again. */
    forget(interest) { me.alter('note', altered({ word: `${interest.subject ? 'subject' : 'word'} ${String(interest.subject || interest.words).toLowerCase()}`, since: Math.max(now(), ...me.all('signal').map((e) => e.at)) }), { id: SETTINGS }); },
    /** Why something hangs at a place, in sentences. */
    reasons(id) {
      const x = at(id);
      if (!x) return [];
      const lot = x.share === ELSE, topic = x.item.subject, n = topic ? alike(shelves, topic) : 0, byLot = hung.hung.filter((y) => y.share === ELSE).length;
      const first = lot ? `By lot: ${byLot} of the ${hung.hung.length} places here are filled that way, so that you also meet what you have not asked for.` : x.why;
      const second = !lot && topic && n ? `This comes from ${n === 1 ? 'the only shelf' : `one of ${n} shelves`} about ${topic}.` : topic && n ? `This time it is ${topic}.` : '';
      return [first, second].filter(Boolean);
    },
  };
}
