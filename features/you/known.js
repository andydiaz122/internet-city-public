// What other parts of the city may take from the visitor's answers: the picture that forecast.js works with, made anew from the vault each time, and
// proposals for the questions of the goal desk. Nothing of it is stored; whoever deletes an answer has deleted what followed from it.
import { NOBODY } from './forecast.js';

/** Questions of the goal desk (features/goals) that the lines asked at home speak to, with the scales of items.json that do. Only where the
 *  wording means the same thing; all other questions there are asked. */
const SPEAKS_TO = Object.freeze({
  perseverance_academic: ['ipip-C5', 'ipip-C4'],
  c_training: ['ipip-C5', 'ipip-C4'],
  c_job_context: ['ipip-C5', 'ipip-C4'],
  leader_c: ['ipip-C4', 'ipip-C1'],
  e_training: ['ipip-E3', 'ipip-E1'],
  e_promotion: ['ipip-E3', 'ipip-E1'],
  o_training: ['ipip-O5', 'ipip-O4'],
  biz_success_matched: ['ipip-C1', 'ipip-E3', 'ipip-O4'],
});

/** The picture of the visitor. An answer to a question that no longer exists is left out.
 *  @param {{learn:Function}} forecasts from createForecasts  @param {object[]} items the same list  @param {{at:number, value:{value:number, item:string, board?:string, of?:string, days?:number, day?:number, marks?:any}}[]} entries  the entries of kind `answer` */
export function pictureFrom(forecasts, items, entries) {
  const byId = new Map(items.map((i) => [i.id, i]));
  return entries.filter(({ value }) => byId.has(value.of ?? value.item)).sort((a, b) => a.at - b.at).reduce((known, { at, value: { value, item, ...about } }) => {
    try { return forecasts.learn(known, { ...byId.get(about.of ?? item), ...about, id: item }, value, at); } catch { return known; } // written down by an older version of the city, or by hand
  }, NOBODY);
}

/** What the goal desk could fill in, in standard deviations as it counts them. A proposal: the visitor sees it, with the words it comes from, and changes it.
 *  @param {{id:string, name:string, step:number|null}[]} scales from forecasts.scales(known)
 *  @returns {Object<string, {value:number, from:string[]}>} from: the names of the scales */
export function proposals(scales) {
  const known = new Map(scales.filter((s) => s.step !== null).map((s) => [s.id, s]));
  return Object.fromEntries(Object.entries(SPEAKS_TO).filter(([, ids]) => ids.every((id) => known.has(id))).map(([question, ids]) => {
    const mine = ids.map((id) => known.get(id));
    return [question, { value: Math.round((mine.reduce((sum, s) => sum + s.step, 0) / mine.length) * 10) / 10, from: mine.map((s) => s.name) }];
  }));
}
