// Where somebody at the table looks. The shares are measured at tables of four (docs/research/20_deep_simulation/groups.md,
// 5.7): a listener looks at the speaker 62 of 100 moments and at each other person 8.5; a speaker at the one who is meant
// 40, at others 12, and 20 at each when all are meant. How long a look lasts is judgement.
import { drawOf, VISITOR } from './table.js';

const LISTENS = Object.freeze({ speaker: 62, others: 8.5 });
const SPEAKS = Object.freeze({ meant: 40, others: 12, all: 20 });
const LASTS = Object.freeze([1, 2]);
const AWAY = Object.freeze(['table', 'table', 'away']);

/** With the visitor at the table everybody has one more person to look at. */
const present = (talk) => [...Object.keys(talk.minds), ...(talk.you.at === 'in' ? [VISITOR] : [])];

/**
 * @param {object} event  the line that is being said, or null while nobody speaks
 * @param {string} id     who is looking
 * @param {number} k      the how manieth look of this person during this line
 * @returns {{on: string, seconds: number}} somebody's id, 'you', 'table' or 'away'
 */
export function look(talk, event, id, k) {
  const draw = drawOf(talk).for('looks', event?.id ?? `pause ${talk.turn}`, id, k);
  const speaks = event?.who === id;
  const shares = present(talk).filter((one) => one !== id).map((one) => {
    if (!event) return [one, LISTENS.others];
    if (speaks) return [one, event.to === 'all' ? SPEAKS.all : one === event.to ? SPEAKS.meant : SPEAKS.others];
    return [one, one === event.who ? LISTENS.speaker : LISTENS.others];
  });
  let rest = draw('where') * Math.max(100, shares.reduce((sum, [, share]) => sum + share, 0));
  const hit = shares.find(([, share]) => (rest -= share) < 0);
  const seconds = LASTS[0] + LASTS[1] * draw('how long');
  return { on: hit ? hit[0] : AWAY[Math.floor(draw('away') * AWAY.length)], seconds };
}
