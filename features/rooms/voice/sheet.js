// The page on which somebody lets a language model help: what it changes, what leaves, one sentence to try it, and afterwards word for word
// what has left. Pure: it draws what it is given and does nothing itself.
import { LIMITS, MODELS } from './rules.js';
import { trialQuestion } from './trial.js';
import { AWAY, CHANGES, CHOOSE, EXAMPLE, KEY, LAST, LEAVES, MAKER, MARGO, OPTIONS, SHUT, START, STATE, TOKENS, leftOut } from './words.js';

const number = (n) => n.toLocaleString('en-US'), many = (n, one, more = `${one}s`) => `${number(n)} ${n === 1 ? one : more}`;
const day = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), clock = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const seconds = (ms) => `${(ms / 1000).toFixed(1)} seconds`, GAP = '\u2003';
export const nameOf = (id) => MODELS.find((m) => m.id === id)?.name ?? 'Claude';

/** @param {object} k the kit of src/web/sheet.js
 *  @param {{look:object|null, trial:object, last:object[]|null, whole:Set<number>, news:{at:string, text:string}, busy:boolean, limit:string, port:string}} s  look: see door.mjs; whole: the questions that stand there in full;
 *    news: what has just gone wrong or right, at the place where the visitor has clicked: state, way, key, port, trial or limit
 *  @param {object} acts what a click does */
export function drawVoice(k, s, acts) {
  const { look } = s;
  if (!look || look.shut) return [k.large(look ? SHUT : AWAY), k.p(STATE.off), look && k.p(k.link('Your vault', 'internet://home/vault'))];
  const helps = look.way !== 'off', can = look.way === 'local' || Boolean(look.key);
  const today = helps && drawToday(k, s, acts), last = look.texts > 0 && drawLast(k, s, acts);
  return [
    drawState(k, s, acts), look.on && [today, last], // whoever comes back wants to see what has left
    k.heading('What it changes'), CHANGES.map((words) => k.p(words)), drawExample(k),
    k.heading('Who helps'),
    k.choice({ label: look.on ? CHOOSE.on : CHOOSE.off, options: OPTIONS, value: look.way, onPick: (way) => (way === look.way ? null : acts.set({ way }, 'way')) }),
    newsAt(k, s, 'way'),
    look.way === 'claude' && drawClaude(k, s, acts), look.way === 'local' && drawLocal(k, s, acts),
    helps && can && drawTrial(k, s, acts),
    !look.on && [today, last],
  ];
}

/** Only where there is something to say, or the page would have holes. */
const newsAt = (k, { news }, at) => (news.at === at && news.text ? k.news(news.text) : null);

function drawState(k, s, acts) {
  const { state, on, way, until } = s.look, works = on && state !== 'off';
  return [
    k.large(works ? STATE[way] : STATE.off),
    state === 'quiet' && k.p(`It has failed three times. Until ${clock(until)} only the written lines answer.`),
    works && k.p(k.link('Switch it off', () => acts.set({ on: false }, 'state'))),
    newsAt(k, s, 'state'),
  ];
}
const drawExample = (k) => [
  k.table([['You say', EXAMPLE.said], ['Without help', EXAMPLE.alone], ['With help', EXAMPLE.helped]]),
  k.small(EXAMPLE.counted),
];

function drawClaude(k, s, acts) {
  const { key, model, named } = s.look;
  return [
    k.heading('What leaves this computer'), k.p(k.strong(LEAVES.claude)),
    k.p(LEAVES.where, ' ', k.link('What they say about that', () => acts.outside(MAKER.keeps))),
    k.p(named ? LEAVES.net : LEAVES.nameless), k.p(LEAVES.beyond),
    k.p(LEAVES.costs, ' ', k.link('What it costs', () => acts.outside(MAKER.prices))),
    k.heading('Your key'),
    key ? [k.p(`There is one, put in on ${day(key.at)}.`, GAP, k.link('Take it out', acts.noKey), GAP, k.link('Put in another one', acts.key)), k.small(KEY.lies)]
      : [k.p(KEY.none, GAP, k.link('Put one in', acts.key)), k.small(KEY.how, ' ', k.link('To the page for keys', () => acts.outside(MAKER.keys)))],
    newsAt(k, s, 'key'),
    k.choice({ label: 'Which Claude', options: MODELS.map(({ id, name }) => ({ id, name })), value: model, hint: MODELS.map(({ name, says }) => `${name} ${says}.`).join(' '), onPick: (id) => (id === model ? null : acts.set({ model: id }, 'key')) }),
  ];
}
function drawLocal(k, s, acts) {
  const { look, port } = s;
  return [
    k.heading('What leaves this computer'), k.p(LEAVES.local),
    k.heading('How to start one'),
    // The kit takes one layer of lists apart, so a step of several pieces lies in two.
    k.steps([[START.steps[0], ' ', k.link('To the program', () => acts.outside(MAKER.program))]], START.steps[1], [[START.steps[2], k.quote(START.command(look.port)), k.quiet(START.why)]]),
    k.field({ label: 'The port it listens at', value: port, most: 5, onInput: acts.port, onEnter: acts.setPort }),
    port !== String(look.port) && k.p(k.link('Use this port', acts.setPort)),
    newsAt(k, s, 'port'),
    k.small(START.slow),
  ];
}

function drawTrial(k, s, acts) {
  const { look, trial, busy } = s, question = trialQuestion(trial.text), who = look.way === 'claude' ? nameOf(look.model) : 'the model on this computer';
  return [
    k.heading(look.tried ? 'One more sentence to Margo' : 'Try it first'), k.p(MARGO),
    k.field({ label: 'Say one sentence to Margo', value: trial.text, most: LIMITS.trial, onInput: acts.type, onEnter: acts.tryIt }),
    question && [
      k.p(look.way === 'claude' ? 'This leaves, together with your key, ' : 'This is asked, ', trial.whole ? 'and nothing else:' : 'after the same beginning as before:'),
      k.quote(trial.whole ? `${question.system}\n\n` : '', question.user),
      !trial.whole && k.p(k.link('Show the beginning too', acts.showFrame)),
    ],
    busy ? k.p(`Asking ${who}.`) : k.p(k.link('Say it', acts.tryIt)),
    trial.answer && [k.p(`Margo: ${trial.answer}`), k.small(`That took ${seconds(trial.ms)}. `, leftOut(trial.left))],
    trial.why && k.p(trial.why),
    look.tried && !look.on && k.p(k.link('Switch it on', () => acts.set({ on: true }, 'trial')), GAP, k.link('Leave it off', () => acts.set({ way: 'off' }, 'way'))),
    newsAt(k, s, 'trial'),
  ];
}

function drawToday(k, s, acts) {
  const { look, limit } = s, { asked, letters, in: read, cached, out } = look.today;
  return [
    k.heading('Today'),
    k.p(asked ? `${many(asked, 'question')} with ${many(letters, 'character')}.` : 'Nothing has been asked.'),
    asked > 0 && k.small(`Read: ${number(read + cached)} tokens, of which ${number(cached)} were remembered from the question before. Written: ${number(out)}. ${TOKENS[look.way]}`),
    k.field({ label: 'Questions a day, at most', value: limit, most: 4, onInput: acts.limit, onEnter: acts.setLimit }),
    limit !== String(look.limit) && k.p(k.link('Use this number', acts.setLimit)),
    newsAt(k, s, 'limit'),
    look.way === 'claude' && k.p(k.link('Everything that has left this computer', 'internet://home/vault')),
  ];
}

function drawLast(k, { look, last, whole }, acts) {
  const shown = (one) => [
    k.p(k.strong(`${clock(one.at)}, to ${one.way === 'claude' ? nameOf(one.model) : 'the model on this computer'}`)),
    !whole.has(one.n) && k.p(k.quiet(`It began with ${number(one.system.length)} other characters. `), k.link(`Show the beginning of question ${one.n}`, () => acts.showWhole(one.n))),
    k.quote(whole.has(one.n) ? `${one.system}\n\n` : '', one.user),
    one.left.length > 0 && k.small(leftOut(one.left)),
    k.p(one.answer !== null ? `Came back: ${one.answer}` : one.why !== null ? `No answer. ${one.why}` : 'No answer yet.', one.ms !== null && k.quiet(` ${seconds(one.ms)}`)),
    k.rule(),
  ];
  return [
    k.heading(look.texts === 1 ? 'The last question' : `The last ${look.texts} questions`), k.p(LAST),
    last === null ? k.p(k.link(look.texts === 1 ? 'Show it' : 'Show them', acts.showLast)) : last.map(shown),
  ];
}
