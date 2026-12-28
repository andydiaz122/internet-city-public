// How much two remarks are alike, going by their words alone. No model and no grammar, only what is certain in everyday
// English: "sold" is "sell", "can't" is "can not", every number is a number, "the old piano" is "it" while the table
// talks about the piano. And what is certainly not the same: "I play" and "you play", "who" and "when".

const words = (text) => text.split(' ');
/** Words that say nothing about what a remark is about. */
const SMALL = new Set(words('a an the and or but if so of to in on at for from by with about as is are was were be been being am do does did have has had i you he she it we they me him her us them my your his its our their this that these those there here what who which when where why how whose not no yes oh well just really very too also then than can could would will should may might must shall get got go going one some any all more most much many like know think say said see want make up out off over again once only own same such up down now ok okay'));
export const wordsOf = (text) => (text.toLowerCase().match(/[\p{L}\p{N}'’]+/gu) ?? []);

const IRREGULAR = Object.fromEntries([
  'sell sold', 'give gave given', 'say said', 'tell told', 'buy bought', 'bring brought', 'pay paid', 'keep kept', 'go went gone', 'get got gotten', 'take took taken', 'make made', 'come came', 'see saw seen',
  'know knew known', 'think thought', 'feel felt', 'leave left', 'lose lost', 'find found', 'meet met', 'run ran', 'sing sang sung', 'write wrote written', 'speak spoke spoken', 'break broke broken', 'fall fell fallen',
  'grow grew grown', 'hear heard', 'hold held', 'stand stood', 'sit sat', 'sleep slept', 'teach taught', 'win won', 'build built', 'lend lent', 'spend spent', 'send sent', 'mean meant', 'begin began begun',
  'drink drank drunk', 'eat ate eaten', 'drive drove driven', 'choose chose chosen', 'forget forgot forgotten', 'wear wore worn', 'catch caught', 'fight fought', 'die died dying dead death', 'steal stole stolen',
  'child children', 'man men', 'woman women', 'wife wives', 'good better best', 'bad worse worst', 'be is are was were am been being', 'do does did done doing', 'have has had having',
].flatMap((row) => { const [first, ...others] = words(row); return others.map((other) => [other, first]); }));

/** Words that mean the same in most rooms. What means the same only in one room belongs into its list of wordings. */
const SAME = Object.fromEntries([
  'work job profession occupation career', 'cost price worth', 'pay offer', 'buy purchase', 'child kid son daughter', 'husband wife partner', 'house home flat apartment', 'begin start', 'end finish', 'big large huge',
  'bit little', 'nice lovely beautiful wonderful cosy cozy great', 'pity shame', 'repair fix mend', 'talk speak chat', 'mother mum mom mummy', 'father dad daddy', 'grandmother grandma granny', 'grandfather grandpa grandad granddad',
  'everybody everyone folks', 'somebody someone', 'anybody anyone', 'place bar pub', 'name called', 'ill sick', 'quick fast', 'hard difficult tough', 'easy simple', 'happy glad', 'angry upset cross', 'afraid scared frightened',
  'sure certain', 'decide decision choose', 'can could will would shall', 'must should', 'fridge refrigerator', 'holiday vacation', 'film movie', 'phone telephone', 'often frequently', 'live lives living',
].flatMap((row) => words(row).map((word) => [word, words(row)[0]])));

const NUMBERS = new Set(words('two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen eighteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million'));

/** A word without its endings: "selling", "sells" and "sold" are "sell", "decided" and "decide" are "decid". */
export function stem(word) {
  const plain = word.toLowerCase().replace(/['’](?:s|re|ve|ll|d|m|t)$/, '');
  const known = IRREGULAR[plain] ?? plain;
  const single = known.replace(/(?<=\w{2})ies$/, 'y').replace(/(?<=ss|x|ch|sh)es$/, '').replace(/(?<=\w{2}[^su])s$/, '');
  const bare = single.replace(/(?<=\w{2})ied$/, 'y').replace(/(?<=\w{3})(?:ing|ed)$/, '');
  const undoubled = bare === single ? bare.replace(/(?<=\w{3})(?:er|ly)$/, '') : bare.replace(/([bdgmnprt])\1$/, '$1');
  return undoubled.replace(/(?<=\w{3})e$/, '');
}
/** The words that say what a remark is about. */
export const contentOf = (text) => new Set(wordsOf(text).filter((w) => !SMALL.has(w) && w.length > 2).map(stem));

const SMALL_STEMS = new Set(['it', '#', ...[...SMALL].map(stem)]);
const kin = Object.fromEntries(Object.entries(SAME).map(([word, first]) => [stem(word), stem(first)]));
/** One name for all words that mean the same. */
const sense = (word) => { if (/^\d/.test(word) || NUMBERS.has(word)) return '#'; const base = stem(word); return kin[base] ?? base; };

const PRONOUN = '(?:i|you|he|she|it|we|they|this|that|there)';
/** Short forms and fixed phrases written out, so that one way of saying a thing is left. */
const WRITTEN_OUT = [
  [/[’`]/g, "'"], [/\bcan't\b|\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/\bshan't\b/g, 'shall not'], [/n't\b/g, ' not'], [/\b(i)'m\b/g, '$1 am'], [/'re\b/g, ' are'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have'], [/\blet's\b/g, 'let us'],
  [/\b(it|that|this|what|who|where|when|how|why|there|here|he|she|everybody|everyone|nobody|somebody|anybody)'s\b/g, '$1 is'], [/\b(i|you|he|she|it|we|they|that|who)'d\b/g, '$1 would'],
  [/\bgonna\b/g, 'going to'], [/\bwanna\b/g, 'want to'], [/\bdunno\b/g, 'do not know'],
  // "Can't you borrow it?" denies nothing.
  [new RegExp(`^((?:and |but |so |well,? |oh,? )*(?:is|are|was|were|do|does|did|can|could|will|would|should|have|has)) not (?=${PRONOUN}\\b)`), '$1 '], [/\bwhy (?:do |can |could )?not (?:you |we |they )?/g, 'why '],
  [/\bwould like\b/g, 'want'], [/\b(?:have|has|had|got|gotta|need|needs|needed|supposed|ought)(?: got)? to\b|\bgotta\b/g, 'must'], [/\bused to\b/g, 'once'], [/\bsecond[- ]hand\b/g, 'used'], [/\bfor a living\b/g, 'for work'], [/\bpass(?:ed)? away\b/g, 'die'],
  [/\b(?:a (?:little )?bit|a little)\b/g, 'bit'], [/\b(?:how come|what for|for what reason|what(?: is|'s) the reason)\b/g, 'why'],
  // Words that change the tone of a sentence and not what it says.
  [/\b(?:(?:kind|sort) of|at all|please|just|really|actually|honestly|simply|maybe|perhaps|probably|already|yet|still|then|now|so|well|though|anyway|ever|even|very|quite|only)\b/g, ' '],
];

const DETERMINED = "(?:the|this|that|these|those|your|our|their|his|her|my|its|\\p{L}+'s)";
const TOLD = '(?:good |nice |old |grand |poor |whole |same |lovely |beautiful |stupid |damn |bloody |real |proper )*';
const PART_OF_A_NAME = '(?! (?:lessons?|teachers?|players?|tuners?|stools?|keys?|music|concerts?|shops?|schools?|songs?|business|stor(?:y|ies)|money|buyers?|owners?)\\b)';
const plainName = (name) => name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Puts "it" for the thing that the table is talking about, by whatever name: "Whose piano is it?" is "Whose is it?". */
export function itFor(names) {
  if (!names?.length) return (text) => text;
  const name = `(?:${[...names].sort((a, b) => b.length - a.length).map(plainName).join('|')})`;
  const whose = new RegExp(`\\bwhose ${name}(?!\\p{L})`, 'gu');
  const one = new RegExp(`(?<!\\p{L})(?:an?|another|any|no) ${TOLD}${name}(?!\\p{L})${PART_OF_A_NAME}`, 'gu');
  const it = new RegExp(`(?<!\\p{L})(?:${DETERMINED} )?${TOLD}${name}(?!\\p{L})${PART_OF_A_NAME}`, 'gu');
  return (text) => text.replace(whose, 'whose').replace(one, (found) => (/\b(?:good|nice|lovely|beautiful|proper)\b/.test(found) ? 'good' : 'one')).replace(it, 'it');
}

const NOT = /^(?:not|never|no|nobody|nothing|neither|nor|without)$/;
/** How many words a "not" turns around, at most up to the next comma: "I can do Sunday, not Monday." */
const REACH = 6;

const PERSON = Object.fromEntries(Object.entries({ i: 'i me my mine myself', you: 'you your yours yourself', he: 'he him his she her hers', it: 'it its this that these those', they: 'they them their theirs' }).flatMap(([who, all]) => words(all).map((word) => [word, who])));
const SAME_PERSON = { i: ['i'], you: ['you'], he: ['he', 'they'], it: ['it', 'they'], they: ['he', 'it', 'they'] };
const ASKS_FOR = [
  ['much', /\bhow (?:much|many)\b|\bwhat (?:do|does|did|is|are|would|will)\b.*\b(?:cost|costs|price|worth|pay|paying|charge)\b/], ['old', /\bhow old\b/], ['when', /\b(?:when|how long|since when|what time|what year)\b/],
  ['who', /\b(?:who|whose|whom)\b/], ['where', /\bwhere\b/], ['why', /\bwhy\b/],
];
const OPENS_A_QUESTION = new RegExp(`^(?:(?:and|but|so|well|oh|ok|okay|hey)[, ]+)*(?:(?:who|whose|what|when|where|why|how|which)\\b|(?:is|are|was|were|do|does|did|can|could|will|would|should|have|has|am|may) (?:${PRONOUN}|the|a|an|any|anybody|anyone|somebody|everybody|your|his|her|their|my|our)\\b)`);

/** A sentence as it is compared: its words with a sign (−1 under a "not", 0 when both), who is in it, what it asks for. */
function taken(text, it, names) {
  const plain = it(WRITTEN_OUT.reduce((now, [form, full]) => now.replace(form, full), text.toLowerCase())).replace(/\s+/g, ' ').trim();
  const signs = new Map();
  const people = new Set();
  let left = 0;
  for (const [part] of plain.matchAll(/[\p{L}\p{N}']+|[.,;:!?]/gu)) {
    if (/^[.,;:!?]$/.test(part) || part === 'but') { left = 0; continue; }
    if (NOT.test(part)) { left = REACH; continue; }
    if (PERSON[part]) people.add(PERSON[part]);
    else if (names.has(part)) people.add('he');
    const word = PERSON[part] === 'it' ? 'it' : sense(part);
    const sign = left > 0 ? -1 : 1;
    signs.set(word, signs.has(word) && signs.get(word) !== sign ? 0 : sign);
    left -= 1;
  }
  const about = new Set([...contentOf(plain)].map((word) => kin[word] ?? word));
  return { signs, people, asks: /\?\s*$/.test(text) || OPENS_A_QUESTION.test(plain), asksFor: ASKS_FOR.find(([, form]) => form.test(plain))?.[0] ?? null, about };
}

/** Whether two sentences speak of different people: "I play", "Do you play?". "We" can be anybody. */
function othersIn(a, b) {
  if (!a.size || !b.size) return false;
  const turned = (x, y) => x.has('i') && !x.has('you') && y.has('you') && !y.has('i');
  return turned(a, b) || turned(b, a) || ![...a].some((one) => SAME_PERSON[one].some((other) => b.has(other)));
}

/** What a likeness is worth when something else speaks against it. */
const AGAINST = Object.freeze({ person: 0.5, asksFor: 0.6, onlyOne: 0.8, form: 0.8, told: 0.65, foreign: 0.85, named: 0.75, small: 0.6, bothSmall: 0.85 });
/** A small word never counts for more than one that stands in every twentieth sentence. */
const SMALL_COUNTS = Math.log(1 + 20) ** 2;

/** Words that are rare among all sentences count more. `often` says in how many of them a word stands. */
const rarity = (often, sentences) => (word) => Math.min(Math.log(1 + sentences / (often.get(word) ?? 0.5)) ** 2, SMALL_STEMS.has(word) ? SMALL_COUNTS : Infinity);
const sizeOf = ({ signs }, rare) => Math.sqrt([...signs.keys()].reduce((sum, word) => sum + rare(word), 0)) || 1;
/** What a shared word adds: a word that only one of the two denies speaks against them, except in a question. */
const shared = (weight, sign, other, asks) => weight * (!asks && sign * other < 0 ? -1 : 1);

/** What is left of a likeness after everything that speaks against it. `all` says that every word of `a` is shared. */
function lessWhat(a, b, asks, all) {
  const own = [...a.about].some((word) => !b.signs.has(word));
  const foreign = own && [...b.about].some((word) => !a.signs.has(word));
  return (othersIn(a.people, b.people) ? AGAINST.person : 1)
    * (a.asksFor === b.asksFor ? 1 : a.asksFor && b.asksFor ? AGAINST.asksFor : AGAINST.onlyOne)
    * (a.asks === b.asks ? 1 : asks && !a.asks ? AGAINST.told : AGAINST.form)
    * (foreign ? AGAINST.foreign : 1)
    // "What does a beer cost?" is not "What does it cost?".
    * (own && !a.people.has('it') && b.people.has('it') ? AGAINST.named : 1)
    // "How are you?" is made of small words only. A remark that brings a word of its own, "How old are you?", is something else.
    * (b.about.size ? 1 : a.about.size ? AGAINST.small : a.signs.size === b.signs.size && all ? 1 : AGAINST.bothSmall);
}

/** So many wordings are taken apart before a page gets a breath. */
const AT_ONCE = 24;
/**
 * Compares a remark with thousands of wordings at once; only those are looked at that share a word with it. Laying them out
 * takes a while, so it is done in small steps (a generator); what it returns at the end does the comparing.
 * @param {{key: string, text: string, asks?: boolean, it?: string[]}[]} rows  wordings, each with the meaning it belongs to;
 *   `it` are the names of the thing that both may call "it"
 * @param {{names?: string[]}} o  people the table may speak of
 * @returns {Generator<void, (text: string) => Map<string, number>>} for every meaning how much its nearest wording is like the
 *   remark, 0 to 1
 */
export function* nearest(rows, { names = [] } = {}) {
  const people = new Set(names.map((name) => name.toLowerCase()));
  const often = new Map();
  const views = new Map();
  const kept = [];
  for (const [i, { text, it }] of rows.entries()) {
    const calls = it?.join('|') ?? '';
    if (!views.has(calls)) views.set(calls, { called: itFor(it), where: new Map() });
    const { called, where } = views.get(calls);
    kept.push(taken(text, called, people));
    for (const [word, sign] of kept[i].signs) {
      often.set(word, (often.get(word) ?? 0) + 1);
      if (!where.has(word)) where.set(word, []);
      where.get(word).push([i, sign]);
    }
    if (i % AT_ONCE === 0) yield;
  }
  const rare = rarity(often, rows.length);
  const sizes = [];
  for (const one of kept) { if (sizes.push(sizeOf(one, rare)) % (8 * AT_ONCE) === 0) yield; }
  const shares = new Float64Array(rows.length);
  return (text) => {
    const best = new Map();
    for (const { called, where } of views.values()) {
      const a = taken(text, called, people);
      const size = sizeOf(a, rare);
      const touched = new Set();
      for (const [word, sign] of a.signs) for (const [i, other] of where.get(word) ?? []) { shares[i] += shared(rare(word), sign, other, rows[i].asks); touched.add(i); }
      for (const i of touched) {
        const { key, asks } = rows[i];
        const alike = shares[i] / (size * sizes[i]);
        // Nothing makes a likeness larger, so most wordings need no closer look.
        if (alike > (best.get(key) ?? 0)) best.set(key, Math.max(best.get(key) ?? 0, alike * lessWhat(a, kept[i], asks, Math.abs(shares[i] - size ** 2) < 1e-9)));
        shares[i] = 0;
      }
    }
    return best;
  };
}
