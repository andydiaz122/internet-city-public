// A move is one thing that somebody does in a talk. Runs without words use moves alone;
// a play puts words on the same moves. So both obey the same rules.
import { ASKS_ON, namesOfAsking } from './askOn.js';

export const ACTS = Object.freeze([
  'greet', 'ask', 'tell', 'answer', 'reason', 'request', 'plead', 'offer', 'agree', 'refuse', 'dodge', 'praise',
  'joke', 'sorry', 'thank', 'insult', 'object', 'nod', 'close', 'silence', 'odd',
]);

/** What rules can tell about the wording of a remark. Measures count these marks; nothing else reads the words again. */
export const MARKS = Object.freeze([
  'hedges', 'withdraws', 'stands', 'plays-down', 'number', 'yes', 'no', 'why', 'own', 'we', 'example', 'result', 'plan', 'feels',
]);

/** What a visitor can do without a word. */
export const DEEDS = Object.freeze(['comes-near', 'stands-by', 'sits-down', 'laughs', 'nods', 'looks', 'orders', 'gets-up', 'leaves']);

const between = (value, low, high, otherwise) => (Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : otherwise);

/**
 * @param {object} fields who, to, act; `key` names an entry the visitor's words were matched to; `on` is the subject;
 *   `links` says whether it takes up what was just said; `depth` 0 a fact, 1 something of one's own, 2 something one does
 *   not tell everybody; `sure` is how certain the reading is; `marks` are found in the wording; `has` and `lacks` are the
 *   parts that the question wanted and that the answer brought or left out; `kind` and `fresh` say what sort of reason it is;
 *   `also` names what else was in the same breath: "No, Dad. But I learned to work here."; `private` that it is nobody's
 *   business, so that the words are not kept (see private.js); `unsure` the entry it may have meant, and `back` the words with which somebody asks back;
 *   `asksOn` that it asks on about what was just said, and how: "Why?", "And then?" (see askOn.js)
 */
export function moveOf(fields) {
  const act = ACTS.includes(fields.act) ? fields.act : 'odd';
  const words = Math.round(between(fields.words, 0, 2000, fields.text ? fields.text.split(/\s+/).filter(Boolean).length : 0));
  return Object.freeze({
    who: fields.who ?? 'you', to: fields.to ?? 'all', act, words,
    asks: !!(fields.asks ?? act === 'ask'), links: !!fields.links,
    depth: between(fields.depth, 0, 2, 0), tone: between(fields.tone, -1, 1, 0), sure: between(fields.sure, 0, 1, 1),
    ...(fields.key ? { key: fields.key } : {}), ...(fields.on ? { on: fields.on } : {}), ...(fields.text ? { text: fields.text } : {}),
    ...(fields.named ? { named: true } : {}), ...(fields.private ? { private: fields.private } : {}), ...(fields.unsure ? { unsure: fields.unsure } : {}), ...(fields.back ? { back: fields.back } : {}),
    ...(fields.also?.length ? { also: Object.freeze(fields.also.slice(0, 2)) } : {}), ...(ASKS_ON.includes(fields.asksOn) ? { asksOn: fields.asksOn } : {}),
    ...(fields.echo ? { echo: fields.echo } : {}), ...(fields.has ? { has: Object.freeze([...fields.has]) } : {}),
    ...(fields.lacks ? { lacks: Object.freeze([...fields.lacks]) } : {}), ...(fields.reason ? { reason: fields.reason } : {}),
    ...(fields.kind ? { kind: fields.kind } : {}), ...(fields.fresh ? { fresh: fields.fresh } : {}), ...(fields.evades ? { evades: true } : {}),
    ...(fields.marks?.length ? { marks: Object.freeze(fields.marks.filter((mark) => MARKS.includes(mark))) } : {}),
  });
}

/** Whether a remark says something, and does not only ask: "A little. And you?" does both. */
export const tells = (move) => !move.asks || (!!move.asksOn && move.act !== 'ask');

/**
 * The names a visitor's move answers to, from the most exact to the most general. `asked` is the point that asked them,
 * `about` the line on which they ask on.
 */
export function namesOf(move, { asked = null, pushed = false, about = null } = {}) {
  const names = pushed ? ['@pushes'] : move.unsure ? ['@unsure'] : [];
  const { exact, general } = move.asksOn ? namesOfAsking(move.asksOn, about, move.on) : { exact: [], general: [] };
  names.push(...exact);
  if (move.key) names.push(move.key, ...(move.also ?? []));
  // "Why do you ask?" is no answer to the question, and neither is another question that somebody has understood.
  if (asked && move.act !== 'silence' && (tells(move) || move.evades || (move.key && move.act !== 'ask'))) names.push(...(move.evades ? [`@evades:${asked}`, '@evades'] : [`@answer:${asked}`]));
  const deep = move.depth === 2 && tells(move);
  if (move.on && !(deep && move.private)) names.push(`@${move.act}:${move.on}`);
  if (deep) names.push('@deep');
  if (asked && move.act === 'silence') names.push(`@silence:${asked}`);
  names.push(...general, `@${move.act}`);
  if (!['silence', 'close', 'insult', 'odd'].includes(move.act)) names.push('@any');
  return names;
}
