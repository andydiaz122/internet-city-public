// The sheet of one evening, opened: what is written on it is kept with the evening, in the visitor's vault. It only sets what sim/sheet.js has worked out,
// and what was worked out is kept too, so an old sheet can be read when the room has long been rewritten.
import { fitted } from '../../../sim/episode.js';
import { VISITOR } from '../../../sim/table.js';
import { drawSheet } from './draw.js';
import { inSlices } from './luck.js';

const SOON = 600; // ms after the last key until it is kept
const TRIES = 3;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayInWords = (day) => { const [, month, date] = day.split('-').map(Number); return `${date} ${MONTHS[month - 1]}`; };

/** What an evening without a sheet still has: its words. That happens when it was too long, or older than the sheets. */
const bare = ({ title, day, parts }) => {
  const lines = parts.flatMap((part) => part.lines).filter(({ text }) => text).slice(-5);
  return { title, day, place: { at: '', event: null }, head: [], after: [], lines: lines.map(({ who, text }) => ({ at: '', name: who, yours: who === VISITOR, text })), ask: 'What did you want to say here, and did not?', thought: null, when: '', again: { left: 0, why: 'There is no way back into this evening.' }, fold: { guess: [], places: [], unasked: [], luck: [] } };
};
/** How often a place can still be played: three times, counted in the vault. Another try at the same moment counts for the first evening. */
export const triesLeft = (me, id, { again }) => {
  const evenings = me.all('episode'), first = evenings.find((one) => one.id === id)?.value.from?.episode ?? id;
  return again.left ? Math.max(0, TRIES - evenings.filter(({ value }) => value.from?.episode === first).length) : 0;
};

/**
 * @param {object} city
 * @param {{episode:object, id:string, play?:object, back?:()=>void, sayFrom?:(place:{event:number})=>(boolean|Promise<boolean>), barred?:string, gone?:(evenings:object[])=>void, luck?:()=>Iterator<unknown>|null, shows?:(sheet:object)=>void}} o  episode: the evening as it is kept, `id` its name in
 *   the vault; back: where to when the sheet is put away; sayFrom: goes back to the moment before this event, false when that is not possible; barred: where nothing leads back, the sentence that says why; gone: hears the evenings that were taken
 *   out, this one and the other tries at its moment; luck: the work of sheet/luck.js for this evening, or nothing where it cannot be done
 */
export function openSheet(city, { episode, id, back = () => {}, sayFrom = null, barred = '', gone = () => {}, luck = null, shows = null }) {
  const { me } = city, sheet = episode.sheet ?? bare(episode), s = { sheet, wrote: { ...episode.wrote }, on: Boolean(episode.wrote?.wanted || episode.wrote?.take), more: false, leaving: false, news: '', back: city.place ? 'Put it away' : 'Your evenings', tries: 0 };
  let timer = null, out = false, last = null, stops = null; // stops: ends the work on what luck does, once it has begun
  const entry = () => me.all('episode').find((one) => one.id === id);
  function keep() {
    clearTimeout(timer);
    timer = null;
    const kept = entry(), wrote = JSON.stringify(s.wrote);
    if (out || !kept || wrote === (last ?? JSON.stringify(kept.value.wrote ?? {}))) return;
    last = wrote;
    try { me.put('episode', fitted({ ...kept.value, wrote: { ...s.wrote } }), { source: 'practice', id, at: kept.at }).saved.then((there) => tells(there ? '' : 'Your vault does not answer. It is tried again as long as this page is open.'), () => tells('Your vault did not take it.')); } catch (error) { tells(error.message); }
  }
  const tells = (news) => { if (news !== s.news) { s.news = news; paper.redraw(); } };
  const change = (more) => { Object.assign(s, more); paper.redraw(); };
  const write = (more) => { s.wrote = { ...s.wrote, ...more }; clearTimeout(timer); timer = setTimeout(keep, SOON); };
  const take = (more) => write({ take: { ...s.wrote.take, ...more } });
  /** What was wanted there is what one says the next time: it stands there already, and can be changed. */
  function on() { if (s.wrote.wanted?.trim() && !s.wrote.take?.say) take({ say: s.wrote.wanted.trim() }); keep(); change({ on: true }); }

  /** It is begun when somebody wants to see more, and not before. */
  function worksOutLuck() {
    const work = luck?.();
    if (!work) return;
    s.luck = 'works';
    stops = inSlices(work, (lines) => change({ luck: lines }));
  }

  const act = {
    wanted: (wanted) => write({ wanted }), on, when: (when) => take({ when }), say: (say) => take({ say }), day: (day) => take({ day }),
    more() { if (!stops) worksOutLuck(); change({ more: !s.more }); }, leaves: () => change({ leaving: true }), stays: () => change({ leaving: false }),
    async again() { keep(); if (!await sayFrom({ event: sheet.place.back ?? sheet.place.event })) change({ news: 'That is not possible any more: the evening cannot be played from there.' }); },
    back() { keep(); back(); if (city.place) city.ui.card(null); },
    /** Gone with everything that hangs on it: the other tries at the same place, and what the town remembers of that evening. */
    takeOut() {
      out = true;
      clearTimeout(timer);
      const taken = me.all('episode').filter((one) => one.id === id || one.value.from?.episode === id), names = taken.map((one) => one.id);
      for (const name of names) me.remove('episode', name);
      if (me.knows('memory')) for (const { id: what, value } of [...me.all('memory')]) if (names.includes(value.episode)) me.remove('memory', what);
      gone(taken.map(({ value }) => value));
      if (city.place) city.ui.card(null); else back();
    },
  };
  const paper = city.sheet({
    title: () => `Your sheet, ${dayInWords(episode.day)}`, address: `internet://${city.place ? 'town' : 'home'}/evenings/${id}`, closed: () => { stops?.(); keep(); },
    draw: (k) => drawSheet(k, { ...s, tries: sayFrom ? triesLeft(me, id, sheet) : null, barred, further: Boolean(luck) }, act),
  });
  (shows ?? (city.place ? ({ card }) => city.ui.card(card) : ({ content }) => city.travel.show(city.travel.door('home'), content, { walk: false })))(paper);
  return paper;
}
