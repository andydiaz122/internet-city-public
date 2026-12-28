// Puts everything that could be said on one evening into one graph: the webs of the evening, what
// each person knows about their own life, and the common web of greetings, thanks and questions.
//
// A point ties on to what came before by names:
//   "tape", "the-old-piano/tape"   a point that somebody made
//   "you:keep-it"                  something the visitor says that the web lists under `heard`
//   "@tell:work", "@silence"       what the visitor does, in general words
//   "@answer:do-you-play"          any answer to the question this point asked; "@evades:do-you-play" any other remark, "@silence:do-you-play" none
//   "@why:tape", "@more:tape"      the visitor asks on about this line (see askOn.js); "@view" they ask for an opinion
//
// A web does not name people, it names parts: `cast: { host: { life: 'ines' } }`. A room may give a part to somebody
// else, and "{host}" in a line becomes the name of whoever has it. So one subject can be talked about at any table.
import { ASKS_ON, BEHIND, layersOf } from './askOn.js';
import { calledIn } from './meant.js';

const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const OF_A_POINT = new RegExp(`^@(?:answer|evades|silence|${BEHIND.join('|')}):`);

/** The full name of a tie, as seen from the web it stands in. */
export function nameOf(tie, web) {
  if (OF_A_POINT.test(tie) && !tie.includes('/')) return tie.replace(':', `:${web}/`);
  if (tie.startsWith('@')) return tie;
  if (tie.startsWith('you:')) return tie.includes('/') ? tie : `you:${web}/${tie.slice(4)}`;
  return tie.includes('/') ? tie : `${web}/${tie}`;
}

/** Who has which part in a web: whoever usually has it, unless the room gives it to somebody else. */
export const partsOf = (web, cast) => ({ ...Object.fromEntries(Object.entries(web.cast ?? {}).map(([part, one]) => [part, one.life])), ...cast?.[web.id] });

/** Turns parts into people, in the fields of a point or an entry and in its sentences. Slots that name no part stay for later. */
function casting(web, cast, lives) {
  const parts = partsOf(web, cast);
  const names = Object.fromEntries(Object.entries(parts).map(([part, id]) => [part, lives.find((life) => life.id === id)?.name]));
  const person = (who) => parts[who] ?? who;
  const fill = (text) => text.replace(/\{([\w-]+)\}/g, (slot, part) => names[part] ?? slot);
  return { person, people: (value) => list(value).map(person), texts: (value) => mentioning(list(value).map(fill), lives) };
}
/** What people say of themselves, and what everybody may say, knows no parts. */
const asThemselves = (lives) => ({ person: (who) => who, people: list, texts: (value) => mentioning(list(value), lives) });

const TIES = ['re', 'own', 'after', 'not'];
const SAID = ['says', 'cold', 'again'];

function pointOf(raw, web, extra, cast) {
  const point = { ...raw, ...extra, web, id: `${web}/${extra.id ?? raw.id}`, base: `${web}/${raw.id}` };
  point.who = cast.person(point.who);
  if (point.to) point.to = cast.person(point.to);
  if (point.thinks) [point.thinks] = cast.texts(point.thinks);
  for (const key of SAID) if (key === 'says' || point[key]) point[key] = cast.texts(point[key]);
  for (const key of TIES) if (raw[key]) point[key] = list(raw[key]).map((tie) => nameOf(tie, web));
  if (raw.opens !== undefined && raw.opens !== true) point.opens = list(raw.opens).map((tie) => nameOf(tie, web));
  return Object.freeze(point);
}

/** "Leave them be, {@sunil}." can only be said while Sunil is there. */
const MENTION = /\{@([\w-]+)\}/g;
export function mentioning(texts, lives) {
  const names = Object.fromEntries(lives.map((life) => [life.id, life.name]));
  return texts.filter((text) => [...text.matchAll(MENTION)].every(([, id]) => names[id])).map((text) => text.replace(MENTION, (_, id) => names[id]));
}

/** The words a person has for a point that everybody may make: their own, or those meant for all. */
function wordsFor(life, says, lines) {
  if (typeof says === 'string') return list(life.lines?.[says] ?? lines?.[says]);
  if (Array.isArray(says)) return says;
  return list(says?.[life.id] ?? says?.['*']);
}

/**
 * What everybody may say, as one person says it. Their plain lines are one point. A line with something behind it,
 * {"says": "My brother hasn't called since March.", "asked": {"why": "…"}}, is a point of its own.
 */
function pointsOfOne(raw, web, life, lines, lives) {
  const id = `${raw.id}@${life.id}`, its = asThemselves(lives);
  const plain = its.texts(lines.filter((one) => typeof one === 'string'));
  const deep = lines.filter((one) => typeof one !== 'string').flatMap(({ asked, ...one }, i) => {
    const says = its.texts(one.says);
    const own = { id: `${id}-${i + 1}`, who: life.id };
    return says.length ? [pointOf(raw, web, { ...one, ...own, says }, its), ...layersOf({ to: raw.to, asks: raw.asks, ...own, asked }).map((layer) => pointOf(layer, web, {}, its))] : [];
  });
  return [...(plain.length ? [pointOf(raw, web, { id, who: life.id, says: plain }, its)] : []), ...deep];
}

function pointsOfWeb(web, lives, lines, cast) {
  const present = new Set(lives.map((life) => life.id));
  return web.points.flatMap((raw) => {
    if (raw.who !== '*') return present.has(cast.person(raw.who)) ? [raw, ...layersOf(raw)].map((one) => pointOf(one, web.id, {}, cast)) : [];
    return lives.flatMap((life) => pointsOfOne(raw, web.id, life, wordsFor(life, raw.says, lines), lives));
  });
}

const asEntry = (value) => (typeof value === 'string' || Array.isArray(value) ? { says: value } : value);
/** Everything a person can be asked about: their own life, and what they think of the others who are here. */
const knownBy = (life, lives) => [
  ...(life.knows ?? []),
  ...Object.entries(life.others ?? {}).filter(([who]) => lives.some(({ id }) => id === who)).map(([who, value]) => ({ ...asEntry(value), id: `about-${who}`, of: who })),
];
/** The question that anybody can be asked (`questions` in common.json) and that this entry answers, if it is one of those. */
const questionOf = (entry, common) => common?.questions?.find(({ id }) => id === (entry.of ? 'about-other' : entry.id));

/** What a person knows about their own life becomes points as well: the answer, the way they avoid it, and what others say about it. */
function pointsOfLife(life, lives, common) {
  const lines = common?.lines, its = asThemselves(lives);
  const about = (raw) => pointOf(raw, life.id, {}, its);
  return knownBy(life, lives).flatMap((entry) => {
    // "And you?" after a question about work asks for what they know about their own.
    const re = [`you:${life.id}/${entry.id}`, ...list(entry.on ?? questionOf(entry, common)?.on).map((on) => `@you-on:${on}`)];
    const answer = about({
      id: entry.id, who: life.id, act: 'answer', to: 'you', re, says: entry.says, again: entry.again, depth: entry.depth ?? 0,
      mood: entry.mood, thinks: entry.thinks, tells: entry.tells, notes: entry.notes, when: entry.trust ? { trust: [entry.trust, 4] } : undefined, answers: true,
    });
    const avoid = entry.trust ? [about({
      id: `${entry.id}-not`, who: life.id, act: 'dodge', to: 'you', re, says: entry.dodge ?? life.lines?.dodge ?? lines?.dodge ?? [],
      when: { trust: [0, entry.trust] }, often: true, thinks: entry.guards,
    })] : [];
    const others = Object.entries(entry.told ?? {}).filter(([who]) => who !== life.id && lives.some((one) => one.id === who))
      .map(([who, says]) => about({ id: `${entry.id}-by-${who}`, who, act: 'answer', to: 'you', re, says, second: true, answers: true }));
    const behind = layersOf({ id: entry.id, who: life.id, asked: entry.asked }).map(about);
    return [answer, ...behind, ...avoid, ...others];
  });
}

/**
 * Everybody may ask on when the visitor tells something: in their own words where they have any, else in those that everybody has. A subject that is
 * `private` (health, religion, politics) is taken kindly in one line, and nobody asks on.
 */
function pointsOfSubjects(common, lives) {
  return (common?.subjects ?? []).flatMap((subject) => lives.flatMap((life) => {
    const lines = list(subject.private ? life.lines?.kindly ?? common.lines?.kindly : life.touch?.[subject.id] ?? subject.asks);
    const how = subject.private ? { act: 'agree', ack: true, mood: 'soft' } : { act: 'ask', asks: true, on: subject.id };
    return pointsOfOne({
      id: `on-${subject.id}`, to: 'you', re: subject.private ? [`@tell:${subject.id}`, `@answer:${subject.id}`] : [`@tell:${subject.id}`], often: true, more: { kind: 0.5, warmth: 0.8 }, ...how,
    }, common.id, life, lines, lives);
  }));
}

/**
 * Every point under its full ties. One that everybody can make is a point for each of them, and a tie to it means whoever
 * makes it. `onward` are the names under which a point also answers to somebody who asks on: what its speaker would have
 * gone on to say, and what they could begin with after their own line.
 */
function tiedUp(all) {
  const points = new Map(all.map((point) => [point.id, point]));
  const everybody = new Map();
  for (const { id, base } of all) if (id !== base) everybody.set(base, [...(everybody.get(base) ?? []), id]);
  const spelled = (tie) => {
    const [, lead = '', id] = tie.match(/^(@[\w-]+:)?(.*)$/);
    return tie.startsWith('you:') || points.has(id) || !everybody.has(id) ? [tie] : everybody.get(id).map((one) => lead + one);
  };
  const ownLine = (point) => (tie) => points.get(tie)?.who === point.who;
  return all.map((point) => {
    const ties = Object.fromEntries(['re', 'own'].filter((key) => point[key]).map((key) => [key, point[key].flatMap(spelled)]));
    const onward = [...(ties.own ?? []), ...list(point.opens === true ? undefined : point.opens)].filter(ownLine(point)).map((tie) => `@more:${tie}`);
    return Object.freeze({ ...point, ...ties, ...(onward.length && point.to !== 'you' ? { onward } : {}) });
  });
}

/** Whether people put this question to somebody by name: "What's the matter, {hand}?" */
const isPutTo = (who, like, lives) => like.filter((text) => calledIn(text, { people: lives }).called === who).length * 2 >= like.length;

/** Whether the visitor speaks of themselves when they mean this: "I'd take him." */
const isOfOneself = ({ asks, like }) => !asks && list(like).filter((text) => /\b(?:i|i['’](?:m|d|ll|ve)|my|we)\b/i.test(text)).length * 3 >= list(like).length * 2;

const NONE = Object.freeze({});
/** A life with the short words that fit the people present. */
const heardHere = (life, lives) => Object.freeze({ ...life, reacts: Object.fromEntries(Object.entries(life.reacts ?? {}).map(([mood, texts]) => [mood, mentioning(texts, lives)])) });

/**
 * @param {object} o  `webs`, `lives`, `common` as their files say; `cast` who has which part: `{ 'the-old-piano': { host: 'ines' } }`;
 *   `said` more ways to say what somebody can mean, by the id of the web or life they belong to
 * @returns {{points: Map, ties: Map, openers: object[], agenda: Map, arms: object[], heard: Map, webs: string[], starts: Set, lives: object}}
 */
export function weave({ webs = [], lives, common, cast = {}, said = NONE }) {
  const castOf = new Map(webs.map((web) => [web.id, casting(web, cast, lives)]));
  const all = tiedUp([
    ...webs.flatMap((web) => pointsOfWeb(web, lives, common?.lines, castOf.get(web.id))),
    ...lives.flatMap((life) => pointsOfLife(life, lives, common)),
    ...(common ? pointsOfWeb(common, lives, common.lines, asThemselves(lives)) : []),
    ...pointsOfSubjects(common, lives),
  ].filter((point) => point.says.length));

  const points = new Map(all.map((point) => [point.id, point]));
  const ties = new Map();
  for (const point of all) for (const tie of [...(point.re ?? []), ...(point.own ?? []), ...(point.onward ?? [])]) {
    if (!ties.has(tie)) ties.set(tie, []);
    ties.get(tie).push(point);
  }

  const heard = new Map();
  const hear = (id, entry) => heard.set(`you:${id}`, Object.freeze({ ...entry, key: `you:${id}` }));
  // The name of whoever is spoken to is taken off what the visitor says, so it is taken off the examples as well.
  const bareOf = (text) => calledIn(text, { people: lives }).bare;
  for (const web of webs) {
    const { person, people, texts } = castOf.get(web.id);
    for (const entry of web.heard ?? []) hear(`${web.id}/${entry.id}`, {
      ...entry, web: web.id, like: texts(entry.like), ...(entry.about ? { about: person(entry.about) } : {}), ...(entry.asks && entry.about && isPutTo(person(entry.about), texts(entry.like), lives) ? { calls: true } : {}), ...(isOfOneself(entry) ? { mine: true } : {}),
      ...(entry.pleases ? { pleases: people(entry.pleases) } : {}), ...(entry.offends ? { offends: people(entry.offends) } : {}),
    });
  }
  for (const life of lives) for (const entry of knownBy(life, lives)) {
    const question = questionOf(entry, common);
    const like = [...list(entry.like), ...list(question?.like)].map((text) => text.replaceAll('{name}', lives.find(({ id }) => id === entry.of)?.name ?? '{name}'));
    const [on] = list(entry.on ?? question?.on);
    hear(`${life.id}/${entry.id}`, { id: entry.id, like, asks: true, about: life.id, ...(question ? { question: question.id } : {}), ...(entry.of ? { of: entry.of } : {}), ...(on ? { on } : {}) });
  }
  for (const entry of common?.heard ?? []) hear(`${common.id}/${entry.id}`, { ...entry, web: common.id });

  /** The ways to say one thing: those that its writer gave, and those collected for it (sim/content/said). */
  const waysToSay = (shelf, { id, like }) => [...list(like), ...(said?.[shelf]?.said[id] ?? [])];
  /**
   * Everything that can be meant, with all ways to say it, for the ear (ear.js): `you:the-old-piano/keep-it` something foreseen,
   * `?job` what anybody can be asked, `@why` asking on, `#work` the subject of something the visitor tells, `-` nothing that counts here.
   */
  const meanings = () => [
    ...webs.flatMap((web) => (web.heard ?? []).map((entry) => ({ key: `you:${web.id}/${entry.id}`, web: web.id, asks: !!entry.asks, like: castOf.get(web.id).texts(waysToSay(web.id, entry)).map(bareOf) }))),
    ...(common?.heard ?? []).map((entry) => ({ key: `you:${common.id}/${entry.id}`, asks: !!entry.asks, like: waysToSay(common.id, entry) })),
    ...lives.flatMap((life) => (life.knows ?? []).filter((entry) => !questionOf(entry, common)).map((entry) => ({ key: `you:${life.id}/${entry.id}`, asks: true, like: waysToSay(life.id, entry) }))),
    ...(common?.questions ?? []).map((question) => ({ key: `?${question.id}`, asks: true, like: [...waysToSay('people', question), ...lives.flatMap((life) => (life.knows ?? []).filter(({ id }) => id === question.id).flatMap((entry) => waysToSay(life.id, entry)))] })),
    ...ASKS_ON.map((kind) => ({ key: `@${kind}`, asks: kind !== 'wow', like: waysToSay('asking-on', { id: kind }) })),
    ...(common?.subjects ?? []).map((subject) => ({ key: `#${subject.id}`, asks: false, like: waysToSay('subjects', subject) })),
    { key: '-', asks: false, like: [...webs, ...lives, ...(common ? [common] : [])].flatMap(({ id }) => said?.[id]?.nothing ?? []) },
  ].filter(({ like }) => like.length);

  // Questions that somebody goes through in order. Points with the same number are different ways to fill the same place.
  const agenda = new Map();
  for (const point of all) if (point.agenda !== undefined) agenda.set(point.agenda, [...(agenda.get(point.agenda) ?? []), point]);

  /** What is at stake, or what somebody wishes, stands in the web that is about it. */
  const heldBy = (key) => {
    const web = webs.find((one) => one[key]);
    return web ? Object.freeze({ ...web[key], who: castOf.get(web.id).person(web[key].who) }) : null;
  };
  return Object.freeze({
    points, ties, heard, agenda,
    openers: Object.freeze(all.filter((point) => point.opens || point.first || point.agenda !== undefined || point.closes)),
    arms: Object.freeze(all.filter((point) => point.arm)),
    webs: Object.freeze(webs.map((web) => web.id)),
    /** The subjects that somebody has to begin (`first`). Until then their other lines would come out of nowhere. */
    starts: new Set(webs.filter((web) => all.some((point) => point.first && point.web === web.id)).map((web) => web.id)),
    matter: heldBy('matter'), wish: heldBy('wish'),
    subjects: Object.freeze([...(common?.subjects ?? [])]),
    meanings,
    /** What the meanings come from: the same files with the same people in the same parts have the same meanings. */
    madeOf: Object.freeze([said, common, ...webs, ...lives.map((life) => life.knows), JSON.stringify([...castOf].map(([id, { people }]) => [id, people(Object.keys(webs.find((web) => web.id === id).cast ?? {}))]))]),
    private: new Set((common?.subjects ?? []).filter((subject) => subject.private).map((subject) => subject.id)),
    lives: Object.freeze(Object.fromEntries(lives.map((life) => [life.id, heardHere(life, lives)]))),
    names: new Set([...lives.map((life) => life.name), ...webs.flatMap((web) => web.names ?? [])]),
    // What a table calls the thing it talks about, so that a visitor may call it "it".
    it: Object.freeze(Object.fromEntries(webs.filter((web) => web.it).map((web) => [web.id, Object.freeze(list(web.it))]))),
    /** What everybody here knows about the subjects of the evening, and what is still open and nobody may settle. */
    known: Object.freeze(webs.flatMap((web) => castOf.get(web.id).texts(web.known))),
    undecided: Object.freeze(webs.flatMap((web) => castOf.get(web.id).texts(web.undecided))),
  });
}
