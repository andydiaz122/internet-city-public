// One question of the interview after the other: the answer is kept at once, then at most one question back, then the notes one by one. It knows nothing of paper.
import { followUp, forbidden, misfit, notesFrom, stands } from './interview.js';
import { dayOf } from './questions.js';

const ROOM = 5_600; // characters of an entry `answer` as the vault counts them, with some to spare
const DEED = { exercise: 'sport', cook: 'cook', clean: 'clean', buy: 'shop', meet: 'meet', television: 'tv' };
/** Question 1.2, line by line. Those that belong to a deed of the questions page are kept there, the others as a note. */
export const WEEK = [['exercise', 'Exercise'], ['cook', 'Cook'], ['clean', 'Clean at home'], ['buy', 'Buy things'], ['meet', 'Meet somebody for fun'], ['television', 'Watch television'], ['reading', 'Read for pleasure'], ['work', 'Work']].map(([id, name]) => ({ id, name, deed: DEED[id] ?? null }));
export const COUNTS = [['started', 'Started'], ['finished', 'Finished'], ['going', 'Still going'], ['dropped', 'Dropped']].map(([id, name]) => ({ id, name }));

/** @param {{interview:object, book:object, now?:()=>number, changed?:()=>void}} o */
export function createInterviewing({ interview, book, now = Date.now, changed = () => {} }) {
  const passed = new Set();
  let part = null, at = null;
  const fresh = (question) => ({ question, stage: question.id === '1.2' ? 'week' : question.id === '2.3' ? 'counts' : 'answer', text: '', back: '', ask: '', notes: [], n: 0, kept: 0, hushed: [], more: 0, editing: null, news: '', week: {}, counts: {} });
  const said = (id) => Boolean(book.said(id));
  function open() {
    if (at && at.stage !== 'answer' && at.stage !== 'week' && at.stage !== 'counts') return at; // in the middle of something
    const question = interview.next({ said, passed, part });
    if (question?.id !== at?.question.id) at = question ? fresh(question) : null;
    return at;
  }
  const set = (news) => { at = { ...at, ...news }; changed(); };
  function go(on = null) { at = on; open(); changed(); }
  /** The words are the visitor's; only their number is limited, by what an entry can hold. Should the vault not take them, they go back into the field. */
  function keep(words) {
    const { question, week, counts } = at;
    let text = words.trim();
    const value = () => ({ value: 'said', item: at.question.id, board: 'interview', words: text });
    while (JSON.stringify(value()).length > ROOM) text = text.slice(0, -200);
    book.put('answer', value(), { source: 'questions', id: `interview/${question.id}` }).then(() => { if (!said(question.id) && at?.question.id === question.id) { at = { ...fresh(question), text, week, counts }; changed(); } });
    return text;
  }
  const note = (fact, n) => book.put('fact', { when: 'unknown', how_often: null, ...fact, from: `interview/${at.question.id}`, confirmed: true }, { source: 'questions', id: `interview/${at.question.id}/${n}` });
  function toNotes(text) {
    const { notes, hushed, more } = notesFrom(at.question, text);
    set({ stage: notes.length ? 'notes' : 'done', text, notes, hushed, more, n: 0, kept: 0, editing: null, news: '' });
  }
  /** What one press on "Yes, note it" and its two neighbours does. */
  function step(kept) { const n = at.n + 1; set({ n, kept: at.kept + kept, stage: n < at.notes.length ? 'notes' : 'done', editing: null, news: '' }); }

  return {
    open, get at() { return at; }, get part() { return part; }, get passed() { return passed; },
    /** place: which of the short path is on the page, the skipped ones counted along. */
    progress: () => ({ short: interview.short.filter((q) => said(q.id)).length, place: interview.short.findIndex((q) => q.id === at?.question.id) + 1, all: interview.all.filter((q) => said(q.id)).length }),
    partsLeft: () => interview.parts.map((p) => ({ ...p, left: interview.inPart(p.n).filter((q) => !said(q.id)).length })).filter((p) => p.left),
    write(text) { at = { ...at, text }; }, // no redraw: the field holds what is typed
    writeBack(back) { at = { ...at, back }; },
    answer() {
      if (!at.text.trim()) return set({ news: 'Write a few words first, or skip this question.' });
      const text = keep(at.text), ask = followUp(at.question, text);
      if (ask) set({ stage: 'back', text, ask, back: '', news: '' }); else toNotes(text);
    },
    answerBack() { const text = at.back.trim() ? keep(`${at.text}\n${at.back}`) : at.text; toNotes(text); },
    keepNote() { note(at.notes[at.n], at.n + 1); step(1); },
    leaveNote() { step(0); },
    change() { set({ editing: at.notes[at.n].what, news: '' }); },
    writeNote(editing) { at = { ...at, editing }; },
    /** The visitor's wording takes the place of ours; the quote stays what was said. */
    keepChanged() {
      const what = at.editing.trim().slice(0, 300), why = forbidden(what, at.question.part === 4);
      if (!what) return set({ news: 'A note needs at least a word. Or leave it out.' });
      if (why) return set({ news: `That speaks of ${why}. The city makes no note of it.` });
      note({ ...at.notes[at.n], what }, at.n + 1);
      return step(1);
    },
    /** Which of the eight lines of question 1.2 are still open: what the questions page has already asked is not asked again. */
    weekOpen() { const day = dayOf(now()) - 1; return WEEK.filter(({ deed }) => !deed || !book.known.answers.some((a) => (a.of ?? a.id) === deed && a.day <= day && a.day >= day - 6)); },
    pick(id, value) { set({ week: { ...at.week, [id]: value }, news: '' }); },
    keepWeek() {
      const day = dayOf(now()) - 1, given = Object.entries(at.week), asked = this.weekOpen(), here = given.filter(([id]) => asked.some((w) => w.id === id));
      if (!here.length) return set({ news: 'Choose at least one number, or skip this question.' });
      const text = keep(here.map(([id, value]) => `${WEEK.find((w) => w.id === id).name}: ${value}`).join(', '));
      here.filter(([id]) => DEED[id]).forEach(([id, value]) => book.keep({ item: { id: `${DEED[id]}.week`, of: DEED[id], days: 7, day }, board: 'deeds', value, locked: null, now: now() }));
      here.filter(([id]) => !DEED[id]).forEach(([id, value]) => note({ kind: 'habit', what: `${id === 'work' ? 'Worked' : 'Read for pleasure'} on ${value} of seven days`, how_often: value, quote: `${WEEK.find((w) => w.id === id).name}: ${value}` }, id));
      return set({ stage: 'done', text, notes: [], kept: here.length, news: '' });
    },
    count(id, value) { at = { ...at, counts: { ...at.counts, [id]: value.trim() } }; },
    keepCounts() {
      const { started, finished, going, dropped } = at.counts, wrong = misfit({ started, finished, going, dropped });
      if (wrong) return set({ news: [started, finished, going, dropped].some((x) => !/^\d{1,3}$/.test(x ?? '')) ? 'Four whole numbers, please. 0 counts too.' : at.question.follow_up[0].ask.replace('{sum}', wrong.sum).replace('{started}', wrong.started) });
      const words = `Started ${+started}, finished ${+finished}, still going ${+going}, dropped ${+dropped}.`, text = keep(words);
      note({ kind: 'estimate', what: `Of ${+started} larger things started in the last twelve months ${+finished} are finished, ${+going} still going, ${+dropped} dropped`, quote: words }, 1);
      return set({ stage: 'done', text, notes: [], kept: 1, news: '' });
    },
    skip() { passed.add(at.question.id); go(); },
    on() { go(); },
    choosePart(n) { part = n; for (const q of interview.inPart(n)) passed.delete(q.id); go(); },
    pickUp() { part = null; passed.clear(); go(); },
    /** The vault was emptied, or an answer removed elsewhere: whatever stood here goes too. */
    look() { if (at && at.stage !== 'answer' && at.stage !== 'week' && at.stage !== 'counts' && !said(at.question.id)) at = null; open(); },
    stands,
  };
}
