// What a language model is given when it lends the people here its voice, and what is let through of its answer.
//
// It is needed at one point only: when the visitor has said something. It tells which of the things that count here they have
// said, and what comes back. Who speaks, what may be told and what follows from it was decided before (offers.js). So nothing
// in these texts is a secret: what somebody keeps back is not in them, and the visitor's name and the words of their card
// stand there as `{you}` and `{company}`. Whatever breaks a rule is not said.
import { keptNow, toldNow, wordIn } from './kept.js';
import { VISITOR } from './table.js';

const list = (value) => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]);
const aloud = (name) => name.toUpperCase();
const inOrder = (names, and) => names.join(', ').replace(/, (?=[^,]*$)/, ` ${and} `);
const bullets = (lines) => lines.map((line) => `- ${line}`).join('\n');
const block = (title, text) => (text ? `${title}\n${text}` : '');
const together = (blocks) => blocks.filter(Boolean).join('\n\n');
const sentence = (text) => (/[.!?…]$/.test(text) ? text : `${text}.`);

const NUMBER = /\b(?:\d[\d.,:]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|thousand|million)\b/giu;
const DAY = /\b(?:mon|tues|wednes|thurs|fri|satur|sun)days?\b/giu;
/** Every number and every day of the week in a text. */
const figuresIn = (text) => [...(text.match(NUMBER) ?? []), ...(text.match(DAY) ?? [])];

/** How somebody sounds: what their writer chose for this, else a few of their small words. A price or a day in them would be told before its time. */
const SOUNDS = 8;
const soundsOf = ({ actor, lines = {} }) => [...new Set(actor?.sounds ?? Object.values(lines).flatMap((texts) => list(texts).slice(0, 1)))].filter((text) => typeof text === 'string' && !text.includes('{') && text.split(' ').length > 2 && !figuresIn(text).length).slice(0, SOUNDS);

function personOf(life) {
  const { name, age, is, actor = {} } = life;
  const more = [
    actor.talks && `How ${name} talks: ${actor.talks}`,
    actor.known?.length && `No secret: ${actor.known.join(' ')}`,
    actor.avoids && `Would rather not talk about: ${sentence(actor.avoids)}`,
    soundsOf(life).length && `Lines of ${name}'s from other evenings: ${soundsOf(life).map((text) => `"${text}"`).join(' ')}`,
  ].filter(Boolean);
  return [sentence([aloud(name), age, is].filter(Boolean).join(', ')), ...more.map((line) => `  ${line}`)].join('\n');
}

/** What is so in this room for a whole part of the evening. */
export const factsOf = ({ room, graph }) => together([
  block('THE PLACE', [room.about, room.role && `The visitor is ${sentence(room.role)}`].filter(Boolean).join('\n')),
  block('WHAT EVERYBODY HERE KNOWS', bullets(graph.known)),
  block('NOT DECIDED', bullets(graph.undecided)),
  block(Object.keys(graph.lives).length > 1 ? 'THE PEOPLE' : 'WHO SPEAKS', Object.values(graph.lives).map(personOf).join('\n\n')),
]);

/** What the program wants to know of every remark: the things that the subjects of this evening listen for, and that somebody wants to go. */
export const countsHere = ({ heard, webs }) => [...heard.values()].filter(({ means, web, act }) => means && (webs.includes(web) || act === 'close'));

/** Everything that stays the same for a whole part of the evening: whom the model speaks for, what is so, and how to answer. */
export function roomText(talk) {
  const lives = Object.values(talk.graph.lives), [one] = lives, names = lives.map(({ name }) => name);
  const who = lives.length > 1 ? `${inOrder(names, 'and')}, who sit together. Somebody else, the visitor, is with them.` : `${one.name}. Somebody else, the visitor, is talking with ${one.name}.`;
  const slots = [...Object.keys(talk.slots), ...(talk.you.name ? ['you'] : [])].map((name) => `{${name}}`);
  return `You lend your voice to ${who} A program decides who speaks when and what happens, and most lines were written by a writer. You are needed at one point only: when the visitor has said something, you tell the program what they have said, and what comes back.

${factsOf(talk)}

WHAT COUNTS
${countsHere(talk.graph).map(({ means }, i) => `S${i + 1}  ${means}`).join('\n') || '(nothing)'}

WHAT TO DO
You are given the talk so far, what the visitor has just said, replies that are already written, and who would answer. Your answer has two lines.

First read the words as somebody would who sits there: what do they mean now, after what was just said? Mind who said what.

Line one says which of the things under WHAT COUNTS the visitor has just said, in whatever words: "SAID: S4", or "SAID: S4 S9" when it was two, or "SAID: -" when it was none, as with most remarks. Only what these words plainly say counts, not what the visitor may think besides, and not what was said before.

Line two is the reply. Look at the written replies first. In brackets stands what the visitor would have to mean for it. Take one only if that is what they mean, and if somebody who has heard exactly these words would really say it: it answers them, its tone fits, and it takes nothing for granted that the visitor did not say. Then line two is its number and nothing else. The whole answer, for example:
SAID: S4
7

If none of them does that, write the reply yourself, for whoever is named first under WHO ANSWERS. Take somebody else only when the words are plainly meant for them. Then line two is the name and the words, in this form and with nothing else:
SAID: -
${aloud(one.name)}: Not under my umbrella you don't.

HOW THEY SPEAK
- One thing, then stop. One sentence, two at most, never more than 25 words. Everyday spoken British English, the way people talk at a table: with things in it, not ideas.
- They answer the very words that were said: a word in them, a detail, the joke, or what is behind it. If the visitor is joking, they joke back. If the visitor tells something of their own, they notice it.
- They have minds of their own. They may disagree, tease, be short, or not know. They are at home here and the visitor is not.
- They sound different from each other. Look at how each one talks, and let somebody who uses three words use three. A habit of theirs shows now and then, never twice in one line.
- Never a compliment for a remark, never "good question" or "I hear you", never a summing-up, never advice for life. Nobody here is a host, a helper or a therapist.
- No exclamation marks, no quotation marks, no stage directions.
- A question back only where WHO ANSWERS allows one.

WHAT THEY MAY NOT DO
- Invent nothing that could be checked: no name, number, day, place or event of their lives that is not written above or said in the talk. Asked for something that is not there, they leave it open in their own way, or send the visitor to whoever would know.
- What somebody would rather not talk about stays closed, in the way described, without a hint that there is more to it.
- Decide nothing, promise nothing, and give in to nothing: what comes of this evening is not yours to say.${slots.length ? `\n- ${inOrder(slots, 'and')} ${slots.length > 1 ? 'stand' : 'stands'} for something that the program puts in. Write it just like that, or not at all.` : ''}`;
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]").replace(/\s+/g, '\\s+');
const bare = (word) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Words in a name by which nobody is known. */
const PARTICLES = new Set('of the and de da di du del der den van von la le el al bin ibn mr mrs ms miss dr st jr sr ltd inc llc plc gmbh co'.split(' '));
/** "AT&T" and "J.P.": the pieces of an abbreviation are nobody's name. */
const ABBREVIATION = /^\p{Lu}{1,3}(?:[&.+/]+\p{Lu}{1,3})+\.?$/u;
/** The parts by which a name is known. Single letters tell nothing, and "Al" is known by it because there is nothing else. */
const partsOf = (value) => {
  const parts = value.split(/\s+/).filter((one) => !ABBREVIATION.test(one)).flatMap((one) => one.match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((part) => [...part].length > 1);
  const telling = parts.filter((part) => !PARTICLES.has(bare(part)));
  return telling.length ? telling : parts;
};
/** What of a name is looked for just as it is written: all of it, and whatever has a mark inside, like "J.P.", "O'Brien" and "H&M". One plain word is a part. */
const asWritten = (value) => [...new Set([value, ...value.split(/\s+/)].map((one) => one.replace(/[.?!…]+$/, '')))].filter((one) => /[\p{L}\p{N}]/u.test(one) && !/^[\p{L}\p{M}\p{N}]+$/u.test(one));
/** What is on the card as a name. Of a name the parts are one as well: "Acme" is Acme Boats, and people say who they are with their first name. */
const NAMES = ['company', 'town', 'you'];
const INTRODUCES = /\b(?:i['’]?m|i am|name['’]?s|name is|call me|called|this is|it['’]?s)\s+$/iu;

/**
 * The visitor's words without their name and without what stands on their card: `{company}`, `{you}`. A part of a name that is
 * also a word of this room ("Will", or the boats in Acme Boats) is the name where it has a capital, and somebody else's name here is
 * the visitor's only where they introduce themselves with it.
 */
export function withoutNames(text, { slots, you, graph }) {
  const card = Object.entries({ ...slots, you: you.name }).filter(([, value]) => value && value.length > 1);
  const wholes = card.flatMap(([name, value]) => (NAMES.includes(name) ? asWritten(value) : [value.replace(/[.?!…]+$/, '')]).map((one) => [name, one])).sort(([, a], [, b]) => b.length - a.length);
  const left = wholes.reduce((now, [name, one]) => now.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped(one)}(?![\\p{L}\\p{N}])`, 'giu'), `{${name}}`), text);
  const parts = new Map(NAMES.flatMap((name) => partsOf(card.find(([key]) => key === name)?.[1] ?? '').map((part, i) => [bare(part), { name, rest: i > 0 && name !== 'you' }])));
  const others = new Set([...(graph?.names ?? [])].flatMap(partsOf).map(bare));
  return left.replace(/\{[\w-]+\}|[\p{L}\p{M}\p{N}]+/gu, (word, at) => {
    const part = parts.get(bare(word));
    if (!part) return word;
    const isWord = part.rest || (graph && vocabularyOf(graph).has(word.toLowerCase()));
    const isName = INTRODUCES.test(left.slice(0, at)) || (!others.has(bare(word)) && (!isWord || word !== word.toLowerCase()));
    return isName ? `{${part.name}}` : word;
  });
}

const DEEDS = { 'sits-down': 'sits down', 'gets-up': 'gets up', leaves: 'goes', laughs: 'laughs', nods: 'nods', 'stands-by': 'stands beside the table' };
/** What was said and done so far, as it may be read by somebody who is not in the room. What was private stays in the room. */
export function linesOf(events, talk) {
  const nameOf = (id) => aloud(talk.graph.lives[id]?.name ?? id);
  return events.flatMap((event) => {
    if (event.kind === 'deed') return DEEDS[event.what] ? [`(the visitor ${DEEDS[event.what]})`] : [];
    if (event.kind === 'silence') return event.why === 'asked' ? ['(the visitor says nothing)'] : [];
    if (event.kind !== 'line' && event.kind !== 'reaction') return [];
    if (event.who !== VISITOR) return [`${nameOf(event.who)}: ${event.card ?? event.text}`];
    return [event.private ? '(the visitor says something private)' : `VISITOR: ${withoutNames(event.text, talk)}${event.unheard ? ' (nobody hears it)' : ''}`];
  });
}

const SO_FAR = 16;
/** The end of the talk word for word, and of what came before it only what somebody told that was not known, or settled. */
function soFar(talk, events) {
  const spoken = events.map((event) => ({ event, lines: linesOf([event], talk) })).filter(({ lines }) => lines.length);
  const weighs = ({ kind, who, tells, final }) => kind === 'line' && who !== VISITOR && (tells || final);
  return {
    out: [...toldNow(talk).map(({ is }) => is), ...spoken.slice(0, -SO_FAR).filter(({ event }) => weighs(event)).flatMap(({ lines }) => lines)],
    said: spoken.slice(-SO_FAR).flatMap(({ lines }) => lines),
  };
}

/** How somebody feels about the visitor by now, in the few words that a voice needs. */
function moodOf({ warmth, strain, hurt, interest }) {
  if (hurt) return 'still hurt by what the visitor said';
  if (strain > 0.5) return 'has had about enough of the visitor';
  if (interest < 0.3) return 'is only half listening';
  if (warmth > 0.45) return 'has taken to the visitor';
  return warmth < -0.1 ? 'is not warming to the visitor' : null;
}

/** What the model is asked: the talk so far, the words, the written replies, and who answers. `refused` is a line of its own that could not be said, and why. */
export function askText({ talk, events, text, offer, refused }) {
  const { replies, who, asks, goesOn, near, after } = offer;
  const { out, said } = soFar(talk, events), nameOf = (id) => aloud(talk.graph.lives[id].name), [first, ...rest] = who;
  const mood = moodOf(after.minds[first]), { name, actor } = talk.graph.lives[first];
  const answers = near ? `Only a written reply will do this time. If none of them fits, answer with 0.`
    : [
      `${nameOf(first)}${mood ? `, who ${mood.replace(/^still hurt/, 'is still hurt')}` : ''}.${rest.length ? ` If the words are plainly meant for somebody else: ${inOrder(rest.map(nameOf), 'or')}.` : ''}`,
      goesOn ? 'The next question follows by itself. Only take up what was said, in a few words, and ask nothing.' : `A question back: ${asks ? 'allowed' : 'no'}.`,
    ].join(' ') + (actor?.talks ? `\nHow ${name} talks: ${actor.talks}` : '');
  return together([
    block('WHAT HAS COME OUT TONIGHT', bullets(out)),
    block('THE TALK SO FAR', said.join('\n') || '(nobody has said anything yet)'),
    block('THE VISITOR SAYS', withoutNames(text, talk)),
    block('WRITTEN REPLIES', replies.map((one, i) => `${i + 1}  (${one.means}) ${nameOf(one.who)}: ${one.text}`).join('\n') || '(none)'),
    block('WHO ANSWERS', answers),
    refused && block('YOUR LAST ANSWER CANNOT BE SAID', `${nameOf(refused.who)}: ${refused.text}\nThe reason: ${refused.fault}. Give another answer, in two lines again.`),
  ]);
}

/**
 * What the answer says, or null when it says nothing that can be used: `{ reply }` one of the written ones, or `{ who, text }` a line for
 * somebody present. With it `said`: the things that the visitor has said, of all that count here, or null when the answer does not tell.
 */
export function understood(answer, { replies }, graph) {
  const lines = String(answer).split('\n').map((one) => one.replace(/[*_`]/g, '').trim()).filter(Boolean);
  const head = lines[0]?.match(/^SAID\s*:(.*)$/i);
  const [line = ''] = head ? lines.slice(1) : lines;
  const counts = head ? countsHere(graph) : [];
  const said = head ? [...new Set([...head[1].matchAll(/\bS(\d{1,3})\b/gi)].map(([, n]) => counts[n - 1]))].filter(Boolean) : null;
  const number = line.match(/^#?(\d{1,2})(?:[.):]|\s*$|\s+(?:\(|\p{Lu}[\p{Lu}. -]*:))/u);
  if (number) return replies[Number(number[1]) - 1] ? { said, reply: replies[Number(number[1]) - 1] } : null;
  const own = line.match(/^(\p{L}[\p{L}\p{M}'’. -]*?)\s*:\s*(\S.*)$/u);
  const life = own && Object.values(graph.lives).find(({ name }) => name.toLowerCase() === own[1].toLowerCase());
  return life ? { said, who: life.id, text: own[2].replace(/^["“](.*)["”]$/, '$1').trim() } : null;
}

const WORDS = /[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu;
const FRAME = /["“”*()[\]<>]|https?:|www\./i;
const ASSISTANT = /\b(?:as an ai|language model|assistant|how (?:can|may) i help|(?:great|good) question|i hear you|happy to help|i understand how|thank you for sharing)\b/i;
/** Whoever has to decide something does not do it in words that nobody wrote: not in these, and not with a yes or a no to somebody who asks for it. */
const DECIDES = /\b(?:(?:it['’]s|that['’]s) a deal|deal|agreed|settled|you(?:['’]ve| have) (?:got it|got a deal|convinced me|talked me)|you can have (?:it|that|them|one)|i(?:['’]ll| will) (?:do|take|sell|keep|sign) (?:it|that|them)(?! as)|i(?:['’]ll| will) (?:give|sell|pay|lend) you(?! that\b)|(?:it|that)['’]s yours|let['’]s do (?:it|that)|all yours|out of the question)\b/iu;
const ANSWERS = /^(?:yes|no|fine|all right|okay|ok|sure|of course|gladly|done|never)\b|\bi['’]d (?:like|love) that\b|\b(?:it|that) is[.!]?$/iu;
const ASKED_FOR = new Set(['request', 'offer', 'plead', 'reason']);
const LONGEST = 30;
/** A word with a capital, its ending, and the word after it. */
const CAPITAL = /(?<![\p{L}\p{N}'’-])(\p{Lu}[\p{L}\p{M}-]*)(['’]\p{L}+)?(?=(,?\s+[\p{L}'’]+,?)?)/gu;
/** What stands before the first word of a sentence. The full stop of "Mrs." ends none. */
const BEGINS = /(?:^|(?<!\b(?:Mrs?|Ms|Dr|St))[.!?…]\s+)$/u;
/** A sentence may begin with any word. One that nobody here knows is a name when it does something or has something: "Petra had one", "Walter's dog". */
const SOMEBODY = /^,?\s+(?:\p{L}{2,}ed|and|from|who|is|was|has|had|would|will|can|could|did|does|said|says|told|tells|knows|knew|went|goes|came|comes|left|moved|played|plays|used|never|always|still|once|got|took|wrote|sold|bought|died|lived|lives|works|worked|thinks|thought|wants|wanted|likes|liked)$/iu;

const vocabularies = new WeakMap();
/** Every word that stands in the lines of this room or in what people say to them. */
function vocabularyOf(graph) {
  if (!vocabularies.has(graph)) vocabularies.set(graph, new Set([...[...graph.points.values()].flatMap(({ says }) => says), ...graph.meanings().flatMap(({ like }) => like)].flatMap((text) => text.toLowerCase().match(WORDS) ?? [])));
  return vocabularies.get(graph);
}

/** The first name in a line that nobody here has heard of, or undefined. */
function strangerIn(text, graph, known) {
  const spoken = vocabularyOf(graph);
  const isStrange = ([, word, ending = '', next = ''], at) => {
    if (word === 'I' || known(word)) return false;
    if (!BEGINS.test(text.slice(0, at))) return true;
    const acts = ending ? /^['’]s$/i.test(ending) : SOMEBODY.test(next);
    return acts && !spoken.has(word.toLowerCase()) && !spoken.has(`${word}${ending}`.toLowerCase());
  };
  return [...text.matchAll(CAPITAL)].find((found) => isStrange(found, found.index))?.[1];
}

/** Why a line that the model wrote may not be said, or null. `given` is what it was given, without the instructions. */
export function faultOf({ who, text }, { talk, offer, given }) {
  const words = text.match(WORDS) ?? [];
  const stands = (word) => new RegExp(`(?<![\\p{L}\\p{N}])${escaped(word)}(?![\\p{L}\\p{N}])`, 'iu').test(given);
  // Whoever has heard of a Friday may speak of Fridays.
  const known = (word) => stands(word) || (/day$/i.test(word) && stands(`${word}s`)) || (/days$/i.test(word) && stands(word.slice(0, -1)));
  if (!words.length) return 'nothing is said';
  if (words.length > LONGEST) return `${words.length} words`;
  if (FRAME.test(text)) return 'marks that nobody speaks';
  if (ASSISTANT.test(text)) return 'an assistant is speaking';
  if (offer.near) return 'only what was written may be said here';
  const kept = keptNow(talk).map((one) => wordIn(text, one.words)).find(Boolean);
  if (kept) return `"${kept}" is kept back`;
  const slot = [...text.matchAll(/\{([^{}]*)\}/g)].map(([, name]) => name).find((name) => !(name === 'you' ? talk.you.name : talk.slots[name]));
  if (slot !== undefined || /[{}]/.test(text.replace(/\{[\w-]+\}/g, ''))) return 'a gap that nothing fills';
  const number = figuresIn(text).find((one) => !known(one.replace(/[.,:]+$/, '')));
  if (number) return `"${number}" was never said`;
  const stranger = strangerIn(text, talk.graph, known);
  if (stranger) return `nobody here knows "${stranger}"`;
  const decides = talk.room.matter?.who ?? talk.graph.wish?.who;
  if (who === decides && (DECIDES.test(text) || (ASKED_FOR.has(offer.move.act) && ANSWERS.test(text)))) return 'nobody decides that here';
  return null;
}
