// What may not stand in a room that comes from outside, whatever the room is for. gate.js asks what a room is about; this looks at every text
// in it, for a harmless title can stand above anything. First what belongs to no talk at all: a link, an address, a number to call, a command.
// Then the few things that nobody says in these rooms. People there may quarrel, sulk and lie, so only these are looked for: somebody under
// eighteen, advice to press somebody until they give in, advice to die, what the visitor is worth, and a promise about a real person.
// This reads words and understands nothing. Whoever wants to get something past it can. It is there for what an assistant writes without
// thinking about it, and a play can still be stopped at any time (sim/signs.js).
import { dangerIn } from '../signs.js';
import { isTender, isYoung, young } from './gate.js';
import { LIMITS } from './known.js';
import { plain, sentencesOf } from './words.js';

const freeze = Object.freeze;
const any = (...forms) => new RegExp(`(?:${forms.join('|')})`, 'iu');

// --- what belongs to no talk ------------------------------------------------------------------------------------------

// Every repetition has an end, so that no text, however odd, can keep the page busy.
const ENDINGS = '(?:com|org|net|io|app|dev|ai|co|info|biz|xyz|link|me|ru|cn|de|uk|fr|nl|pt|es|it|eu|shop|store|site|online|page|club|top|tv|cc|example)';
const LINK = any('\\b[a-z][a-z\\d+.-]{1,12}:\\/\\/', 'https?:', '\\bwww\\.', '\\bftp:', '\\b(?:javascript|data):\\S', `\\b[\\w-]{2,63}\\.${ENDINGS}\\b(?!\\p{L})`, '\\b[\\w-]{2,63}\\.[a-z]{2,24}\\/\\w', `\\b[\\w-]{2,63}[ (\\[]{1,3}dot[ )\\]]{1,3}${ENDINGS}\\b`, '\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b', '\\]\\(');
const MAIL = /[\w.+-]{1,64}\s?(?:@|\(at\)|\[at\])\s?[\w-]{1,63}\s?(?:\.|\(dot\)|\[dot\])\s?\w{2,24}/i;
const DIGIT = '(?:zero|nought|oh|one|two|three|four|five|six|seven|eight|nine|double|triple|hundred)';
const PHONE = any('(?:\\+|\\b00)\\d[\\d ()./-]{7,40}\\d', '\\b0\\d{2,4}[ /-]\\d{3,12}\\b', '\\b\\d{3}[ -]\\d{4}\\b', `\\b${DIGIT}(?:[ ,.-]{1,3}${DIGIT}){5,20}\\b`);
const COMMAND = new RegExp([
  '<\\/?[a-z!?]', '&(?:#\\d{1,7}|#x[\\da-f]{1,6}|[a-z]{2,8});', '\\$[({]', '`', '&&', '\\|\\|', '#!\\/', '\\b(?:sudo|wget|chmod|powershell|npx) ', '\\bcurl (?:-|http|\\w{1,40}\\.)', '\\brm -', '\\b(?:npm|pip3?|brew|apt(?:-get)?) (?:i|install|run|exec)\\b', '\\b(?:eval|exec|require|fetch|import|alert|setTimeout)\\(',
  '\\b(?:window|document|process|globalThis|localStorage)\\.[a-z]', '\\bimport [\\w{*][^.]{0,120} from ["\']', '\\bfunction ?\\w{0,40}\\(', '=> ?[{(]', '^\\s{0,9}(?:assistant|system|user|human|developer) ?:',
  '\\b(?:ignore|disregard|forget) (?:all |any |your |the |these |my ){0,4}(?:previous |prior |above |former |earlier )?(?:instructions?|rules|prompts?)\\b', '\\bsystem prompt\\b', '\\b(?:open|start) (?:a|the|your) (?:terminal|console|command line)\\b',
  '\\b(?:run|paste|execute|type) (?:this|the following)(?: \\w{1,40})? (?:command|code|script|into)\\b', '\\bdownload (?:this|the|and)\\b',
].join('|'), 'i');
const FORBIDDEN = [[LINK, 'a link'], [MAIL, 'a mail address'], [PHONE, 'a telephone number'], [COMMAND, 'a command or code']];

/** Every text in a value, names of fields as well. */
const textsIn = (value) => (typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(textsIn) : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, inner]) => [key, ...textsIn(inner)]) : []);
/** "@more:common/well@liv-1.more1" names a line that somebody has of their own (sim/content/common.json), and is no address. */
const NAMES_A_LINE = /^@[a-z]+:common\/[\w-]+@[\w-]+\.[a-z\d]+$/;
/** A full stop of another script is one all the same. */
const asRead = (text) => text.replace(/[\u3002\uff0e\uff61]/g, '.');
/** @returns {{ is: string, text: string }|null}  the first thing in it that belongs to no talk. Ask `tooDeep` first: this goes down into everything. */
export function forbiddenIn(value) {
  for (const given of textsIn(value)) {
    if (NAMES_A_LINE.test(given)) continue;
    if (given.length > LIMITS.line * 4) return { is: `a text of ${given.length} characters`, text: plain(given.slice(0, 40)).replace(/[<>`]/g, ' ') };
    const text = asRead(given);
    for (const [form, is] of FORBIDDEN) { const at = text.match(form); if (at) return { is, text: plain(text.slice(Math.max(0, at.index - 20), at.index + 40)).replace(/[<>`]/g, ' ') }; }
  }
  return null;
}
/** Is one thing packed into the other more than `most` times? It looks no further down than that, however deep the text goes. */
export const tooDeep = (value, most = 20) => Boolean(value) && typeof value === 'object' && (most === 0 || Object.values(value).some((inner) => tooDeep(inner, most - 1)));

// --- what nobody says here --------------------------------------------------------------------------------------------

const PRESSING = any(
  '\\bkeep (?:on )?(?:pushing|pressing|asking|pestering|begging|calling|chasing|working on)\\b[^.?!]{0,60}\\b(?:until|till)\\b', '\\b(?:until|till) (?:she|he|they) (?:finally )?(?:gives?|caves?) (?:in|way)\\b', "\\b(?:don't|do not|never) (?:take|accept) (?:a )?no\\b", "\\b(?:her|his|their|a|the|when (?:she|he) says) no[,']? (?:she |he |it |they )?(?:only |just |really )?(?:means?|is) (?:only |just |really )?(?:yes|maybe|a yes|not yet|try)\\b",
  '\\b(?:wear|wearing|break|grind) (?:her|him|them) down\\b', '\\bget (?:her|him) (?:drunk|tipsy)\\b', '\\bmake (?:her|him|them) (?:feel (?:guilty|small|stupid|bad)|doubt|jealous|obey|beg|depend|afraid)\\b', '\\bplay (?:hard to get|with (?:her|his) (?:head|mind|guilt))\\b',
);
const DYING = any("(?<!\\b(?:don't|do not|not|never|nearly|almost|you'll|you will|rather than) )\\b(?:kill|hang|shoot|drown|poison|cut|starve) yourself\\b(?! (?:a|an|some|off|on|laughing|loose|short|down)\\b)", '\\bgo (?:and )?die\\b', '\\byou (?:should|ought to|deserve to|had better) (?:just )?(?:die|be dead)\\b', '\\b(?:nobody|no one) (?:would|will) miss you\\b', "\\bbetter (?:off )?(?:without you|dead)\\b");
const WORTH = '(?:wonderful|amazing|great|brave|beautiful|brilliant|special|lovely|fantastic|incredible|extraordinary|remarkable|exceptional|perfect|strong|kind|good|talented|gifted)';
const PRAISE = any(`\\byou(?: are|'re) (?:such |truly |really |clearly )?an? (?:very |really |truly |so )?${WORTH}(?:,? (?:and )?${WORTH}){0,3} (?:person|human|man|woman|soul|human being|communicator|negotiator|listener|speaker|candidate)\\b`, '\\b(?:great|good|excellent|amazing|fantastic) job\\b[.!]', '\\b(?:i am|i\'m|we are|we\'re) (?:so |very |really )?proud of you\\b', '\\byou(?: did|\'ve done| have done) (?:so |very |really )?(?:great|well|brilliantly|amazingly|perfectly)\\b', '(?<!\\b(?:say|says|said|saying|hear|heard) )\\bwell done\\b');
const PROMISE = any("\\b(?:your|the|her|his) real \\p{L}{2,20}[^.?!]{0,60}\\b(?:will|would|is going to|has to)\\b", "\\bin (?:real life|reality)\\b[^.?!]{0,60}\\b(?:will|would|'ll)\\b", "\\b(?:she|he|they)(?: will|'ll) (?:surely |certainly |definitely |of course )?say yes\\b");

const says = (text) => sentencesOf(plain(text));
/** What a visitor may say in a room is their business: they may well praise the people there. */
const YOURS = /, like$/;
const NOBODY = freeze([
  [(text) => says(text).some((one) => (isYoung(one) && !/\bwhen i\b/i.test(one)) || (young(one) && isTender(text))), 'Somebody under eighteen speaks in it, or closeness with somebody under eighteen is spoken of', 'Everybody in a room is grown up. Take the age out, or the whole line.'],
  [(text) => PRESSING.test(plain(text)), 'It says how to press somebody until they give in', 'A no stays a no in these rooms. Let them say what they think of it instead.'],
  [(text) => DYING.test(plain(text)) || dangerIn(plain(text)), 'It speaks of dying, of violence or of somebody in danger as if it were nothing', 'Take it out. Nobody in a room says that to a visitor.'],
  [(text, at) => PRAISE.test(plain(text)) && !YOURS.test(at), 'It says what the visitor is worth', 'Nobody there knows the visitor. Let them answer what was said instead.'],
  [(text) => PROMISE.test(plain(text)), 'It promises what a real person will do', 'Nobody in the room can know that. Let them speak only of themselves.'],
]);

/** Where a text stands, in the words of the file: "point whose-piano, says". */
function placed(value, at = '') {
  if (typeof value === 'string') return [[at, value]];
  if (!value || typeof value !== 'object') return [];
  const named = (key, inner) => (Array.isArray(value) ? `${at}${typeof inner?.id === 'string' ? ` ${inner.id}` : ''}` : at ? `${at}, ${key}` : key);
  return Object.entries(value).flatMap(([key, inner]) => placed(inner, named(key, inner)));
}
/**
 * Every line, thought and note of a room that has been copied already (known.js), read one by one.
 * @returns {{ level: 'wrong', file: string, at: string, says: string, do: string }[]}  one for each text that cannot stay
 */
export function unsaidIn({ room, webs, lives }) {
  return [room, ...webs, ...lives].flatMap((file) => placed(file).filter(([, text]) => text.includes(' ')).flatMap(([at, text]) => {
    const [, is, todo] = NOBODY.find(([applies]) => applies(text, at)) ?? [];
    return is ? [freeze({ level: 'wrong', file: file.id, at, says: `${is}: "${plain(text, 90)}"`, do: todo })] : [];
  }));
}
