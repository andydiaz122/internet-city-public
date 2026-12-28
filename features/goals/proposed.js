// What the answers given at home propose for the questions of the goal desk. Nothing of it is kept: with an answer goes what followed from it.
import { createForecasts, NO_WORDS } from '../you/forecast.js';
import { pictureFrom, proposals } from '../you/known.js';

/** @param {{items:object[], scales:object}} file features/you/data/items.json; what kind of work appeals to somebody proposes nothing  @returns {(answers:object[]) => Object<string, {value:number, from:string[]}>} */
export function createProposals({ items, scales }) {
  const forecasts = createForecasts({ items, shares: { words: NO_WORDS, days: {}, taste: {}, scales } });
  return (answers) => proposals(forecasts.scales(pictureFrom(forecasts, items, answers)));
}
