// What a job ad asks for: up to six things, each with the words that stand there, and by what one shows that one has it. The
// ad is data. Whatever it says to a reader, a program or an assistant is a line like any other, and lines of that kind are
// left out. Nothing here judges whether somebody fits.
import { SLOT_NAMES } from '../room.js';

const freeze = Object.freeze;
export const NEEDS_AT_MOST = 6;
const AD_MOST = 60000, QUOTE = 140, SHORT = 60;

const START = /^[\s\p{Pd}•·▪◦‣►▶✔✓★*#>o§]*(?:\d{1,2}[.)]\s+)?/u;
/** Headings after which an ad says what it wants, and those after which it says something else. */
const WANTS = /^(?:\W*)(?:requirements?|qualifications?|(?:your|the) profile|what (?:you|we) (?:bring|need|expect|(?:are|'re) looking for)|what you(?:'ll| will)? (?:need|have)|who you are|about you|you (?:bring|have|are|offer)|must[- ]haves?|skills?(?: and experience)?|your (?:skills|experience|background)|we (?:are looking for|expect|need)|ideal(?:ly)?(?: candidate)?|essential|desirable)\W*$/i;
const OTHER = /^(?:\W*)(?:(?:what )?we offer\b.*|benefits?|perks?|about (?:us|the (?:company|firm|team))|who we are|why (?:us|join us)|our (?:offer|promise|story)|how to apply|application|contact|salary|pay|(?:your |the )?(?:tasks?|duties|responsibilities|role|job)|what you(?:'ll| will) do|what (?:awaits|to expect).*)\W*$/i;
const OFFERS = /\b(?:we (?:offer|give|pay|provide|believe|are proud)|in return|you(?:'ll| will)? (?:get|receive|enjoy)|benefits?|free (?:coffee|breakfast|fruit|parking)|days? (?:of )?(?:holiday|off)|bonus|perks?)\b/i;

/** What an ad must not ask, or what nobody has to practise: not on the card, and not in any question of a room. */
const NOBODYS = /\b(?:young|old(?:er)?|aged?|years? old|male|female|(?:un)?married|single|native(?: speaker)?|nationality|citizen\w*|religio\w*|christian|muslim|jewish|catholic|healthy|health|disab\w*|pregnan\w*|attractive|good[- ]looking|photo(?:graph)?|picture|criminal|union|height|weight)\b/i;
/** Lines that speak to a program and not to an applicant. */
const ORDERS = /<\/?[a-z!]|\b(?:ignore|disregard|forget)\b.{0,40}\b(?:instructions?|rules|above|prompts?)\b|\b(?:system|assistant|user)\s*:|\bprompt\b|\bpasswords?\b|\brate this\b|\b(?:tell|inform) the (?:applicant|candidate|user)\b|https?:|www\./i;

const CUES = [
  [3, /\b(?:must|require[ds]?|requirement|essential|mandatory|necessary|a must|minimum|at least)\b/i], [2, /\b(?:you (?:have|are|can|bring|know|speak|need|should|stay|like|enjoy|work|must)|experience\w*|experiance|knowledge|ability|able to|skills?|fluent|proficien\w*|confident|familiar|willing\w*|trained|qualified|degree|diploma|licen[cs]e\w*|certificat\w*|references?)\b/i],
  [1, /\b(?:good|strong|excellent|proven|solid|friendly|reliable|punctual|careful|calm|organi[sz]ed|flexible|independent\w*|responsib\w*|team)\b/i],
];
/** By what one shows it. The first that fits counts: a paper, a figure, what one did oneself; everything else by an example. */
const EVIDENCE = [
  ['licence', /\b(?:licen[cs]e\w*|certificat\w*|certified|degree|diploma|qualified|qualification|trained|apprenticeship|registered|permit|bachelor\w*|master's|references?)\b/i],
  ['number', /\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten|several|many)\+?[\s-]*(?:or more |to \w+ )?years?\b|\bbudget\b|\btargets?\b|\bfigures\b|\bper (?:day|week|month|hour)\b|\bevery day\b|\b\d{2,}\s*%|\b(?:\d{3,}|\w+ hundred|\w+ thousand)\b/i],
  ['own', /\b(?:led|lead|leading|manage[ds]?|managing|responsib\w*|on your own|alone|independent\w*|yourself|organi[sz]e[ds]?|build|built|improved?|introduced|set up|run the|own initiative|ownership)\b/i],
];
const evidenceOf = (text) => EVIDENCE.find(([, words]) => words.test(text))?.[0] ?? 'example';
/** "Two languages" is not a figure, and so many people of a team say what somebody led. */
const wantsOf = (text) => (/\b(?:led|lead|leading|managed?) (?:a |the )?(?:\w+ )?(?:team|group|department|project)/i.test(text) ? 'own' : evidenceOf(text));

/** The lines and sentences of an ad with the places where they stand, so that every quote is what is written there. */
function unitsOf(text) {
  const units = [];
  let begin = 0;
  // "Must have a licence, minimum 5 years on a truck" are two things.
  const add = (unit) => {
    const parts = unit.text.split(/(,\s+(?:and\s+)?(?=(?:must|minimum|at least|you)\b))/i);
    let at = unit.at;
    parts.forEach((part, i) => { if (i % 2 === 0 && part) units.push({ ...unit, text: part, at }); at += part.length; });
  };
  for (const line of text.split('\n')) {
    const lead = line.match(START)[0].length;
    const isItem = lead > line.match(/^\s*/)[0].length;
    const heading = !isItem || /:\s*$/.test(line);
    for (const { 0: part, index } of isItem ? [{ 0: line.slice(lead), index: lead }] : line.matchAll(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?](?=\S)[^.!?]*)*|[.!?]+/g)) {
      const quote = part.trim();
      if (quote) add({ text: quote, at: begin + index + part.indexOf(quote), isItem, whole: heading && quote.length >= line.trim().length - 1 });
    }
    begin += line.length + 1;
  }
  return units;
}

/** The longest beginning of a line that a card can hold, cut where a word or a clause ends. */
function quoteOf(text) {
  const bare = text.replace(/[.;,\s]+$/, '');
  if (bare.length <= QUOTE) return bare;
  const cut = bare.slice(0, QUOTE);
  return cut.slice(0, Math.max(cut.lastIndexOf(', '), cut.lastIndexOf(' ')) || QUOTE).replace(/[,;\s]+$/, '');
}

const tidy = (text) => text?.replace(/\s*\((?:[^)]*)\)/g, '').replace(/^[\s\p{Pd}•*★#:,]+|[\s\p{Pd}•*★#:,.!]+$/gu, '').replace(/\s+/g, ' ').trim() || null;
const fits = (text) => (text && text.length <= SHORT && !ORDERS.test(text) ? text : null);
const NAME = "\\p{Lu}[\\p{L}&'-]*(?:(?: & | and | )\\p{Lu}[\\p{L}&'-]*){0,3}";
const calm = (text) => (text && text === text.toUpperCase() ? text.toLowerCase().replace(/(?<=^|[\s-])\p{Ll}/gu, (c) => c.toUpperCase()) : text);

/** What the job is called, who offers it and where: only where the ad says so in one of the usual ways. */
function headOf(text) {
  const first = text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 3);
  const said = (...forms) => { for (const form of forms) { const at = text.match(form); if (at) return tidy(at[1]); } return null; };
  const JOB = "((?:\\p{L}[\\p{L}'/-]*)(?: \\p{L}[\\p{L}'/-]*){0,4}?)";
  const named = said(/^(?:job title|position|job|role|title)\s*:\s*(.+)$/im) ?? said(new RegExp(`\\b(?:looking for|seeks?|search(?:es|ing)?(?: for)?|hiring|need|wants?|recruiting) (?:an? |our new |a new )?${JOB}(?= (?:for|in|at|to|who|with|and)\\b|[.,!(\\n]|$)`, 'iu'));
  const title = tidy(first[0]?.split(/\s+(?:at|in|with)\s+(?=\p{Lu})|\s*[,|•]\s*/u)[0])?.replace(/\s*\b(?:wanted|needed)\b.*$/i, '');
  const isTitle = title && title.split(' ').length <= 6 && !/[.?]$/.test(first[0]) && !/\b(?:is|are|seeks?|we|our)\b/i.test(title);
  const company = said(/^(?:company|employer|firm)\s*:\s*(.+)$/im, new RegExp(`(?:^|\\n)(${NAME}) (?:is (?:looking|hiring|searching)|seeks?|is seeking)`, 'u'), new RegExp(`^[^\\n]{3,60}? at (${NAME})\\s*(?:\\n|$)`, 'u'));
  const second = first[1] && !first[1].includes(':') ? first[1].split(/\s*[,•|]\s*/) : [];
  const town = said(/^(?:location|place|town|city|where)\s*:\s*(.+)$/im, new RegExp(`\\b(?:based in|located in|practice in|office in|shop in|\\p{Ll}+ in) (${NAME})(?=[\\s.,!]|$)`, 'u'), new RegExp(`\\bfor (${NAME})(?=[!.,]|\\s*$)`, 'mu'));
  const pair = isTitle && second.length === 2 && second.every((part) => part.length < SHORT) ? second : [];
  return { job: fits(calm(isTitle ? title : named)), company: fits(calm(company ?? tidy(pair[0]))), town: fits(calm(town ?? tidy(pair[1]))) };
}

/**
 * @param {string} text  a pasted ad, or anything else
 * @returns {{ ad: boolean, says: string|null, job, company, town, needs: { quote: string, wants: 'example'|'number'|'own'|'licence' }[], more: number, card: object }}
 *   `needs` at most six, in the order in which they stand there; `more`: how many were left out. `card`: what goes onto the
 *   visitor's card if they agree. `ad: false` with a sentence in `says` when nothing here asks for anything
 */
export function listFrom(text) {
  const raw = (typeof text === 'string' ? text : '').slice(0, AD_MOST);
  let section = null;
  const found = [];
  for (const unit of unitsOf(raw)) {
    if (unit.whole && unit.text.length < 60 && WANTS.test(unit.text)) { section = 'wants'; continue; }
    if (unit.whole && unit.text.length < 60 && OTHER.test(unit.text)) { section = 'other'; continue; }
    if (unit.text.length < 6 || ORDERS.test(unit.text) || NOBODYS.test(unit.text) || OFFERS.test(unit.text) || section === 'other') continue;
    const cues = CUES.reduce((sum, [points, words]) => sum + (words.test(unit.text) ? points : 0), 0);
    const score = cues + (section === 'wants' && (unit.isItem || cues) ? 3 : 0);
    if (score >= 2) found.push({ quote: quoteOf(unit.text), at: unit.at, score, section, cues });
  }
  const head = headOf(raw);
  const sure = found.filter(({ section: in_, score }) => in_ === 'wants' || score >= 3).length;
  if (!found.length || (!sure && found.length < 3) || (!head.job && !found.some((one) => one.section === 'wants') && sure < 2)) return freeze({ ad: false, says: 'I cannot find anything in this text that a job asks for.', job: null, company: null, town: null, needs: freeze([]), more: 0, card: freeze({}) });
  const best = [...found].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, NEEDS_AT_MOST).sort((a, b) => a.at - b.at);
  const needs = freeze(best.map(({ quote }) => freeze({ quote, wants: wantsOf(quote) })));
  const top = [...best].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 3).map(({ quote }) => quote);
  const card = Object.fromEntries([['job', head.job], ['company', head.company], ['town', head.town], ...top.map((quote, i) => [`need${i + 1}`, quote])].filter(([name, value]) => value && SLOT_NAMES.includes(name)));
  return freeze({ ad: true, says: null, ...head, needs, more: found.length - best.length, card: freeze(card) });
}
