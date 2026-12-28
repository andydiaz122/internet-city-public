// Which goal somebody means by a few typed words. A wrong sure answer would show a false chance, so the city is sure only when a whole
// name of one goal is there and nothing else is left over. Everything else becomes "Did you mean ...?" or "I do not know".
import { knownAbout, REAL } from './goalNames.js';
import { setApart } from './apart.js';

/** Matching settings for goal names.
 *    slips   letters that may be wrong in a word of 5 letters or more: 0, 1 or 2 (2 only from 8 letters on). The first letter has to be right
 *    left    words that nothing explains, at most, beside a sure answer. Even 1 made 30 more wrong answers in 561 lines
 *    having  "get a lawyer" is no wish to be one: ask
 *    near    the least score of a near answer, most: how many of them */
export const TUNING = Object.freeze({ slips: 1, left: 0, having: true, near: 0.45, most: 3 });

const LONGEST = 200; // letters; whoever types more tells a story and is asked back
const MANY = 5000; // typed words that are remembered, because what people type has no end
const words = (text) => new Set(text.split(' '));
// Said by nearly everybody who names a goal, so they tell nothing.
const EMPTY = words('i im id ive ill a an the to too of in at on and be being been become becoming becom get getting gets want wanna wana wants would like really just my me is it that this so very some our we us am as please pls plz ever finally actually someday oneday dream dreams goal wish hope hoping trying how do does can could what are chance chances odds likely possible if will shall should hello hi hey dear ok yes by the');
// Change nothing about which goal it is. They still count when a name needs them.
const HARMLESS = words('go try career job professional professionally good great best successful famous real proper full time fulltime today tomorrow soon now year years next old new first own qualified qualify licensed certified trained train study studying still again maybe one day after school hard big little much long take takes age young later');
// They fit too many things: "lose my virginity" is no "lose weight". Alone they offer a goal only when nothing else was typed.
const DOING = words('lose save stop quit run make learn start build pass finish win earn buy sell open join play read grow find raise launch');
const NUMBERS = { two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', fifteen: '15', twenty: '20', thirty: '30', forty: '40', fifty: '50', hundred: '100' };
const UNITS = { h: 'hours', hr: 'hours', hrs: 'hours', hour: 'hours', lb: 'pounds', lbs: 'pounds', kg: 'kilos', kgs: 'kilos', kilo: 'kilos', kilogram: 'kilos', kilograms: 'kilos', kms: 'km', kilometers: 'km', kilometres: 'km', mins: 'minutes', min: 'minutes' };
// Said in one breath; the single words would count as left over.
const SAID_BESIDE = /\b((id|would|i) (really )?love to|for a living|for real( money)?|one day|some ?day|full ?time|as a (career|job)|(work|working|train|qualify|serve|find work|get a job|get hired|make it|earn a living) as|for good|once and for all|(quit|leave|leaving|quitting) my (day )?job|before i die|more than anything|when i grow up)\b/g;
const HAVING = /\b(get|got|getting|want|wanna|have|like|love) (me |us |myself )?(a|an|some|another|the) /, BEING = /\b(be|being|been|become|becoming|becom|am|as)\b/;
const PERSON = /(er|or|ist|ian|ant|ect|man|woman|star|cop|vet|nurse|pilot|quant|actress|athlete|astronaut|attorney|physician|surgeon)s?$/;

const typed = (text) => text.slice(0, LONGEST).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['\u2019\u02bc`]/g, '').replace(/(\d)[,.](?=\d{3}\b)/g, '$1');
/** The words of a text, numbers and units always written the same way. */
function wordsOf(text) {
  return typed(text).replace(/(\d)(?=[a-z])|([a-z])(?=\d)/g, '$1$2 ').replace(/[^\p{L}\p{N}#]+/gu, ' ').trim().split(' ').filter(Boolean).map((w) => NUMBERS[w] ?? UNITS[w] ?? w);
}

/** Letters that have to change to make one word of the other; two neighbours that changed places count once. */
function slipsBetween(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let older = null, old = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (older && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
    }
    older = old; old = row;
  }
  return old[b.length];
}
// Without this rule "zoologist" was read as a badly written "urologist" and "sawyer" as "lawyer".
const sameStart = (a, b) => a[0] === b[0] || (a[0] === b[1] && a[1] === b[0]);
const allowed = (length, slips) => (slips === 0 || length < 5 ? 0 : length < 8 ? 1 : slips);

// ---- the names of all goals, prepared once for each list

const prepared = new WeakMap();
function indexOf(goals) {
  const kept = prepared.get(goals);
  if (kept?.size === goals.length) return kept;
  prepared.set(goals, build(goals));
  return prepared.get(goals);
}

function build(goals) {
  const uses = new Map(), free = new Map();
  for (const goal of goals) {
    const known = knownAbout(goal.id), weak = new Set((known?.weak ?? []).map((w) => w.toLowerCase())), seen = new Set();
    const add = (text, kind) => {
      const parts = wordsOf(text).filter((w) => !EMPTY.has(w)), key = [...parts].sort().join(' ');
      if (!parts.length || seen.has(key)) return;
      const name = { goal, kind, parts };
      seen.add(key);
      for (const p of new Set(parts)) { if (!uses.has(p)) uses.set(p, []); uses.get(p).push(name); }
    };
    for (const n of goal.names) add(n, weak.has(n.toLowerCase()) ? 'weak' : 'sure');
    for (const n of known?.also ?? []) add(n, 'sure');
    for (const n of known?.ask ?? []) add(n, 'ask');
    free.set(goal.id, new Set((known?.free ?? []).flatMap(wordsOf)));
  }
  // half a name says something only by a word that no other goal has: "planes" does, "make" does not
  const telling = new Set([...uses].filter(([w, names]) => w !== '#' && new Set(names.map((n) => n.goal.id)).size === 1).map(([w]) => w));
  return { uses, telling, free, known: [...uses.keys()], seen: new Map(), size: goals.length };
}

/** Which words of the names a typed word can stand for: Map of name word to 0 (the same), 1 or 2 slips. */
function standsFor(word, index, slips) {
  const key = `${word} ${slips}`;
  if (index.seen.has(key)) return index.seen.get(key);
  const found = new Map();
  if (index.uses.has(word)) found.set(word, 0);
  if (/^\d+$/.test(word)) found.set('#', 0);
  else if (!found.size && word.length >= 4 && !REAL.has(word) && !EMPTY.has(word) && !HARMLESS.has(word)) {
    for (const k of index.known) {
      const most = sameStart(word, k) ? allowed(Math.min(word.length, k.length), slips) : 0, n = most ? slipsBetween(word, k, most) : 1;
      if (n <= most) found.set(k, n);
    }
  }
  if (index.seen.size > MANY) index.seen.clear();
  index.seen.set(key, found);
  return found;
}

// ---- comparing

/** The typed words with what they can stand for. Two neighbours written apart ("rock star" for "rockstar") are tried as well. */
function readTyped(text, index, { slips }) {
  const line = typed(text).replace(SAID_BESIDE, ' '), items = wordsOf(line).map((word, at) => ({ word, at, empty: EMPTY.has(word), fits: standsFor(word, index, slips) }));
  const joined = slips === 0 ? [] : items.slice(0, -1).map((a, at) => ({ at, fits: standsFor(a.word + items[at + 1].word, index, 0) })).filter((j) => [...j.fits.keys()].some((k) => k.length >= 6));
  return { items, joined, line };
}

/** The typed words that can stand for one word of a name: one of them, or two neighbours. */
function wordFor(part, said, used) {
  let best = null;
  for (const item of said.items) if (!used.has(item.at) && item.fits.has(part) && !(best?.slips <= item.fits.get(part))) best = { ats: [item.at], slips: item.fits.get(part) };
  if (best) return best;
  const pair = said.joined.findLast((j) => !used.has(j.at) && !used.has(j.at + 1) && j.fits.has(part));
  return pair ? { ats: [pair.at, pair.at + 1], slips: pair.fits.get(part) } : null;
}

/** How much of one name is there. Every typed word is used once. */
function compareName(name, said) {
  const { parts } = name, used = new Map(); let slips = 0, there = 0;
  for (let p = 0; p < parts.length; p++) {
    const best = wordFor(parts[p], said, used), together = !best && p + 1 < parts.length && said.items.find((i) => !used.has(i.at) && i.word === parts[p] + parts[p + 1]);
    if (together) { used.set(together.at, p); there += 2; p += 1; }
    if (!best) continue;
    for (const at of best.ats) used.set(at, p);
    slips += best.slips; there += 1;
  }
  return there ? { name, used, slips, whole: there === parts.length } : null;
}

/** Typed words that neither the name nor custom explains. */
function leftOver(match, said, index) {
  const known = index.free.get(match.name.goal.id), number = known.has('#');
  return said.items.filter(({ at, word, empty }) => !match.used.has(at) && !empty && !HARMLESS.has(word) && !known.has(word) && !(number && /^\d+$/.test(word))).map((i) => i.word);
}

/** 1: the name and the typed words cover each other; less for a slip, for a name that only touches the goal, for words left out on either side. */
function scoreOf({ name, used, slips, whole }, said) {
  const covered = new Set(used.values()).size, rest = said.items.filter((i) => !i.empty && !used.has(i.at) && !HARMLESS.has(i.word)).length;
  const text = [...used.keys()].some((at) => !said.items[at].empty) ? covered / (covered + rest) : 0.5;
  return (name.kind === 'ask' ? 0.92 : 1) * (1 - 0.06 * slips) * Math.sqrt((whole ? 1 : covered / name.parts.length) * text);
}

const quoted = (text) => `\u201c${text}\u201d`;
/** One plain sentence for the visitor. It quotes only what was typed and the goal's first name, never a phrase of the hand list. */
function whyOf({ name, used, whole, left, slips }, said) {
  const title = quoted(name.goal.names[0]), at = [...used.keys()], here = quoted(said.items.slice(Math.min(...at), Math.max(...at) + 1).map((i) => i.word).join(' '));
  if (!whole) return `${here} may have to do with ${title}.`;
  if (name.kind === 'ask') return `${here} is close to ${title}, but not the same.`;
  if (name.kind === 'weak') return `${here} can mean ${title} or something else.`;
  if (left.length) return `${quoted(left[0])} may change the meaning of ${here}.`;
  if (slips) return `${here} looks like another spelling of ${title}.`;
  return here === title.toLowerCase() ? `You typed ${here}.` : `${here} is another way to say ${title}.`;
}

const onlyHas = (match, said) => HAVING.test(said.line) && !BEING.test(said.line) && PERSON.test(said.items[Math.max(...match.used.keys())].word);

/** Nothing but "lose" or "open" is there, and what was typed beside it is no misspelled word of the same name ("open a caffe"). */
function onlyDoing(match, said, index) {
  if (![...match.used.keys()].every((at) => said.items[at].empty || DOING.has(said.items[at].word))) return false;
  const rest = leftOver(match, said, index), there = new Set(match.used.values()), missing = match.name.parts.filter((_, p) => !there.has(p));
  return rest.length > 0 && !rest.some((w) => w.length > 3 && missing.some((part) => sameStart(w, part) && slipsBetween(w, part, 1) <= 1));
}

/** The best name of every goal that has one in the text, the best goal first. */
function bestOfEach(said, index, { left, having }) {
  const best = new Map(), there = new Set([...said.items, ...said.joined].flatMap((i) => [...i.fits.keys()]));
  for (const { word } of said.items) if (word.length > 5) for (const part of index.known) if (word.startsWith(part)) there.add(part); // two words of a name typed as one
  for (const name of new Set([...there].flatMap((part) => index.uses.get(part) ?? []))) {
    const match = compareName(name, said);
    if (!match || !(match.whole || [...match.used.values()].some((p) => index.telling.has(name.parts[p])))) continue;
    if (onlyDoing(match, said, index)) continue;
    match.score = scoreOf(match, said);
    match.left = match.whole ? leftOver(match, said, index) : [];
    match.clear = match.whole && name.kind === 'sure' && match.left.length <= left && !(having && onlyHas(match, said));
    const before = best.get(name.goal.id);
    if (!before || match.clear > before.clear || (match.clear === before.clear && match.score > before.score)) best.set(name.goal.id, match);
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}

const inside = (a, b) => a.used.size < b.used.size && [...a.used.keys()].every((at) => b.used.has(at));
/** The one goal that is named clearly, or null when two are, neither inside the other. */
function sureOf(found) {
  const clear = found.filter((m) => m.clear), top = clear.filter((m) => !clear.some((o) => o !== m && inside(m, o)));
  return top.length === 1 ? top[0] : null;
}

function check(text, goals, tuning) {
  if (typeof text !== 'string') throw new TypeError('matchGoal needs the typed words as text.');
  if (!Array.isArray(goals) || goals.some((g) => !g || typeof g.id !== 'string' || !Array.isArray(g.names) || !g.names.length || g.names.some((n) => typeof n !== 'string'))) throw new TypeError('matchGoal needs a list of goals, each with an id and its names.');
  for (const key of Object.keys(tuning)) if (!(key in TUNING)) throw new RangeError(`matchGoal knows no setting called ${key}.`);
}

/** @param {string} text what somebody typed
 *  @param {{id:string, names:string[]}[]} goals hand in the same list each time: its names are prepared once
 *  @returns {{sure:object|null, near:{goal:object, score:number, why:string}[], apart:null|'self-harm'|'danger'|'crime'|'health'|'money', nothing:boolean}}
 *    sure: may be shown at once. near: ask "Did you mean ...?", the best first; it holds the sure goal too. apart: words of help come first and
 *    no chance is shown; near is empty then, except for money. nothing: say "I do not know". */
export function matchGoal(text, goals, { tuning = {} } = {}) {
  check(text, goals, tuning);
  const t = { ...TUNING, ...tuning }, index = indexOf(goals), said = readTyped(text, index, t), apart = setApart(text.slice(0, LONGEST));
  const found = said.items.some((i) => !i.empty) ? bestOfEach(said, index, t) : [], sure = apart ? null : sureOf(found);
  const offered = apart && apart !== 'money' ? [] : found; // no "Did you mean lose weight?" for somebody with an eating disorder
  const near = offered.filter((m) => m.score >= t.near).sort((a, b) => (b === sure) - (a === sure) || b.score - a.score).slice(0, t.most)
    .map((m) => ({ goal: m.name.goal, score: Math.round(Math.min(1, m.score) * 100) / 100, why: whyOf(m, said) }));
  return { sure: sure?.name.goal ?? null, near, apart, nothing: !sure && !apart && !near.length };
}
