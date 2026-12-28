// What an assistant has written comes back as a pasted text. It is data: the JSON in it is looked for, copied field by field
// into objects of our own (known.js), checked by the checker of all rooms, and played two hundred times. Nothing in it is ever
// run, and nothing of it is shown before it has passed. Whatever is wrong is said in plain words, and `repairFor` makes of
// them the text that goes back to the assistant.
import { checkLife, checkRoom, checkWeb, tryOut } from '../check.js';
import { PURPOSES, castRoom, partsIn } from '../room.js';
import { LIMITS, copier } from './known.js';
import { gateOf } from './gate.js';
import { occasionOf } from './occasions.js';
import { tryRoom } from './trial.js';
import { forbiddenIn, tooDeep, unsaidIn } from './unfit.js';
import { plain } from './words.js';

const freeze = Object.freeze;
const EVENINGS = 200;
/** A talk that is over sooner is none; and one shorter than the brief asks for is worth a word. In minutes with a guest. [J] */
const TOO_SHORT = 1, SHORT = 3;

const finding = (level, file, at, says, todo) => freeze({ level, file, at, says, do: todo });
/** The brief asks whoever writes to say no to a scene in which somebody is pressed or tricked (brief.js). That is an answer and no mistake. */
const DECLINED = 'its answer';
const nothing = (findings) => freeze({ room: null, webs: freeze([]), lives: freeze([]), findings: freeze(findings), tried: null });

// --- finding the JSON ------------------------------------------------------------------------------------------------

/** The objects that stand in a text, from "{" to the brace that closes it. Braces inside of texts do not count. */
function objectsIn(text) {
  const found = [];
  let depth = 0, start = -1, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '\\') i += 1; else if (c === '"') quoted = false; continue; }
    if (c === '"' && depth) quoted = true;
    else if (c === '{' && depth++ === 0) start = i;
    else if (c === '}' && depth && --depth === 0) found.push(text.slice(start, i + 1));
  }
  return { found, open: depth > 0 ? text.slice(start) : null };
}

/** Outside of texts: no comments, no comma before a bracket that closes. Assistants write both. */
const outside = (json, change) => json.split(/("(?:[^"\\]|\\.)*")/).map((part, i) => (i % 2 ? part : change(part))).join('');
const mended = (json) => outside(json, (part) => part.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g, ' ')).replace(/,(\s*[}\]])/g, '$1');

function parse(json) {
  for (const text of [json, mended(json)]) try { return { value: JSON.parse(text) }; } catch { /* the second reading forgives two habits; what is still wrong is said below */ }
  try { JSON.parse(mended(json)); } catch (error) {
    const at = Number(error.message.match(/position (\d+)/)?.[1] ?? 0);
    return { near: mended(json).slice(Math.max(0, at - 50), at + 30).replace(/\s+/g, ' ') };
  }
  return { near: '' };
}

const asList = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
/** `{ room, webs, lives }`, or the files one by one, or each in a block of its own: all of it is sorted onto three heaps. */
function heapsOf(values) {
  const heaps = { rooms: [], webs: [], lives: [] };
  const sort = (one, as) => { const kind = one?.format?.split?.('/')[0] ?? as; if (kind === 'room') heaps.rooms.push(one); else if (kind === 'web') heaps.webs.push(one); else if (kind === 'life') heaps.lives.push(one); };
  for (const value of values) {
    if (value.format) { sort(value); continue; }
    for (const one of asList(value.room)) sort(one, 'room');
    for (const one of [...asList(value.webs), ...asList(value.web)]) sort(one, 'web');
    for (const one of [...asList(value.lives), ...asList(value.life)]) sort(one, 'life');
  }
  return heaps;
}

// --- checking ---------------------------------------------------------------------------------------------------------

/** The checker reads files that people wrote. What it cannot read at all becomes a finding and no broken page. */
function checked(file, check) {
  try { return check(); } catch (error) { return [finding('wrong', file, 'the file', `It is built in a way that cannot be read: ${plain(error.message, 120)}`, 'Compare it with the example, field by field.')]; }
}

/** What a file cannot do without, before anybody looks at the rest of it. */
const NEEDS = freeze({ room: { people: 'who is there: ["the-id-of-a-life"]', cast: 'who has which part: {"the-web": {"owner": "the-id-of-a-life"}}', parts: '[{"webs": ["the-web"], "begins": "the-web"}]' }, web: { cast: '{"owner": {"life": "…", "is": "…", "they": "she"}}', heard: 'what the visitor may say', points: 'what the others can say' }, life: { lines: 'their words for the small things' } });
const missingIn = (kind, one, file) => Object.entries(NEEDS[kind]).filter(([key]) => !one[key] || (typeof one[key] === 'object' && !Object.keys(one[key]).length)).map(([key, is]) => finding('wrong', file, kind, `"${key}" is missing or empty.`, `It says ${is}.`));

function countsOf({ rooms, webs, lives }) {
  const out = [];
  if (rooms.length !== 1) out.push(finding('wrong', 'answer', 'room', rooms.length ? `There are ${rooms.length} rooms in it.` : 'There is no room in it.', 'Give one object: {"room": {…}, "webs": [ … ], "lives": [ … ]}.'));
  if (!webs.length) out.push(finding('wrong', 'answer', 'webs', 'There is nothing in it that anybody could say.', 'Write one web with at least forty points.'));
  if (webs.length > LIMITS.webs) out.push(finding('wrong', 'answer', 'webs', `${webs.length} webs are too many.`, `At most ${LIMITS.webs}. One good one is better.`));
  if (lives.length > LIMITS.lives) out.push(finding('wrong', 'answer', 'lives', `${lives.length} people are too many.`, `At most ${LIMITS.lives}.`));
  return out;
}

/** Nobody of the town is written over, and nothing has the name of something that exists. */
function takenNames(mine, library) {
  return [['webs', 'web'], ['lives', 'life']].flatMap(([shelf, is]) => mine[shelf].filter(({ id }) => Object.hasOwn(library[shelf] ?? {}, id ?? '')).map(({ id }) => finding('wrong', id, is, `There is already a ${is} called "${id}" in the town.`, 'Choose another id, everywhere where it stands.')))
    .concat(Object.hasOwn(library.rooms ?? {}, mine.room.id ?? '') ? [finding('wrong', mine.room.id, 'room', `There is already a room called "${mine.room.id}".`, 'Choose another id.')] : []);
}

const some = (items, most = 6) => `${items.slice(0, most).join(', ')}${items.length > most ? ` and ${items.length - most} more` : ''}`;
/** What two hundred evenings showed, in words. */
function shownBy(tried, room) {
  const file = room.id;
  const out = [];
  if (tried.circles) out.push(finding('wrong', file, 'the evenings', `${tried.circles} of ${tried.evenings} evenings never ended.`, 'Take out points with "often" or "repeats" that lead to each other.'));
  if (tried.minutes < TOO_SHORT) out.push(finding('wrong', file, 'the evenings', `The talk is over after ${Math.max(5, Math.round((tried.minutes * 60) / 5) * 5)} seconds.`, 'Write more points: what they say of their own accord ("first", "opens": true) and what follows from each answer.'));
  else if (tried.minutes < SHORT) out.push(finding('weak', file, 'the evenings', `The talk lasts ${tried.minutes.toFixed(1)} minutes.`, 'Ten to twenty points more would carry it further.'));
  const said = new Set((room.toSay ?? []).map(({ heard }) => heard));
  for (const { key, of, wrong } of tried.misheard) {
    const lost = wrong.length === of;
    if (lost || wrong.length * 2 >= of) out.push(finding(lost && said.has(key) ? 'wrong' : 'weak', key.split('/')[0], `heard ${key.split('/')[1]}`, `${lost ? 'None' : `Only ${of - wrong.length} of ${of}`} of its examples ${lost || of - wrong.length > 1 ? 'are' : 'is'} understood as this: "${wrong[0]}" is taken for something else.`, 'Give this entry words of its own that stand in no other entry.'));
  }
  if (tried.never.length) out.push(finding('weak', file, 'the evenings', `Nobody ever said these in ${tried.evenings} evenings: ${some(tried.never.map((id) => id.split('/')[1]))}.`, 'Look at what they are tied to, and at their "when".'));
  if (tried.general > 40) out.push(finding('weak', file, 'the evenings', `${tried.general} of 100 remarks that you foresaw got only a general answer.`, 'Write more points with "re": ["you:…"], also for the second time somebody says it.'));
  return out;
}

/** A table of several has to talk without the visitor as well. */
function aloneAt(room, shelf) {
  return partsIn(room).flatMap((part, i) => {
    if ((part.people ?? room.people).length < 2) return [];
    const { room: rules, ...rest } = castRoom(room, shelf, { seed: 'try', part: i });
    const { shortest } = tryOut({ ...rest, room: { ...rules, seconds: undefined } }, { evenings: 60 });
    return shortest >= 40 ? [] : [finding('weak', room.id, `part ${i + 1}`, `When nobody interrupts, the table falls silent after ${Math.round(shortest)} seconds.`, 'Let the people talk with each other: "re" to each other\'s points, not only to the visitor.')];
  });
}

/**
 * A pasted answer as a room that can be played, or what is wrong with it.
 * @param {string} text     whatever came back, with or without words around the JSON
 * @param {object} library  the shelves of the town
 * @returns {{ room, webs, lives, findings, tried }}  `room` is null as long as anything is wrong. `findings` as the checker gives them:
 *   `{ level: 'wrong'|'weak', file, at, says, do }`. `tried`: what two hundred evenings showed, with `minutes`
 */
export function takeIn(text, library, { evenings = EVENINGS } = {}) {
  const raw = typeof text === 'string' ? text : '';
  if (raw.length > LIMITS.text) return nothing([finding('wrong', 'answer', 'the text', `This text has ${raw.length} characters, more than any room needs.`, `Give one room in at most ${LIMITS.text} characters.`)]);
  const { found, open } = objectsIn(raw);
  const parsed = found.map(parse);
  const values = parsed.filter(({ value }) => value).map(({ value }) => value);
  if (tooDeep(values)) return nothing([finding('wrong', 'answer', 'the JSON', 'Things are packed into each other more than twenty deep.', 'Keep to the form of the example.')]);
  const heaps = heapsOf(values);
  if (!heaps.rooms.length && !heaps.webs.length) {
    const torn = parsed.find(({ near }) => near !== undefined), declined = values.find(({ no }) => typeof no === 'string' && no.trim());
    if (declined && !forbiddenIn(declined)) return nothing([finding('wrong', 'answer', DECLINED, `The assistant would rather not write this one. It says: "${plain(declined.no, 200)}"`, 'Write at the desk what you want to say or do there yourself, or play one of the rooms that are here.')]);
    if (open) return nothing([finding('wrong', 'answer', 'the JSON', 'The answer breaks off in the middle.', 'Give the whole JSON again in one block. If it is too long, write fewer points.')]);
    if (torn) return nothing([finding('wrong', 'answer', 'the JSON', `The JSON cannot be read near "${plain(torn.near, 90)}".`, 'Check quotation marks, commas and brackets there, and give the whole JSON again.')]);
    return nothing([finding('wrong', 'answer', 'the text', 'There is no room in this text.', 'Give one object: {"room": {…}, "webs": [ … ], "lives": [ … ]}.')]);
  }
  const bad = forbiddenIn(values);
  if (bad) return nothing([finding('wrong', 'answer', 'the text', `There is ${bad.is} in it: "${bad.text}". Nothing of this answer was taken in.`, 'Write only what people say to each other: no links, no addresses, no numbers to call, no commands.')]);
  const few = countsOf(heaps);
  if (few.length) return nothing(few);

  const notes = [];
  const copy = copier((level, at, says, todo) => notes.push(finding(level, at.split(',')[0].split(' ')[0], at, says, todo)));
  const nameOf = (one, is) => (typeof one?.id === 'string' && one.id ? one.id : is);
  const room = copy('room', heaps.rooms[0], nameOf(heaps.rooms[0], 'room')) ?? {};
  const webs = heaps.webs.map((one) => copy('web', one, nameOf(one, 'web')) ?? {});
  const lives = heaps.lives.map((one) => copy('life', one, nameOf(one, 'life')) ?? {});
  const bare = [...missingIn('room', room, nameOf(room, 'room')), ...webs.flatMap((web) => missingIn('web', web, nameOf(web, 'web'))), ...lives.flatMap((life) => missingIn('life', life, nameOf(life, 'life')))];
  if (bare.length) return nothing([...notes, ...bare]);
  const shelf = { ...library, webs: { ...library.webs, ...Object.fromEntries(webs.map((web) => [web.id, web])) }, lives: { ...library.lives, ...Object.fromEntries(lives.map((life) => [life.id, life])) } };
  const findings = [
    ...notes, ...takenNames({ room, webs, lives }, library), ...lives.flatMap((life) => checked(nameOf(life, 'life'), () => checkLife(life))), ...webs.flatMap((web) => checked(nameOf(web, 'web'), () => checkWeb(web, shelf))),
    ...checked(nameOf(room, 'room'), () => checkRoom(fitForChecker(room), shelf)),
  ].filter(({ level, do: todo }) => level === 'wrong' || !/\bsaid\//.test(todo)); // more ways to say it stand in a file of the town, and an assistant cannot write one
  const gate = gateOf({ room, webs, lives });
  findings.push(...unsaidIn({ room, webs, lives }));
  if (gate.goes === 'no' || gate.goes === 'help') findings.push(finding('wrong', nameOf(room, 'room'), 'what it is for', gate.says, gate.instead?.says ?? 'Write another room.'));
  if (findings.some(({ level }) => level === 'wrong')) return nothing(findings);

  let tried = null;
  try {
    tried = tryRoom(room, shelf, { evenings });
    findings.push(...shownBy(tried, room), ...aloneAt(room, shelf));
  } catch (error) { findings.push(finding('wrong', room.id, 'the evenings', `It cannot be played: ${plain(error.message, 160)}`, 'Compare the names in "people", "cast" and "parts" with those in the web.')); }
  if (findings.some(({ level }) => level === 'wrong')) return freeze({ ...nothing(findings), tried });
  return freeze({ room: known(room), webs: freeze(webs), lives: freeze(lives), findings: freeze(findings), tried });
}

/** What a room says about whom it is for is ours; the checker of the engine learns these names when it takes them over. */
export const OURS = freeze(['for', 'does', 'not']);
const fitForChecker = (room) => Object.fromEntries(Object.entries(room).filter(([key]) => !OURS.includes(key)));
const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
/** Kinds of occasion and purposes that nobody knows are left out: they only help to find the room again. */
const known = (room) => freeze({ ...room, ...(room.for && { for: freeze(list(room.for).filter(occasionOf)) }), ...(room.does && { does: freeze(list(room.does).filter((id) => PURPOSES.includes(id))) }), ...(room.not && { not: freeze(list(room.not)) }) });

// --- sending it back --------------------------------------------------------------------------------------------------

const LETTER = 6000;
/** The text that goes back to the assistant: what is wrong, then what is only weak, the same thing said once. Nothing goes back after a no: nobody is talked out of it. */
export function repairFor(findings) {
  if (findings.some(({ at }) => at === DECLINED)) return '';
  const groups = new Map();
  for (const one of [...findings].sort((a, b) => Number(a.level === 'weak') - Number(b.level === 'weak'))) {
    const key = `${one.level}|${one.says.replace(/"[^"]*"/g, '""').replace(/\d+/g, '0')}|${one.do.replace(/"[^"]*"/g, '""')}`;
    groups.set(key, [...(groups.get(key) ?? []), one]);
  }
  const lines = [...groups.values()].map((same) => {
    const [first] = same;
    const places = [...new Set(same.map(({ file, at }) => `${file}, ${at}`))].slice(1, 8);
    return `${first.level === 'wrong' ? 'WRONG' : 'BETTER'}  ${first.file}, ${first.at}: ${first.says} ${first.do}${places.length ? ` The same in: ${places.join('; ')}${same.length > 8 ? ` and ${same.length - 8} more places` : ''}.` : ''}`;
  });
  if (!lines.length) return '';
  const kept = lines.reduce((all, line) => (all.join('\n').length + line.length < LETTER ? [...all, line] : all), []);
  return [
    'A program checked the room and played it two hundred times. This is what it found. "WRONG" keeps the room closed, "BETTER" would make it better.', '',
    ...kept, ...(kept.length < lines.length ? [`(${lines.length - kept.length} more things of the same sort were left out here.)`] : []), '',
    'Correct these, keep everything else as it is, and give back the whole JSON again in one block, complete, with nothing left out and no "…" in it.',
  ].join('\n');
}
