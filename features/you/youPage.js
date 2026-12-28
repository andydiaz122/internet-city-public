// internet://home/you: everything the city knows about its visitor. First what was said, then what was shown, then what the city works out from it, each with what takes it away.
import { besideOthers } from './drawings.js';
import { box, GAP, nav, worry } from './links.js';
import { DAY, dateOf, dayOf } from './questions.js';
import { SIDES, habitsOf, tastesOf } from './workedOut.js';

export const ADDRESS = 'internet://home/you';
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Only what is there: nobody needs to read of 0 files. */
const amounts = (list) => { const some = list.filter(([n]) => n).map(([n, one]) => plural(n, one).replace(/ parts?$/, '$& of the interview')); return some.length > 1 ? `${some.slice(0, -1).join(', ')} and ${some.at(-1)}` : some.join(''); };
export const day = (at) => dateOf(dayOf(at), { day: 'numeric', month: 'short', year: 'numeric' });
/** "2026-06-16", as files give it. */
export const inWords = (date) => { const at = Date.parse(`${date}T00:00:00Z`); return Number.isFinite(at) ? dateOf(Math.round(at / DAY), { day: 'numeric', month: 'short', year: 'numeric' }) : String(date ?? ''); };
const GROUPS = [
  { block: 'words', name: 'About yourself', of: 'line' }, { block: 'deeds', name: 'What you did', of: 'answer' },
  { block: 'taste', name: 'What you like', of: 'pair' }, { block: 'work', name: 'Kinds of work', of: 'line' },
];
const WHOM = { ipip: 'Compared with 320,128 people who took the same lines on a personality website, most of them young and from the United States', riasec: 'Compared with 575 paid online workers' };

/** All of it in a few words, for the line at home. */
export function inShort({ book }) {
  const answers = book.answers().length + book.entries('answer').filter((e) => e.value.board === 'interview').length, files = book.entries('import').length;
  return [answers && plural(answers, 'answer'), files && plural(files, 'file')].filter(Boolean).join(', ') || 'nothing yet';
}

/** Takes entries out of the vault and offers to put them back, as long as this page is open. */
export function createRemover(book, changed) {
  let gone = null, returned = [];
  return {
    get gone() { return gone; },
    /** Whether the vault would not take back what was put back. */
    get refused() { return returned.some((e) => book.refused(e.source)); },
    remove(entry, words) { gone = { words, back: book.remove(entry) }; returned = []; changed(); },
    back() { if (gone) { returned = gone.back; book.putBack(returned); } gone = null; changed(); },
  };
}

export function drawYou(k, state) {
  const { book, questions } = state;
  if (!book.ready) return [k.p('One moment.'), nav(k, ADDRESS)];
  const answers = book.answers(), facts = book.entries('fact'), files = book.entries('import'), said = book.entries('answer').filter((e) => e.value.board === 'interview'), { remover } = state;
  const empty = !answers.length && !facts.length && !files.length && !said.length;
  return [
    worry(k, book, remover.refused),
    k.p(empty ? 'Nothing yet. Answer a few questions or bring a file, and everything the city takes from it stands here.' : `${amounts([[answers.length, 'answer'], [said.length, 'part'], [facts.length, 'note'], [files.length, 'file']])}. All of it lies in your vault on this computer. “Remove” takes a thing away at once, and with it whatever was worked out from it.`),
    remover.gone && [k.news(`Removed: ${remover.gone.words}`), k.p(k.link('Put it back', () => remover.back()))],
    k.heading('What you said'),
    GROUPS.map((g) => drawGroup(k, state, g, answers.filter(({ value }) => questions.blockOf({ id: value.item, of: value.of }) === g.block))),
    drawInterview(k, state, said, facts),
    k.heading('What you showed'),
    files.length ? files.map((file) => drawFile(k, state, file, facts)) : k.p('No file yet. ', k.link('Bring one', 'internet://home/files'), ': your calendar, your curriculum vitae, your books or films.'),
    k.heading('What the city works out from it'),
    k.p('This is written down nowhere. It is worked out anew whenever you look, so it cannot be removed by itself: remove the answers it comes from.'),
    drawSides(k, state, 'ipip'),
    drawHabits(k, state),
    drawTastes(k, state),
    drawSides(k, state, 'riasec'),
    k.heading('What the city does not know'),
    k.p('It does not know whether your answers are true, only that you gave them; and it never asks about your health, your faith, your politics, whom you love, where you come from or how old you are.'),
    k.p(k.link('Your vault', 'internet://home/vault'), ': where all this lies, how to take it along, how to take a whole source out, and how to forget everything.'),
    nav(k, ADDRESS),
  ];
}

const toggle = (k, { open, redraw }, id, show, hide = 'Hide') => k.link(open.has(id) ? hide : show, () => { if (open.has(id)) open.delete(id); else open.add(id); redraw(); });
const removing = (k, { remover }, entry, words) => k.link('remove', () => remover.remove(entry, words));

function drawAnswers(k, state, list) {
  const { questions } = state, words = ({ value: v }) => questions.answers({ id: v.item, of: v.of, days: v.days, marks: v.marks }).find((a) => a.value === v.value)?.name ?? String(v.value);
  const line = (e) => {
    const { value: v } = e, name = questions.nameOf({ id: v.item, of: v.of }), item = questions.blockOf({ id: v.item, of: v.of });
    const what = item === 'deeds' ? `${name}, ${v.of ? 'days of the last seven' : dateOf(v.day, { weekday: 'short', day: 'numeric', month: 'short' })}` : item === 'taste' ? `Rather than “${questions.answers({ id: v.item, marks: v.marks }).find((a) => a.value !== v.value)?.name}”` : name;
    return [what, words(e) + (v.again === undefined ? '' : ', asked again'), [k.quiet(day(e.at)), GAP, removing(k, state, e, `“${name.replace(/[.]$/, '')}”, ${words(e).toLowerCase()}.`)]];
  };
  return k.table(list.map(line));
}
function drawGroup(k, state, { block, name, of }, list) {
  if (!list.length) return null;
  const newest = Math.max(...list.map((e) => e.at));
  return box(k, k.p(k.strong(name), `  ${plural(list.length, of)}, the last on ${day(newest)}.  `, toggle(k, state, block, 'Show')), state.open.has(block) && drawAnswers(k, state, [...list].sort((a, b) => b.at - a.at)));
}
const factLine = (k, state, f) => k.p(f.value.what, f.value.when && f.value.when !== 'unknown' ? k.quiet(`  ${f.value.when}`) : '', '  ', removing(k, state, f, `“${f.value.what.slice(0, 80)}”`), f.value.quote && f.value.quote !== f.value.what ? [' ', k.quiet(`You wrote: “${f.value.quote}”`)] : '');
function drawInterview(k, state, said, facts) {
  if (!said.length) return null;
  const { interview, open } = state, text = (id) => interview?.byId.get(id)?.text ?? id, own = facts.filter((f) => String(f.value.from).startsWith('interview/'));
  return box(k,
    k.p(k.strong('Interview'), `  ${plural(said.length, 'question')}, ${plural(own.length, 'note')}.  `, toggle(k, state, 'interview', 'Show')),
    open.has('interview') && [...said].sort((a, b) => (a.value.item < b.value.item ? -1 : 1)).map((e) => box(k,
      k.p(k.quiet(text(e.value.item))),
      e.value.words ? k.quote(e.value.words) : null,
      own.filter((f) => f.value.from === `interview/${e.value.item}`).map((f) => factLine(k, state, f)),
      k.p(k.quiet(day(e.at)), '  ', removing(k, state, e, 'one answer of the interview, with its notes.')),
    )),
  );
}
function drawFile(k, state, file, facts) {
  const { value: v } = file, own = facts.filter((f) => f.value.from === `file/${file.id}`);
  return box(k,
    k.p(k.strong(v.name ?? v.file), `  ${v.file}, ${plural(v.items, v.of ?? 'row')}${v.first ? `, ${inWords(v.first)} to ${inWords(v.last)}` : ''}. Brought on ${day(file.at)}.  `, removing(k, state, file, `${v.file}, with everything noted from it.`)),
    own.map((f) => factLine(k, state, f)),
  );
}

const HEADS = { ipip: 'How you describe yourself, beside others', riasec: 'What kind of work appeals to you, beside others' };
const WORRY = 'ipip-N1'; // decides how a rehearsal begins, and is never given as a verdict about anybody
function drawSides(k, state, family) {
  const { book, questions, open } = state, list = book.scales.filter((s) => s.id.startsWith(family)), worrying = list.find((s) => s.id === WORRY && s.from.length);
  if (!list.some((s) => s.from.length)) return k.p(k.strong(HEADS[family]), '  unknown. No line of this kind is answered.  ', k.link('Go to the questions', () => state.askFor(family === 'ipip' ? 'words' : 'work')));
  const linesOf = (s) => questions.lines.items.filter((i) => i.scale === s.id).length, lines = (s) => (s.from.length ? toggle(k, state, s.id, `${s.from.length} of ${linesOf(s)}`) : k.quiet('no line yet'));
  const own = (s) => open.has(s.id) && drawAnswers(k, state, book.answers().filter(({ value }) => s.from.includes(value.item)));
  const beside = (s) => { const spread = (s.high - s.low) / 2 / sdOf(questions, s.id, linesOf(s)); return besideOthers(k, { low: s.step - spread, middle: s.step, high: s.step + spread }); };
  return box(k,
    k.p(k.strong(HEADS[family])),
    k.table(list.filter((s) => s.id !== WORRY).map((s) => [SIDES[s.id], s.value === null ? k.quiet('unknown') : [beside(s), GAP, s.band], lines(s)]), { head: ['', 'others in the middle', 'lines'] }),
    list.filter((s) => s.id !== WORRY && open.has(s.id)).map((s) => [k.p(k.strong(SIDES[s.id])), own(s)]),
    k.small(`${WHOM[family]}. The stroke in the middle is their average, the grey part is where you probably stand. “Higher” and “lower” begin half a step from the average. With fewer than ${family === 'ipip' ? 'three of four' : 'four of five'} lines it stays unknown. This is how you describe yourself beside them, not what you are.`),
    worrying && k.p(`${SIDES[WORRY]}: `, worrying.band === 'unknown' ? 'unknown' : `${worrying.band} than most, by your own words`.replace('middle than most', 'like most'), ' (', lines(worrying), ' lines). The city uses it for one thing, how gently a rehearsal begins. It is no finding about you.'),
    worrying && own(worrying),
  );
}
function sdOf({ lines }, id, count) { const { norms: { sd, range } } = lines.scales.find((s) => s.id === id); return range[1] > 5 ? sd / count : sd; }

function drawHabits(k, { questions, book }) {
  const habits = habitsOf({ questions, known: book.known }), days = habits.map((h) => h.days).sort((a, b) => a - b), { source } = questions.days;
  return habits.length ? box(k,
    k.p(k.strong('What you do in a usual week')),
    k.table(habits.map((h) => [h.name, h.low === h.high ? `about ${h.low} of 7 days` : `${h.low} to ${h.high} of 7 days`, k.quiet(`others ${h.usual}`)])),
    k.small(`From ${days[0] === days.at(-1) ? '' : `${days[0]} to `}${plural(days.at(-1), 'day')} you have told about. Others: ${source.name}. ${source.limits}`),
  ) : null;
}
function drawTastes(k, { questions, book }) {
  const tastes = tastesOf({ known: book.known });
  return tastes.length ? box(k,
    k.p(k.strong('What you would rather open')),
    k.table(tastes.map((t) => [questions.pairs.marks[t.mark] ?? t.mark, `taken ${t.taken} of ${t.of} times`])),
    k.small('Counted from the pairs. The titles were invented, so this says something about kinds of things and nothing about a subject.'),
  ) : null;
}
