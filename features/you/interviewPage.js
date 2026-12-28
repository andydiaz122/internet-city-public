// internet://home/questions/interview: eight questions, answered in one's own words, and what the city would like to note from them, shown before it is kept.
import { GAP, nav, worry } from './links.js';
import { COUNTS } from './interviewing.js';

export const ADDRESS = 'internet://home/questions/interview';
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

export function drawInterview(k, state) {
  const { book, interviewing } = state;
  if (!book.ready || !interviewing) return [k.p('One moment.'), nav(k, ADDRESS)];
  const at = interviewing.at, { place, all } = interviewing.progress(), { interview } = state;
  return [
    worry(k, book, book.refused('questions')),
    !all && !at?.text && k.p('Eight questions about real things: yesterday, something you finished, somebody you asked. Write as you would tell a friend; a few sentences are enough. About seven minutes, and you can stop after any question.'),
    at ? [k.small(interviewing.part || !place ? interview.parts[at.question.part - 1].name : `Question ${place} of ${interview.short.length}`), k.large(at.question.text), STAGES[at.stage](k, state, at)] : drawEnd(k, state),
    k.rule(),
    k.small('Your words stay in your vault on this computer. No program guesses at them: a note is always one of your own sentences. From sentences about health, faith, politics, love, origin, age, sums of money or somebody by name the city makes no note.'),
    nav(k, ADDRESS),
  ];
}

const STAGES = {
  answer: (k, { interviewing: i }, at) => [
    k.field({ label: 'Your answer', lines: 7, most: 3200, value: at.text, focus: true, onInput: i.write, onEnter: (text) => { i.write(text); i.answer(); } }),
    k.news(at.news),
    k.p(k.link('Done', i.answer), GAP, k.link('Skip', i.skip)),
    k.small(`A good answer has: ${at.question.good_answer.join('; ')}.`),
  ],
  back: (k, { interviewing: i }, at) => [
    k.quote(at.text),
    k.p(k.strong(at.ask)),
    k.field({ label: 'Your addition', lines: 2, most: 700, value: at.back, focus: true, onInput: i.writeBack, onEnter: (text) => { i.writeBack(text); i.answerBack(); } }),
    k.p(k.link('Add', i.answerBack), GAP, k.link('Leave it so', () => { i.writeBack(''); i.answerBack(); })),
  ],
  notes(k, { interviewing: i }, at) {
    const { what, quote } = at.notes[at.n];
    return [
      k.quote(at.text),
      k.p(`Shall the city note this?  `, k.quiet(`${at.n + 1} of ${at.notes.length}`)),
      at.editing === null ? k.large(k.strong(what)) : k.field({ label: 'In your words', lines: 2, most: 300, value: at.notes[at.n].what, focus: true, onInput: i.writeNote, onEnter: (text) => { i.writeNote(text); i.keepChanged(); } }),
      what !== quote.replace(/[.!?]$/, '') && k.small(`You wrote: “${quote}”`),
      k.news(at.news),
      at.editing === null ? k.p(k.link('Keep', i.keepNote), GAP, k.link('Change', i.change), GAP, k.link('Leave out', i.leaveNote)) : k.p(k.link('Keep it like this', i.keepChanged), GAP, k.link('Leave out', i.leaveNote)),
    ];
  },
  week: (k, { interviewing: i }, at) => {
    const open = i.weekOpen();
    return [
      k.small('0 to 7. A line you leave empty stays unknown.', open.length < 8 && ' What you have already told on the page of questions is not asked again.'),
      k.table(open.map((w) => [w.name, Array.from({ length: 8 }, (_, n) => [n ? GAP : '', at.week[w.id] === n ? k.strong(String(n)) : k.link(String(n), () => i.pick(w.id, n))]).flat()])),
      k.news(at.news),
      k.p(k.link('Done', () => i.keepWeek()), GAP, k.link('Skip', i.skip)),
    ];
  },
  counts: (k, { interviewing: i }, at) => [
    k.small('Things that take more than a month.'),
    COUNTS.map((c, n) => k.field({ label: c.name, most: 3, value: at.counts[c.id] ?? '', focus: n === 0, onInput: (text) => i.count(c.id, text), onEnter: (text) => { i.count(c.id, text); i.keepCounts(); } })),
    k.news(at.news),
    k.p(k.link('Done', i.keepCounts), GAP, k.link('Skip', i.skip)),
  ],
  done: (k, { interviewing: i }, at) => [
    k.quote(at.text),
    k.p(at.kept ? `${plural(at.kept, at.question.id === '1.2' ? 'line' : 'note')} kept. ` : 'Kept as your answer, without a note. ', at.hushed.length ? `You spoke of ${list(at.hushed)}. The city makes no note of that; the words stand only in your answer. ` : '', at.more ? 'Three notes from one answer are the most; the rest stands in your answer.' : ''),
    k.p(k.link('Next question', i.on), GAP, k.link('See everything the city knows', 'internet://home/you')),
  ],
};

function drawEnd(k, { interview, interviewing: i }) {
  const { short } = i.progress(), parts = i.partsLeft(), left = interview.short.length - short;
  return [
    k.large(left ? `You have answered ${short} of the ${interview.short.length} questions and skipped ${left}.` : `The ${interview.short.length} questions are answered.`),
    left > 0 && k.p(k.link('Ask the skipped ones again', i.pickUp)),
    parts.length > 0 && [k.p('There are more, one part at a time:'), k.table(parts.map((p) => [k.link(p.name, () => i.choosePart(p.n)), k.quiet(plural(p.left, 'question')), k.quiet(`about ${Math.max(1, Math.round((p.minutes * p.left) / p.questions))} min`)]))],
  ];
}
