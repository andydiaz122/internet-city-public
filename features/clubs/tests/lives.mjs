// Random life at a table on three computers whose clocks differ by minutes and which hear of each other now and then. For the tests and for check.mjs.
import { MORNING_AND_EVENING, allow, carry, close, keep, leave, look, merge, openTable, quiet, say, sit, take, takeBack } from '../table.js';

const HOUR = 3_600_000;
export const NAMES = { ada: 'Ada', ben: 'Ben', cleo: 'Cleo', dan: 'Dan', eve: 'Eve', fay: 'Fay', gus: 'Gus', hal: 'Hal' };
export const LONG = 'The notice named the wrong floor and the court let it stand for three weeks before anybody looked.';
export const dieOf = (s) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const mixed = (list, dice) => list.map((x) => [dice(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

/** @returns {{first:object, copies:object[], now:number, dice:Function, refused:Set<string>}} three copies of one table that have not heard the same */
export function lives(seed, club, at, steps = 80) {
  const dice = dieOf(seed), one = (l) => l[Math.floor(dice() * l.length)], people = Object.keys(NAMES), refused = new Set();
  const first = openTable({ id: `t${seed}`, club, subject: 'Notices', question: 'Which defect still ends a case?', starter: { id: 'ada', name: 'Ada' }, at, rules: dice() < 0.5 ? MORNING_AND_EVENING : { turns: 3, beats: ['8:00', '12:00', '18:00'], seats: 3, days: 3 } });
  const copies = [first, first, first], skew = copies.map(() => Math.floor((dice() - 0.5) * 8 * 60_000)), text = () => `${one(['I think', 'No:', 'We saw that', 'Perhaps'])} ${dice() < 0.3 ? LONG : ''} ${Math.floor(dice() * 1e6)}`;
  let now = at;
  for (let i = 0; i < steps; i++) {
    now += Math.floor(dice() ** 4 * 10 * HOUR);
    const c = Math.floor(dice() * 3), t = copies[c], when = now + skew[c], id = one(people), seen = look(t, id, when), any = (l) => one(l)?.id ?? 'none', x = dice();
    const act = x < 0.2 ? () => sit(t, { id, name: NAMES[id], ...(dice() < 0.25 ? { guestSince: at } : {}) }, when) : x < 0.62 ? () => say(t, id, text(), when) : x < 0.68 ? () => takeBack(t, id, any(seen.waiting), when)
      : x < 0.73 ? () => leave(t, id, when, { words: one(['stay', 'go']) }) : x < 0.78 ? () => carry(t, any(seen.turns), id, text(), when, one(['club', 'outside'])) : x < 0.82 ? () => allow(t, one(seen.asked)?.turn ?? 'none', id, dice() < 0.5, when)
      : x < 0.86 ? () => quiet(t, id, one([0, 1, 7, 'out']), 'A reason.', one(['hal', 'dee', 'ada']), when) : x < 0.9 ? () => close(t, { by: id, words: text(), at: when }) : x < 0.97 ? () => take(t, id, seen.owed?.to ?? one(people), text(), when) : () => keep(t, id, dice() < 0.7, when);
    const r = act(); copies[c] = r.table; if (r.refused) refused.add(r.refused);
    if (dice() < 0.12) copies[c] = merge(copies[c], one(copies));
  }
  return { first, copies, now, dice, refused };
}
