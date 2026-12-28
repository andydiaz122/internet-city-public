// internet://home/questions: one question on the page, answered with one key or one click.
import { dateOf } from './questions.js';
import { ROUND, deedsDone } from './sitting.js';
import { guessLine } from './drawings.js';
import { letGo, nav, worry } from './links.js';

export const ADDRESS = 'internet://home/questions';
const BLOCK = { words: 'About you', taste: 'What you like', work: 'Kinds of work' };
const MORE = { words: (n) => (n >= ROUND ? 'Ten more lines about you' : `The last ${n === 1 ? 'line' : `${n} lines`} about you`), taste: (n) => `What you like: ${n === 1 ? 'one pair' : `${n} pairs`} of things`, work: (n) => `Kinds of work: ${n} ${n === 1 ? 'line' : 'lines'}` };
const expected = (chances) => chances.reduce((sum, p, i) => sum + p * (i + 1), 0);
const of100 = (p) => Math.round(100 * p);
export const quoted = (text) => `“${text.replace(/[.]$/, '')}”`;

/** What became of the last question, in one line. */
export function resultOf({ questions, last }) {
  const { item, board, value, before, settled } = last, name = questions.nameOf(item), said = questions.answers(item).find((a) => a.value === value)?.name;
  if (before !== undefined) return before === value ? `${quoted(name)}: the same answer as last time.` : `${quoted(name)}: last time you chose ${before}, now ${value}.`;
  if (!settled) return item.of ? `${name}: ${value} of 7 days. My guesses start from there.` : `${quoted(name)}: ${said}. I made no guess.`;
  const { city, stranger, right } = settled;
  if (board === 'words') {
    const [mine, other] = [expected(city), expected(stranger)].map((x) => x.toFixed(1));
    if (!right.city && !right.stranger) return `${quoted(name)}: you chose ${value}. A stranger and I had both expected ${mine}.`;
    return `${quoted(name)}: you chose ${value}. I had expected ${mine}, a stranger ${other}. ${right.city ? 'I was nearer.' : 'The stranger was nearer.'}`;
  }
  const who = right.city === right.stranger ? (right.city ? 'Both guesses were right.' : 'Both guesses were wrong.') : right.city > right.stranger ? 'I was right.' : right.stranger === 1 ? 'The stranger was right, I was wrong.' : 'I was wrong.';
  if (board === 'taste') return `You took ${quoted(said)}. I gave it ${of100(city[value])} of 100, a stranger can only toss a coin. ${right.city === 0.5 ? 'So could I.' : who}`;
  return `${name}: ${said.toLowerCase()}. I gave “yes” ${of100(city[1])} of 100, a stranger ${of100(stranger[1])}. ${who}`;
}

/** The same as a drawing. Not for a pair: between two things there is no line. */
function drawResult(k, { settled, board, value }) {
  if (!settled || board === 'taste') return null;
  const { city, stranger } = settled;
  return board === 'words' ? guessLine(k, { steps: ['1', '2', '3', '4', '5'], mine: (expected(city) - 1) / 4, other: (expected(stranger) - 1) / 4, you: (value - 1) / 4 })
    : guessLine(k, { steps: ['no', 'yes'], mine: city[1], other: stranger[1], you: value });
}

/** Where in the sitting this question stands. */
function placeOf({ questions, book, step }, now) {
  const { item, block, before } = step;
  if (before !== undefined) return 'About you  ·  asked before';
  if (block !== 'deeds') return `${BLOCK[block]}  ·  ${book.count(block) + 1} of ${questions.size[block]}`;
  const { done, of } = deedsDone({ questions, known: book.known, skipped: book.skipped, now });
  return `${item.of ? 'The last seven days' : `Yesterday, ${dateOf(item.day)}`}  ·  ${Math.min(done + 1, of)} of ${of}`;
}

/** What the keys and the links on the page do just now: [{ key, name, run }]. */
export function optionsOf({ questions, asking, book }) {
  const { step } = asking;
  if (!step) return [];
  if (step.kind === 'question') return questions.answers(step.item).map(({ value, key, name }) => ({ key, name, run: () => { asking.answer(value); letGo(); } }));
  const blocks = Object.entries(step.left).filter(([, n]) => n).map(([block, n]) => ({ name: MORE[block](n), run: () => asking.goOn(block) }));
  return [...blocks, ...(step.skipped ? [{ name: `Ask the ${step.skipped === 1 ? 'line' : `${step.skipped} lines`} I skipped`, run: () => asking.skippedAgain() }] : [])].map((o, i) => ({ ...o, key: String(i + 1) }));
}

/** Keys: a digit answers, s passes over, and at the offer to stop Enter goes on. */
export function takeKey({ questions, asking, book }, key) {
  const { step } = asking, options = optionsOf({ questions, asking, book });
  if (step?.kind === 'question') {
    if (key === 's' || key === 'S') { asking.skip(); return true; }
    const also = options.length === 2 && step.block === 'deeds' ? { y: '1', Y: '1', n: '2', N: '2', 0: '2' }[key] : null;
    const chosen = options.find((o) => o.key === (also ?? key));
    chosen?.run();
    return Boolean(chosen) || /^\d$/.test(key);
  }
  const chosen = key === 'Enter' ? options[0] : options.find((o) => o.key === key);
  chosen?.run();
  return Boolean(chosen);
}

export function drawQuestions(k, state) {
  const { questions, book, asking, now = Date.now } = state, { step, last, locked } = asking;
  if (!book.ready || !step) return [k.p('One moment.'), nav(k, ADDRESS)];
  const options = optionsOf(state), result = last && book.holds(last) ? resultOf({ questions, last }) : '';
  const link = ({ key, name, run }) => (name === key ? k.link(name, run) : [k.quiet(key), '\u2002', k.link(name, run)]);
  const after = result ? [k.rule(), k.news(result), drawResult(k, last)] : [k.news('')];
  if (step.kind !== 'question') return drawPause(k, state, { options, link, after });
  const { item, block } = step, line = block === 'words' || block === 'work', { instruction } = questions.lines.answers[block === 'work' ? 'onet5' : 'ipip5'];
  return [
    worry(k, book, book.refused('questions')),
    !book.answers().length && k.p('For daily activities and preferences the city writes down two guesses before you answer. It shows its own prediction alongside a baseline. Your answers stay on this computer.'),
    k.small(placeOf({ questions, book, step }, now())),
    line && k.p(instruction),
    k.large(line ? k.strong(questions.wording(item)) : questions.wording(item)),
    item.of ? k.large(options.flatMap((o, i) => [i ? '\u2003' : '', link(o)])) : k.list(options.map((o) => link(o))),
    k.small(`Press ${options[0].key} ${options.length === 2 ? 'or' : 'to'} ${options.at(-1).key}, or click. `, k.link('Skip', () => asking.skip()), ' with S. ', locked ? 'Two guesses are locked. ' : '', step.why),
    block === 'work' && credit(k),
    after,
    nav(k, ADDRESS),
  ];
}
function drawPause(k, { questions, book, asking }, { options, link, after }) {
  const { step } = asking, answered = ['words', 'taste', 'work'].reduce((sum, b) => sum + book.count(b), 0), of = questions.size.words + questions.size.taste + questions.size.work;
  return [
    worry(k, book, book.refused('questions')),
    k.large(step.kind === 'pause' ? 'That is enough for one sitting.' : step.skipped ? 'Nothing else is open for today.' : 'Every line is answered. Tomorrow the city asks about today.'),
    k.p(`${answered} of ${of} questions are answered. `, step.kind === 'pause' ? 'You can stop here, or go on with:' : ''),
    options.length ? k.list(options.map((o) => link(o))) : null,
    options.length ? k.small(`Press ${options.length > 1 ? `1 to ${options.length}` : '1'}, or Enter for the first.`) : null,
    after,
    nav(k, ADDRESS),
  ];
}
/** The lines about kinds of work belong to somebody else, who asks to be named beside them. */
export const credit = (k) => k.small('These 30 lines are from the O*NET Mini Interest Profiler by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), unchanged. Used under the licence ', k.link('CC BY-ND 4.0', 'https://creativecommons.org/licenses/by-nd/4.0/'), '. O*NET® is a trademark of USDOL/ETA. ', k.link('Terms of the source', 'https://www.onetcenter.org/license_tools.html'));
