// Checks written lives, webs and rooms before anybody walks into them. Every finding says where, what is wrong and
// what to do about it, in words that a person or an assistant can act on. `wrong` keeps a file out; `weak` does not.
import { ACTS, DEEDS, MARKS } from './moves.js';
import { ASKS_ON, BEHIND, layersOf } from './askOn.js';
import { RUNGS, showsOf } from './mind.js';
import { GUESSES } from './guess.js';
import { onceOut, wordIn } from './kept.js';
import { PURPOSES, SETS, SLOT_NAMES, givenIn, lifeOf, partsIn, varied } from './room.js';
import { open, next } from './talk.js';
import { weave } from './weave.js';

const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NAME = /^\p{L}[\p{L}'’ .-]{0,39}$/u;
export const words = (text) => text.split(/\s+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).length;

export const FIELDS = {
  web: ['format', 'id', 'title', 'language', 'invented', 'cast', 'before', 'known', 'undecided', 'names', 'it', 'heard', 'points', 'matter', 'wish', 'secrets', 'notes'],
  heard: ['id', 'act', 'asks', 'means', 'like', 'on', 'about', 'pleases', 'offends', 'reason', 'wants', 'back', 'notes', 'must', 'alone'],
  point: ['id', 'who', 'to', 'act', 'asks', 'on', 'says', 'cold', 'again', 'repeats', 're', 'own', 'opens', 'first', 'closes', 'agenda', 'after', 'not', 'late', 'when', 'chance', 'often', 'second', 'lastSpeaker', 'now', 'holds',
    'confirms', 'asksBack', 'ack', 'answers', 'idle', 'arm', 'pull', 'more', 'minded', 'mood', 'depth', 'thinks', 'tells', 'notes', 'does', 'yes', 'no', 'listensFor', 'expects', 'final', 'denies', 'ends', 'asked', 'renews'],
  knows: ['id', 'like', 'says', 'again', 'on', 'asked', 'trust', 'dodge', 'guards', 'secret', 'told', 'depth', 'mood', 'thinks', 'tells', 'notes'],
  life: ['format', 'id', 'name', 'invented', 'adult', 'age', 'they', 'is', 'actor', 'look', 'voice', 'temper', 'reacts', 'back', 'resume', 'lines', 'touch', 'knows', 'others', 'notes'],
  actor: ['talks', 'known', 'avoids', 'sounds', 'kept'],
  kept: ['note', 'is', 'words'],
  manner: ['format', 'id', 'title', 'language', 'actor', 'temper', 'reacts', 'back', 'resume', 'lines', 'touch', 'notes'],
  room: ['format', 'id', 'title', 'language', 'invented', 'about', 'called', 'purpose', 'for', 'does', 'not', 'you', 'place', 'people', 'cast', 'parts', 'no', 'tense', 'patience', 'lingers', 'warmth', 'trust', 'temper', 'given', 'matter', 'wish', 'moments', 'toSay', 'toKnow', 'guess', 'asks', 'vary', 'after', 'notes'],
  person: ['id', 'life', 'manner', 'name', 'age', 'they', 'is', 'actor', 'look', 'voice', 'temper', 'reacts', 'back', 'resume', 'lines', 'touch', 'knows', 'others'],
  you: ['seat', 'seated', 'role', 'task'],
  place: ['set', 'about', 'hour', 'noise', 'listeners', 'clock'],
  part: ['webs', 'begins', 'seconds', 'people', 'cut'],
  cut: ['text', 'hour'],
  line: ['says', 'asked', 'thinks', 'depth', 'mood', 'when', 'notes'],
  said: ['heard', 'is'],
  needed: ['who', 'is', 'heard', 'asked'],
  question: ['id', 'ask', 'choices', 'card'],
  choice: ['id', 'says', 'set'],
  variation: ['id', 'title', 'unwanted', 'evening', 'set'],
  guess: ['count', 'ask', 'only'],
  next: ['room', 'says'],
  moment: ['id', 'times', 'plain', 'after'],
  remark: ['act', 'words', 'asked', 'without', 'marks'],
  sayings: ['format', 'id', 'language', 'invented', 'said', 'nothing', 'notes'],
};
const NEEDED = ['greet', 'name', 'seat', 'joined', 'unknown', 'takes-it', 'curious', 'lost', 'helps', 'draws-in', 'bye', 'doubts', 'neutral', 'nods-to-it', 'dodge', 'short', 'hears-you', 'forgiven', 'felt', 'machine', 'thats-all', 'truly', 'meant', 'why-i-ask', 'me-too', 'no-view', 'round', 'cheers', 'drink', 'lets-be', 'not-asked', 'maybe', 'no-because', 'teases', 'jokes', 'praises-you', 'said-no', 'ends-it', 'kindly', 'idle', 'calls-it'];
const MOODS = ['joke', 'news', 'soft', 'dry', 'story', 'object', 'any', 'none'];
const FEELS = ['warmth', 'trust', 'strain', 'interest', 'wish'];
/** What a condition can ask for: a number between two others, or one of a few names. `you` is about the visitor's last remark. */
const CONDITIONS = {
  when: { ranges: [...FEELS, 'turn', 'seconds', 'together', 'quiet', 'said', 'pushed', 'noise', 'others'], lists: ['rung', 'notes', 'without', 'before'], others: ['tired', 'you'] },
  you: { ranges: ['words', 'depth', 'tone'], lists: ['act', 'has', 'lacks', 'without', 'on', 'off'], others: ['links'] },
};
/** What a question can want to hear: a part of an answer, or the very words that somebody said. */
const LISTENS_FOR = [...MARKS, 'words'];
const TRAITS = ['kind', 'lead', 'talk', 'open', 'touchy', 'uptake', 'anchor', 'patience'];

/** What nobody at a table says, and what gives a program away. */
const MACHINE = /\b(?:as an ai|language model|how can i (?:help|assist)|i understand (?:how you feel|your (?:concern|frustration))|that must (?:be|have been) (?:so |very )?(?:hard|difficult|tough)|great question|absolutely!|i hear you|valid(?:ate)? your|safe space|it's important to|let's unpack|i'm here for you)\b/i;
const MARKUP = /<[a-z/!]|https?:|www\.|\p{Extended_Pictographic}|[*_#]{2}/iu;
const LEANS = /^(?:it|he|she|they|that|this|those|these|and|but|so|or|because|then|which|with|for|on|at|in|until|after|before)\b/i;

/** Collects findings about one file. */
function notebook(file, { lives } = {}) {
  const found = [];
  const add = (level) => (at, says, todo) => found.push(Object.freeze({ level, file, at, says, do: todo }));
  return { found, wrong: add('wrong'), weak: add('weak'), people: lives ? new Set(Object.keys(lives)) : null };
}

function fields(book, at, object, known) {
  for (const key of Object.keys(object)) if (!FIELDS[known].includes(key)) book.wrong(at, `There is no field "${key}" here.`, `Leave it out, or use one of: ${FIELDS[known].join(', ')}.`);
}

function sentence(book, at, text, { most = 40, slots = [] } = {}) {
  if (typeof text !== 'string' || !text.trim()) return book.wrong(at, 'This line is empty.', 'Write it or take it out.');
  const count = words(text);
  if (count > most) book.wrong(at, `${count} words in one breath: "${text.slice(0, 60)}…"`, `Say it in at most ${most} words, or split it into two points with "own".`);
  else if (count > 25) book.weak(at, `${count} words is a speech at a table.`, 'Up to 25 words sounds like talk.');
  if (MACHINE.test(text)) book.wrong(at, `Nobody at a table says "${text.match(MACHINE)[0]}".`, 'Say what this person would say, with something only they would mention.');
  if (MARKUP.test(text)) book.wrong(at, 'Markup, links and little pictures do not belong in speech.', 'Write only what is said aloud.');
  const isThere = (name) => (name.startsWith('@') ? !book.people || book.people.has(name.slice(1)) : slots.includes(name));
  for (const [, name] of text.matchAll(/\{([^}]*)\}/g)) if (!isThere(name)) book.wrong(at, `{${name}} stands for nobody.`, `Use a part of this web or one of: ${['x', 'you', 'again', ...SLOT_NAMES].join(', ')}.`);
  return undefined;
}

const once = (book, at, items) => {
  const seen = new Set();
  for (const { id } of items) {
    if (!KEBAB.test(id ?? '')) book.wrong(`${at} ${id ?? '(no id)'}`, 'An id is made of small letters, digits and hyphens.', 'Rename it.');
    if (seen.has(id)) book.wrong(`${at} ${id}`, 'This id exists twice.', 'Rename one of them.');
    seen.add(id);
  }
  return seen;
};

/** What a tie may point at besides a point or something heard: what the visitor does, in general words. */
function general(tie, { points, subjects }) {
  const [, name, rest] = tie.match(/^@([\w-]+)(?::(.+))?$/) ?? [];
  if (!name) return false;
  if (name === 'answer' || name === 'evades') return !rest ? name === 'evades' : rest.includes('/') || points.has(rest) || subjects.has(rest);
  if (name === 'silence' && rest) return rest.includes('/') || points.has(rest);
  if (rest && BEHIND.includes(name)) return rest.includes('/') || points.has(rest);
  if (['deep', 'any', 'unheard', 'unsure', 'pushes', 'view', 'no-view', 'you', 'why-ask', 'asked-on', 'really', 'mean'].includes(name)) return !rest;
  return ACTS.includes(name) ? !rest || subjects.has(rest) : DEEDS.includes(name) && !rest;
}

function checkHeard(book, web, parts) {
  for (const entry of web.heard ?? []) {
    const at = `heard ${entry.id}`;
    fields(book, at, entry, 'heard');
    if (entry.act && !ACTS.includes(entry.act)) book.wrong(at, `"${entry.act}" is no act.`, `Use one of: ${ACTS.join(', ')}.`);
    if (!entry.means) book.weak(at, 'It does not say what it means.', 'Add "means": a few plain words in the third person.');
    if (list(entry.like).length < 3) book.wrong(at, 'Too few examples of how somebody would say it.', 'Give three to six short sentences that differ in their words.');
    for (const who of [...list(entry.about), ...list(entry.pleases), ...list(entry.offends)]) if (!parts.has(who)) book.wrong(at, `"${who}" has no part in this web.`, `Use one of: ${[...parts].join(', ')}.`);
    if (!(web.points ?? []).some((point) => [...list(point.re), ...list(point.own)].includes(`you:${entry.id}`))) book.wrong(at, 'Somebody can say this and nobody answers it.', `Write at least one point with "re": ["you:${entry.id}"], better two by different people.`);
    if (entry.reason && !(web.matter?.reasons && entry.reason in web.matter.reasons)) book.wrong(at, `The reason "${entry.reason}" is not listed under matter.reasons.`, 'List it there with its strength.');
  }
}

/** A condition with a slip of the pen in it never holds, and the line is never said. */
function checkWhen(book, at, when, kind = 'when') {
  if (when === undefined) return;
  const { ranges, lists, others } = CONDITIONS[kind];
  for (const [key, value] of Object.entries(when)) {
    if (ranges.includes(key)) {
      if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite) || value[0] > value[1]) book.wrong(at, `The condition "${key}" is a range.`, `Write "${key}": [from, to].`);
    } else if (lists.includes(key)) {
      if (!Array.isArray(value) || !value.length || !value.every((one) => typeof one === 'string')) book.wrong(at, `The condition "${key}" is a list of names.`, `Write "${key}": ["…"].`);
    } else if (!others.includes(key)) book.wrong(at, `There is no condition "${key}".`, `Use one of: ${[...ranges, ...lists, ...others].join(', ')}.`);
  }
  if (when.you) checkWhen(book, at, when.you, 'you');
}

/** Notes that somebody asks for and nobody sets: the line would never come. */
function checkNotes(book, points, { webs = {}, lives = {}, rooms = {} }) {
  const set = new Set([
    ...Object.values(webs).flatMap((web) => [...(web.points ?? []).flatMap((point) => withLayers(point)), ...(web.heard ?? [])]).flatMap(({ notes }) => list(notes)),
    ...points.flatMap(({ notes }) => list(notes)),
    ...Object.values(lives).flatMap((life) => [...(life.knows ?? []), ...Object.values(life.others ?? {}).flatMap(list)]).flatMap((entry) => list(entry?.notes)),
    ...Object.values(rooms).flatMap((room) => Object.keys(room.given ?? {})),
  ]);
  for (const { id, when } of points) for (const note of [...list(when?.notes), ...list(when?.without), ...list(when?.before)]) if (!set.has(note)) book.weak(`point ${id}`, `It waits for the note "${note}", which nobody sets.`, 'Correct the name, or let the line that tells it set the note ("notes").');
}

/** What stands behind a line for whoever asks on. False when it is not written so that anybody could say it. */
function checkAsked(book, at, one) {
  if (one.asked === undefined) return true;
  const todo = `Write "asked": {"more": ["what comes next", "and what comes after that"], "why": "…"}. Possible: ${BEHIND.join(', ')}.`;
  if (one.who === '*') return void book.wrong(at, 'Everybody can say this, so nobody has more behind it than the others.', 'Put "asked" on something that one person says.');
  if (typeof one.asked !== 'object' || Array.isArray(one.asked)) return void book.wrong(at, '"asked" is a list of kinds of asking on.', todo);
  const unknown = Object.keys(one.asked).filter((kind) => !BEHIND.includes(kind));
  if (unknown.length) return void book.wrong(at, `Nobody can ask "${unknown.join('", "')}".`, todo);
  if (list(one.asked.more).length > 5) book.weak(at, 'More than five layers below one line.', 'Nobody asks that often. Give the best of them to other lines.');
  return true;
}
const withLayers = (one) => [one, ...layersOf(one)];

function checkPoint(book, point, context) {
  const { parts, points, heard, subjects, web } = context;
  const at = `point ${point.id}`;
  fields(book, at, point, 'point');
  if (point.who !== '*' && !parts.has(point.who)) book.wrong(at, `"${point.who}" has no part in this web.`, `Use one of: ${[...parts].join(', ')}, or "*" for everybody.`);
  if (point.to && !['you', 'all'].includes(point.to) && !parts.has(point.to)) book.wrong(at, `It speaks to "${point.to}", who is not here.`, 'Use a part, "you" or "all".');
  if (point.act && !ACTS.includes(point.act)) book.wrong(at, `"${point.act}" is no act.`, `Use one of: ${ACTS.join(', ')}.`);
  if (point.mood && !MOODS.includes(point.mood)) book.wrong(at, `"${point.mood}" is no mood.`, `Use one of: ${MOODS.join(', ')}.`);
  const slots = ['x', 'you', 'again', 'back', ...parts, ...SLOT_NAMES];
  if (typeof point.says !== 'string' && !list(point.says).length) book.wrong(at, 'It has no words.', 'Write one to three lines in "says".');
  if (Array.isArray(point.says)) for (const text of [...point.says, ...list(point.cold), ...list(point.again)]) sentence(book, at, text, { slots });
  for (const key of ['re', 'own', 'after', 'not', ...(point.opens === true ? [] : ['opens'])]) for (const tie of list(point[key])) {
    const known = tie.startsWith('@') ? general(tie, { points, subjects }) : tie.startsWith('you:') ? tie.includes('/') || heard.has(tie.slice(4)) : tie.includes('/') || points.has(tie);
    if (!known) book.wrong(at, `"${key}" ties it to "${tie}", which does not exist.`, 'Correct the name, or write what it should answer.');
  }
  const reached = point.first || point.opens || point.closes || point.agenda !== undefined || point.re || point.own;
  if (!reached) book.wrong(at, 'Nothing leads here, so nobody will ever say it.', 'Give it "re", "own", "opens" or "first".');
  if (point.asks && point.to !== 'you' && !point.ends && !web.points.some((other) => list(other.re).includes(point.id))) book.wrong(at, 'A question at the table that nobody answers.', `Write a point with "re": ["${point.id}"].`);
  if (point.asks && point.to === 'you' && !web.points.some((other) => [...list(other.re), ...list(other.own)].some((tie) => tie === `@answer:${point.id}`)) && !point.yes) book.weak(at, 'Whatever the visitor answers, nothing follows from it.', `Write one or two points with "re": ["@answer:${point.id}"].`);
  if ((point.opens || point.first) && !point.cold && list(point.says).some((text) => LEANS.test(text))) book.weak(at, `It can begin out of nothing, but "${list(point.says).find((text) => LEANS.test(text))}" leans on something said before.`, 'Add "cold": the same said so that it stands on its own.');
  for (const id of [point.yes, point.no]) if (id && !id.includes('/') && !heard.has(id)) book.wrong(at, `A yes or no here should mean "${id}", which nobody can hear.`, 'Add it under "heard".');
  checkWhen(book, at, point.when);
  for (const part of list(point.listensFor)) if (!LISTENS_FOR.includes(part)) book.wrong(at, `Nobody can listen for "${part}".`, `Use: ${LISTENS_FOR.join(', ')}.`);
  if (point.holds && !web.points.some((other) => [...list(other.re), ...list(other.own)].includes(point.id))) book.wrong(at, 'It holds the table, and nobody has an answer to it.', `Write a point with "re": ["${point.id}"], or take "holds" out.`);
  if (point.now && !list(point.re).some((tie) => !tie.startsWith('@') && !tie.startsWith('you:'))) book.weak(at, '"now" is for a retort to a line of somebody else, and there is none.', 'Take it out.');
  if (point.when?.rung && list(point.when.rung).some((rung) => !RUNGS.includes(rung))) book.wrong(at, 'A decision has four rungs.', `Use: ${RUNGS.join(', ')}.`);
  if (point.more) for (const key of Object.keys(point.more)) if (!FEELS.includes(key) && !TRAITS.includes(key)) book.wrong(at, `Nobody has a feeling called "${key}".`, `Use: ${FEELS.join(', ')}, or a trait of the temper.`);
  if (point.final && !point.denies) book.wrong(at, 'A last word that does not say what it refuses.', 'Add "denies", and "wants" with the same word to what the visitor can ask for.');
}

/** What somebody keeps to themselves may only come out in lines that ask for trust. */
function checkSecrets(book, web, points) {
  const above = (tie) => points.find((other) => other.id === tie.replace(/^@[\w-]+:/, ''));
  const guarded = (point, seen = new Set()) => !!point && !seen.has(point.id) && (!!point.when?.trust || point.when?.notes !== undefined
    || (list(point.re).length > 0 && [...list(point.re), ...list(point.own)].every((tie) => guarded(above(tie), new Set([...seen, point.id])))));
  for (const secret of web.secrets ?? []) for (const point of points) {
    const told = list(point.says).concat(list(point.cold)).find((text) => secret.words.some((part) => text.toLowerCase().includes(part.toLowerCase())));
    if (told && !guarded(point)) book.wrong(`point ${point.id}`, `It gives away the secret "${secret.id}": "${told}"`, 'Let it depend on trust ("when": {"trust": [3, 4]}), or say less.');
  }
}

/** What somebody in this circle keeps back stands in no line that can come up before it has been told. A thought is read afterwards, so it counts as well. */
function checkKept(book, points, lives, at = ({ id }) => `point ${id}`) {
  for (const { name, actor } of lives) for (const { note, is, words: kept } of list(actor?.kept)) {
    const free = onceOut(note, points);
    for (const point of points) {
      const now = [...(typeof point.says === 'string' && point.who === '*' ? [] : list(point.says)), ...list(point.cold), ...list(point.again), ...list(point.thinks)];
      const text = [...(free.has(point.id) ? [] : now), ...list(point.dodge), ...list(point.guards)].find((one) => wordIn(one, kept));
      if (text) book.wrong(at(point), `"${text}" gives away what ${name} keeps back: ${is}`, `Say it without "${wordIn(text, kept)}". Only the line that tells it may ("notes": "${note}"), and lines that need it to be out ("when": {"notes": ["${note}"]}).`);
    }
  }
}

/** Whoever decides answers on every rung, to what is asked for and to every reason, and knows something to say when asked again. */
function checkDecision(book, web) {
  const { matter, wish, heard = [], points = [] } = web;
  for (const { id, denies } of points) if (denies && !heard.some((entry) => entry.wants === denies)) book.wrong(`point ${id}`, `It refuses "${denies}", which nobody can ask for.`, `Give what is asked for "wants": "${denies}".`);
  if (wish && !(wish.base > 0 && wish.base < 1)) book.wrong('wish', 'The first inclination is a share between 0 and 1.', 'Set "base": 0.43 is what strangers of one age say after a first evening.');
  if (wish && !points.some((point) => point.when?.wish)) book.wrong('wish', 'Nobody ever finds out.', 'Let the answers depend on it: "when": {"wish": [0, 9]} for yes, [-9, 0] for no.');
  if (!matter) return;
  const answers = (id, rung) => points.filter((point) => point.who === matter.who && list(point.re).includes(`you:${id}`) && (!rung || !point.when?.rung || list(point.when.rung).includes(rung)));
  const decided = heard.filter((entry) => entry.wants && answers(entry.id).some((point) => point.when?.rung));
  if (!decided.length) book.wrong('matter', 'Something is to be decided, and nobody can ask for it.', 'Add something heard with "wants", and answers to it with "when": {"rung": [...]}.');
  for (const entry of [...decided, ...heard.filter((one) => one.reason)]) for (const rung of RUNGS) {
    const now = answers(entry.id, rung);
    if (!now.length) book.wrong(`heard ${entry.id}`, `On the rung "${rung}" nobody has an answer to this.`, 'Write one, or let one that exists cover this rung as well.');
    else if (entry.wants && now.length < 2 && !now[0].again && !now[0].often) book.weak(`heard ${entry.id}`, `On the rung "${rung}" there is one answer, and people ask twice.`, 'Add "again": the same in fewer words, a little shorter of patience.');
  }
}

/** Somebody who has a wish has a yes and a no for whoever asks. What follows a goodbye must not be lost when the visitor says something first. */
function checkEnd(book, { wish, heard = [], points = [] }) {
  const last = points.filter((point) => point.closes);
  for (const point of points) for (const { id } of last) if (list(point.own).includes(id) && !(Array.isArray(point.opens) && point.opens.includes(id))) {
    book.weak(`point ${point.id}`, `It is lost when the visitor says something after "${id}".`, `Add "opens": ["${id}"] beside "own".`);
  }
  if (points.some((point) => point.agenda !== undefined) && !last.length) book.weak('web', 'The list ends, and nobody says so.', 'Write a line with "closes": true, and with "ends": true when nothing comes after it.');
  if (wish) for (const { id } of heard) {
    const answers = points.filter((point) => point.who === wish.who && showsOf(point.when?.wish) && list(point.re).includes(`you:${id}`));
    for (const [side, name, range] of [[1, 'yes', '[0, 9]'], [-1, 'no', '[-9, 0]']]) {
      const now = answers.filter((point) => showsOf(point.when.wish) === side);
      if (answers.length && !now.length) book.wrong(`heard ${id}`, `Whoever asks this and gets a ${name} gets no answer.`, `Write one with "when": {"wish": ${range}}.`);
      else if (now.length && now.length < 2 && !now[0].again && !now[0].often) book.weak(`heard ${id}`, `There is one ${name}, and people ask twice.`, 'Add "again": the same in fewer words.');
    }
  }
}

/** Of a hundred lines, so many should have something behind them. */
const BEHIND_OF_100 = 30;
/** What a good listener finds here: more behind the lines, and an opinion from everybody who is asked for one. */
function checkDepth(book, web, parts) {
  const deep = web.points.filter((point) => point.asked).length;
  const wanted = Math.round((BEHIND_OF_100 * web.points.length) / 100);
  if (deep < wanted) book.weak('web', `Behind ${deep} of ${web.points.length} lines there is something for whoever asks on.`, `"Why?", "And then?" and "Really?" are what good listeners say. Give at least ${wanted} lines an "asked".`);
  const silent = [...parts].filter((part) => !web.points.some((point) => point.who === part && list(point.re).includes('@view')));
  if (silent.length) book.weak('web', `No opinion of their own for whoever asks "What do you think?": ${silent.join(', ')}.`, 'Write each of them a point with "re": ["@view"].');
}

export function checkWeb(web, library) {
  const book = notebook(web.id, library);
  fields(book, 'web', web, 'web');
  if (web.format !== 'web/1') book.wrong('web', 'The format is "web/1".', 'Write it at the top.');
  if (web.invented !== true) book.wrong('web', 'Everybody in it must be invented, and the file must say so.', 'Set "invented": true, and make sure that it is.');
  const parts = new Set(Object.keys(web.cast ?? {}));
  for (const name of list(web.it)) if (words(name) > 3 || /^(?:the|a|an|this|that)\b/i.test(name)) book.wrong('it', `"${name}" is no plain name of a thing.`, 'One to three words without "the": "piano", "old piano".');
  for (const [part, one] of Object.entries(web.cast ?? {})) if (!library.lives[one.life]) book.wrong(`cast ${part}`, `Nobody is called "${one.life}".`, `Lives that exist: ${Object.keys(library.lives).join(', ')}.`);
  once(book, 'point', web.points ?? []);
  const all = (web.points ?? []).flatMap((point) => (checkAsked(book, `point ${point.id}`, point) ? withLayers(point) : [point]));
  const points = new Set(all.map(({ id }) => id));
  const heard = once(book, 'heard', web.heard ?? []);
  const subjects = new Set((library.common?.subjects ?? []).map(({ id }) => id));
  checkHeard(book, web, parts);
  for (const point of all) checkPoint(book, point, { parts, points, heard, subjects, web });
  checkNotes(book, all, library);
  checkSecrets(book, web, all);
  checkKept(book, all, Object.values(web.cast ?? {}).map(({ life }) => library.lives[life]).filter(Boolean));
  checkDecision(book, web);
  checkEnd(book, { ...web, points: all });
  if (web.wish && !parts.has(web.wish.who)) book.wrong('wish', `"${web.wish.who}" wishes something, but has no part here.`, 'Use a part of the cast.');
  if (web.matter && !parts.has(web.matter.who)) book.wrong('matter', `"${web.matter.who}" decides, but has no part here.`, 'Use a part of the cast.');
  for (const reason of Object.keys(web.matter?.reasons ?? {})) if (!web.heard.some((entry) => entry.reason === reason)) book.wrong('matter', `Nobody can bring the reason "${reason}".`, 'Add something heard with this "reason", or take it out.');
  const texts = all.flatMap((point) => (typeof point.says === 'string' && point.who === '*' ? [] : list(point.says)).map((text) => [text, point.id]));
  for (const [text, id] of texts) if (texts.find(([other]) => other === text)[1] !== id) book.weak(`point ${id}`, `"${text}" stands in another point as well.`, 'Nobody says a sentence twice; the second one will be missing.');
  const waiting = web.points.filter((point) => list(point.re).length && list(point.re).every((tie) => tie.startsWith('you:') || tie.startsWith('@')) && !point.opens && !point.own).length;
  if (web.points.length > 20 && Object.keys(web.cast).length > 1 && waiting / web.points.length > 0.6) book.weak('web', `${waiting} of ${web.points.length} points wait for the visitor.`, 'Let the people talk with each other: at least four of ten points should need nobody else.');
  const isBegun = web.points.some((point) => point.first || point.agenda !== undefined);
  // What is said when somebody sits down, or goes, is begun by the visitor. Nobody can ask on about it.
  if (!isBegun && !web.points.some((point) => list(point.re).some((tie) => DEEDS.includes(tie.slice(1))))) book.wrong('web', 'Nobody begins.', 'Mark two or three points with "first": true.');
  if (web.points.length > 20 && isBegun) checkDepth(book, web, parts);
  for (const key of ['known', 'undecided']) for (const text of list(web[key])) if (typeof text !== 'string' || words(text) > ACTOR.known) book.wrong(key, `"${String(text).slice(0, 50)}…" is longer than ${ACTOR.known} words, or no text.`, 'One plain sentence for one fact.');
  if (web.points.length > 20 && isBegun && !list(web.known).length) book.weak('known', 'It does not say what everybody at the table knows about this.', 'Three to six plain facts, none of them a secret.');
  if (web.points.length > 20 && heard.size && library.said && !library.said[web.id]) book.weak('heard', 'What a remark means is told by a few examples only.', `Collect more ways to say it in said/${web.id}.json.`);
  return book.found;
}

function checkTemper(book, at, temper) {
  for (const [key, value] of Object.entries(temper ?? {})) {
    if (!TRAITS.includes(key)) book.wrong(`${at} ${key}`, 'No trait has this name.', `Use: ${TRAITS.join(', ')}.`);
    else if (!Number.isFinite(value) || Math.abs(value) > 2.5) book.wrong(`${at} ${key}`, 'A trait is a number between -2.5 and 2.5.', 'Most people are between -1 and 1.');
  }
}

/** A line of somebody: a text, or a text with something behind it for whoever asks on. */
function checkLine(book, at, line, slots) {
  if (typeof line === 'string') return sentence(book, at, line, { slots });
  if (NEVER_DEEP.some((key) => at === `lines ${key}`)) return book.wrong(at, 'After this line nobody asks on: whoever says it is leaving.', 'Write it as a plain text.');
  fields(book, at, line, 'line');
  checkWhen(book, at, line.when);
  for (const text of list(line.says)) sentence(book, at, text, { slots });
  if (!list(line.says).length) book.wrong(at, 'It has no words.', 'Write {"says": "…", "asked": {"more": ["…"]}}.');
  if (checkAsked(book, at, line)) checkLayers(book, at, layersOf({ ...line, id: 'line' }), slots);
  return undefined;
}
const NEVER_DEEP = ['going', 'bye'];
function checkLayers(book, at, layers, slots) {
  for (const layer of layers) {
    const where = `${at}, ${layer.id.split('.').slice(1).join(' ')}`;
    fields(book, where, layer, 'point');
    checkWhen(book, where, layer.when);
    for (const text of list(layer.says)) sentence(book, where, text, { slots });
    if (!list(layer.says).length) book.wrong(where, 'It has no words.', 'Write it or take it out.');
  }
}

/** So many ways to say one thing, and so many remarks that mean nothing here. With fewer, too much is left to luck. */
const WAYS = 20;
const NOTHING = 40;
const bareWords = (text) => (text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).join(' ');

/** What somebody can mean under the name of a file of wordings: a web, a life, what everybody can say, asking on, a subject, or what anybody can be asked. */
function meaningsUnder(id, { webs = {}, lives = {}, common = {} }) {
  if (id === 'asking-on') return ASKS_ON;
  if (id === 'subjects') return (common.subjects ?? []).map((one) => one.id);
  if (id === 'people') return (common.questions ?? []).map((one) => one.id);
  return (id === common.id ? common.heard : webs[id]?.heard ?? lives[id]?.knows)?.map((one) => one.id) ?? null;
}

/** More ways to say what somebody can mean. A sentence that stands under two meanings teaches neither. */
export function checkSaid(file, library) {
  const book = notebook(`said/${file.id}`);
  fields(book, 'file', file, 'sayings');
  if (file.format !== 'said/1') book.wrong('file', 'The format is "said/1".', 'Write it at the top.');
  if (file.invented !== true) book.wrong('file', 'These sentences must be made up for this, and the file must say so.', 'Set "invented": true. What visitors have really said stays with them.');
  const meanings = meaningsUnder(file.id, library);
  if (!meanings) {
    book.wrong('file', `Nothing that anybody could mean belongs to "${file.id}".`, 'Give it the id of a web or a life, or one of: common, asking-on, subjects, people.');
    return book.found;
  }
  const places = new Map();
  for (const [id, texts] of [...Object.entries(file.said ?? {}), ['nothing', file.nothing ?? []]]) {
    if (id !== 'nothing' && !meanings.includes(id)) book.wrong(id, 'Nobody can mean this here.', `Use one of: ${meanings.join(', ')}.`);
    for (const text of texts) {
      if (typeof text !== 'string' || !bareWords(text)) { book.wrong(id, 'This one is empty.', 'Write it or take it out.'); continue; }
      if (words(text) > 40) book.wrong(id, `${words(text)} words: "${text.slice(0, 60)}…"`, 'Nobody types more than 40 in one breath.');
      const other = places.get(bareWords(text));
      if (other === id) book.weak(id, `"${text}" stands here twice.`, 'Take one of them out.');
      else if (other) book.wrong(id, `"${text}" stands under "${other}" as well.`, 'Leave it where it belongs. If it can mean both, take it out.');
      places.set(bareWords(text), id);
    }
  }
  const few = meanings.filter((id) => (file.said?.[id] ?? []).length < WAYS);
  if (few.length) book.weak('file', `Fewer than ${WAYS} ways to say: ${few.join(', ')}.`, 'Think of ten very different people, and let each of them say it.');
  if (library.webs?.[file.id] && (file.nothing ?? []).length < NOTHING) book.weak('nothing', `${(file.nothing ?? []).length} remarks that mean nothing here.`, `Give at least ${NOTHING}: with the same words, about something else.`);
  return book.found;
}

/** How somebody talks: temper, short words, and their own line for each of the small things that everybody says. */
function checkVoice(book, one) {
  const slots = ['x', 'you', 'back', ...SLOT_NAMES];
  checkTemper(book, 'temper', one.temper);
  const missing = NEEDED.filter((key) => !list(one.lines?.[key]).length);
  if (missing.length) book.weak('lines', `Nothing of their own for: ${missing.join(', ')}. They will use the words that everybody has.`, 'Write one to three lines for each, in their voice.');
  for (const [key, texts] of Object.entries(one.lines ?? {})) for (const text of list(texts)) checkLine(book, `lines ${key}`, text, slots);
  for (const [mood, texts] of Object.entries(one.reacts ?? {})) {
    if (!MOODS.includes(mood)) book.wrong(`reacts ${mood}`, 'There is no such mood.', `Use one of: ${MOODS.join(', ')}.`);
    for (const text of list(texts)) sentence(book, `reacts ${mood}`, text, { most: 8 });
  }
  for (const [key, most] of [['back', 4], ['resume', 7]]) for (const text of list(one[key])) sentence(book, key, text, { most });
  for (const [subject, texts] of Object.entries(one.touch ?? {})) for (const text of list(texts)) checkLine(book, `touch ${subject}`, text, slots);
}

/** How long each part of what an actor gets may be, in words. All of it is read again for every remark of the visitor, so it is short. */
const ACTOR = { is: 30, talks: 70, known: 30, avoids: 50, sounds: 25, about: 60 };
const KNOWN = [3, 12];
const SOUNDS = [5, 10];

/**
 * What an actor would have to know to play this person. A language model that lends them its voice gets this and nothing
 * else, so what nobody may know stands apart, under `kept`, and in none of the other parts.
 */
function checkActor(book, one) {
  const { is, actor } = one;
  if (!actor) return book.weak('actor', 'Only written lines can come from this person, whatever a visitor says.', 'Say in "actor" how they talk, what everybody here knows about them, what they would rather not talk about, and give eight lines as they would say them.');
  fields(book, 'actor', actor, 'actor');
  const parts = [['is', list(is)], ['talks', list(actor.talks)], ['known', list(actor.known)], ['avoids', list(actor.avoids)], ['sounds', list(actor.sounds)]];
  for (const [name, texts] of parts) for (const text of texts) if (typeof text !== 'string' || words(text) > ACTOR[name]) book.wrong(name === 'is' ? 'is' : `actor ${name}`, `This is longer than ${ACTOR[name]} words, or no text.`, 'Say it shorter; every word of it is read again for every remark.');
  if (!list(actor.talks).length) book.wrong('actor talks', 'It does not say how they talk.', 'Two or three sentences: how long, what kind of things, what they never say.');
  for (const text of list(actor.sounds)) sentence(book, 'actor sounds', text);
  for (const [name, [few, many]] of [['known', KNOWN], ['sounds', SOUNDS]]) if (list(actor[name]).length < few || list(actor[name]).length > many) book.weak(`actor ${name}`, `${list(actor[name]).length} of them.`, `Between ${few} and ${many}.`);
  for (const [i, secret] of list(actor.kept).entries()) {
    const at = `actor kept ${secret.note ?? i + 1}`;
    fields(book, at, secret, 'kept');
    if (!secret.is || !list(secret.words).length) { book.wrong(at, 'A secret needs what it is and the words that would give it away.', 'Write {"note": "dog-is-out", "is": "The dog is in Sunil\'s van.", "words": ["in the van", "in my van"]}.'); continue; }
    for (const [name, texts] of parts) for (const text of texts) if (wordIn(text, secret.words)) book.wrong(name === 'is' ? 'is' : `actor ${name}`, `"${wordIn(text, secret.words)}" gives away what they keep back.`, 'Say only that they would rather not talk about it, and what they do instead.');
  }
  return undefined;
}

export function checkLife(life, library = {}) {
  const book = notebook(life.id, library);
  fields(book, 'life', life, 'life');
  if (life.format !== 'life/1') book.wrong('life', 'The format is "life/1".', 'Write it at the top.');
  if (!KEBAB.test(life.id ?? '')) book.wrong('life', 'The id is made of small letters, digits and hyphens.', 'Rename it.');
  if (!NAME.test(life.name ?? '')) book.wrong('life', 'The name must be a plain name.', 'Letters, spaces, hyphens and apostrophes only.');
  if (life.invented !== true || life.adult !== true) book.wrong('life', 'Everybody here is invented and grown up, and the file must say so.', 'Set "invented" and "adult" to true, and make sure that they are.');
  checkVoice(book, life);
  checkActor(book, life);
  checkKnows(book, life, library);
  checkOwnLines(book, life, library.lives);
  const asked = (library.common?.questions ?? []).filter(({ id }) => id !== 'about-other' && !life.knows?.some((entry) => entry.id === id)).map(({ id }) => id);
  if (asked.length) book.weak('knows', `No answer of their own to: ${asked.join(', ')}. Anybody can be asked that.`, 'Answer it under this id in "knows"; the ways to ask for it are there already.');
  return book.found;
}

/** Small lines come up on any evening, so none of them speaks of a secret, their own or that of somebody around them. An answer may tell it if it says so. */
function checkOwnLines(book, life, lives = {}) {
  const around = [life, ...Object.keys(life.others ?? {}).map((id) => lives[id]).filter(Boolean)];
  const textsOf = (one) => (typeof one === 'string' ? [one] : [...list(one.says), ...list(one.thinks), ...layersOf({ ...one, id: 'line' }).flatMap((layer) => [...list(layer.says), ...list(layer.thinks)])]);
  const small = ['lines', 'touch', 'reacts'].flatMap((shelf) => Object.entries(life[shelf] ?? {}).map(([key, texts]) => ({ id: `${shelf} ${key}`, says: list(texts).flatMap(textsOf) })));
  const answers = [...(life.knows ?? []), ...Object.entries(life.others ?? {}).map(([who, value]) => ({ ...(typeof value === 'string' || Array.isArray(value) ? { says: value } : value), id: `about-${who}` }))]
    .flatMap((entry) => [{ ...entry, id: `knows ${entry.id}`, says: [...list(entry.says), ...Object.values(entry.told ?? {}).flat()] }, ...layersOf({ ...entry, id: `knows ${entry.id}` })]);
  checkKept(book, [...small, ...answers], around, ({ id }) => id);
}

/** What somebody can be asked about: their own life, and what they think of the others. */
function checkKnows(book, life, { common, lives } = {}) {
  once(book, 'knows', life.knows ?? []);
  const others = Object.entries(life.others ?? {}).map(([who, value]) => ({ like: ['x', 'x'], ...(typeof value === 'string' || Array.isArray(value) ? { says: value } : value), id: who, of: who }));
  for (const { of, id } of others) if (of === life.id || (lives && !lives[of])) book.wrong(`others ${id}`, `There is no other person "${id}".`, 'Use the id of a life.');
  for (const { of, ...entry } of [...(life.knows ?? []), ...others]) {
    fields(book, `knows ${entry.id}`, entry, 'knows');
    if (!list(entry.says).length) book.wrong(`knows ${entry.id}`, 'It has no words.', 'Write the answer in "says".');
    if (checkAsked(book, `knows ${entry.id}`, entry)) checkLayers(book, `knows ${entry.id}`, layersOf(entry), ['x', 'you', ...SLOT_NAMES]);
    for (const text of [...list(entry.says), ...list(entry.dodge), ...list(entry.again), ...Object.values(entry.told ?? {}).flat()]) sentence(book, `knows ${entry.id}`, text, { slots: ['x', 'you', ...SLOT_NAMES] });
    if (list(entry.like).length < 2 && !common?.questions?.some(({ id }) => id === entry.id)) book.wrong(`knows ${entry.id}`, 'Too few examples of how somebody would ask for it.', 'Give two to five short questions, or use the id of a question that anybody can be asked ("questions" in common.json).');
    if (entry.secret && !entry.trust) book.wrong(`knows ${entry.id}`, 'A secret that anybody may hear.', 'Add "trust": the trust from which on they tell it (3 to 3.8).');
  }
}

/** A manner is a way of talking that belongs to nobody yet: dry, warm, brisk. A room gives it to a person it makes up. */
export function checkManner(manner) {
  const book = notebook(manner.id);
  fields(book, 'manner', manner, 'manner');
  if (manner.format !== 'manner/1') book.wrong('manner', 'The format is "manner/1".', 'Write it at the top.');
  if (!KEBAB.test(manner.id ?? '')) book.wrong('manner', 'The id is made of small letters, digits and hyphens.', 'Rename it.');
  checkVoice(book, manner);
  return book.found;
}

/** Who is in the room: somebody from the library, or somebody made for it with a manner from the library. */
function checkPeople(book, room, library) {
  const people = [...(room.people ?? []), ...(room.parts ?? []).flatMap((part) => part.people ?? [])];
  for (const person of people) {
    const id = person.id ?? person.life ?? person;
    if (typeof person === 'string' ? !library.lives[person] : !(library.lives[person.life] || library.manners?.[person.manner] || person.lines)) { book.wrong('people', `Nobody knows how "${id}" talks.`, 'Name a life, or give a "manner" from the library.'); continue; }
    if (typeof person === 'string') continue;
    fields(book, `people ${id}`, person, 'person');
    if (!KEBAB.test(id)) book.wrong(`people ${id}`, 'The id is made of small letters, digits and hyphens.', 'Rename it.');
    if (!NAME.test(person.name ?? library.lives[person.life]?.name ?? '')) book.wrong(`people ${id}`, 'Somebody made for this room needs a plain name.', 'Add "name": letters, spaces, hyphens and apostrophes only.');
    checkVoice({ ...book, weak: () => {} }, person);
    if (person.actor) checkActor(book, person);
    checkKnows(book, person, library);
  }
  return people;
}

const SETTABLE = ['place', 'you', 'warmth', 'trust', 'temper', 'given', 'matter', 'wish', 'people', 'cast', 'parts', 'no', 'tense', 'patience', 'lingers', 'moments'];
/** What a variation or an answer at the desk may change: how it is in the room, never what the room is. */
function checkSet(book, at, room, id, set) {
  for (const path of Object.keys(set ?? {})) if (!SETTABLE.includes(path.split('.')[0])) return book.wrong(at, `It changes "${path}", which is not among the things that may differ.`, `Change one of: ${SETTABLE.join(', ')}.`);
  if (!Object.keys(set ?? {}).length) return book.wrong(at, 'It changes nothing.', 'Add "set": {"place.noise": 0.8}, or take it out.');
  return varied(room, [id]);
}

function checkQuestions(book, room) {
  if ((room.asks ?? []).length > 3) book.wrong('asks', 'More than three questions before anything has happened.', 'Ask what changes the room most, and leave the rest to the room.');
  once(book, 'asks', room.asks ?? []);
  for (const question of room.asks ?? []) {
    const at = `asks ${question.id}`;
    fields(book, at, question, 'question');
    if (!question.ask) book.wrong(at, 'It has no words.', 'Write the question in "ask".');
    if (!question.card === !question.choices) book.wrong(at, 'A question either goes on the card or offers choices.', 'Give it "card" or "choices", one of the two.');
    if (question.card && !SLOT_NAMES.includes(question.card)) book.wrong(at, `The card has no place for "${question.card}".`, `Use one of: ${SLOT_NAMES.join(', ')}.`);
    once(book, at, question.choices ?? []);
    for (const choice of question.choices ?? []) { fields(book, at, choice, 'choice'); if (choice.set) checkSet(book, `${at}, ${choice.id}`, room, `${question.id}:${choice.id}`, choice.set); }
  }
  once(book, 'vary', room.vary ?? []);
  for (const one of room.vary ?? []) {
    fields(book, `vary ${one.id}`, one, 'variation');
    checkSet(book, `vary ${one.id}`, room, one.id, one.set);
    if (one.evening && !one.set?.parts) book.wrong(`vary ${one.id}`, 'Another evening on which they talk about the same things.', 'Give it "parts" of its own in "set", or take "evening" out.');
  }
}

function checkParts(book, room, library) {
  partsIn(room).forEach((part, i) => {
    const at = `part ${i + 1}`;
    fields(book, at, part, 'part');
    for (const id of part.webs ?? []) if (!library.webs[id]) book.wrong(at, `There is no web "${id}".`, `Webs: ${Object.keys(library.webs).join(', ')}.`);
    if (part.begins && !part.webs?.includes(part.begins)) book.wrong(at, `It should begin with "${part.begins}", which is not among its webs.`, 'Add it, or begin with another one.');
    if (part.cut) { fields(book, `${at}, cut`, part.cut, 'cut'); if (!part.cut.text || words(part.cut.text) > 12) book.wrong(`${at}, cut`, 'A cut says in a few words how much later it is.', 'At most twelve words: "Two rounds later."'); }
    if (i && !part.cut) book.weak(at, 'The next part begins without a word.', 'Add "cut": {"text": "Two rounds later.", "hour": 22.5}.');
  });
}

/** A coin needs words for both of its sides, as often as the moment comes. A plain moment has no other side. */
function checkMoments(book, room, library, people) {
  const lives = people.map((person) => lifeOf(person, library)).filter(Boolean);
  for (const one of room.moments ?? []) {
    const { id = one, times = 3, plain, after = {} } = one, at = `moment ${id}`;
    if (one.id) { fields(book, at, one, 'moment'); fields(book, `${at}, after`, after, 'remark'); }
    for (const act of list(after.act)) if (!ACTS.includes(act)) book.wrong(at, `"${act}" is no act.`, `Use one of: ${ACTS.join(', ')}.`);
    for (const mark of [...list(after.without), ...list(after.marks)]) if (!MARKS.includes(mark)) book.wrong(at, `Nobody can hear "${mark}" in a remark.`, `Use one of: ${MARKS.join(', ')}.`);
    if (!(library.moments ?? []).some((known) => known.id === id)) { book.wrong('moments', `There is no moment "${id}".`, `Moments: ${(library.moments ?? []).map((known) => known.id).join(', ')}.`); continue; }
    for (const point of (library.common?.points ?? []).filter(({ arm, repeats }) => arm?.moment === id && !repeats && !(plain && arm.side === 'control'))) {
      const texts = new Set(lives.flatMap((life) => list(life.lines?.[point.says] ?? library.common.lines?.[point.says])));
      if (texts.size < times) book.weak('moments', `"${id}" comes ${times} times, and there are ${texts.size} lines for it.`, `Give the people more lines under "${point.says}".`);
    }
  }
}

/** What the others need to know: somebody who has a part, a remark by which they learn it, and the lines with which they ask. */
function checkNeeds(book, room, library) {
  for (const one of room.toKnow ?? []) {
    fields(book, 'toKnow', one, 'needed');
    const web = library.webs[(list(one.heard)[0] ?? '').split('/')[0]];
    const known = (id, among) => { const [name, rest] = id.split('/'); return library.webs[name]?.[among]?.some((entry) => entry.id === rest); };
    if (!list(one.heard).length || list(one.heard).some((id) => !known(id, 'heard'))) { book.wrong('toKnow', `Nobody in this room can hear "${list(one.heard).join(', ')}".`, 'Name what the visitor may say that tells it: "heard": ["the-bakery/who-opens"].'); continue; }
    if (!web.cast[one.who]) book.wrong('toKnow', `"${one.who}" has no part in this web.`, `Use one of: ${Object.keys(web.cast).join(', ')}.`);
    if (!one.is) book.wrong('toKnow', 'It does not say in words what they need to know.', 'Add "is": "who opens on Saturday".');
    for (const id of list(one.asked)) if (!known(id, 'points')) book.wrong('toKnow', `There is no point "${id}".`, 'Name the lines with which they ask for it.');
  }
}

/** A guess asks for something that can be counted afterwards. */
function checkGuesses(book, room, library) {
  const guesses = room.guess ?? [];
  for (const one of guesses) {
    const at = `guess ${one.count ?? '(no count)'}`;
    fields(book, at, one, 'guess');
    if (!Object.hasOwn(GUESSES, one.count ?? '')) { book.wrong(at, 'Nobody can count that afterwards.', `Use one of: ${Object.keys(GUESSES).join(', ')}.`); continue; }
    if (!one.ask) book.wrong(at, 'It has no words.', 'Write the question in "ask": "How many questions will you ask them?"');
    if (one.count === 'words-before' && !room.toSay?.length) book.wrong(at, 'It counts the words before something is said, and nobody has come to say anything.', 'Add "toSay", or ask for something else.');
    if (one.count === 'told' && !room.toKnow?.length) book.wrong(at, 'It counts what the others were told, and nobody needs to know anything.', 'Add "toKnow", or ask for something else.');
    if (one.count === 'ends' && !Object.keys(room.cast ?? {}).some((id) => library.webs[id]?.points.some((point) => point.agenda !== undefined && point.listensFor?.includes('result')))) book.wrong(at, 'It counts stories with an end, and no question here wants to hear one.', 'Give a question of the list "listensFor": ["example", "own", "result"], or ask for something else.');
  }
  for (const mode of ['typed', 'spoken']) if (guesses.filter((one) => (one.only ?? GUESSES[one.count]?.only ?? mode) === mode).length > 2) book.weak('guess', `More than two guesses for a ${mode} evening.`, 'One is best: the one about what somebody is afraid of.');
}

/** What is given has to change something: some line asks whether it holds. */
function checkGiven(book, room, library) {
  const all = [room, ...[...(room.vary ?? []), ...(room.asks ?? []).flatMap((question) => question.choices ?? [])].filter(({ set }) => set && Object.keys(set).some((path) => path.startsWith('given'))).map(({ set }) => ({ given: Object.fromEntries(Object.entries(set).filter(([path]) => path.startsWith('given.')).map(([path, value]) => [path.slice(6), value])) }))];
  const webs = [...new Set(partsIn(room).flatMap((part) => part.webs ?? []))].map((id) => library.webs[id]).filter(Boolean);
  for (const note of new Set(all.flatMap(givenIn))) {
    if (!KEBAB.test(note)) book.wrong('given', `"${note}" is no name.`, 'Small letters, digits and hyphens: "goes-quiet".');
    else if (!webs.some((web) => web.points.some(({ when }) => when?.notes?.includes(note) || when?.without?.includes(note)))) book.wrong('given', `Nothing changes when "${note}" holds.`, `Let some lines depend on it: "when": {"notes": ["${note}"]}, and others on its opposite: "when": {"without": ["${note}"]}.`);
  }
}

/** What a web says that everybody knows, somebody in this room may be keeping back. What a remark means is read by a language model as well. */
function checkSecretsKept(book, room, library, people) {
  const webs = [...new Set(partsIn(room).flatMap((part) => part.webs ?? []))].map((id) => library.webs[id]).filter(Boolean);
  const lives = people.map((person) => lifeOf(person, library)).filter(Boolean);
  for (const { name, actor } of lives) for (const { is, words: kept } of list(actor?.kept)) for (const web of webs) {
    const text = [...list(web.known), ...list(web.undecided), ...list(web.heard).map(({ means }) => means).filter(Boolean)].find((one) => wordIn(one, kept));
    if (text) book.wrong(`known in ${web.id}`, `"${text}" gives away what ${name} keeps back: ${is}`, 'Leave it out. What comes out during the evening is told to everybody by the note.');
  }
}

export function checkRoom(room, library) {
  const book = notebook(room.id, library);
  fields(book, 'room', room, 'room');
  if (room.format !== 'room/1') book.wrong('room', 'The format is "room/1".', 'Write it at the top.');
  if (!KEBAB.test(room.id ?? '')) book.wrong('room', 'The id is made of small letters, digits and hyphens.', 'Rename it.');
  if (room.invented !== true) book.wrong('room', 'Everybody in it must be invented, and the file must say so.', 'Set "invented": true. A room about your own life stays in your vault as a note of its own.');
  if (!PURPOSES.includes(room.purpose)) book.wrong('room', `"${room.purpose}" is no purpose.`, `Use one of: ${PURPOSES.join(', ')}.`);
  if (room.called !== undefined && (typeof room.called !== 'string' || !words(room.called) || words(room.called) > 4)) book.wrong('called', 'It is said in the middle of a sentence: "How did you get on with …, love?"', 'At most four words, with the article: "the interview", "the date".');
  for (const id of list(room.for)) if (!KEBAB.test(id)) book.wrong('for', `"${id}" is no kind of occasion.`, 'A list of their names: ["job-interview"].');
  for (const id of list(room.does)) if (!PURPOSES.includes(id)) book.wrong('does', `"${id}" is no purpose.`, `Use one of: ${PURPOSES.join(', ')}.`);
  for (const text of list(room.not)) sentence(book, 'not', text);
  if (room.no && !['ends', 'stands'].includes(room.no)) book.wrong('room', 'A no either ends it or stands.', '"ends": asking again is pushing. "stands": one new reason is still fair.');
  fields(book, 'place', room.place ?? {}, 'place');
  fields(book, 'you', room.you ?? {}, 'you');
  if (room.place?.set && !SETS.includes(room.place.set)) book.wrong('place', `Nobody has built "${room.place.set}".`, `Use one of: ${SETS.join(', ')}.`);
  const { noise = 0, hour = 19 } = room.place ?? {};
  if (!(noise >= 0 && noise <= 1)) book.wrong('place', 'Noise goes from 0 to 1.', '0.2 is a quiet evening, 0.8 a full bar.');
  if (!(hour >= 0 && hour < 24)) book.wrong('place', 'The hour goes from 0 to 24.', '20.5 is half past eight in the evening.');
  if (words(room.place?.about ?? '') > ACTOR.about) book.wrong('place', `The place is told in more than ${ACTOR.about} words.`, 'Where they sit, what one sees and hears, what kind of day it is.');
  const people = checkPeople(book, room, library);
  checkSecretsKept(book, room, library, people);
  const ids = new Set(people.map((person) => person.id ?? person.life ?? person));
  for (const [web, cast] of Object.entries(room.cast ?? {})) for (const [part, who] of Object.entries(cast)) {
    if (!library.webs[web]?.cast[part]) book.wrong(`cast ${web}`, `This web has no part "${part}".`, `Parts: ${Object.keys(library.webs[web]?.cast ?? {}).join(', ')}.`);
    if (!ids.has(who)) book.wrong(`cast ${web}`, `"${who}" is not in the room.`, 'Add them under "people".');
  }
  for (const key of ['warmth', 'trust', 'temper']) for (const who of Object.keys(room[key] ?? {})) if (!ids.has(who)) book.wrong(key, `"${who}" is not in the room.`, 'Name somebody who is.');
  checkParts(book, room, library);
  checkQuestions(book, room);
  checkMoments(book, room, library, people.filter((person) => (typeof person === 'string' ? library.lives[person] : true)));
  for (const one of room.toSay ?? []) {
    const [web, id] = (one.heard ?? '').split('/');
    fields(book, 'toSay', one, 'said');
    if (!library.webs[web]?.heard?.some((entry) => entry.id === id)) book.wrong('toSay', `Nobody in this room can hear "${one.heard}".`, 'Name something under "heard" in one of its webs: "the-bakery/not-taking-over".');
    if (!one.is) book.wrong('toSay', 'It does not say in words what the visitor came to say.', 'Add "is": "that you will not take over the bakery".');
  }
  checkNeeds(book, room, library);
  checkGuesses(book, room, library);
  checkGiven(book, room, library);
  for (const [who, temper] of Object.entries(room.temper ?? {})) checkTemper(book, `temper of ${who}`, temper);
  if (room.after) { fields(book, 'after', room.after, 'next'); if (!library.rooms?.[room.after.room]) book.wrong('after', `There is no room "${room.after.room}".`, 'Name a room that exists.'); }
  return book.found;
}

/** The points of a web that the people reach among themselves, without a word of the visitor. */
function amongThemselves(web) {
  const reached = new Set(web.points.filter((point) => point.first || point.opens === true || point.agenda !== undefined || point.closes).map(({ id }) => id));
  for (let before = -1; before !== reached.size;) {
    before = reached.size;
    for (const point of web.points) if ([...list(point.re), ...list(point.own), ...(point.opens === true ? [] : list(point.opens))].some((tie) => reached.has(tie))) reached.add(point.id);
  }
  return web.points.filter((point) => reached.has(point.id) && point.to !== 'you');
}

/** Plays evenings in which the visitor says nothing: they must last, end, and not be the same ones again. */
export function tryOut({ webs, lives, common, room = {}, cast }, { evenings = 200, seconds } = {}) {
  const graph = weave({ webs, lives, common, cast });
  const lasted = [];
  const said = new Map();
  const lines = [];
  for (let i = 0; i < evenings; i++) {
    let talk = open({ graph, room, seed: `try-${i}`, fast: true });
    const texts = new Set();
    for (let steps = 0; steps < 3000 && !talk.over; steps++) {
      const result = next(talk);
      talk = result.talk;
      for (const event of result.events) if (event.kind === 'line') { texts.add(event.text); said.set(event.point, (said.get(event.point) ?? 0) + 1); }
    }
    lasted.push(talk.clock);
    lines.push(texts);
  }
  const sorted = [...lasted].sort((a, b) => a - b);
  const again = lines.slice(2).map((now, i) => { const before = new Set([...lines[i], ...lines[i + 1]]); return [...now].filter((text) => before.has(text)).length / Math.max(1, now.size); });
  const silent = webs.flatMap((web) => amongThemselves(web).map(({ id }) => `${web.id}/${id}`)).filter((id) => !said.has(id));
  const shortest = sorted[Math.floor(evenings / 10)];
  return Object.freeze({
    seconds: sorted[evenings >> 1], shortest, repeats: again.reduce((a, b) => a + b, 0) / Math.max(1, again.length), never: silent,
    enough: seconds === undefined || shortest >= seconds,
  });
}
