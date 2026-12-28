// Puts words on a point: one of its own lines that has not been said yet, with a small word before it when
// somebody comes back to something. A line that was made for the visitor's last remark (listen.js) comes with its words.
import { race } from './chance.js';
import { meantLine, slot } from './table.js';

const SELF = /^(I|I'm|I'd|I've|I'll|Mr|Mrs|Dr)\b/;
const LINKED = /^(and|but|so|well|no|yes|then|still|anyway|now|because)\b/i;
const BACK = new Set(['opens', 'comes back', 'returns']);

const joined = (word, text, names) => {
  if (!/[\p{Ll},:]$/u.test(word)) return `${word} ${text}`;
  const first = text.split(/[\s,.'’!?]/)[0];
  return `${word} ${SELF.test(text) || names.has(first) ? text : text[0].toLowerCase() + text.slice(1)}`;
};

const SLOT = /\{([\w-]+)\}/g;
const names = (text) => [...text.matchAll(SLOT)].map(([, name]) => name);

/** The line without the words of the visitor's card, if there are any in it, also when somebody only says again what had them. */
function withoutCard(talk, written, named) {
  const slots = names(written);
  const earlier = slots.includes('again') && meantLine(talk)?.card;
  if (earlier) return written.replace(SLOT, (all, name) => (name === 'again' ? earlier : all));
  return named(written) || slots.includes('you') ? written : null;
}

/** @returns {{text: string, written: string, from: 'written'|'voice', card: string|null, small?: string}} `written` is the line as it stands in the file; `card` how a line that used the visitor's card may be kept; `small` the word before it */
export function word(talk, { point, why, lines, from = 'written' }, draw) {
  const life = talk.graph.lives[point.who];
  // Whoever can name the firm, the town or the question the visitor brought does so before they say something that fits everybody.
  const named = (text) => names(text).some((name) => name in talk.slots);
  const written = race(draw, 'which words', lines, lines.some(named) ? (text) => (named(text) ? 4 : 1) : undefined);
  const card = withoutCard(talk, written, named);
  const text = written.replace(SLOT, (_, name) => slot(talk, name));
  // Each of them once an evening: what everybody does now and then is a tic when it comes three times.
  const small = (life.resume ?? []).filter((one) => !talk.words[one]);
  const comesBack = talk.last && BACK.has(why) && !point.idle && !talk.paused && !LINKED.test(text) && small.length && draw('comes back with a word') < 0.4;
  if (!comesBack) return { text, written, from, card };
  const first = race(draw, 'which small word', small);
  return { text: joined(first, text, talk.graph.names), written, from, card, small: first };
}

/** The same line for a reader who is not in the room: what stands on the visitor's card stays a gap. */
export const asRead = ({ card, text }) => card ?? text;

export const wordCount = (text) => text.split(/\s+/).filter((part) => /[\p{L}\p{N}]/u.test(part)).length;
