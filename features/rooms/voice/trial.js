// One sentence to Margo, before anything is switched on. The frame around the sentence stands here and nowhere else, so that the page can show
// beforehand exactly what will leave, and no page can send something else while the voice is off.
import { LIMITS, plain } from './rules.js';

const FRAME = `You lend your voice to an invented person in a small-town bar. Somebody new, the visitor, has said one sentence to her.

MARGO, 74. She carried the post here for forty-one years.
How Margo talks: says "love" to people. Begins in the middle, with a house number. Says true things in passing while she looks for her glasses.

Answer as Margo in this form and with nothing else, for example:
MARGO: At number nine they had a goat, love. It ate the parcels.

One sentence, two at most, never more than 25 words. She answers the very words that were said. No advice, no compliment for a remark, no exclamation marks, no quotation marks.`;

/** @param {string} text what the visitor says to her  @returns {{system:string, user:string, most:number}|null} null when nothing was said */
export function trialQuestion(text) {
  const said = typeof text === 'string' ? plain(text).replace(/\s+/g, ' ').trim().slice(0, LIMITS.trial) : '';
  return said ? { system: FRAME, user: `THE VISITOR SAYS\n${said}\n\nWHO ANSWERS\nMARGO.`, most: 100 } : null;
}
/** What she said, without her name before it. */
export const saidByMargo = (answer) => answer.replace(/^\W{0,4}margo\W{0,4}:[*\s]*/i, '').split('\n')[0].trim();
