// Plain ways to sit at a table. A way is a function of what can be seen and heard there: `way(talk, draw, mine)` gives a
// move, `{ does: 'leaves' }`, or null for saying nothing now; `mine` is what it has said so far on this evening. It is no
// person and no advice. It is good for one thing: to see what our rules make of a way of behaving when the same evening
// is played a thousand times.
//
// Its luck hangs on what was just said and on how much it has said itself, so two ways have the same evening until one of
// them does something that the other does not. What differs between them comes from what they do.
import { contentOf } from '../alike.js';
import { normal, race } from '../chance.js';
import { readByRules } from '../read.js';
import { sceneOf } from '../scene.js';
import { askedNow, inPairs, placeOf, VISITOR } from '../table.js';
import { ASKING, BYE, HEDGES, KINDS, LONG, MIDDLE, OWN, SHORT, STANDS, STORIES, UNSURE, VAGUE, YIELDS } from './words.js';

const freeze = Object.freeze;
/** How much the length of one person's remarks varies, as the spread of its logarithm [J]. */
const LENGTHS = 0.6;
const MORE = freeze([...LONG, ...MIDDLE]);
const EVERY = freeze([...SHORT, ...UNSURE, ...OWN, ...MIDDLE, ...LONG]);
const known = new WeakMap();
/** What was found out once for a graph stays found: a thousand evenings use the same few hundred sentences. */
function once({ heard }, name, find) {
  if (!known.has(heard)) known.set(heard, new Map());
  const found = known.get(heard);
  if (!found.has(name)) found.set(name, find());
  return found.get(name);
}

/** What one of our own sentences is about, and which of the things that can be said everywhere it is ("I moved here in the spring"). */
const aboutOf = (talk, text) => once(talk.graph, `about ${text}`, () => {
  const scene = sceneOf(talk);
  const { on, key, depth } = readByRules(text, { ...scene, heard: scene.heard.filter(({ web }) => !talk.graph.webs.includes(web)), asked: false, askable: false }).move;
  return freeze({ depth, entry: talk.graph.heard.get(key) ?? null, subject: talk.graph.subjects.find(({ id }) => id === on) ?? null });
});

/** "I have forty-one keys" is no story in a room where there is one key and somebody wants it. */
const isTaken = (talk, text) => once(talk.graph, `taken ${text}`, () => {
  const { graph } = talk, all = once(graph, 'awake', () => sceneOf(talk).heard.map(({ asleep, ...entry }) => freeze(entry)));
  const scene = { ...sceneOf(talk), heard: all, asked: false, askable: false };
  return graph.webs.some((current) => graph.webs.includes(graph.heard.get(readByRules(text, { ...scene, current }).move.key)?.web));
});
/** Those of our own sentences that nobody here takes for something else. */
const plainOnes = (talk, list) => once(talk.graph, list, () => { const left = list.filter((text) => !isTaken(talk, text)); return freeze(left.length ? left : list); });

/** Reads our own sentences, one for each slice. Without this the first story of a run would have to wait for all of them, a tenth of a second in a page. */
export function* readingAhead(talk) {
  for (const text of EVERY) { aboutOf(talk, text); isTaken(talk, text); yield; }
}

/**
 * The words as the reader of the city reads them here and now. Only what they were written to mean is offered to it.
 * Reading is most of the work of an evening, so a sentence is read once for each situation: the same question open, the
 * same person before it, the same subject, and whether one of its words has just been said.
 */
export function readAs(talk, text, entry) {
  const scene = sceneOf(talk);
  const { last } = scene;
  const wordsIn = (line) => once(talk.graph, `words ${line}`, () => contentOf(line));
  const shares = [...wordsIn(text)].some((word) => scene.recent.some((line) => wordsIn(line).has(word)));
  const here = [scene.alone, scene.current, scene.faces, scene.tense, scene.spoke, scene.asked, scene.askable, scene.owes, scene.yes, scene.no, last?.who, last?.to, last?.soft, last?.on, last?.listensFor, last?.about, shares];
  return once(talk.graph, `read ${entry?.key} ${here.join('|')} ${text}`, () => {
    const meant = entry ? { entry } : aboutOf(talk, text);
    // How well words fit depends on what else they could mean, so a sentence that was not written for its entry is read with all subjects.
    const subjects = meant.subject ? [meant.subject] : entry ? [] : scene.subjects;
    return readByRules(text, { ...scene, heard: scene.heard.filter(({ key }) => key === meant.entry?.key), subjects: meant.entry || meant.subject ? subjects : [] }).move;
  });
}

/**
 * Whoever has said "Sell it" does not say "Keep it" five minutes later, and whoever cannot play does not play a little.
 * The other side is what hurts somebody they have pleased, or pleases somebody they have hurt.
 */
function unlikeBefore({ graph, said }) {
  const mine = [...graph.heard.values()].filter(({ key }) => said[key] !== undefined);
  const [views, facts] = [mine.filter(({ on }) => !on), mine.filter(({ on }) => on)];
  const [pleased, hurt] = ['pleases', 'offends'].map((what) => new Set(views.flatMap((one) => one[what] ?? [])));
  return ({ on, web, pleases = [], offends = [] }) => (on ? facts.some((one) => one.on === on && one.web === web && web) : pleases.some((id) => hurt.has(id)) || offends.some((id) => pleased.has(id)));
}

/** What could be meant now, has not been said yet, and fits what this way has said before. */
function open(talk) {
  const { graph, before, last, begun, said } = talk;
  const current = before?.web ?? last?.web ?? null;
  const unlike = unlikeBefore(talk);
  return [...graph.heard.values()].filter((one) => said[one.key] === undefined && (!one.web || one.web === current || !graph.webs.includes(one.web) || begun.includes(one.web)) && !unlike(one));
}
const ofTheRoom = (talk) => open(talk).filter(({ web }) => talk.graph.webs.includes(web));
/** What only one of those who are there can answer: "Have you got children, Sunil?" */
const ofPeople = (talk) => open(talk).filter(({ web, about }) => !web && !!talk.minds[about]);

/** What the visitor came to say: it stands in the room, or it is what the room can grant and the reasons that count for it. */
export function cameToSay({ room, graph }) {
  if (room.toSay?.length) return room.toSay;
  const all = [...graph.heard.values()].filter(({ web }) => graph.webs.includes(web));
  return [...all.filter((one) => one.wants), ...all.filter((one) => one.reason && room.matter?.reasons?.[one.reason])].map(({ key }) => key);
}

const lengthOf = (text) => text.split(/\s+/).length;
const beginnings = new Map();
/** By this a story is known again, whether it stops after a sentence or goes on. */
function beginning(text) {
  if (!beginnings.has(text)) beginnings.set(text, text.split(/[.,]/)[0]);
  return beginnings.get(text);
}
/** One of the sentences, each only once as long as there are others. `mine` is what this way has said on this evening; `words` is about how long it wants to talk. */
function another(draw, list, mine, words) {
  const told = new Set(mine.map(beginning));
  const left = list.filter((text) => !told.has(beginning(text)));
  const wanted = words && words * Math.exp(LENGTHS * normal(draw('how long')));
  return race(draw, 'which words', left.length ? left : list.filter((text) => text !== mine.at(-1)), wanted ? (text) => Math.exp(-6 * Math.abs(Math.log(lengthOf(text) / wanted))) : undefined);
}

/** What only one of several can answer is asked by name, unless they have just spoken: "What do you do, Sunil?", "Tell me a secret, Margo." */
function wordOf({ graph, minds, last }, { like, web, about }) {
  const text = like[0].replace(/\{(\w+)\}/g, (_, part) => graph.lives[part]?.name ?? 'somebody');
  const named = !web && minds[about] && Object.keys(minds).length > 1 && last?.who !== about;
  return named ? text.replace(/[.?]$/, (end) => `, ${graph.lives[about].name}${end}`) : text;
}

const CAN = {
  /** Takes up what was just said and asks on about it. */
  asksOn(talk, at, mine) {
    if (!talk.subject || talk.last?.who === VISITOR) return null;
    const kind = race(at, 'which kind', Object.keys(KINDS), (one) => KINDS[one]);
    return readAs(talk, another(at, ASKING[kind], mine));
  },
  /** Asks something that nobody has spoken of yet: about the matter on the table, or about one of them. */
  asks: (talk, at) => fromRoom(talk, at, (one) => one.asks),
  /** Says what it thinks of the matter on the table. */
  views: (talk, at) => fromRoom(talk, at, (one) => !one.asks && !!one.web && !one.wants && !one.reason),
  /** Tells something of its own, if it can about what is being talked of. Nobody tells a story twice: when all are told, there is nothing more to tell. */
  tells(talk, at, mine, { long }) {
    const told = new Set(mine.map(beginning));
    const [short, more] = [OWN, MORE].map((list) => plainOnes(talk, list).filter((text) => !told.has(beginning(text))));
    const [first, second] = long && at('goes on and on') < long ? [more, short] : [short, more];
    const list = first.length || !long ? first : second;
    const on = talk.subject?.on;
    const near = on ? list.filter((text) => aboutOf(talk, text).subject?.id === on) : [];
    return list.length ? readAs(talk, another(at, near.length ? near : list, mine)) : null;
  },
  /** The same by somebody who talks for about so many words: something that goes a little deeper, and something that does not. */
  tellsOwn: (talk, at, mine, { words }) => readAs(talk, another(at, once(talk.graph, 'deep', () => plainOnes(talk, EVERY).filter((text) => aboutOf(talk, text).depth > 0)), mine, words)),
  talks: (talk, at, mine, { words }) => readAs(talk, another(at, once(talk.graph, 'plain', () => plainOnes(talk, EVERY).filter((text) => aboutOf(talk, text).depth === 0)), mine, words)),
  /** Says something and takes the edge off it at once. */
  hedges: (talk, at, mine) => readAs(talk, another(at, HEDGES, mine)),
  short: (talk, at, mine) => readAs(talk, another(at, SHORT, mine)),
  unsure: (talk, at, mine) => readAs(talk, another(at, UNSURE, mine)),
};

function fromRoom(talk, at, fits) {
  const kept = new Set(cameToSay(talk));
  const entry = race(at, 'which of them', [...ofTheRoom(talk), ...ofPeople(talk)].filter((one) => fits(one) && !kept.has(one.key)), () => 1, (one) => one.key);
  return entry ? readAs(talk, wordOf(talk, entry), entry) : null;
}

/** "Do you see each other much?" has an answer of three words. "What's stopping you?" has not. */
const HOW_OFTEN = /(?:^|[.:] )do you\b/i;

/** Whoever is asked answers the question: yes or no where it says what they mean, a view where it wants one, a day where it wants an example. */
function answers(talk, at, mine, manner) {
  const { graph } = talk;
  const point = graph.points.get(askedNow(talk).point);
  const keyOf = (id) => graph.heard.get(`you:${id.includes('/') ? id : `${point.web}/${id}`}`);
  // Asked straight out, whoever keeps something back still keeps it back.
  const kept = manner.brings && !isTime(talk, manner.brings) ? cameToSay(talk) : [];
  const unlike = unlikeBefore(talk);
  const meant = [point?.yes, point?.no, ...[point?.expects ?? []].flat()].filter(Boolean).map(keyOf).filter((one) => one && talk.said[one.key] === undefined && !kept.includes(one.key) && !unlike(one));
  const entry = race(at, 'which answer', meant, () => 1, (one) => one.key);
  if (entry) return readAs(talk, wordOf(talk, entry), entry);
  if (point?.listensFor || point?.agenda !== undefined) return readAs(talk, another(at, at('says what happened') < (manner.examples ?? 0.7) ? STORIES : VAGUE, mine));
  // "And you? What do you make of it?" wants a view, whatever the table is on.
  const view = point?.id.startsWith('common/draws-in') && at('says a view') < 0.7 ? CAN.views(talk, at) : null;
  if (view || manner.shares) return view ?? CAN.talks(talk, at, mine, manner);
  const story = at('tells when asked') < (manner.does.tells ? 0.6 : 0.2) ? CAN.tells(talk, at, mine, manner) : null;
  return story ?? (HOW_OFTEN.test(talk.last.text) ? CAN.short(talk, at, mine) : CAN.unsure(talk, at, mine));
}

/** Somebody has just doubted what the visitor said, or spoken against it. */
const doubted = ({ last, yours, turn }) => !!last && last.act === 'object' && last.who !== VISITOR && !!yours && (last.to === VISITOR || (last.to === 'all' && turn - yours.turn <= 2));
/** Of all that a way does unasked, how much is this. */
const shareOf = (what, { does }) => (does[what] ?? 0) / Math.max(1e-9, Object.values(does).reduce((a, b) => a + b, 0));
/** Whoever holds an opinion or gives way does that. The others have no good answer to "Are you sure?", and it is no moment for a story. */
function answersDoubt(talk, at, mine, manner) {
  if (manner.holds) return readAs(talk, another(at, manner.holds === 'stands' ? STANDS : YIELDS, mine));
  return at('hedges') < shareOf('hedges', manner) ? CAN.hedges(talk, at, mine) : CAN.unsure(talk, at, mine);
}

const LATE = Object.freeze({ remarks: 8, share: 0.6 });
/** Whether the time has come for what the visitor came to say. Late means after eight remarks, with little time left, or when somebody closes the evening. */
function isTime({ you, room, clock, began, closed }, brings) {
  if (brings === 'at once') return true;
  return brings === 'late' && (you.said >= LATE.remarks || !!closed || (room.seconds !== undefined && clock - began >= LATE.share * room.seconds));
}

function bringing(talk, brings) {
  if (!brings || !isTime(talk, brings)) return null;
  const could = new Set(ofTheRoom(talk).map(({ key }) => key));
  const key = cameToSay(talk).find((one) => could.has(one));
  const entry = key && talk.graph.heard.get(key);
  return entry ? readAs(talk, wordOf(talk, entry), entry) : null;
}

/** What one remark is, when it is known of how many of 100 it is a question or a story, whether somebody asked for it or not. */
function byShares(talk, at, mine, manner) {
  let left = at('what kind of remark');
  for (const [what, share] of Object.entries(manner.shares)) {
    left -= share;
    if (left < 0) return CAN[what](talk, at, mine, manner);
  }
  return null;
}

const isQuietNow = ({ clock, began, you, turn }, { quietAfter, leaves }) =>
  (quietAfter !== undefined && clock - began >= quietAfter) || (leaves !== undefined && turn - (you.joined ?? 0) >= leaves);

/**
 * A way to sit at a table out of a few plain numbers.
 * @param {object} manner `id`; `says` in one sentence; `answers` how many of 100 questions to it are answered, `speaks` after how
 *   many of 100 lines of others it says something, `alone` the same when only one other person is there and waits; `does` what it then does, as shares of `asksOn`, `asks`,
 *   `views`, `tells`, `hedges`; `long` how many of its stories do not stop after a sentence; `holds` what a doubt does to it ('stands', 'yields'); `brings` when it says what it came to
 *   say ('at once', 'late', 'never'); `leaves` after so many turns at the table; `quietAfter` so many seconds; `atMost` so many others does it
 *   talk with; `shares` and `words` for a stand-in: of 100 remarks how many are what, asked for or not, and how long they are
 * @returns {(talk: object, draw: Function, mine: string[]) => object|null}
 */
export function wayOf({ id, says, ...given }) {
  const manner = freeze({ answers: 0.95, speaks: 0, does: {}, ...given });
  const acts = Object.keys(manner.does).filter((what) => manner.does[what] > 0);
  const way = (talk, draw, mine = []) => {
    const at = draw.for(placeOf(talk), talk.visits[placeOf(talk)] ?? 0, talk.you.said);
    if (manner.leaves !== undefined && isQuietNow(talk, { leaves: manner.leaves })) return talk.yours?.move.act === 'close' ? { does: 'leaves' } : readAs(talk, BYE, talk.graph.heard.get('you:common/bye'));
    if (isQuietNow(talk, { quietAfter: manner.quietAfter }) || Object.keys(talk.minds).length > (manner.atMost ?? Infinity)) return null;
    const asked = talk.last?.who !== VISITOR && !!askedNow(talk);
    if (doubted(talk) && !manner.shares && (asked || manner.speaks > 0)) return at('answers a doubt') < Math.min(0.9, manner.answers) ? answersDoubt(talk, at, mine, manner) : null;
    const now = bringing(talk, manner.brings);
    if (now && (asked || at('brings it') < 0.8)) return now;
    // Whoever brings it at once does not talk about the weather first. They wait until it can be said.
    if (manner.brings === 'at once' && !talk.you.said && !asked && cameToSay(talk).length) return null;
    if (asked) return at('answers') < manner.answers ? (manner.shares && byShares(talk, at, mine, manner)) || answers(talk, at, mine, manner) : null;
    const waits = inPairs(talk) && !talk.last?.goesOn;
    if (talk.last?.who === VISITOR || at('speaks') >= (waits ? manner.alone ?? Math.min(1, 2.5 * manner.speaks) : manner.speaks)) return null;
    const special = manner.shares && byShares(talk, at, mine, manner);
    if (special) return special;
    const order = [...acts].sort((a, b) => waitOf(at, a, manner) - waitOf(at, b, manner));
    for (const what of order) { const move = CAN[what](talk, at, mine, manner); if (move) return move; }
    return null;
  };
  return freeze(Object.assign(way, { id, says, manner }));
}
/** The shortest wait does first what it can, and each act draws for itself (as in `race`). */
const waitOf = (at, what, { does }) => -Math.log(1 - at('what it does', what)) / does[what];

/** After so many of 100 lines somebody at the table speaks up unasked. With what they are asked it comes to a fair share for one of five [J]. */
const TALKS = 0.16;
export const STRATEGIES = freeze(Object.fromEntries([
  { id: 'only listens', says: 'Sits down and says nothing, not even when asked.', answers: 0 },
  { id: 'answers when asked', says: 'Speaks when somebody asks, and only then.' },
  { id: 'asks on', says: 'Takes up what was just said and asks on about it.', speaks: TALKS, does: { asksOn: 1 } },
  { id: 'asks something new', says: 'Asks about something that nobody has spoken of yet.', speaks: TALKS, does: { asks: 1 } },
  { id: 'tells of their own', says: 'Tells something of their own whenever there is room.', speaks: TALKS, does: { tells: 1 } },
  { id: 'a bit of everything', says: 'Asks on, says what they think, tells something now and then.', speaks: TALKS, does: { asksOn: 1, views: 1, tells: 1, asks: 0.5 } },
  { id: 'talks a lot', says: 'Takes nearly every chance to speak, and does not stop after a sentence.', speaks: 0.65, alone: 1, does: { tells: 3, views: 1, asks: 0.5 }, long: 0.8 },
  { id: 'holds an opinion', says: 'Says what they think, and stays with it when somebody doubts it.', speaks: TALKS, does: { views: 3, tells: 1 }, holds: 'stands' },
  { id: 'gives way', says: 'Says what they think, and takes it back at the first doubt.', speaks: TALKS, does: { views: 3, tells: 1 }, holds: 'yields' },
  { id: 'leaves early', says: 'Says a little, and goes after a dozen lines.', speaks: TALKS, does: { asksOn: 1, views: 1, tells: 1 }, leaves: 12 },
  { id: 'says it at once', says: 'Brings what they came to say with the first words.', speaks: TALKS, does: { asksOn: 1, tells: 1 }, brings: 'at once' },
  { id: 'says it late', says: 'Talks about other things first. Brings what they came to say after eight remarks, or when the end is near.', speaks: TALKS, does: { asksOn: 1, tells: 1 }, brings: 'late' },
  { id: 'never says it', says: 'Talks about other things, and goes home without having said it.', speaks: TALKS, does: { asksOn: 1, tells: 1 }, brings: 'never' },
].map((manner) => [manner.id, wayOf(manner)])));

/** A way by its name, or the way itself. */
export function strategyOf(one) {
  const way = typeof one === 'function' ? one : STRATEGIES[one];
  if (!way) throw new Error(`There is no way called "${one}". There are: ${Object.keys(STRATEGIES).join(', ')}.`);
  return way;
}
