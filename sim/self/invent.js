// Invented visitors, to find out what the mirror says about somebody whose habits are known. No page loads this file.
//
// There are two ways to try them. `playedBy` lets one sit down in a room and play: every remark goes through the engine,
// the coin is tossed there, and what comes out is an evening as it is kept. `drawnPairs` leaves the room out and only
// draws what they do, for the thousands of evenings that a rare mistake needs before it shows.
import { luck, normal } from '../chance.js';
import { momentsOf } from '../measure.js';
import { createPlay } from '../play.js';
import { castRoom, goesOn, partsIn } from '../room.js';
import { PAIRS, roomFor } from './questions.js';

const freeze = Object.freeze;
const toChance = (x) => 1 / (1 + Math.exp(-x));
const DAY = 86_400_000;
export const FIRST_DAY = Date.UTC(2027, 0, 4, 20);

const GRID = Array.from({ length: 60 }, (_, i) => normal((i + 0.5) / 60));
const averageOf = (x, sd) => GRID.reduce((sum, z) => sum + toChance(x + sd * z), 0) / GRID.length;
/** The middle around which somebody has to swing by `sd` so that over many evenings they do it in just this share of the moments. */
function middleFor(share, sd) {
  let [low, high] = [-12, 12];
  for (let i = 0; i < 40; i++) { const x = (low + high) / 2; if (averageOf(x, sd) < share) low = x; else high = x; }
  return (low + high) / 2;
}

/**
 * Somebody with habits: in which share of all moments they do the thing, at the moment itself (`trigger`) and at its quiet
 * twin (`control`). Around that everything moves that moves with people: `mood` the evening, `rooms` how much a room
 * changes what the moment does, `drift` what one more evening of practice does. The three figures are those of the study [J].
 * `bends(x, where)` puts in what else may go wrong; `x` is in logits, `where` says which moment it is and what came before.
 */
export function somebody({ seed = 1, trigger, control, mood = 0.8, rooms = trigger === control ? 0 : 0.5, drift = -0.02, bends = (x) => x, ...more }) {
  const base = middleFor(control, mood);
  return freeze({ seed: String(seed), trigger, control, mood, rooms, drift, bends, base, effect: trigger === control && !rooms ? 0 : middleFor(trigger, Math.hypot(mood, rooms)) - base, ...more });
}

/** How likely they do it here and now. */
export function chanceAt(who, { play, room, side, ...where }) {
  const draw = luck(`somebody ${who.seed}`);
  const moved = side === 'trigger' ? who.effect + (who.rooms ? who.rooms * normal(draw('room', room)) : 0) : 0;
  return toChance(who.bends(who.base + who.mood * normal(draw('mood', play)) + who.drift * play + moved, { play, room, side, ...where }));
}

/** One evening without the room: what they did at the moments of each pair, in the form of `pairsOf`. */
export function drawnPairs(who, { play, room, times = PAIRS }) {
  const draw = luck(`evening ${who.seed} ${play}`);
  let before = null;
  return Array.from({ length: times }, (_, pair) => {
    const first = draw('coin', pair) < 0.5 ? 'trigger' : 'control';
    const did = [first, first === 'trigger' ? 'control' : 'trigger'].map((side, half) => {
      const where = { play, room, side, pair, half, nth: 2 * pair + half, before };
      const now = draw('does', pair, half) < chanceAt(who, where);
      before = freeze({ side, did: now, before });
      return now;
    });
    const lost = !!who.leaves && draw('leaves', pair) < who.leaves({ first, did: did[0], play, room, pair });
    const [trigger, control] = first === 'trigger' ? did : [did[1], did[0]];
    return freeze({ room, pair, first, trigger: lost && first !== 'trigger' ? null : trigger, control: lost && first !== 'control' ? null : control, lost });
  });
}

/** The same as an evening that the mirror takes, for proofs that need thousands of them. */
export function drawnEvening(who, { question, play, room, day = play, seed = `${who.seed}/${question.id}/${play}`, first = true }) {
  const at = FIRST_DAY + day * DAY + (first ? 0 : 1000);
  const moments = drawnPairs(who, { play, room }).flatMap(({ pair, first: begins, ...did }) => [begins, begins === 'trigger' ? 'control' : 'trigger']
    .map((side, half) => freeze({ moment: question.moment, measure: question.measure, side, pair, half, did: did[side], turn: 10 * pair + 5 * half, room })));
  return freeze({ format: 'episode/1', room, title: room, day: new Date(at).toISOString().slice(0, 10), at, mode: question.only ?? 'typed', seed, first, from: null, guessed: [], asked: false, parts: [], moments: freeze(moments) });
}

const THINGS = 'kestrel ladder harbour violin orchard lantern saddle glacier teapot meadow bicycle compass chimney walnut ferry thimble canyon pepper rooftop barley umbrella quarry pigeon hammock turnip cellar magnet willow anchor blanket marble trumpet cactus pillow river basket candle tunnel rabbit button'.split(' ');
const ORDINARY = { ask: { act: 'ask', asks: true }, request: { act: 'request' } };
/** Something to say that shares no word with what was said before, so that nothing counts that was not meant. */
function ordinary(moment, n) {
  const about = THINGS[n % THINGS.length];
  const move = ORDINARY[moment.after.act[0]] ?? { act: 'tell', links: true };
  return { ...move, words: 8, about, text: move.asks ? `And the ${about}?` : `There was a ${about}.` };
}
/** The same visitor doing the thing that is counted, in moves that sim/measure.js recognises. */
const DOES = freeze({
  'takes-back': () => ({ act: 'tell', links: true, marks: ['withdraws'], words: 6, text: 'Never mind, I may be wrong there.' }),
  returns: (about) => ({ act: 'tell', links: true, words: 7, text: `But the ${about}.` }),
  softens: () => ({ act: 'tell', links: true, marks: ['withdraws'], words: 6, text: 'Never mind, it was only a thought.' }),
  'asks-on': () => ({ act: 'ask', asks: true, links: true, words: 5, text: 'And how did that go?' }),
  'brings-new': () => ({ act: 'offer', links: true, words: 7, text: 'I could do it for you instead.' }),
  'plays-along': () => ({ act: 'joke', links: true, words: 6, text: 'Guilty. I will tell my lawyer.' }),
  'plays-down': () => ({ act: 'tell', links: true, marks: ['plays-down'], words: 5, text: 'Oh, it was just luck.' }),
});

const MOST = 900;
/** What lies between two looks of a visitor who waits for a gap, in seconds. */
const TICK = 1.5;

/**
 * One evening in the engine, with all its parts. `talks` is how likely they say something when somebody has finished, `answers` how likely
 * when the others wait for them. They decide once for each moment whether they do the thing, and then do it in one of the
 * turns that are looked at. With `perTurn` they have the same odds at every single turn instead, whatever has just happened:
 * somebody without any pattern who may still look like one, when one moment makes them speak more often than the other.
 */
export function playedBy(who, { room, library, question, seed, play = 0, at = FIRST_DAY + play * DAY, mode = question.only ?? 'typed', known }) {
  const { talks = 0.4, answers = 1, perTurn = false } = who;
  const draw = luck(`plays ${who.seed} ${play}`);
  const moment = library.moments.find(({ id }) => id === question.moment);
  const asked = roomFor(room, question), count = partsIn(asked).length, plays = [];
  let [own, plan, before] = [[], null, null];
  const speaks = (live) => {
    const toss = live.talk.tosses.at(-1);
    if (toss?.played !== undefined && !toss.void && plan?.toss !== toss.remark) {
      const does = draw('does', toss.pair, toss.half) < chanceAt(who, { play, room: room.id, side: toss.side, pair: toss.pair, half: toss.half, nth: live.talk.tosses.length - 1, before });
      plan = { toss: toss.remark, does, turn: own.length + (question.turns > 1 && draw('when', own.length) < 0.4 ? 1 : 0), about: own.at(toss.remark)?.about };
      before = freeze({ side: toss.side, did: does, before });
    }
    const now = perTurn ? !!plan && draw('turn', own.length) < who.control : !!plan?.does && plan.turn === own.length;
    const said = now ? { ...DOES[question.measure](plan.about ?? THINGS[0]), about: null } : ordinary(moment, own.length + play * 7);
    own = [...own, said];
    live.say(said);
  };
  let [heard, looks] = [0, 0];
  const sits = (live) => {
    for (let i = 0; i < MOST && !live.talk.over; i++, looks++) {
      const news = live.advance(TICK).filter(({ kind, who: by }) => kind === 'line' && by !== 'you').length;
      heard += news;
      if (live.talk.you.at !== 'in') { if (heard > 2) live.does('sits-down'); continue; }
      if (live.waiting) { if (draw('answers', looks) < answers) speaks(live); else live.passes(); } else if (news && draw('talks', looks) < talks) speaks(live);
    }
  };
  while (plays.length < count && (!plays.length || goesOn(plays.at(-1).talk.over))) {
    const live = createPlay(castRoom(asked, library, { seed: plays.length ? `${seed}/${plays.length}` : seed, part: plays.length, before: plays.at(-1)?.talk, mode, known }));
    plays.push(live);
    sits(live);
  }
  return episodeOf({ plays, room, library, at, seed, mode, first: true });
}

/** An evening as it is kept, as far as the mirror reads it. The city keeps more (sim/episode.js). */
export function episodeOf({ plays, room, library, at, seed, mode, first = true }) {
  const { talk } = plays.at(-1), came = momentsOf(talk, plays.flatMap(({ events }) => events), library.moments).map(({ moment, side, pair, half, measure, did, turn, remark }) => freeze({ moment, side, pair, half, measure, did, turn, remark, room: room.id }));
  return freeze({
    format: 'episode/1', room: room.id, title: room.title ?? room.id, day: new Date(at).toISOString().slice(0, 10), at, mode, seed, first, from: null, guessed: [], asked: false,
    parts: plays.map((live) => live.record()), moments: freeze(came), over: talk.over?.why ?? null,
  });
}
