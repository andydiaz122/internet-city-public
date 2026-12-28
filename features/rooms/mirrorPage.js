// internet://home/mirror: one question about oneself at a time, and what can be said to it so far. Most of the time that is "I cannot tell", and it stands there like any other answer.
import { HOW_LONG as MEASURED } from '../../sim/self/mirror.js';
import { dayInWords } from './evenings.js';
import { field, first, narrow, row, soft, stays, typeset } from './setting.js';

export const ADDRESS = 'internet://home/mirror';
const HOW_LONG = typeset(MEASURED.sentence); // counted by the proof of sim/self, and a test counts it once more

const inTen = (k, label, hint, value, onInput) => narrow(field(k, { label, hint, value, type: 'number', most: 2, onInput }));

/** Where the keyboard stands: on what has just changed. The next question has it when there is no other one, and when it is another one than before. */
const begins = ({ closing, passed, tries, further, page: { block } }) => (closing ? 'closing' : !block || passed.length || further ? 'question' : tries ? 'sentence' : 'answer');

/** The question that could be put, with everything that has to be known before one says yes to it. */
function drawNext(k, s, act) {
  const { next, others } = s.page;
  if (!next) return s.page.block ? null : [first(k.p('There is no question left that these rooms could answer.'), 'none left')];
  const { asked, rooms } = next, ask = k.large(asked.ask);
  return [
    k.heading(s.page.block ? 'The next question' : 'A question you could put'), begins(s) === 'question' ? first(ask, `ask ${asked.id}`) : ask, k.small(typeset(`What is counted: ${asked.counted}.`)), k.p(HOW_LONG),
    rooms < 3 && k.p(`There ${rooms === 1 ? 'is one room' : `are ${rooms} rooms`} so far, and a sentence about you needs three. Until there are more, the answer is about ${rooms === 1 ? 'that room' : 'those rooms'} only.`),
    inTen(k, typeset(asked.own), 'Your own odds, from 0 to 10. Afterwards they stand beside the count. You may leave them empty.', s.trigger, act.trigger), inTen(k, typeset(asked.twin), '', s.control, act.control),
    row(k, k.link('Put it on the table', act.put), others && k.link('Another question', act.other), k.link('Not now', act.desk)),
  ];
}

const LAST = 5; // guesses in the table
/** The visitor's own words with their evening: without them no sentence about anybody stands here. */
const quoteOf = (k, s) => ({ day, title, room, said }) => k.quote(`${dayInWords(day, s.today)}, ${soft(title ?? room)}: “${soft(said)}”`);

function drawAnswer(k, s, act) {
  const { asked, answer, block, odds, decided } = s.page, sentence = k.large(typeset(answer.sentence));
  return [
    k.p(asked.ask, ' ', k.quiet(`On the table since ${sinceOf(block, s)}. ${answer.plays === 1 ? 'One evening' : `${answer.plays} evenings`} so far.`)),
    begins(s) === 'answer' ? first(sentence, 'answer') : sentence, k.p(k.quiet(typeset(answer.small))),
    ...answer.quotes.map(quoteOf(k, s)),
    odds && k.p(typeset(odds.sentence), ' ', k.quiet(typeset(odds.small))),
    !decided && k.small(HOW_LONG),
    k.small(typeset(`What is counted: ${asked.counted}.`)),
    s.closing ? first(k.p('Then it stands in the list below with what came of it, and another one can be put. ', k.link('Take it off the table', act.close), ' or ', k.link('leave it', act.keep), '.'), 'close') : row(k, k.link('Take it off the table', act.closes)),
  ];
}
const TRIED = Object.freeze({ offer: 'What you could try', trying: 'What you are trying', helps: 'What you tried', withdrawn: 'What you tried' });
/** One sentence to try, once there is an answer: the visitor writes the end of it, and the count says whether it brings anything. */
function drawStep(k, s, act) {
  const { step, next } = s.page;
  if (step.state === 'offer') return [k.heading(TRIED.offer), k.p(step.sentence, ' ', k.quiet(step.small)), field(k, { label: step.begins, value: s.end, most: 160, onInput: act.ends, onEnter: act.tryIt }), row(k, k.link('Try it', act.tryIt), next && k.link('Rather the next question', act.further))];
  const says = k.large(`“${soft(step.says)}”`);
  return [k.heading(TRIED[step.state]), begins(s) === 'sentence' ? first(says, 'sentence') : says, k.p(step.sentence, ' ', k.quiet(step.small))];
}

const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sinceOf = ({ since }, { today }) => dayInWords(dayOf(since), today).replace(/^(Today|Yesterday)$/, (word) => word.toLowerCase());

function drawGuesses(k, s) {
  const { evenings, sentence, small } = s.page.guesses;
  return [
    k.heading('Your guesses at the door'), k.p(sentence, small && ` ${small}`),
    evenings.length > 1 && k.table(evenings.slice(-LAST).map((one) => [dayInWords(one.day, s.today), one.guesses.map(({ said }) => said).join(', '), one.guesses.map(({ was }) => was).join(', '), String(one.off)]), { head: ['', 'Guess', 'It was', 'Off by'], right: [1, 2, 3] }),
    evenings.length > 0 && k.small(`${evenings.length > LAST ? 'The last five. ' : ''}In points: 0 is right, 100 as far off as can be. Some rooms are easier to guess than others.`),
  ];
}

/** A question that was asked, and what came of it. How it was counted, and the words that show it, are one link away. */
function ledgerRow(k, s, act, { number, ask, since, plays, sentence, small, until }) {
  const shown = s.shows === number;
  return k.box(
    k.p(ask, ' ', k.quiet(`${dayInWords(dayOf(since), s.today)}${until ? '' : ', still open'}, ${plays === 1 ? 'one evening' : `${plays} evenings`}`)),
    k.p(typeset(sentence), ' ', until && stays(k.link(shown ? 'Less' : 'What was counted?', () => act.shows(number)), `counted ${number}`)),
    shown && [k.small(typeset(small)), ...s.page.quotesFor(number).map(quoteOf(k, s))],
  );
}
const drawLedger = (k, s, act) => s.page.ledger.rows.length > 0 && [k.heading('Everything that was ever asked'), ...[...s.page.ledger.rows].reverse().map((one) => ledgerRow(k, s, act, one)), k.small(s.page.ledger.sentence, s.page.ledger.small && ` ${s.page.ledger.small}`)];

/** @param {object} s  page: see mirroring.js; today; trigger, control: the odds as typed; end: of the sentence to try, as typed; tries: has it just been put on the table? further: rather the next question? passed: questions somebody did not want; closing: is the question to go? shows: the number of the block in the list that is looked at more closely */
export function drawMirror(k, s, act) {
  const { block, decided, step } = s.page, tries = step && step.state !== 'nothing-yet' && !(step.state === 'offer' && s.further);
  return [
    k.p('What you do again and again on this stage. One question at a time, so that luck does not look like an answer.'),
    block && drawAnswer(k, s, act),
    tries && drawStep(k, s, act),
    (!block || (decided && !(tries && step.state === 'offer'))) && drawNext(k, s, act), // one thing at a time: while a sentence is offered, the next question is one link away
    drawGuesses(k, s), drawLedger(k, s, act),
    k.rule(), row(k, k.link('What lies before you?', act.desk), k.link('Your evenings', act.evenings)),
    k.small('No answer on this page is kept. It is counted anew from your evenings, and goes when they go. Kept are the question, your odds, a sentence you try out, and how many of its evenings are gone.'),
  ];
}
