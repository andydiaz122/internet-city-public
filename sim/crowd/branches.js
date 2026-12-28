// The turns a room can take that somebody may be afraid of. "He goes silent. He gets loud. He is relieved. Which one do
// you not want?" It can be begun in exactly that one. Here are the turns, and for each a beginning that leads to it. How
// often a turn comes in a run is not said to anybody: it is how often our dice fall so, and no chance of real life.
import { bearing, evening, graphsOf } from './run.js';
import { strategyOf } from './strategies.js';
import { lifeOf, partsIn } from '../room.js';

const freeze = Object.freeze;

const nameIn = (room, library, web, part) => {
  const id = room.cast?.[web.id]?.[part] ?? web.cast?.[part]?.life;
  const person = (partsIn(room).flatMap(({ people = room.people }) => people)).find((one) => (one?.id ?? one) === id);
  return (person && lifeOf(person, library)?.name) ?? library.lives[id]?.name ?? 'The other one';
};

/**
 * The turns of a room, each with `id`, `says` and `begins`: `vary` when the room file has a beginning for it, `finds` when
 * luck has to be looked for (`beginIn`).
 */
export function branchesOf(room, library) {
  const webs = partsIn(room).flatMap(({ webs: ids = [] }) => ids).map((id) => library.webs[id]).filter(Boolean);
  const given = (room.vary ?? []).filter((one) => one.unwanted).map((one) => ({ id: `vary:${one.id}`, says: one.title, begins: { vary: [one.id] } }));
  const small = (room.moments ?? []).map((one) => library.moments.find(({ id }) => id === (one.id ?? one))).filter((moment) => moment?.dread)
    .map((moment) => ({ id: `moment:${moment.id}`, says: `${moment.dread}.`, begins: { finds: 'moment', moment: moment.id }, ...(moment.only ? { only: moment.only } : {}) }));
  const large = webs.flatMap((web) => [
    ...(web.matter ? [{ id: `no:${web.id}`, says: `${nameIn(room, library, web, web.matter.who)} says no, and it stays a no.`, begins: { finds: 'no' } }] : []),
    ...(web.wish ? [{ id: `wish:${web.id}`, says: `${nameIn(room, library, web, web.wish.who)} does not want another evening.`, begins: { finds: 'wish' } }] : []),
  ]);
  return freeze([...given, ...small, ...large].map((one) => freeze({ ...one, begins: freeze(one.begins) })));
}

/**
 * Whether an evening took this turn, from what its record says. A small moment has to come before its quiet twin. It is not
 * enough that it was the first to be played: when the words for the twin were missing on this evening, another visitor may
 * well meet the twin first.
 */
const TOOK = freeze({
  moment: (one, { moment }) => one.moments.some((played) => played.moment === moment && played.pair === 0 && played.half === 0 && played.side === 'trigger'),
  no: (one) => !!one.matter && one.matter.stands === 'refuse',
  wish: (one) => !!one.wish && !one.wish.yes,
});
export const took = (record, { begins }) => TOOK[begins.finds]?.(record, begins) ?? false;

const TRIES = 80;
/**
 * How to begin so that the evening takes this turn: `{ vary, seed, from }`, or null when it was not found. `vary` and `seed`
 * are for the opening (`castRoom`). The mood of the people and the coin of the small moments hang on the seed alone, so they
 * are the same whatever the visitor does. A no is only likely then: with good reasons it can still move.
 *
 * `from` has to go with the evening when it is kept. Its seed was picked because of how the coin fell, so for the mirror it
 * is not a coin, and an evening with `from` is left out there.
 */
export function beginIn(room, library, branch, { strategy = 'a bit of everything', seed = 'branch', tries = TRIES, mode = branch.only ?? 'typed', card } = {}) {
  const from = freeze({ branch: branch.id });
  if (branch.begins.vary) return freeze({ vary: branch.begins.vary, seed: `${seed} 0`, tries: 0, from });
  const graphs = graphsOf(room, library, { card });
  const way = strategyOf(strategy);
  for (let i = 0; i < tries; i++) {
    const own = `${seed} ${i}`;
    if (took(bearing(evening({ room, library, graphs, way, seed: own, vary: [], card, mode }), { seed: own, bank: library.moments }), branch)) return freeze({ vary: freeze([]), seed: own, tries: i + 1, from });
  }
  return null;
}
