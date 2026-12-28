// internet://home/guesses: how the city's guesses did beside a stranger's. Three boards, never one figure over all of them, and a verdict only after every tenth question.
import { CAUTION } from './forecast.js';
import { squares } from './drawings.js';
import { box, nav, worry } from './links.js';

export const ADDRESS = 'internet://home/guesses';
export const EVERY = 10; // questions between two verdicts: whoever looks after every single one finds luck sooner or later
const CLAIM = 5; // from this evidence on a sentence claims something
const BOARDS = [
  { id: 'words', name: 'What you say about yourself', won: 'nearer to your answer', none: 'These self-descriptions have no prediction baseline in this edition. Your answers still contribute to your profile.', limits: 'The easiest kind: nearly the same thing is asked four times. It shows that the city can finish your sentences about yourself, not that they are true.' },
  { id: 'deeds', name: 'What you do', won: 'right', none: 'From the second day the city asks what you did yesterday. That is when guessing begins here.', limits: 'The stranger knows how many people in the United States do it on a weekday or at a weekend. The verdict also counts how sure each of the two was, not only who was right.' },
  { id: 'taste', name: 'What you like', won: 'right', none: 'Ten pairs of things, one of which you would rather open. None has been asked yet.', limits: 'The stranger can only toss a coin here, which counts as half a hit.' },
];
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const shown = (x) => (Number.isInteger(x) ? String(x) : `${Math.floor(x)}½`);

/** @returns {{n:number, city:number, stranger:number, at:number, next:number, sentence:string|null, claims:boolean}} at: after how many questions the verdict was given */
export function standing(book, board) {
  const settled = book.settled(board), n = settled.length, at = Math.floor(n / EVERY) * EVERY, sum = (who) => settled.reduce((s, x) => s + x.right[who], 0), verdict = at ? book.verdict(board, at) : null;
  return { n, city: sum('city'), stranger: sum('stranger'), at, next: at + EVERY, sentence: verdict?.sentence ?? null, claims: Boolean(verdict && verdict.evidence >= CLAIM) };
}

function drawBoard(k, state, { id, name, won, none, limits }) {
  const { book } = state, s = standing(book, id), settled = book.settled(id);
  if (!s.n) return box(k, k.heading(name), k.p(none, id === 'deeds' ? null : [' ', k.link('Go to the questions', () => state.askFor(id))]));
  const wrong = s.sentence?.includes('Take out what is not true');
  return box(k,
    k.heading(name),
    squares(k, settled.map((x) => x.right), { verdictAt: s.at }),
    k.p(`${count(s.n, 'question')}. The city was ${won} on ${shown(s.city)}, a stranger on ${shown(s.stranger)}.`),
    s.sentence ? k.quote(`After ${s.at}: ${s.sentence}`, s.claims && k.quiet(`\n${CAUTION}`)) : k.p(`The first verdict comes after ${EVERY} questions, so that luck does not count as knowledge.`),
    wrong && k.p(k.link('See what the city believes about you, and take out what is wrong', 'internet://home/you')),
    k.small(!s.sentence ? '' : s.next > (id === 'deeds' ? Infinity : state.questions.size[id]) ? 'Every question here is asked; this verdict stays. ' : `Next verdict after ${s.next}. `, limits),
  );
}
function drawTwice(k, { book }) {
  const twice = book.twice(), same = twice.filter((t) => t.first === t.second).length, near = twice.filter((t) => Math.abs(t.first - t.second) <= 1).length;
  if (!twice.length) return k.p('Unknown so far. Fourteen days after an answer the city asks ten lines again. How often you then say the same is the most anybody could guess of you.');
  return [k.p(`${count(twice.length, 'line')} asked twice, at least 14 days apart. You gave the same answer on ${same}, and one at most one step away on ${near}.`), k.small('That is about the most anybody could reach, the city included.')];
}

export function drawGuesses(k, state) {
  const { book } = state;
  if (!book.ready) return [k.p('One moment.'), nav(k, ADDRESS)];
  return [
    worry(k, book),
    k.p('For daily activities and preferences the city records two guesses before you answer. It compares its prediction with a simple baseline.'),
    k.small('A filled square means the guess was right or closer to your answer.'),
    BOARDS.map((board) => drawBoard(k, state, board)),
    box(k, k.heading('How often you agree with yourself'), drawTwice(k, state)),
    nav(k, ADDRESS),
  ];
}
