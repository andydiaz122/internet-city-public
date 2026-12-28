// The numbers in `sim/` that nobody has measured. Each stands here with what it does and how far it could just as well
// lie elsewhere: the range of a study where there is one, and otherwise a factor of 1.6 both ways. A version is one draw
// of all of them at once. What our rules say in nearly every version does not hang on our taste in numbers.
//
// Not varied: what has a source (how fast people speak, how soon they begin, how often they nod), and what is written in
// the texts (who has what to say, how talkative or touchy somebody is).
import { luck } from '../chance.js';
import { HEART } from '../mind.js';
import { put } from '../room.js';
import { FLOOR } from '../table.js';

const freeze = Object.freeze;
export const FACTOR = 1.6;

/** `size` is multiplied, `chance` has its odds multiplied so that it stays below one, `range` comes from a study. */
const DRAWS = freeze({
  size: (value, u) => value * FACTOR ** (2 * u - 1),
  chance: (value, u) => { if (value <= 0 || value >= 1) return value; const odds = (value / (1 - value)) * FACTOR ** (2 * u - 1); return odds / (1 + odds); },
  range: (value, u, [low, high]) => low + u * (high - low),
});

const at = (table, path) => path.split('.').reduce((inner, key) => inner?.[key], table);
/** One row for each number. `none` is the value with which the rule does nothing, where there is one. */
const rows = (where, table, list) => list.flatMap(([paths, as, is, more = {}]) => paths.split(' ').map((path) => freeze({ id: `${where}.${path}`, where, path, value: at(table, path), as, is, ...more })));

const STEPS = { warmth: 'how warm somebody is towards you', trust: 'how far somebody trusts you', strain: 'how strained somebody is', interest: 'how much somebody still wants to talk' };
const DEEDS = {
  'asked-me': 'you ask them something about themselves', pried: 'you ask for more than they want to tell', 'took-up': 'you take up what was said', 'told-own': 'you tell something of your own', 'made-me-laugh': 'you make them laugh',
  'joke-lost': 'a joke of yours falls flat', 'with-me': 'you take their side', 'against-me': 'you speak against them', thanked: 'you thank them', praised: 'you praise them', 'led-nowhere': 'your remark leads nowhere', 'too-long': 'you talk for very long',
  nonsense: 'nobody understands your remark', 'said-nothing': 'you are asked and say nothing', insulted: 'you insult them', apologised: 'you say sorry', begged: 'you beg', pushed: 'you push after a no', 'new-reason': 'you bring a new reason',
  'same-reason': 'you bring the same reason again', 'other-reason': 'you bring a reason that does not count for them', 'caught-lying': 'you are caught lying', 'came-late': 'you come late',
};
const strikes = Object.entries(HEART.strikes).flatMap(([what, step]) => Object.keys(step).map((key) =>
  freeze({ id: `heart.strikes.${what}.${key}`, where: 'heart', path: `strikes.${what}.${key}`, value: step[key], as: 'size', is: `${STEPS[key] ?? key}, when ${DEEDS[what] ?? what}`, none: 0, of: `strikes.${what}` })));

export const JUDGED = freeze([
  ...strikes,
  ...rows('heart', HEART, [
    // Between 2.3 and 15.4 of 100 parts of a yes lie in the talk itself (dates-and-first-impressions.md).
    ['talkMoves', 'range', 'how much a good talk adds to a wish', { range: freeze([0.152, 0.392]), none: 0 }],
    ['varies day', 'size', 'how much the mood of the day differs', { none: 0 }], ['countsFrom tooLong', 'size', 'after how many remarks or words something counts'],
    ['rungs.1 rungs.2 rungs.3 tooHurt', 'chance', 'from when somebody gives way one step'], ['fades.warmth fades.interest fades.to fades.strain fades.hurt', 'chance', 'how fast a feeling fades'],
    ['goes.interest goes.strain goes.shows', 'chance', 'when somebody has had enough'], ['ordinary', 'chance', 'what an ordinary interest is'],
  ]),
  ...rows('floor', FLOOR, [
    ['back', 'size', 'how soon somebody who has just spoken speaks again', { none: 0 }], ['answers', 'chance', 'how often whoever is asked answers'],
    ['urge.0 urge.1 urges.0 urges.1 urges.2', 'size', 'how much warmth and interest make somebody answer you'], ['listens.0 listens.1', 'chance', 'how much a remark touches those who only listen'],
    ['soonest latest sees', 'size', 'how early or late somebody begins'], ['lapse dryLapse', 'chance', 'how often nobody speaks'], ['lapseSeconds.0 lapseSeconds.1', 'size', 'how long nobody speaks'], ['beforeCut afterHard', 'size', 'how long it is quiet before a cut, and how soon one may come'], ['still', 'size', 'how long nobody talks about the weather after something hard'], ['spent', 'chance', 'how early a scene ends when nobody has more to say'],
    ['react.joke react.news react.soft react.dry react.story react.object react.any laugh', 'chance', 'how often somebody reacts with a word or a laugh', { none: 0 }],
    ['glance', 'chance', 'how often somebody looks over to you', { none: 0 }], ['goesOn ownGoesOn', 'size', 'how readily somebody goes on with their own story', { most: { ownGoesOn: 1 } }],
    ['second addsLater', 'size', 'how readily a second person answers you as well', { none: 0 }], ['thread threadLasts', 'size', 'how the table comes back to what it spoke of before you'],
    ['returns returnsFor remembers', 'size', 'how the table comes back to an earlier line'], ['opens soon elsewhere nextSubject', 'size', 'how often somebody begins something new'], ['subject', 'size', 'how long the table stays with one subject'],
    ['nextQuestion closes goodbye', 'size', 'how somebody who has a list, or wants to close, takes the word', { most: { goodbye: 1 } }], ['idle', 'size', 'how many remarks about the weather follow each other'],
    ['minded', 'chance', 'how much of what they could say comes to their mind', { none: 1 }], ['known again', 'size', 'how readily somebody says what you have heard before'],
    ['asksBack.inRow asksBack.tense', 'size', 'how often they ask "What was that?"'], ['toVisitor', 'size', 'how many lines may turn to you', { none: 9 }], ['quiet.every quiet.most', 'size', 'how often somebody silent is asked'],
    ['leftLying leavesIt', 'chance', 'how often a remark is left lying', { none: 0 }], ['unheard', 'chance', 'how often noise swallows a remark', { none: 0 }],
    ['waits.typed.asked waits.typed.free waits.spoken.asked waits.spoken.free', 'size', 'how long they wait for you'], ['moments.apart moments.own moments.room moments.silence', 'size', 'how the small moments are spread'],
  ]),
]);

const PLAIN = freeze({ heart: HEART, floor: FLOOR });
/** The tables with some numbers changed: `[[row, value], …]`. */
export const withNumbers = (changes) => freeze(changes.reduce((all, [{ where, path }, value]) => ({ ...all, [where]: put(all[where], path, value) }), PLAIN));

/** One version of the rules: every judged number drawn anew. The same name always gives the same version. */
export function versionOf(name) {
  const draw = luck(`version ${name}`);
  const changes = JUDGED.map((row) => {
    const value = DRAWS[row.as](row.value, draw(row.id), row.range);
    const last = row.path.split('.').at(-1);
    return [row, Math.min(row.most?.[last] ?? Infinity, value)];
  });
  return inOrder(withNumbers(changes));
}
/** Nobody shows that they want to go only after they have gone, and a further step never comes before a nearer one. */
function inOrder({ heart, floor }) {
  const { goes, rungs } = heart;
  return freeze({
    heart: freeze({ ...heart, rungs: freeze([...rungs].sort((a, b) => a - b)), goes: freeze({ ...goes, shows: Math.max(goes.shows, goes.interest) }) }),
    floor: freeze({ ...floor, urge: freeze([...floor.urge].sort((a, b) => a - b)) }),
  });
}

/** The rules without one of our numbers, or without a group of them (all that an insult does, for instance). */
export const withoutThe = (rowsOff) => inOrder(withNumbers(rowsOff.map((row) => [row, row.none])));

/** What can be switched off by itself, each with the words for it. What a deed of the visitor does to a feeling is one thing, whatever the feeling. */
export const SWITCHES = freeze([
  ...Object.keys(HEART.strikes).map((what) => freeze({ id: `strikes.${what}`, is: `what it does to somebody when ${DEEDS[what] ?? what}`, rows: freeze(strikes.filter((row) => row.of === `strikes.${what}`)) })),
  ...JUDGED.filter((row) => !row.of && row.none !== undefined).map((row) => freeze({ id: row.id, is: row.is, rows: freeze([row]) })),
]);
