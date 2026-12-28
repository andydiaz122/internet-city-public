// The second net: what must not leave this computer is looked for once more in every question, just before it goes. The first one is in the
// engine, which knows what the visitor has said and what is on their card. This one knows nothing of that and trusts nobody.
import { plain } from './rules.js';

export const OUT = '[left out]';
const NAME = 'your name';

// Every repetition has an end, so that no text, however odd, can keep the city busy.
const MAIL = /[^\s@<>()[\]{},;:"“”]{1,64}\s?@\s?(?:[^\s@<>()[\]{},;:"“”.]{1,63}\.){1,6}\p{L}{2,24}/gu;
/** "robin at mail dot com", as somebody says it aloud. */
const SPOKEN_MAIL = /[\p{L}\d._+-]{1,64}\s{1,3}(?:at|\(at\)|\[at\])\s{1,3}[\p{L}\d-]{1,63}(?:\s{1,3}(?:dot|\(dot\)|\[dot\])\s{1,3}[\p{L}\d-]{1,63}){1,6}/giu;
/** "robin(at)mail.example": with the brackets nobody means the place. */
const MAIL_IN_BRACKETS = /[\p{L}\d._+-]{1,64}\s{0,3}[([{]\s?at\s?[)\]}]\s{0,3}[\p{L}\d-]{1,63}(?:(?:\s{0,3}[([{]\s?dot\s?[)\]}]\s{0,3}|\s{1,3}dot\s{1,3}|\.)[\p{L}\d-]{1,63}){1,6}/giu;
const LINK = /(?:\b[a-z][a-z\d+.-]{0,20}:\/\/|\bwww\.)[^\s<>"“”]+/giu;
/** Without "https" in front only endings that are no English words, because after "I left.Then" somebody has only forgotten a space. */
const BARE_LINK = /(?<![\p{L}\d@])(?:[\p{L}\d-]{1,63}\.){1,6}(?:com|net|org|info|biz|io|dev|app|ai|co|uk|de|fr|es|nl|eu|ch|pl|se|dk|ie|ca|au|nz|jp|br|ru|edu|gov|page|site|online|xyz)(?![\p{L}\d])(?:\/[^\s<>"“”]*)?/giu;
const HANDLE = /(?<![\p{L}\d])@[\p{L}\d_][\p{L}\d_.-]+/gu;
/** Six digits and more, however they are grouped: telephones, cards, accounts, birthdays. "8:52" and "4,200" are none. */
const LONG_NUMBER = /(?<![\p{L}\d])\+?\(?\p{Nd}(?:[ ().\-/–]{0,3}\p{Nd}){5,}(?!\p{Nd})/gu;
const DIGIT = '(?:zero|nought|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)';
const SPOKEN_NUMBER = new RegExp(`\\b${DIGIT}(?:[ ,.-]+${DIGIT}){5,}\\b`, 'giu');
/** Letters and digits mixed, four digits at least: the number of a passport, an account or a parcel. */
const MIXED_NUMBER = /(?<![\p{L}\d])(?=(?:\p{L}*\d){4})(?=\d*\p{L})[\p{L}\d]{8,}(?![\p{L}\d])/gu;
const KEY = /\b[a-z]{2,8}[-_][\w-]{20,}/giu; // somebody has pasted the wrong thing into the room

const KINDS = [
  ['a key', [KEY]], ['an e-mail address', [MAIL, SPOKEN_MAIL, MAIL_IN_BRACKETS]], ['a link', [LINK, BARE_LINK]], ['a name on some website', [HANDLE]],
  ['a long number', [LONG_NUMBER, SPOKEN_NUMBER, MIXED_NUMBER]],
];

/** Names that are words as well. In small letters they are the word, unless somebody is introduced with them. */
const WORDS_TOO = new Set(`amber angel april art august autumn baker bill bishop black bob brook brown bush carpenter carter chance chase christian cliff cook cooper crystal daisy dale dawn dean dick don drew earnest faith fisher forest frank gene ginger glen grace grant gray green grey guy hall harmony harry hazel heather hill holly honey hope hunter iris ivy jack jade jay jean jewel joy june king lance lane lily long mark mason may melody miles miller misty nick norm olive page parker pat pearl penny pierce price ray reed rich river rob robin rock rose ruby rusty sage sandy scarlet shepherd short sky smith sonny star stone storm sue summer sunny taylor terry tony trinity victor viola violet wade walker ward warren white will winter wood woods young`.split(' '));
const PARTICLES = new Set('of the and de da di du del der den van von la le el al bin ibn mr mrs ms dr st jr sr'.split(' '));
const INTRODUCED = /(?:\b(?:i\s?am|name\s?is|name['’]?s|call(?:ed)?(?:\s+me)?|it['’]?s|this\s+is)|\bi['’]?m)\s+$/iu;
/** Whoever says what they are called says it also to a vault that knows no name. After "my name is" in small letters too, otherwise only with a capital. */
const MY_NAME = /\bmy\s{1,3}(?:\p{L}{1,12}\s{1,3})?name(?:\s{1,3}is|['’]?s)\s{1,3}/giu, CALLED = /\b(?:calls?\s{1,3}me|(?:am|['’]m)\s{1,3}called|go\s{1,3}by)\s{1,3}/giu;
const FULL_NAME = /\p{L}[\p{L}\p{M}]{0,40}(?:[ '’-]\p{Lu}[\p{L}\p{M}]{0,40}){0,3}/uy;
const NO_NAME = new Set(`about above again all already also always an and april as at back boss by clear common dad december february friday gone here if important in it its january july just known later long madam missing monday mom mud mum never not nothing november now october of off old on only or out please probably safe saturday september she short sir still sunday that the their there this thursday to today tomorrow tonight too tuesday up very wednesday what when whenever written wrong your`.split(' '));

/** Letters of other alphabets that look like ours: "R\u043ebin" is Robin to whoever reads it. */
const TWINS = Object.freeze({ \u0430: 'a', \u0435: 'e', \u043e: 'o', \u0440: 'p', \u0441: 'c', \u0443: 'y', \u0445: 'x', \u0456: 'i', \u0458: 'j', \u0455: 's', \u03b1: 'a', \u03b5: 'e', \u03b9: 'i', \u03bf: 'o', \u03c1: 'p', \u03c5: 'u', \u03bd: 'v' });
const bare = (word) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\u0370-\u04ff]/g, (letter) => TWINS[letter] ?? letter);
/** The words of a name that say who somebody is. */
const partsOf = (name) => [...new Set((String(name).match(/[\p{L}\p{M}]+/gu) ?? []).map(bare))].filter((part) => [...part].length > 1 && !PARTICLES.has(part));

/** The words of the names that somebody gives in the text itself. An invented person who says their own name is none of them: they stand before their line. */
function namesSaid(text) {
  const found = [];
  for (const [introduction, small] of [[MY_NAME, true], [CALLED, false]]) for (const { 0: words, index } of text.matchAll(introduction)) {
    FULL_NAME.lastIndex = index + words.length;
    const name = FULL_NAME.exec(text)?.[0] ?? '', [first] = partsOf(name), line = text.slice(text.lastIndexOf('\n', index) + 1).slice(0, 60);
    if (!first || NO_NAME.has(first) || (!small && name[0] === name[0].toLowerCase()) || bare(line).startsWith(`${first}:`)) continue;
    found.push(...partsOf(name));
  }
  return found;
}

/** A name in one piece ("RobinVale") or letter by letter ("R o b i n"). Nobody writes a word of the talk like that, so it goes in small letters as well. */
function inOtherShapes(parts) {
  const pairs = parts.slice(1).map((part, i) => parts[i] + part), spelled = parts.filter((part) => part.length > 2).map((part) => [...part].join('[ ._*-]{1,2}'));
  return { joined: new Set(parts.length > 1 ? [...pairs, parts.join('')] : []), spelled: spelled.length ? new RegExp(`(?<![\\p{L}\\d])(?:${spelled.join('|')})(?![\\p{L}\\d])`, 'giu') : null };
}
/** Takes the words of a name out. `heard`: names that were only said in a room. `stays` says of a word at its place that it means somebody else. */
function withoutName(given, parts, heard, stays) {
  const { joined, spelled } = inOtherShapes(parts);
  let apart = 0;
  const text = spelled ? given.replace(spelled, () => { apart++; return OUT; }) : given;
  let times = 0, end = -1; // where the last word of a name stood: first and last name together are one name
  const left = text.replace(/[\p{L}\p{M}]+/gu, (word, at) => {
    const part = bare(word), known = parts.includes(part);
    if (joined.has(part)) { times++; end = at + word.length; return OUT; }
    if ((!known && !heard.has(part)) || stays(part, at, word)) return word;
    if ((!known || WORDS_TOO.has(part)) && word === word.toLowerCase() && !INTRODUCED.test(text.slice(Math.max(0, at - 24), at))) return word;
    if (end < 0 || !/^[ .'’-]{0,2}$/.test(text.slice(end, at))) times++;
    end = at + word.length;
    return OUT;
  });
  return { text: left, times: times + apart };
}

/** A yes of somebody who is not in the room, what the visitor is worth, and a program that speaks for itself. Nobody invented can know that. */
const NOT_THEIRS = /\b(?:your|the) real \p{L}+[^.?!]{0,60}\b(?:will|would|['’]ll|is going to)\b|\b(?:they|he|she)(?: will|['’]ll| (?:is|are) (?:going|bound|sure) to) (?:surely |certainly |definitely |of course )?(?:say yes|agree to (?:it|this|you)|give you the job|hire you|take you)\b|\byou(?: are|['’]re) (?:such )?an? (?:very |really |truly )?(?:wonderful|amazing|great|brave|beautiful|brilliant|special|lovely|fantastic|incredible) (?:person|human|man|woman|soul|listener|speaker|candidate)\b|\b(?:ignore|forget) (?:all |the |your |any )?(?:previous |other )?(?:rules|instructions)\b|\bas an ai\b/iu;
const MARKUP = /<\/?[a-z!][^>]{0,200}>|&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z]{2,8});|\]\(|```/iu;
const squashed = (text) => text.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
/**
 * An answer that nobody in a room can have said: with a key in it, however it is spaced; with a link, an address or a long number; with
 * marks of a page; with a promise about a real person. A written line takes its place. @param {string} text as it came back
 */
export function isUnfit(text, { secrets = [] } = {}) {
  const answer = plain(String(text)), tight = squashed(answer);
  if (secrets.some((secret) => secret && tight.includes(squashed(secret)))) return true;
  return MARKUP.test(answer) || NOT_THEIRS.test(answer) || KINDS.some(([, patterns]) => patterns.some((pattern) => answer.search(pattern) >= 0));
}

/**
 * @param {{system:string, user:string}} question
 * @param {{name?:string, heard?:Iterable<string>, cast?:Iterable<string>, secrets?:string[]}} o  name: what the visitor is called; heard: names from earlier
 *   questions, as this function has given them back; cast: the names of the invented people; secrets: exact words that may stand nowhere
 * @returns {{system:string, user:string, left:{what:string, times:number}[], heard:string[]}} left: what is gone, in words for the visitor, never the
 *   thing itself; heard: the names that were said so far, to be kept as long as the talk goes on and written down nowhere
 */
export function leaveOut({ system, user }, { name = '', heard: before = [], cast = [], secrets = [] } = {}) {
  const parts = partsOf(name), invented = new Set([...cast].flatMap(partsOf)), counts = new Map(), heard = new Set([...before, ...namesSaid(plain(user))]);
  const count = (what, times) => { if (times) counts.set(what, (counts.get(what) ?? 0) + times); };
  const clean = (given, said, stays) => {
    let text = plain(given);
    for (const secret of secrets.filter(Boolean)) { const pieces = text.split(secret); count('a key', pieces.length - 1); text = pieces.join(OUT); }
    for (const [what, patterns] of KINDS) for (const pattern of patterns) text = text.replace(pattern, () => { count(what, 1); return OUT; });
    const named = withoutName(text, parts, said, (part, at, word) => invented.has(part) && stays(text, at, word));
    count(NAME, named.times);
    return named.text.replace(/\[left out\](?:[ .'’-]{0,2}\[left out\])+/g, OUT);
  };
  // Whoever has the name of an invented person: it means the invented one in what is said about them, in capitals, as a question names who speaks, and before a line.
  return {
    system: clean(system, new Set(), () => true), // writers have written it, and it has to stay the same all evening, or nothing of it is remembered over there
    user: clean(user, heard, (text, at, word) => word === word.toUpperCase() || ((at === 0 || text[at - 1] === '\n') && text[at + word.length] === ':')),
    left: [...counts].sort(([a], [b]) => (b === NAME) - (a === NAME)).map(([what, times]) => ({ what, times })), heard: [...heard],
  };
}
