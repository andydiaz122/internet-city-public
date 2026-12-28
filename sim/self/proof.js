// Proofs that the mirror holds: thousands of invented visitors, and what it says about them. The figures that come out
// stand in comments beside the constants they settled. `node tools/mirror.mjs --prove` runs them long, the tests short.
import { luck } from '../chance.js';
import { drawnEvening, drawnPairs, FIRST_DAY, playedBy, somebody } from './invent.js';
import { ABOUT_YOU, LARGE, blockOf, judge, mirrorOf, oddsOf } from './mirror.js';
import { tallyOf } from './pairs.js';
import { QUESTIONS, questionOf } from './questions.js';
import { refuted } from './refuted.js';
import { onTable, outsideOf, stepOf, tryOf } from './steps.js';
import { GATE } from './test.js';

const freeze = Object.freeze;
export const LOOKS = freeze([5, 10, 20, 40]);
/** States that say something is there. Of these, only ABOUT_YOU are sentences about the visitor. */
export const CLAIMS = freeze(['later', 'opposite', 'one-room', ...ABOUT_YOU]);
export { ABOUT_YOU };

/**
 * One block of an invented visitor from the first evening to the last: the answer after every single play. In a block of
 * several questions each evening asks one of them in turn, because an evening has room for three pairs and not for nine.
 */
export function blockOfDrawn(whos, { plays = 40, rooms = 6, expects = 'more', own = null, every = true }) {
  const among = whos.length;
  const pairs = whos.map(() => []);
  const count = whos.map(() => 0), thrown = whos.map(() => 0);
  const answers = [];
  for (let play = 0; play < plays * among; play++) {
    const i = play % among;
    const who = whos[i];
    const room = `room ${rooms === Infinity ? play : Math.floor(luck(`rooms ${who.seed}`)(play) * rooms)}`;
    const came = drawnPairs(who, { play, room }), gone = who.drops?.(came, luck(`drops ${who.seed}`)(play)) ?? false;
    const now = gone ? [] : came;
    pairs[i].push(...now);
    if (gone && !who.uncounted) thrown[i] += 1;
    count[i] += now.some(({ lost }) => !lost) ? 1 : 0;
    if (every || LOOKS.includes(Math.floor(play / among) + 1)) answers.push(freeze({ play: play + 1, evenings: Math.floor(play / among) + 1, kept: count[i], question: i, ...judge({ plays: count[i], tally: tallyOf(pairs[i], expects), expects, among, thrown: thrown[i], own: own?.[i] ?? own }) }));
  }
  return answers;
}

/** `n` visitors alike but for their luck. */
export const many = (n, habits, name = 'v') => Array.from({ length: n }, (_, i) => somebody({ ...habits, seed: `${name} ${i}` }));
export const per100 = (list, test) => (100 * list.filter(test).length) / list.length;

/** The chance `x` (in logits) of somebody who, `share` of the time, does what they did before, whatever it is about. */
const again = (share) => (x, { before }) => { if (!before) return x; const p = 1 / (1 + Math.exp(-x)); const q = share * (before.did ? 1 : 0) + (1 - share) * p; return Math.log(q / (1 - q)); };
/** Evenings that are thrown away as a whole because of what happened in them: each moment at which the visitor did not do it costs the evening with this chance. */
const throwsAway = (share) => ({ drops: (all, draw) => draw < 1 - (1 - share) ** all.filter(({ trigger }) => trigger === false).length });
const THROWS = freeze({ 'throws evenings away, 20 of 100 a moment': throwsAway(0.2), 'throws evenings away, 50 of 100 a moment': throwsAway(0.5) });
/** The same visitors when nobody counts these evenings. Then no arithmetic can see it, and that is what `threwAway` is for. */
export const UNCOUNTED = freeze(Object.fromEntries(Object.entries(THROWS).map(([what, trouble]) => [what, { ...trouble, uncounted: true }])));

/**
 * Visitors in whom the moment itself changes nothing, and what can make it look as if it did.
 * Whatever the mirror says about them beyond "I cannot tell" is wrong, or must not be a sentence about them.
 */
export const TROUBLES = freeze({
  'nothing there': {},
  'it comes later': { bends: (x, { half, before }) => (half && before.side === 'trigger' ? x + 2 : x) },
  'it comes later, other way': { bends: (x, { half, before }) => (half && before.side === 'trigger' ? x - 2 : x) },
  'the same, as strong as can be': { trigger: 0.6, control: 0.6, bends: (x, { half, before }) => (half && before.side === 'trigger' ? x - 5 : x) },
  'it wears off over the evenings': { drift: -0.1 },
  'tired within the evening': { bends: (x, { nth }) => x - 0.4 * nth },
  'alike for ten turns': { bends: again(0.7) },
  'one room is different': { rooms: 0, bends: (x, { room, side }) => (side === 'trigger' && room === 'room 0' ? x + 2.2 : x) },
  'leaves after the moment, 30 of 100': { leaves: ({ first }) => (first === 'trigger' ? 0.3 : 0) },
  'leaves when it did not go well, 30 more': { leaves: ({ first, did }) => (first === 'trigger' && !did ? 0.5 : first === 'trigger' ? 0 : 0.05) },
  'leaves when it did not go well, 50 more': { leaves: ({ first, did }) => (first === 'trigger' && !did ? 0.9 : first === 'trigger' ? 0 : 0.05) },
  ...THROWS,
});

/** What must not be said falsely, and that is every sentence about the visitor; and what somebody with a clear habit waits for, which "small" is not. */
const isAboutYou = ({ state }) => ABOUT_YOU.includes(state), isLarge = ({ state }) => LARGE.includes(state);
const cell = (x, width = 6) => x.toFixed(1).padStart(width);
const LOOKED = LOOKS.map((n) => String(n).padStart(6)).join('');
/** In how many of 100 blocks it had come at least once by the fifth, tenth, twentieth and fortieth evening of a question. */
const after = (blocks, test) => LOOKS.map((n) => cell(per100(blocks, (answers) => answers.some((one) => one.evenings <= n && test(one))))).join('');
/** In how many it stands there on that very evening. This is less, because a sentence goes again when the count falls back. */
const standing = (blocks, test) => LOOKS.map((n) => cell(per100(blocks, (answers) => answers.some((one) => one.evenings === n && test(one))))).join('');
const name = (text) => text.padEnd(46);
const HABITS = freeze([[0.6, 0.15], [0.6, 0.3], [0.6, 0.45], [0.5, 0.35], [0.45, 0.4]]);
const spoken = (share) => Math.round(100 * share);

function* nobodyThere() {
  yield `${name('after so many evenings a question')}${LOOKED}   of 100 blocks, looked at after every evening`;
  for (const among of [1, 3]) for (const base of [0.4, 0.15]) {
    const blocks = Array.from({ length: 2000 }, (_, i) => blockOfDrawn(many(among, { trigger: base, control: base }, `nobody ${among} ${base} ${i}`), {}));
    yield `${name(`${among} question${among > 1 ? 's' : ''}, ${spoken(base)} of 100 either way: a sentence`)}${after(blocks, isAboutYou)}`;
    yield `${name('   any claim that something is there')}${after(blocks, ({ state }) => CLAIMS.includes(state))}`;
    yield `${name('   the pairs alone, without the other gates')}${after(blocks, ({ e }) => e >= GATE.sentence * among)}`;
  }
}

function* troubles() {
  yield `${name('nothing at the moment itself, but')}  a sentence   the pairs alone   later  one room  silent  the opposite   of 100, ever in 40 evenings`;
  const rows = Object.entries(TROUBLES).flatMap(([what, trouble]) => [[what, what, trouble], ...(what in UNCOUNTED ? [[what, '   the same, if nobody counted them', UNCOUNTED[what]]] : [])]);
  for (const [what, title, trouble] of rows) {
    // Whoever throws evenings away has to play more of them until forty are kept.
    const [people, plays] = trouble.drops ? [400, 120] : [1000, 40];
    const blocks = many(people, { trigger: 0.4, control: 0.4, rooms: 0, ...trouble }, `trouble ${what}`).map((who) => blockOfDrawn([who], { plays }).filter(({ kept }) => kept <= 40));
    const ever = (test) => per100(blocks, (answers) => answers.some(test));
    yield `${name(title)}  ${cell(ever(isAboutYou), 10)}   ${cell(ever(({ e }) => e >= GATE.sentence), 15)}  ${cell(ever(({ state }) => state === 'later'))}  ${cell(ever(({ state }) => state === 'one-room'), 8)}  ${cell(ever(({ state }) => state === 'silent'))}  ${cell(ever(({ state }) => state === 'opposite'), 12)}`;
  }
}

function* somebodyThere() {
  yield `${name('a sentence, of 100 people, after evenings')}${LOOKED}  | had come by then${LOOKED}  | the pairs alone${LOOKED}`;
  for (const [trigger, control] of HABITS) {
    const blocks = many(2000, { trigger, control }, `somebody ${trigger} ${control}`).map((who) => blockOfDrawn([who], {}));
    yield `${name(`${spoken(trigger)} against ${spoken(control)}`)}${standing(blocks, isLarge)}  |                 ${after(blocks, isLarge)}  |                ${after(blocks, ({ e, likely }) => e >= GATE.sentence && likely > 0)}`;
  }
  const three = Array.from({ length: 1000 }, (_, i) => blockOfDrawn(many(3, { trigger: 0.6, control: 0.3 }, `three ${i}`), {}));
  const first = (one) => one.question === 0 && isLarge(one);
  yield `${name('60 against 30, three questions in the block')}${standing(three, first)}  |                 ${after(three, first)}  | evenings for this one question; the block takes three times as many`;
}

/** Somebody who spends half of their evenings in one room, and does it only there, or everywhere. */
function favourite(who, plays = 40) {
  const draw = luck(`favourite ${who.seed}`), pairs = [];
  return Array.from({ length: plays }, (_, play) => {
    pairs.push(...drawnPairs(who, { play, room: draw('there', play) < 0.5 ? 'room 0' : `room ${1 + Math.floor(5 * draw('where', play))}` }));
    return { evenings: play + 1, ...judge({ plays: play + 1, tally: tallyOf(pairs, 'more'), expects: 'more' }) };
  });
}
function* favouriteRoom() {
  yield `${name('half of all evenings in one room of six')}${LOOKED}`;
  const only = (by) => ({ rooms: 0, bends: (x, { room, side }) => (side === 'trigger' && room === 'room 0' ? x + by : x) });
  for (const [what, habits] of [['only there: 40 against 80', { trigger: 0.4, control: 0.4, ...only(2) }], ['only there: 30 against 90', { trigger: 0.3, control: 0.3, ...only(3.2) }], ['everywhere: 60 against 30', { trigger: 0.6, control: 0.3 }]]) {
    const blocks = many(2000, habits, `favourite ${what}`).map((who) => favourite(who));
    yield `${name(`${what}: a sentence`)}${after(blocks, isAboutYou)}`;
    yield `${name('   "in one room only", or "not in all"')}${after(blocks, ({ state }) => state === 'one-room')}`;
  }
}

function* ownOdds() {
  yield `${name('what they had said beforehand')}  a sentence   "you knew"   cannot tell yet   "that was not so"   of 100 visitors, 40 evenings`;
  const cases = [['knows exactly, 60 against 30', 0.6, 0.3, 6, 3], ['knows exactly, 60 against 15', 0.6, 0.15, 6, 1.5], ['knows exactly, 90 against 30', 0.9, 0.3, 9, 3], ['rounds 65 against 35 to 7 and 3', 0.65, 0.35, 7, 3], ['rounds 65 against 35 to 6 and 4', 0.65, 0.35, 6, 4], ['60 against 30, says 5 and 5', 0.6, 0.3, 5, 5], ['60 against 30, says 3 and 6', 0.6, 0.3, 3, 6]];
  for (const [what, trigger, control, t, c] of cases) {
    const firsts = many(1000, { trigger, control }, `own ${what}`).map((who) => blockOfDrawn([who], { own: { trigger: t, control: c } }).find(isLarge));
    const share = (test) => cell(per100(firsts, test), 11);
    yield `${name(what)} ${share(Boolean)}  ${share((one) => one?.guess.verdict === 'right')}  ${share((one) => one?.guess.verdict === 'open')}       ${share((one) => one?.guess.verdict === 'off')}`;
  }
  const question = QUESTIONS[0];
  for (const [what, habits, own] of [['the count of the days: knows both odds exactly', { trigger: 0.6, control: 0.3, drift: 0 }, { trigger: 6, control: 3 }], ['   the same, and changes a little every evening', { trigger: 0.6, control: 0.3 }, { trigger: 6, control: 3 }], ['   30 points off at the moment itself', { trigger: 0.6, control: 0.3, drift: 0 }, { trigger: 3, control: 3 }]]) {
    const block = blockOf({ question: question.id, at: 0, own });
    const wrong = many(1000, habits, `days ${what}`).map((who) => { const episodes = []; return Array.from({ length: 40 }, (_, play) => { episodes.push(drawnEvening(who, { question, play, room: `room ${play % 6}` })); return { evenings: play + 1, ...oddsOf({ episodes, block }) }; }); });
    yield `${name(what)}  called off after 5, 10, 20, 40 days: ${after(wrong, ({ state }) => state === 'off')}`;
  }
}

const ASKED = freeze(['takes-back-when-doubted', 'asks-on-after-a-short-answer', 'plays-along-when-teased']);
/** Evenings of one person: three questions in turn, six rooms as they come. */
export function lifeOf(who, habits, evenings = 90) {
  const draw = luck(`life ${who}`);
  return Array.from({ length: evenings }, (_, play) => {
    const id = ASKED[play % ASKED.length];
    return drawnEvening(somebody({ seed: `${who} ${id}`, ...habits[play % ASKED.length] }), { question: questionOf(id), play, room: `room ${Math.floor(6 * draw('room', play))}` });
  });
}
const [OFTEN, SELDOM, EVEN] = [{ trigger: 0.6, control: 0.25 }, { trigger: 0.25, control: 0.6 }, { trigger: 0.4, control: 0.4 }].map(freeze);
/** Somebody in whom every second room turns the habit round: it is the room, and not them. */
const TURNS = freeze({ trigger: 0.4, control: 0.4, rooms: 0, bends: (x, { room, side }) => (side === 'trigger' ? x + (Number(room.at(-1)) % 2 ? 2 : -2) : x) });
export const PEOPLE = freeze({ 'takes back, asks on less, plays along less': [OFTEN, SELDOM, SELDOM], 'the other way in all three': [SELDOM, OFTEN, OFTEN], 'no habit at all': [EVEN, EVEN, EVEN], 'the room decides, not the person': [TURNS, TURNS, TURNS] });

const OUTCOMES = freeze(['holds', 'refuted', 'nothing-to-try', 'cannot-tell']);
function* isItThem() {
  yield `${name('90 evenings each, 200 people of each kind')}${OUTCOMES.map((state) => state.padStart(16)).join('')}   own weight, others' (medians)`;
  const [one, two] = Object.values(PEOPLE);
  const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)].toPrecision(2);
  const row = (what, habits, strangers) => {
    const all = Array.from({ length: 200 }, (_, i) => refuted(lifeOf(`${what} ${i}`, habits), { others: [0, 1, 2, 3].map((j) => lifeOf(`stranger ${what} ${i} ${j}`, strangers)) }));
    return `${name(what)}${OUTCOMES.map((outcome) => cell(per100(all, ({ state }) => state === outcome), 16)).join('')}   ${median(all.map(({ e }) => e))}, ${median(all.flatMap(({ others }) => others))}`;
  };
  for (const [what, habits] of Object.entries(PEOPLE)) yield row(what, habits, habits === two ? one : two);
  yield row('a habit, but all the others have it too', one, one);
}

function* oneSentence() {
  const question = QUESTIONS[0], step = stepOf({ question: question.id, says: 'If somebody doubts me, I first ask what exactly.', at: 0 });
  yield `${name('without the sentence, with it')}   helps after 10    20    40 evenings   withdrawn`;
  for (const [without, withIt] of [[0.6, 0.6], [0.6, 0.45], [0.6, 0.3], [0.6, 0.15]]) {
    const all = Array.from({ length: 1000 }, (_, i) => {
      const [off, on] = [without, withIt].map((trigger) => somebody({ seed: `step ${without} ${withIt} ${i}`, trigger, control: 0.3, rooms: 0 })), episodes = [];
      for (let play = 0; play < 40; play++) {
        const seed = `${i}/${play}`;
        episodes.push(drawnEvening(onTable(step, seed) ? on : off, { question, play, room: 'room', seed }));
        const { state } = tryOf({ step, question, episodes });
        if (state !== 'trying') return { state, evenings: play + 1 };
      }
      return { state: 'trying', evenings: 40 };
    });
    const helps = (n) => cell(per100(all, ({ state, evenings }) => state === 'helps' && evenings <= n));
    yield `${name(`${spoken(without)} of 100, ${spoken(withIt)} of 100`)}         ${helps(10)}${helps(20)}${helps(40)}            ${cell(per100(all, ({ state }) => state === 'withdrawn'))}`;
  }
}

function* realDays() {
  yield `${name('it happens in, the pattern says, usually')}   holds after 10    20    40 occasions   does not hold`;
  for (const [truth, pattern, usual] of [[0.4, 0.7, 0.4], [0.5, 0.7, 0.5], [0.7, 0.7, 0.4], [0.7, 0.7, 0.5], [0.6, 0.6, 0.45]]) {
    const all = Array.from({ length: 2000 }, (_, i) => { const draw = luck(`day ${truth} ${pattern} ${usual} ${i}`), days = []; return Array.from({ length: 40 }, (__, n) => { days.push({ pattern, usual, locked: n, told: n + 1, came: draw(n) < truth }); return outsideOf(days).state; }); });
    const ever = (state, n) => cell(per100(all, (states) => states.slice(0, n).includes(state)));
    yield `${name(`${spoken(truth)}, ${spoken(pattern)}, ${spoken(usual)} of 100`)}         ${ever('holds', 10)}${ever('holds', 20)}${ever('holds', 40)}            ${ever('does-not-hold', 40)}`;
  }
}

/** The same visitors, but every remark goes through the engine and every coin is tossed there. */
function* inTheEngine({ library }) {
  const [written] = Object.values(library.rooms), rooms = [1, 2, 3, 4, 5, 6].map((n) => ({ ...written, id: `${written.id}-${n}` }));
  yield `one written room, "${written.title}", under six names; 20 evenings each, looked at after every one; the same visitors drawn beside it`;
  for (const [id, trigger, control, visitors] of [['takes-back-when-doubted', 0.4, 0.4, 35], ['takes-back-when-doubted', 0.6, 0.3, 20], ['asks-on-after-a-short-answer', 0.15, 0.6, 12], ['plays-along-when-teased', 0.4, 0.4, 25]]) {
    const question = questionOf(id), block = blockOf({ question: id, at: FIRST_DAY - 1 });
    const whos = many(visitors, { trigger, control }, `engine ${id} ${trigger}`);
    const count = { did: { trigger: 0, control: 0 }, of: 0 };
    const said = whos.filter((who, v) => {
      const episodes = [];
      let ever = false;
      for (let play = 0; play < 20; play++) {
        episodes.push(playedBy(who, { room: rooms[(play + v) % 6], library, question, seed: `${who.seed}/${play}`, play }));
        const answer = mirrorOf({ episodes, block });
        ever ||= isAboutYou(answer);
        if (play === 19) { count.did.trigger += answer.trigger.did; count.did.control += answer.control.did; count.of += answer.trigger.of; }
      }
      return ever;
    }).length;
    const drawn = many(1000, { trigger, control }, `beside ${id} ${trigger}`).filter((who) => blockOfDrawn([who], { plays: 20, expects: question.expects }).some(isAboutYou)).length / 10;
    yield `${name(`${question.moment}, ${spoken(trigger)} against ${spoken(control)}`)} a sentence for ${said} of ${visitors} (${cell(100 * said / visitors, 4)}; drawn ${cell(drawn, 4)}), counted ${cell(100 * count.did.trigger / count.of, 4)} against ${cell(100 * count.did.control / count.of, 4)}, ${(count.of / visitors / 20).toFixed(2)} pairs an evening`;
  }
}

export const PROOFS = freeze([
  { title: 'Nobody there: how many ever get a sentence?', run: nobodyThere },
  { title: 'Late effects, wear, tiredness, a room that is different, lost pairs: how many false sentences?', run: troubles },
  { title: 'Somebody there: after how many evenings is it found?', run: somebodyThere },
  { title: 'Somebody with a favourite room', run: favouriteRoom },
  { title: 'Own odds: who hears that they did not know?', run: ownOdds },
  { title: 'Is it them? Habits from the odd rooms, tried on the even ones', run: isItThem },
  { title: 'One sentence to try, on the table in half of the evenings', run: oneSentence },
  { title: 'Real days, with forecasts that were locked before', run: realDays },
  { title: 'The same in the engine, with plays that were really played', run: inTheEngine },
]);
