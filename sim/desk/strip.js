// A room without the person who wished for it. What was said at the desk stays there: names, places, firms, streets, numbers,
// dates, sentences somebody quoted, and every word that is not ordinary. In a line that may name something from the visitor's
// card a slot takes its place ({company}, {dread}); everywhere else a word that points to nobody.
//
// It works by what may stay, not by what must go: a list of private things would always miss one. And at the end everything is
// looked through once more; if a detail is still there the room is held back instead of let out.
import { GUESSES } from '../guess.js';
import { apart } from '../hearing.js';
import { RUNGS } from '../mind.js';
import { ACTS, DEEDS } from '../moves.js';
import { isPrivate } from '../private.js';
import { PURPOSES, SETS, SLOT_NAMES } from '../room.js';
import { aimsAt, gateOf, isDelicate } from './gate.js';
import { SHAPES } from './known.js';
import { readingOf } from './wish.js';
import { digitsIn, isOrdinary, numbersIn, plain, sentencesOf, spelled, spellings, squash, wordsIn } from './words.js';

const freeze = Object.freeze;
const PIECE = 4, JOINED = 5, RUN = 4, LONG_RUN = 7, LONGEST = 15, MISSPELLED = 6; // letters from which on one wrong letter still means the same name
/** "14.3." is a day and a month, and not fourteen and a bit. */
const DATE = /(?<![\d.])(\d{1,2})\.\s?(?:0?[1-9]|1[0-2])\.(?!\d)/g;
const daysIn = (text) => [...text.matchAll(DATE)].map(({ 1: day }) => Number(day)).filter((day) => day > 12 && day < 32);
/** Units with which even a small number tells something: "for three years", "two kids". */
const TELLING = /^(?:year|month|week|day|hour|minute|kid|child|children|son|daughter|time|money|percent|cat|dog|room|floor|km|kilometre|mile|metre|kilo|euro|dollar|pound)$/;
const isCount = ({ value, unit }) => value < 13 && Number.isInteger(value) && !TELLING.test(unit ?? '');

const cardWord = freeze({ company: 'the firm', town: 'the town', job: 'the job', field: 'the field', thing: 'that', wish: 'that', name: 'the visitor' });
const runs = (words, length) => words.slice(0, Math.max(0, words.length - length + 1)).map((_, i) => words.slice(i, i + length).join(' '));
const bareWords = (text) => wordsIn(text).map((word) => squash(word)).filter(Boolean);
/** Names made of ordinary words: "Hope", "Mill Lane". Told by the capital in the middle of a sentence. */
const capitals = (text) => sentencesOf(text).flatMap((sentence) => [...sentence.matchAll(/(?<=[\p{L}\p{N},;:'"-] ?)\p{Lu}[\p{L}'-]+/gu)].filter(({ index }) => index > 0).map(([word]) => word.replace(/'s$/, ''))).filter((word) => !/^I(?:'\w+)?$/.test(word));

/**
 * Everything in a wish by which somebody could be recognised.
 * @returns {{ words: Map<string, {slot, was}>, codes: Set, names: Set, numbers: Set, counts: Set, written: string[], digits: string[], quoted: Set, long: Set, dread: string[] }}
 */
export function detailsOf(wish) {
  const card = wish.card ?? {};
  const texts = [wish.said, wish.fears, ...(wish.quotes ?? []), ...Object.values(card), ...(wish.asked ?? []).flatMap(({ answer }) => answer ?? [])].map((text) => plain(text)).filter(Boolean);
  const slotOf = new Map(Object.keys(cardWord).filter((slot) => card[slot]).flatMap((slot) => bareWords(card[slot]).map((word) => [word, slot])));
  const words = new Map(texts.flatMap((text) => wordsIn(text)).filter((word) => !isOrdinary(word) && squash(word).length > 1).flatMap((word) => { const name = word.replace(/'s$/, ''); return spellings(name).map((form) => [form, freeze({ slot: slotOf.get(squash(name)) ?? null, was: word })]); }));
  // "B12" and "SW1A" are neither word nor number.
  const codes = texts.flatMap((text) => text.match(/(?<![\p{L}\d])(?=[\p{L}]*\d)(?=\d*\p{L})[\p{L}\d]{3,}/gu) ?? []).map(squash).filter((code) => !/^\d+(?:st|nd|rd|th|k|am|pm|s)$/.test(code));
  const numbers = texts.flatMap((text) => numbersIn(text));
  const quoted = [...texts.flatMap((text) => [...text.matchAll(/"([^"]{8,})"/g)].map(([, inner]) => inner)), ...(wish.quotes ?? []), wish.fears, card.dread, card.note, card.need1, card.need2, card.need3].filter(Boolean);
  return freeze({
    words, codes: new Set(codes), names: new Set([...texts.flatMap(capitals), ...['company', 'town', 'name'].flatMap((slot) => (card[slot] ? plain(card[slot]).split(' ') : []))].filter((word) => /^\p{Lu}/u.test(word) && isOrdinary(word))),
    numbers: new Set([...numbers.filter((one) => !isCount(one)).map(({ value }) => value).filter((value) => value > 12 || !Number.isInteger(value)), ...texts.flatMap(daysIn)]), counts: new Set(numbers.filter((one) => one.value < 13 && !isCount(one)).map(({ value, unit }) => `${value} ${unit}`)),
    written: numbers.filter((one) => !isCount(one) && Number.isInteger(one.value)).map(({ value, unit }) => squash(`${spelled(value)}${value < 13 ? ` ${unit}s` : ''}`)), digits: [...new Set(texts.flatMap(digitsIn))].filter((run) => !/^0+$/.test(run)),
    quoted: new Set(quoted.flatMap((text) => { const said = bareWords(text); return said.length < RUN ? (said.length > 2 ? [said.join(' ')] : []) : runs(said, RUN); })), long: new Set(texts.flatMap((text) => runs(bareWords(text), LONG_RUN))), dread: bareWords(card.dread ?? wish.fears ?? ''),
  });
}

/** A text without its marks, and where each letter stood: so that "K o w-alski" is found as well. */
function bare(text) {
  let letters = '';
  const at = [];
  for (let i = 0; i < text.length; i++) for (const c of squash(text[i])) { letters += c; at.push(i); }
  return { letters, at };
}

/** Where a text holds a detail: `[{ from, to, kind, slot }]`. */
export function hitsIn(raw, details) {
  const text = String(raw);
  const hits = [];
  const add = (from, to, kind, slot = null) => hits.push({ from, to, kind, slot });
  const long = [...details.words.keys()].filter((word) => word.length >= JOINED);
  for (const { 0: token, index } of text.matchAll(/\p{L}[\p{L}\p{M}'’-]*/gu)) {
    const word = squash(token.replace(/['’]s$/, ''));
    // "Jörg's shed" is "jorgs-shed" as an id.
    const known = details.words.get(word) ?? (isOrdinary(token) ? undefined : details.words.get(word.replace(/s$/, '')));
    if (known) add(index, index + token.length, 'word', known.slot);
    else if (word.length >= PIECE && !isOrdinary(token)) {
      const whole = long.find((one) => one.startsWith(word) || one.endsWith(word)) ?? (word.length >= MISSPELLED ? long.find((one) => one.length >= MISSPELLED && apart(one, word, 1) < 2) : undefined);
      if (whole) add(index, index + token.length, 'word', details.words.get(whole).slot);
    }
    if (details.names.has(token.replace(/['’]s$/, ''))) add(index, index + token.length, 'name');
  }
  const { letters, at } = bare(text);
  for (const code of details.codes) for (let i = letters.indexOf(code); i >= 0; i = letters.indexOf(code, i + 1)) add(at[i], at[i + code.length - 1] + 1, 'number');
  for (const word of long) for (let i = letters.indexOf(word); i >= 0; i = letters.indexOf(word, i + 1)) add(at[i], at[i + word.length - 1] + 1, 'word', details.words.get(word).slot);
  // A short name pulled apart, "Z o ë": only where it begins and ends like a word, or half of all words would hold one.
  const free = (i) => !/[\p{L}\p{N}]/u.test(text[i] ?? ' ');
  for (const word of details.words.keys()) if (word.length > 2 && word.length < JOINED) for (let i = letters.indexOf(word); i >= 0; i = letters.indexOf(word, i + 1)) { const [from, to] = [at[i], at[i + word.length - 1] + 1]; if (free(from - 1) && free(to)) add(from, to, 'word', details.words.get(word).slot); }
  // "about-fourteenthousand": numbers written out without a space between the words, as in an id.
  const without = letters.replace(/(?<!thous)and/g, (and) => ' '.repeat(and.length));
  const tight = [...without].map((c, i) => [c, at[i]]).filter(([c]) => c !== ' ');
  const run = tight.map(([c]) => c).join('');
  for (const form of details.written) for (let i = run.indexOf(form); i >= 0; i = run.indexOf(form, i + 1)) if (!/(?:hundred|thousand)$/.test(run.slice(0, i))) add(tight[i][1], tight[i + form.length - 1][1] + 1, 'number');
  for (const { 0: date, 1: day, index } of text.matchAll(DATE)) if (details.numbers.has(Number(day))) add(index, index + date.length, 'number');
  const numbers = numbersIn(text);
  for (const one of numbers) if (details.numbers.has(one.value) || details.counts.has(`${one.value} ${one.unit}`)) add(one.from, one.to, 'number');
  for (const { from, to, digits } of digitRuns(text, numbers)) if (details.digits.some((run) => run.includes(digits) || digits.includes(run))) add(from, to, 'number');
  const said = [...text.matchAll(/\p{L}[\p{L}'’-]*/gu)].map((match) => ({ word: squash(match[0]), from: match.index, to: match.index + match[0].length }));
  for (const [set, length] of [[details.quoted, 3], [details.quoted, RUN], [details.long, LONG_RUN]]) for (let i = 0; i + length <= said.length; i++) if (set.has(said.slice(i, i + length).map(({ word }) => word).join(' '))) add(said[i].from, said[i + length - 1].to, 'quote');
  return hits.sort((a, b) => a.from - b.from || b.to - a.to);
}
/** Strings of digits of three or more, also spelled one by one: "five five five". */
function digitRuns(text, numbers) {
  const written = [...text.matchAll(/\d(?:[ ()./,-]{0,3}\d)*/g)].map((match) => ({ from: match.index, to: match.index + match[0].length, digits: match[0].replace(/\D/g, '') }));
  const spelled = [];
  for (const { value, from, to } of numbers) {
    const last = spelled.at(-1);
    if (value > 9 || !Number.isInteger(value)) continue;
    if (last && /^[\s,-]*$/.test(text.slice(last.to, from))) { last.digits += value; last.to = to; } else spelled.push({ from, to, digits: String(value) });
  }
  return [...written, ...spelled].filter(({ digits }) => digits.length > 2 && !/^0+$/.test(digits));
}

/** Hits that overlap, or stand side by side and mean the same: "Brightwater Dairy" is one firm. */
function joined(text, hits) {
  return hits.reduce((all, hit) => {
    const last = all.at(-1);
    if (last && (hit.from < last.to || (hit.slot === last.slot && hit.kind === last.kind && /^[\s-]*$/.test(text.slice(last.to, hit.from))))) return [...all.slice(0, -1), { ...last, slot: last.slot ?? hit.slot, to: Math.max(last.to, hit.to) }];
    return [...all, hit];
  }, []);
}

/** A word that points to nobody and still fits where the other one stood. */
function neutral(text, { from, to, kind }) {
  const goesOn = /^\s+\p{L}/u.test(text.slice(to));
  if (kind === 'quote') return 'what was said';
  if (kind === 'number') return goesOn ? 'some' : 'that much';
  if (/\b(?:in|to|from|at|near|of)\s+$/i.test(text.slice(0, from)) && /^\p{Lu}/u.test(text.slice(from))) return 'another place';
  return /^\p{Lu}/u.test(text.slice(from)) ? 'somebody' : goesOn ? '' : 'thing';
}
const capital = (was, now) => (/^\p{Lu}/u.test(was) ? now.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : now);
/** Takes the hits out of a text. `say(hit)` gives the word for one of them, or nothing for the neutral one. */
function without(text, hits, say) {
  let done = '';
  let end = 0;
  for (const hit of joined(text, hits)) { done += text.slice(end, hit.from) + (say(hit) ?? neutral(text, hit)); end = hit.to; }
  return (done + text.slice(end)).replace(/\s+/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
}

/** Fields that hold names of things in the file, and fields whose words are said aloud. */
const NAMES = new Set(['format', 'id', 'who', 'to', 'act', 'on', 're', 'own', 'opens', 'after', 'yes', 'no', 'denies', 'wants', 'reason', 'life', 'manner', 'webs', 'begins', 'people', 'heard', 'pleases', 'offends', 'expects', 'listensFor', 'rung', 'notes', 'without', 'purpose', 'set', 'card', 'count', 'only', 'mood', 'they', 'language', 'for', 'does', 'has', 'lacks', 'ends']);
const SPOKEN = new Set(['says', 'cold', 'again', 'lines', 'touch', 'reacts', 'back', 'resume', 'asked', 'more', 'why', 'how', 'when', 'where', 'mean', 'you', 'dodge', 'told', 'sounds', 'others']);
const KEYS_ARE_NAMES = new Set(['cast', 'reasons', 'given', 'warmth', 'trust', 'temper', 'set', 'told', 'others']);
const FIELD_NAMES = new Set(Object.values(SHAPES).flatMap(Object.keys));
/** Is this the name of a field, or a name that somebody chose? "patience" is a field of a room, and under "others" it is a person. */
const isChosen = (name, path) => KEYS_ARE_NAMES.has(path.at(-1)) || path.at(-2) === 'cast' || !FIELD_NAMES.has(name);
const LOOKS_LIKE_ID = /^[@a-z0-9]+(?:[-:/.@][a-z0-9]+)*$/i;
/** Words of the format itself. They are the same in every room and tell nothing about anybody. */
const OURS = new Set([...ACTS, ...DEEDS, ...PURPOSES, ...SETS, ...SLOT_NAMES, ...RUNGS, ...Object.keys(GUESSES), 'room/1', 'web/1', 'life/1', 'joke', 'news', 'soft', 'dry', 'story', 'object', 'any', 'none', 'she', 'he', 'they', 'en', 'typed', 'spoken', 'stands', 'example', 'own', 'result', 'number', 'plan']);
/** What stands where nothing usable is left of a line: anybody can say it at any time. */
const NOTHING_LEFT = 'Well. That is how it is.';
/** Names for people whose own name came from the visitor's life. */
const INVENTED = freeze(['Vera', 'Anton', 'Ida', 'Konrad', 'Nora', 'Emil', 'Lena', 'Oskar', 'Greta', 'Viktor']);

/** Everybody in the draft whose name is a detail gets another one, the same wherever they are spoken of. */
function renamed({ room, lives }, details) {
  const people = [...lives, ...(Array.isArray(room?.people) ? room.people.filter((one) => typeof one === 'object') : [])].map((one) => one?.name).filter((name) => typeof name === 'string' && hitsIn(name, details).length);
  const free = INVENTED.filter((name) => !details.words.has(squash(name)));
  return new Map([...new Set(people)].flatMap((name, i) => bareWords(name).map((word) => [word, free[i % free.length]])));
}

/** An id as somebody would say it: every sign between two words is a space, only in "43-5k" the hyphen is a point. */
const asSaid = (id) => id.replace(/[-:/.@]/g, ' ').replace(/(?<=\d) (?=\d+ ?(?:k|grand|thousand|million)\b)/g, '.');

function cleaner(details, names) {
  const out = [];
  const ids = new Map();
  const wordFor = (text, spoken) => ({ from, to, kind, slot }) => {
    const name = kind !== 'number' && kind !== 'quote' && names.get(squash(text.slice(from, to).split(/\s/)[0].replace(/['’]s$/, '')));
    return name || (slot ? (spoken && SLOT_NAMES.includes(slot) ? `{${slot}}` : cardWord[slot]) : undefined);
  };
  // "Hope" and "Mark" are told by their capital, and an id has none: there every such word counts.
  const named = new Set([...details.names].map((name) => squash(name)));
  const isNamed = (part) => part.split('-').map((word) => squash(word)).some((word) => named.has(word) || named.has(word.replace(/s$/, '')));
  /** The same name gets the same new name everywhere, so that every tie still holds. Longer than any word means that several were written as one. */
  const isGlued = (part) => part.split('-').some((word) => word.length > LONGEST && !isOrdinary(word));
  const cleanId = (id) => id.split(/([:/.@])/).map((part) => {
    if (!part || !(isGlued(part) || isNamed(part) || hitsIn(asSaid(part), details).length)) return part;
    if (!ids.has(part)) ids.set(part, `something-${String.fromCharCode(97 + (ids.size % 26))}${ids.size > 25 ? Math.floor(ids.size / 26) : ''}`);
    return ids.get(part);
  }).join('');

  function cleanText(text, path, spoken) {
    const hits = hitsIn(text, details);
    if (!hits.length) return text;
    out.push(freeze({ at: path.join(', '), kinds: freeze([...new Set(hits.map(({ kind }) => kind))]) }));
    const said = bareWords(text);
    if (spoken && details.dread.length > 2 && said.filter((word) => details.dread.includes(word)).length >= 0.7 * Math.max(said.length, details.dread.length)) return '{dread}';
    const kept = sentencesOf(text).filter((sentence) => !hitsIn(sentence, details).length);
    const named = hits.every(({ slot, from, to }) => slot || names.has(squash(text.slice(from, to).replace(/['’]s$/, ''))));
    const now = kept.length && !named ? kept.join(' ') : spoken && !named ? NOTHING_LEFT : capital(text, without(text, hits, wordFor(text, spoken)));
    // Taking words out can bring others together that belong to a detail: once more, and then nothing of it stays.
    return hitsIn(now, details).length ? without(now, hitsIn(now, details), () => undefined) : now;
  }

  function clean(value, path, spoken) {
    const key = path.at(-1);
    if (typeof value === 'string') return OURS.has(value) ? value : (NAMES.has(key) || path.at(-3) === 'cast') && LOOKS_LIKE_ID.test(value) ? cleanId(value) : cleanText(value, path, spoken);
    if (typeof value === 'number') return key === 'age' && details.numbers.has(value) ? undefined : value;
    if (Array.isArray(value)) return cleanList(value, path, spoken);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([name, inner]) => [isChosen(name, path) ? cleanId(name) : name, clean(inner, [...path, name], spoken || SPOKEN.has(name))]).filter(([, inner]) => inner !== undefined));
  }
  /** Where there are several ways to say something, those without a detail are enough. */
  function cleanList(value, path, spoken) {
    const least = path.at(-1) === 'like' ? 3 : 1;
    const good = value.filter((one) => typeof one !== 'string' || NAMES.has(path.at(-1)) || !hitsIn(one, details).length);
    if (value.every((one) => typeof one === 'string') && good.length < value.length && good.length >= least) { out.push(freeze({ at: path.join(', '), kinds: freeze(['left out']) })); return good.map((one) => clean(one, path, spoken)); }
    return value.map((one, i) => clean(one, typeof one === 'string' ? path : [...path.slice(0, -1), `${path.at(-1)} ${one?.id ? cleanId(String(one.id)) : i + 1}`], spoken)).filter((one) => one !== undefined);
  }
  return { clean, out };
}

/** Everything in a file that somebody has written: texts, ids, and the names of fields where those can be chosen. */
const everyText = (value, path = []) => (typeof value === 'string' ? (OURS.has(value) ? [] : [value]) : Array.isArray(value) ? value.flatMap((one) => everyText(one, path)) : value && typeof value === 'object'
  ? Object.entries(value).flatMap(([key, inner]) => [...(isChosen(key, path) ? [key] : []), ...everyText(inner, [...path, key])]) : []);
const holdsDetail = (text, details) => hitsIn(text, details).length > 0 || (LOOKS_LIKE_ID.test(text) && hitsIn(asSaid(text), details).length > 0);

/**
 * @param {object} draft  `{ room, webs, lives }`, or a room by itself
 * @param {object} wish   wish/1, with all that somebody has said at the desk
 * @returns {{ room, webs, lives, out, left }}  `out`: where something was taken out, and of what kind, never the thing itself.
 *   `left`: how many places could not be cleaned; then `room` is null and nothing may be shared
 */
export function strip(draft, wish) {
  const details = detailsOf(wish);
  const { room = null, webs = [], lives = [] } = draft?.format?.startsWith('room/') ? { room: draft } : draft;
  const { clean, out } = cleaner(details, renamed({ room, lives }, details));
  const now = { room: room && clean(room, ['room'], false), webs: webs.map((web) => clean(web, ['web'], false)), lives: lives.map((life) => clean(life, ['life'], false)) };
  const left = everyText(now).filter((text) => holdsDetail(text, details)).length;
  if (left) return freeze({ room: null, webs: freeze([]), lives: freeze([]), out: freeze(out), left });
  return freeze({ room: now.room, webs: freeze(now.webs), lives: freeze(now.lives), out: freeze(out), left: 0 });
}

/** What stays at the desk even where nobody could be recognised by it: how somebody is, what they believe, what they owe. */
const STAYS = /\b(?:doctors?|hospital|clinic|blood|ill(?:ness)?|sick\w*|therap\w*|anxiety|pills?|medic\w*|operation|baby|alcohol|drinks|drinking|drunk|sober|drugs?|died|death|dying|funeral|god|pray\w*|religio\w*|vot(?:e|es|ed|ing)|visa|immigra\w*|prison|police|court|debts?|bankrupt\w*)\b/i;
const INSTEAD = freeze({ company: 'a firm', town: 'a town', job: 'a job', field: 'a trade', thing: 'something', wish: 'something', name: 'somebody' });
/**
 * What somebody has said, as it may be shown to a stranger: whole sentences, with three dots for whatever points to somebody.
 * Private ones are left out, and so is what they are afraid of and what others have said to them.
 *
 * Nothing goes along while the desk has not understood what kind of occasion it is, nor where it is about something that hurt
 * somebody, where somebody stands weaker or has said no, and never a sentence that says what somebody else is to do in the end.
 * The gate misses most wishes that hide what they are after; without those words nobody writes a room for it.
 */
export function told(wish) {
  const { kind: occasion } = readingOf(wish);
  if (!occasion?.sure || !occasion.quote || gateOf(wish).goes !== 'play' || isDelicate(wish.said)) return [];
  const details = detailsOf(wish);
  const kept = [wish.fears, wish.card?.dread, ...(wish.quotes ?? [])].map((text) => squash(text ?? '')).filter(Boolean);
  const stays = (sentence) => aimsAt(sentence) || isPrivate(sentence) || STAYS.test(sentence) || /"/.test(sentence) || kept.some((text) => squash(sentence).includes(text));
  return sentencesOf(wish.said).filter((sentence) => !stays(sentence)).map((sentence) => {
    const hits = joined(sentence, hitsIn(sentence, { ...details, long: new Set(), quoted: new Set() }));
    const now = without(sentence, hits, ({ slot }) => INSTEAD[slot] ?? '…').replace(/…(?:[\s,'-]*…)+/g, '…').replace(/…\./g, '…');
    // "We live in a town with …" helps nobody: with something taken out, a sentence has to speak of the occasion or of somebody there.
    const { kind, who } = readingOf(sentence);
    const helps = !hits.length || kind || who.length;
    return !helps || hits.length * 3 > wordsIn(sentence).length || wordsIn(now).length < 3 ? null : now;
  }).filter(Boolean);
}
