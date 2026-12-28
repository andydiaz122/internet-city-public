// What is nobody's business: health, belief, politics, whom somebody loves, what was done to them, trouble with the law,
// how to reach them. It is heard kindly, nobody asks on, and the words are not kept: the record says that something was
// said and how the room took it, never the words. The talk and its record ask here, so that they cannot differ.
//
// A list of words finds the usual cases and not every case. What protects the visitor is that a record lies in their
// own vault and is sent nowhere; this rule only makes sure that the most private words are not even there.
import { moveOf } from './moves.js';
import { VISITOR } from './table.js';

const any = (...forms) => new RegExp(`(?:${forms.join('|')})`, 'iu');

const PRIVATE = any(
  '\\b(?:diabet\\w*|cancer|tumou?rs?|leuka?emia|chemo\\w*|hiv|epilep\\w*|dementia|alzheimer\\w*|parkinson\\w*|disab(?:led|ility)|wheelchair|surgery|medication|diagnos(?:ed|is)|(?:had|having|after) a stroke|heart attack)\\b',
  '\\b(?:psychiatr\\w*|psychologist|therapists?|(?:my|a|in) therapy|depress(?:ed|ion|ive)|antidepress\\w*|bipolar|schizo\\w*|adhd|autis\\w*|anorexi\\w*|bulimi\\w*|eating disorder|self[- ]harm\\w*|suicid\\w*|(?:hurt|harm|cut|kill) myself|panic attacks?|ptsd|burnt? ?out|overdos\\w*|rehab|alcoholics?|recovering addict|addiction|addicted to (?:alcohol|drugs|pills|painkillers|gambling|cocaine|heroin))\\b',
  '\\b(?:pregnan\\w*|abortion|miscarriage|ivf|infertil\\w*)\\b',
  '\\b(?:catholics?|protestant|muslims?|jewish|christian|hindu|buddhist|sikh|mormon|atheist|my (?:church|mosque|synagogue|temple|faith|religion|god)|go(?:es|ing)? to (?:church|mosque|synagogue|temple|mass)|i pray|qur\'?an|koran)\\b',
  '\\b(?:i voted?|voting for|republican|democrat|socialist|communist|trade union)\\b',
  '\\b(?:gay|lesbian|bisexual|transgender|trans (?:man|woman|person)|non-?binary|queer|asexual|my sexuality|c(?:ame|oming|ome) out (?:to (?:my|him|her|them|everybody|everyone|people)|as)|in the closet)\\b',
  '\\b(?:raped?|sexual(?:ly)? (?:assault|abuse|harass)\\w*|abused|abusive|domestic violence|(?:he|she|they)(?: used to| would)? (?:hits?|beats?) me)\\b',
  '\\b(?:arrested|convict(?:ed|ion)|(?:in|to|from|out of) (?:prison|jail)|on parole|criminal record|undocumented|asylum|deport\\w*|residence permit|my visa|green card|my debts|i(?:\'m| am) in debt|bankrupt\\w*)\\b',
  '[\\w.+-]+@[\\w-]+\\.\\w{2,}',
  '(?:\\+?\\(?\\d[ ()./-]{0,3}){8,}\\d',
);

/** Do these words tell something that is nobody's business? A question can do that as well: "I have diabetes, is there sugar in this?" */
export const isPrivate = (text) => PRIVATE.test(text);

/** So many remarks after a private one are private too: "Stage two. They operate on Monday." names nothing any more. */
export const GOES_ON = 3;

/** Whoever does one of these wants something of the others. Everything else tells, and has to be this sure of its subject to be a new one [J]. */
const TURNS_AWAY = Object.freeze(['ask', 'request', 'offer', 'greet', 'close']), PLAINLY = 0.7;
/**
 * A remark of the visitor as the talk takes it. `private` is true when its words or its subject say so, and 'still' when
 * it only goes on about what was private just before. What plainly means something else is not: a question or a wish with
 * a subject of its own, and a remark that the scene has foreseen. "I have not told my mother" names a subject and goes on.
 */
export function heardAs({ graph, you }, fields) {
  const move = moveOf({ ...fields, who: VISITOR });
  if (move.private) return move;
  if (graph.private.has(move.on)) return moveOf({ ...move, private: true });
  const other = move.act === 'silence' || (TURNS_AWAY.includes(move.act) ? move.key || move.on : move.key && move.sure >= PLAINLY);
  return you.hush > 0 && !other ? moveOf({ ...move, private: 'still' }) : move;
}

/** For how many more remarks the words stay in the room. */
export const hushAfter = ({ you }, move) => (move.private === true ? GOES_ON : Math.max(0, (you.hush ?? 0) - 1));

const bare = ({ text, ...rest }) => rest;
/** A remark, or an event, as it may be kept. */
export const fitToKeep = (one) => (one?.private ? bare(one) : one);
