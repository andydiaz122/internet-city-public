// What the words on the page of the talk do, and how a talk becomes an evening.
import { eveningOf } from './keeping.js';
import { isCare } from './evenings.js';
import { countGone, openBlock, sentenceFor } from './mirroring.js';
import { heardOn } from './nights.js';
import * as page from './talkPage.js';

const HOME = 'internet://home/';

export function createTalk(shared) {
  const { me, go, going, library, evenings, nights, now, today, city, redraw } = shared;
  const s = { draft: '', get talking() { return going.talking; }, get back() { return going.plan?.from?.episode ?? null; }, get voiceSays() { return shared.voice.says ?? ''; }, get asked() { return Boolean(openBlock(me.all('question'))); }, get says() { return sentence(); } };
  let kept = null, table = { talking: null, says: null }; // kept: the talk that has become an evening, and its id; table: the sentence that lies there tonight
  /** Looked up once for each talk, so it stays there as it was when they came in. Not when a moment is said again, and not where something that hurt is told. */
  function sentence() {
    const { talking, plan } = going;
    if (table.talking !== talking) table = { talking, says: talking && !plan.care && !plan.from ? sentenceFor({ evenings: evenings().filter((one) => !isCare(one)), blocks: me.all('question'), seed: talking.plays[0].talk.seed }) : null };
    return table.says;
  }
  /** The words are taken out of the field, which stays the same field: whoever types there, or listens to the page, notices nothing else. */
  async function empty(text) { s.draft = text; redraw(); await null; await null; s.draft = ''; redraw(); }
  const asEvening = (talking) => eveningOf({ talking, plan: going.plan, room: going.room, library: library(), at: going.began, day: today(), evenings: evenings(), known: going.known });
  /** Of an evening that came to its end what was heard is remembered, whether something was said or not. A moment that is played again belongs to its evening. */
  function remembers({ plays }) {
    const { vary, from } = going.plan, room = library().rooms[going.plan.room];
    if (!from) nights.keep(room, heardOn({ at: going.began, room, vary, talks: plays.map((play) => ({ play })) }));
  }
  /** Written down once, as soon as it is over: whoever closes the page then has not lost it. */
  function keep() {
    const { talking } = going;
    if (!talking || kept?.talking === talking) return kept?.id ?? null;
    const entry = asEvening(talking);
    kept = { talking, id: entry?.id ?? null, card: going.plan.card };
    if (entry) me.put('episode', entry.value, { source: 'practice', id: entry.id, at: Math.min(now(), entry.value.at) });
    remembers(talking);
    return kept.id;
  }
  /** The talk goes, and nothing of it is kept but that number. Also when another one takes its place. */
  shared.letGo = () => {
    const { talking } = going, left = talking && talking.phase !== 'danger' && kept?.talking !== talking ? asEvening(talking) : null;
    if (left) countGone(me, left.value);
    going.drop();
  };
  /** What stood on the card is not kept in an evening. As long as the page is open it is still there for "Say it now". */
  shared.cardOf = (id) => (kept?.id === id ? kept.card : null);
  const act = {
    writes(text) { s.draft = text; going.talking.writes(Boolean(text.trim())); },
    async say(text) { if (!text.trim()) { act.nothing(); return; } empty(text); await going.talking.say(text); },
    sayIt: () => act.say(s.draft),
    nothing() { empty(s.draft); going.talking.nothing(); },
    sit: () => going.talking.sit(), leaveTable: () => going.talking.leave(), stop: () => going.talking.stop(), goOn: () => going.talking.goOn(), next: () => going.talking.next(),
    waitForMe: (on) => going.talking.waitForMe(on),
    /** Stopped or over: the evening is kept, and its sheet lies there. */
    sheet() { const id = keep(); going.drop(); go(id ? `${HOME}evenings/${id}` : `${HOME}rooms`); },
    drop() { shared.letGo(); act.leave(); },
    leave: () => go(`${HOME}rooms`),
    outside: (url) => city.travel.outside(url),
  };
  return {
    address: page.ADDRESS, title: () => library().rooms[going.plan?.room]?.title ?? 'The talk', draw: (k) => page.drawTalk(k, s, act), act, state: s,
    update(real) { going.update(real); if (going.talking?.phase === 'over') keep(); },
  };
}
