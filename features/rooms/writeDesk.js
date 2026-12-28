// What the words on the page for an unwritten situation do. What comes back is data: it is read, checked and tried out, and never run.
import * as page from './writePage.js';
import { answerWith, briefFor, changeWish, gateOf, questionsFor, repairFor, strip, takeIn, wishOf } from './others.js';
import { isOpen, toggled, wishWith } from './planning.js';
import { WRITTEN } from './shelf.js';

const HOME = 'internet://home/';
const freeze = Object.freeze;
/** Nothing private lies in a file of a room, and that holds for one that an assistant wrote as well. */
const UNREADABLE = freeze({ level: 'wrong', file: 'answer', at: 'the text', says: 'This text cannot be read.', do: 'Write the whole answer again as one block of JSON, and nothing else in it.' });
const stillIn = (places) => freeze({ level: 'wrong', file: 'answer', at: 'the text', says: `Something of yours is still in it, in ${places === 1 ? 'one place' : `${places} places`}.`, do: 'Write it again without names of real people, places and firms, and without the numbers that were told.' });

export function createWriting(shared) {
  const { me, go, library } = shared, s = { said: '', answers: freeze({}), back: '', taken: null, copied: null, looks: false };
  shared.cleanedBy = strip;
  const again = (change) => { Object.assign(s, change); shared.redraw(); };
  /** Asked is what the sentence alone leaves open: a question stays where it is while somebody answers it. */
  const questions = () => questionsFor(wishOf(s.said), null, library()), wish = () => wishWith(wishOf(s.said), questions(), s.answers, { answerWith, changeWish });
  const answer = (id, value) => again({ answers: freeze({ ...s.answers, [id]: value }), copied: null });
  const written = () => me.all('note').filter(({ id, value }) => id.startsWith(WRITTEN) && value?.room?.id);
  const enter = (room, whose) => { shared.chooseRoom(room, whose); go(`${HOME}rooms`); };
  shared.writeFor = (said) => { if (said) Object.assign(s, { said, answers: freeze({}), back: '', taken: null, copied: null }); };

  /** Whatever comes back, the page answers: a text that nobody can read is one thing that is not right yet. */
  function lookedAt(text) {
    try { return takeIn(text, library()); } catch (error) { console.warn(`The answer could not be read: ${error.message}`); return freeze({ room: null, webs: freeze([]), lives: freeze([]), findings: freeze([UNREADABLE]) }); }
  }

  const act = {
    says(text) { again({ said: text, taken: null, copied: null }); }, answer, pick: (id, one, most) => answer(id, toggled(s.answers[id] ?? [], one, most)), brings(text) { s.back = text; },
    /** It is read, checked and played, which keeps the page waiting for some seconds. So the page says it first. */
    look() {
      if (!s.back.trim() || s.looks) return;
      again({ looks: true, taken: null, copied: null });
      shared.later(() => again({ looks: false, taken: lookedAt(s.back) }));
    },
    async copy(text, what) { try { await navigator.clipboard.writeText(text); again({ copied: what }); } catch { again({ copied: null }); } },
    tryIt() {
      const whose = wish(), { room, webs, lives, left } = shared.cleanedBy(s.taken, whose), care = gateOf(whose).goes === 'care';
      if (!room) { again({ taken: freeze({ ...s.taken, room: null, findings: freeze([stillIn(left)]) }) }); return; }
      me.put('note', freeze({ room, webs, lives, ...(care ? { care } : {}) }), { source: 'you', id: `${WRITTEN}${room.id}` });
      Object.assign(s, { back: '', taken: null });
      enter(room.id, whose);
    },
    enter: (room) => enter(room), throwOut(id) { me.remove('note', id); shared.redraw(); }, desk: () => go(`${HOME}rooms`),
  };
  function draw(k) {
    const gate = s.said.trim() ? gateOf(wish()) : null, no = Boolean(gate) && !isOpen(gate);
    return page.drawWrite(k, { ...s, questions: s.said.trim() && !no ? questions() : [], written: written(), no: no && (gate.says ?? 'Please begin at the desk with this: something comes first there.'), instead: gate?.instead?.says, brief: s.said.trim() && !no ? briefFor(wish(), library()) : '', repair: s.taken ? repairFor(s.taken.findings) : '' }, act);
  }
  return { address: page.ADDRESS, title: 'Have a room written', draw, act, state: s };
}
