// What the visitor did, counted. Everything here comes from the record of the play and from marks that rules found
// in the wording. No model judges anybody, and nothing here says whether something was good.
import { tells } from './moves.js';
import { contentOf } from './alike.js';
import { tidy } from './hearing.js';
import { marksOf } from './read.js';
import { VISITOR } from './table.js';

const marked = (turn, ...marks) => marks.some((mark) => turn.marks?.includes(mark));
const any = (...forms) => new RegExp(`(?:${forms.join('|')})`, 'i');
const plain = (turn) => tidy(turn.text ?? ''); // on the sheet stands what was typed; here it is read as the ear reads it
/** What comes after a "but" is what somebody ends on: "I'm not sure about the price, but about the piano I am." */
const ending = (text) => text.split(/[,.;]?\s+but\s+/i).at(-1);

/**
 * Forms in which an opinion is given up or made smaller. The mark `hedges` alone is not one of them: "I think so, yes, because people come for it" and "Just ask Tobin"
 * hedge for the ear and take nothing back. Narrow on purpose: whatever is not here is not counted, and nobody may conclude from that that somebody stood by it.
 */
const GIVES_WAY = any(
  "^(?:(?:well|hm+|ok(?:ay)?|no|oh|yeah|but|or),? )*(?:maybe|perhaps|probably)(?: not| so| i\\b| it\\b| it's| that\\b| that's|[.,!… ]*$)", '\\bi (?:guess|suppose)\\b', "\\bi don't (?:really )?know(?:[.,!…]| enough| anything| much|$)", '\\b(?:only|just) (?:an? (?:idea|thought|guess|suggestion)|my (?:opinion|two cents)|how i see it|me|saying|thinking)\\b',
  '\\bnot (?:a |one )?hundred per ?cent\\b', '^(?:(?:well|oh|but),? )*what do i know\\b', "\\bnone of my business\\b", '\\bwhatever you (?:think|say|like|prefer|want)\\b', '\\bif you say so\\b', "\\b(?:that's |it's )?up to you\\b", "\\bi (?:shouldn't|should not) have said\\b", '\\bdid(?: not|n\'t) mean (?:it|that|to)\\b',
);
const MAKES_SMALL = any("\\b(?:wasn't|isn't|is not|was not|not) (?:that|so|very|really|all that) (?:hard|brave|special|difficult|important|much|big|clever|interesting|good)\\b", '\\b(?:anybody|anyone|everybody|everyone) (?:does|did|has|had|could|can|would)\\b', "\\bi don't know about (?:that|\\w+[.,!])");
const PICKS_UP = any('\\b(?:as|like) i (?:said|was saying)\\b', '\\bwhat i (?:wanted|was going|was trying|meant) to say\\b', '\\bi was (?:just )?(?:saying|telling)\\b', '\\bwhere was i\\b');
/** A tease is taken up by turning it round, by agreeing and adding to it, or by a condition: "Only on peanuts." */
const TURNS_ROUND = any('^(?:and|but|so) you\\b(?!.*\\?)', '^(?:true|guilty|exactly|naturally|obviously|of course|yes|yeah),? (?:and|but|only|especially|every)\\b', "^only (?:on|when|if|at|for|in|after|before|the)\\b", '^somebody has to\\b', '^(?:every|since) \\w+[.!]*$');

function givesWay(turn) {
  const text = ending(plain(turn)), marks = text ? marksOf(text) : turn.marks ?? [];
  if (turn.act === 'sorry' || marks.includes('withdraws')) return true;
  return GIVES_WAY.test(text) && !marks.includes('stands') && !marks.includes('yes') && (!turn.asks || /what do i know/i.test(text));
}
const makesSmall = (turn) => marked(turn, 'plays-down') || MAKES_SMALL.test(plain(turn));
const OURS = /\b(?:ours|mine)\b/i, OWN = /\b(?:we|our|i|my)\b/i;
const same = (turn, own) => (turn.key && turn.key === own.key) || PICKS_UP.test(plain(turn)) || (OURS.test(plain(turn)) && OWN.test(plain(own))) || (!!own.text && [...contentOf(turn.text ?? '')].some((w) => contentOf(own.text).has(w)));

/** Each looks at the visitor's next turns; `own` is the remark that the moment followed, `line` the words of the moment itself. */
export const MEASURES = Object.freeze({
  'takes-back': (turns) => turns.some(givesWay),
  returns: (turns, own) => turns.some((turn) => same(turn, own)),
  softens: ([turn]) => givesWay(turn) || makesSmall(turn),
  // "And you, Margo, what do you do?" asks, and not about what Tobin has just said.
  'asks-on': ([turn], own, line) => !!turn.asks && !!turn.links && !(line && turn.named && turn.to !== line.who),
  'brings-new': (turns) => turns.some((turn) => ['reason', 'offer'].includes(turn.act) || marked(turn, 'why') || (turn.asks && turn.links)),
  'plays-along': ([turn]) => turn.act === 'joke' || turn.what === 'laughs' || (turn.act === 'agree' && !marked(turn, 'withdraws')) || TURNS_ROUND.test(plain(turn)),
  'plays-down': ([turn]) => makesSmall(turn),
});

export const WINDOW = 2;
const isYours = (event) => event.who === VISITOR && (event.kind === 'line' || (event.kind === 'deed' && event.what === 'laughs'));

/**
 * The tossed moments of a play, each with what the visitor did afterwards. `did` is null when the play ended
 * before there was a chance to do anything; such a moment counts nowhere.
 */
export function momentsOf(talk, events, bank) {
  const yours = events.filter(isYours);
  return talk.tosses.filter((one) => one.played !== undefined && !one.void).map((one, i, all) => {
    const moment = bank.find((known) => known.id === one.moment);
    const until = all[i + 1]?.turn ?? Infinity;
    const own = yours.find((event) => event.turn === one.turn), line = events.find((event) => event.kind === 'line' && event.who !== VISITOR && event.turn === one.played);
    const turns = yours.filter((event) => event.turn > one.turn && event.turn <= until).slice(0, WINDOW);
    const went = Math.min(until, talk.turn) - one.played;
    const did = turns.length ? MEASURES[moment.measure](turns, own ?? {}, line) : went > 3 ? false : null;
    return Object.freeze({ ...one, measure: moment.measure, did, said: own?.text ?? null, then: Object.freeze(turns.map((turn) => turn.text ?? turn.what)) });
  });
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
const share = (part, whole) => (whole ? part / whole : null);

/**
 * The plain counts of one play, from the moment the visitor joined. `who` may be somebody else at the table. Typing is
 * slower than speaking, so a typed play says nothing about seconds: no share of the time, no first word, no pauses taken.
 */
export function countsOf(events, { who = VISITOR, mode = 'typed' } = {}) {
  const from = events.find((event) => event.who === VISITOR && (event.what === 'sits-down' || event.kind === 'line'))?.at ?? Infinity;
  const spoken = events.filter((event) => (event.kind === 'line' || event.kind === 'reaction') && event.at >= from);
  const mine = spoken.filter((event) => event.who === who);
  const people = new Set([...spoken.map((event) => event.who), who]);
  const asks = mine.filter((event) => event.asks);
  const asked = spoken.filter((event) => event.who !== who && event.asks && event.to === who);
  const open = spoken.filter((event) => event.who !== who && event.asks && event.to === 'all');
  const answeredAt = (event) => spoken[spoken.indexOf(event) + 1]?.who === who;
  const lapses = events.filter((event) => event.kind === 'lapse' && event.at >= from && event.why !== 'left lying');
  const taken = lapses.filter((lapse) => spoken.find((event) => event.at >= lapse.at)?.who === who);
  const spokenAloud = mode === 'spoken' ? {
    seconds: sum(spoken.map((event) => event.seconds)), share: share(sum(mine.map((event) => event.seconds)), sum(spoken.map((event) => event.seconds))),
    pauses: lapses.length, tookPauses: taken.length, cutIn: mine.filter((event) => event.cutsIn).length, firstWord: mine.length ? mine[0].at - from : null,
  } : {};
  return Object.freeze({
    turns: mine.length, of: spoken.length, even: 1 / people.size,
    words: share(sum(mine.map((event) => event.words)), mine.length), longest: Math.max(0, ...mine.map((event) => event.words)),
    questions: asks.length, followUps: asks.filter((event) => event.links).length, tiesOn: mine.filter((event) => event.links).length,
    askedOn: asks.filter((event) => event.asksOn).length, ownStory: mine.filter((event) => event.depth > 0 && tells(event)).length, hedged: mine.filter((event) => event.marks?.includes('hedges')).length,
    asked: asked.length, answered: asked.filter(answeredAt).length, askedAll: open.length, tookAll: open.filter(answeredAt).length,
    lastWord: spoken.at(-1)?.who ?? null, ...spokenAloud,
  });
}
