// The parts of the city that live in folders of their own: features/<name>/page.js. What such a part gets and what it may give back
// says docs/FEATURES.md. One that breaks is missing, and the rest of the city never hears of it.
import * as api from '../web/api.js';
import { createSheet } from '../web/sheet.js';

const PATIENCE = 4000; // ms: the city does not open later than this because of a part. One that takes longer joins when it is done

/** What every part gets: the city, and the ways to its own data and its own server half.
 *  @param {object} city see main.js */
export const giftsOf = (city, web = api) => (name) => ({
  ...city,
  name,
  data: (file) => web.data(name, file),
  ask: (word, query, more) => web.part(name, word, query, more),
  talk: (query = {}) => web.socket(`/api/feature/${name}?${new URLSearchParams(query)}`),
  sheet: (o) => createSheet({ follow: (address) => city.travel.follow(address), ...o }),
});

/** Starts all parts at once.
 *  @param {{name:string, create:(gifts:object)=>object|Promise<object>}[]} list
 *  @param {{only?:string|null, give:(name:string)=>object, join:(part:object, name:string)=>void, patience?:number, warn?:(text:string)=>void}} o
 *    only: "goals,clubs" starts just these, "" none; join: takes in what a part has given back
 *  @returns {Promise<{names:string[], update:(dt:number, t:number, real:number)=>void}>} */
export async function startFeatures(list, { only = null, give, join, patience = PATIENCE, warn = console.warn }) {
  const running = new Map(), wanted = only === null ? list : list.filter(({ name }) => only.split(',').includes(name));
  const giveUp = (name, error) => { running.delete(name); warn(`The part "${name}" of the city has stopped: ${error?.stack || error}`); };
  const starting = wanted.map(async ({ name, create }) => {
    try {
      const part = (await create(give(name))) || {};
      join(part, name);
      running.set(name, part);
    } catch (error) { giveUp(name, error); }
  });
  let timer;
  await Promise.race([Promise.all(starting), new Promise((ok) => { timer = setTimeout(ok, patience); })]);
  clearTimeout(timer);
  return {
    get names() { return [...running.keys()]; },
    update(dt, t, real) { for (const [name, part] of running) try { part.update?.(dt, t, real); } catch (error) { giveUp(name, error); } },
  };
}
