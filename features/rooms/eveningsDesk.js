// What the words on the list of evenings do, and how a sheet is opened again.
import { wentOn } from '../../sim/episode.js';
import { isCare } from './evenings.js';
import * as page from './eveningsPage.js';
import { asPlayed, backTo, leadsBack, leftOut } from './keeping.js';
import { hasLuck, luckIn } from './sheet/luck.js';
import { countGone } from './mirroring.js';
import { firstTime, openSheet } from './others.js';
import { WRITTEN } from './shelf.js';
import { ADDRESS as TALK } from './talkPage.js';

const HOME = 'internet://home/';
const REWRITTEN = 'The room has been rewritten since. There is no way back into this evening.';
/** One talk after another without an end is what the table in the town can do. A talk on these pages has the parts that its room has. */
const WENT_ON = 'There is a way back into this evening only in the town, at the table itself.';

export function createEvenings(shared) {
  const { me, go, going, library, evenings, nights, today, city } = shared, s = { leaving: null, beside: null, yours: null, unsays: null, shown: 30, heard: '', clearing: false, news: '', fresh: true };
  const again = (change) => { Object.assign(s, { news: '', fresh: false }, change); shared.redraw(); };
  const write = (id, wrote) => { const entry = me.all('episode').find((one) => one.id === id); if (entry) me.put('episode', { ...entry.value, wrote: { ...entry.value.wrote, ...wrote } }, { source: 'practice', id, at: entry.at }); };
  const find = (id) => evenings().find((one) => one.id === id)?.value;

  /** Out with it, and with everything that hangs on it: what was said again from it, and what the town remembers of it. What the mirror says is counted anew by itself. */
  function takeOut(id) {
    const gone = [id, ...me.all('episode').filter(({ value }) => value.from?.episode === id).map((one) => one.id)];
    for (const { value } of me.all('episode').filter((one) => gone.includes(one.id))) { countGone(me, value); nights.forget(value.room, value.at); }
    for (const one of gone) me.remove('episode', one);
    townForgets(gone);
  }
  function townForgets(ids) { for (const { id: what, value } of me.knows('memory') ? [...me.all('memory')] : []) if (ids.includes(value.episode)) me.remove('memory', what); }
  /** These words out of an evening, of its sheet, and of whatever was said again from it: there they stand as well. @returns {boolean} whether every sheet could be made anew */
  function leaveOut(id, words) {
    const start = find(id)?.from?.episode ?? id, all = me.all('episode').filter((one) => one.id === start || one.value.from?.episode === start);
    const first = all.find((one) => one.id === start), now = first && leftOut(first.value, words, library());
    const anew = all.map((one) => ({ ...one, was: one.value.sheet, value: one === first ? now : leftOut(one.value, words, library(), now) }));
    for (const { id: name, at, value } of anew) me.put('episode', value, { source: 'practice', id: name, at });
    townForgets(anew.map((one) => one.id));
    return anew.every(({ was, value }) => !was || value.sheet);
  }
  function clear() {
    going.drop();
    for (const { id } of [...me.all('episode')]) takeOut(id);
    for (const kind of ['question', 'wish']) for (const { id } of [...me.all(kind)]) me.remove(kind, id);
    for (const { id } of me.all('note').filter((one) => one.id.startsWith(WRITTEN))) me.remove('note', id);
    nights.clear();
  }
  shared.takeOut = takeOut;
  shared.write = write;
  /** The sheet of an evening, as lane sheet draws it. From there one can go back to a moment: the talk goes on from it as text. */
  shared.openEvening = (id, more = {}) => {
    const value = find(id), first = value && find(firstTime(value, id).episode);
    if (!value) return null;
    openSheet(city, {
      episode: value, id, back: () => go(page.ADDRESS), sayFrom: first && leadsBack(first, library()) && !wentOn(first, library()) ? (place) => shared.sayFrom(id, place) : null, barred: first && wentOn(first, library()) ? WENT_ON : REWRITTEN, luck: hasLuck(value, library()) && leadsBack(value, library()) ? () => luckIn(value, library()) : null,
      gone: (taken) => { for (const one of taken) { countGone(me, one); nights.forget(one.room, one.at); } }, ...more, // the sheet takes the evening out by itself, and says which ones went
    });
    return { ok: true };
  };
  /** Back to the moment before this event of an evening, from a second try to the moment it was a try at. False when the room has been rewritten since, or when it went on where these pages cannot follow. */
  shared.sayFrom = (id, { event }) => {
    const from = find(id) && firstTime(find(id), id, event), value = from && find(from.episode);
    const saved = value && !wentOn(value, library()) && backTo(value, from.event, library(), shared.cardOf?.(from.episode));
    if (!saved) return false;
    shared.letGo();
    going.goBack({ room: value.room, care: isCare({ value }), moments: asPlayed(value, library()).rooms[value.room].moments ?? null, from, table: value.table ?? null }, saved);
    go(TALK);
    return true;
  };

  const act = {
    desk: () => go(`${HOME}rooms`), mirror: () => go(`${HOME}mirror`),
    sheet: (id) => go(`${HOME}evenings/${id}`), chair: (id) => go(`${HOME}evenings/${id}/chair`),
    yours: (id) => again({ yours: s.yours === id ? null : id, unsays: null }), unsays: (n) => again({ unsays: n }),
    leaveOut(id, words) { const all = leaveOut(id, words); again({ unsays: null, news: `Those words are left out, also on the sheet and in what was said again from that evening.${all ? '' : ' A sheet that could not be made anew is gone.'}` }); },
    leaves: (id) => again({ leaving: id, clearing: false }), keep: () => again({ leaving: null, clearing: false, unsays: null }), takeOut(id) { takeOut(id); again({ leaving: null, news: 'That evening is taken out.' }); },
    beside: (id) => again({ beside: s.beside === id ? null : id }), more: () => again({ shown: s.shown + 30 }),
    clears: () => again({ clearing: true, leaving: null }), clear() { clear(); again({ clearing: false, news: 'Everything about these rooms is forgotten.' }); },
    hears(text) { s.heard = text; }, heard(id) { const text = s.heard.trim(); if (text) { write(id, { heard: text }); again({ heard: '', news: 'It is kept as what was heard.' }); } }, notHeard(id) { write(id, { heard: '' }); again({ heard: '', news: 'It will not be asked again.' }); },
  };
  shared.dayAfter = (k) => { const due = shared.due(); return due && page.drawDayAfter(k, due, s.heard, act); };
  return { address: page.ADDRESS, title: 'Your evenings', draw: (k) => page.drawEvenings(k, { ...s, evenings: evenings(), today: today(), due: shared.due(), asks: me.all('question').length > 0 }, act), act, state: s, opened(id) { Object.assign(s, { leaving: null, yours: null, unsays: null, clearing: false, fresh: true, news: id ? 'That evening is not here any more.' : '' }); } }; // `id`: somebody has come for an evening that is not there
}
