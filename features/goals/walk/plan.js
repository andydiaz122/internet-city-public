// Where each of the hundred is at every moment, from the start to where the way ended for them. Everything follows from the counted
// figures: nothing here is drawn by lot, and the same walk always looks the same. x grows to the east, z along the way.
export const LONGEST = 20; // seconds for the whole walk
const MID = 9.5, ACROSS = 0.9, BEHIND = 0.85; // the middle of the way, and the room for one person
const FRONT = 141, GATES = [147, 173.5], FINISH = 186.1, FLOOR_ENDS = 182.4; // the first row at the start; the first and the last gate; the last row at the finish; where the red floor begins
const ASIDE = { from: 15.3, wide: 5.95 }, STEPS = [[181, 0.17], [181.5, 0.34], [182, 0.52]]; // the free strip beside the way; how high the finish is
const SPEED = 2.75, WAIT = 1.1, REFUSED = 0.45, TURN = 0.8; // m/s, seconds
const TEN = 10, MANY = { lanes: 25, across: 25, room: 0.36, behind: 0.3, deep: 0.28 }; // a thousand small ones stand closer

export const heightAt = (z) => STEPS.reduce((y, [from, high]) => (z >= from ? high : y), 0);
/** Where the gates stand. closed: the last one has its shutter down. */
export function gatesAt(count) {
  if (count === 1) return [160];
  return Array.from({ length: count }, (_, i) => GATES[0] + (GATES[1] - GATES[0]) * i / (count - 1));
}

/** Who stands where at the start. Every row holds the same mixture, and who leaves first walks nearest to the side where one leaves. */
export function mixed(figures, chain, lanes = TEN) {
  const far = (f) => (f.fate === 'through' ? chain.length + (f.again.length ? 2 : 1) : f.fate === 'unknown' ? chain.length + (f.again.length ? 1.5 : 0.5) : chain.indexOf(f.at)), rows = Math.ceil(figures.length / lanes);
  const start = Array.from({ length: rows }, () => []);
  figures.forEach((f, i) => start[i % rows].push({ i, far: far(f) })); // they come grouped by what becomes of them, and are dealt like cards: no row is luckier than another
  return start.flatMap((row, r) => row.sort((a, b) => b.far - a.far || a.i - b.i).map(({ i }, c) => ({ i, row: r, column: c })));
}

/** @param {{figures:{fate:string, at:string|null, again:string[], changed?:boolean}[], chain:string[], closed?:boolean}} o  figures: from hundred() or inOrder()
 *    closed: behind the chain comes a step that nobody has counted
 *  @returns {{people:object[], gates:{z:number, step:string|null, closed:boolean, many:number, fate:string|null}[], seconds:number, at:(i:number, t:number)=>{x:number, y:number, z:number, heading:number, moving:boolean}}} */
export function createPlan({ figures, chain, closed = false }) {
  const zs = gatesAt(chain.length + (closed ? 1 : 0)), small = figures.length > 100, { lanes, across, room, behind, deep } = small ? MANY : { lanes: TEN, across: TEN, room: ACROSS, behind: BEHIND, deep: BEHIND }, starts = mixed(figures, chain, lanes);
  const lane = (c) => MID + (c - (lanes - 1) / 2) * room;
  const gates = zs.map((z, g) => { const step = chain[g] ?? null, stay = figures.filter((f) => f.at === step && f.fate !== 'through' && f.fate !== 'unknown'); return { z, step, closed: g >= chain.length, many: stay.length, fate: stay[0]?.fate ?? null }; });
  // the blocks of those who left, one beside each gate; a long one pushes the next one on
  let free = -Infinity;
  const blocks = new Map(gates.filter((g) => g.many).map((g) => { const long = Math.ceil(g.many / across) * deep, front = Math.max(g.z - 0.6, free + long); free = front + 1.4; return [g.step, { front, long }]; }));
  const count = new Map(), nth = (key) => { const n = count.get(key) ?? 0; count.set(key, n + 1); return n; };

  const people = [], byRow = [...starts].sort((a, b) => a.row - b.row || a.column - b.column);
  // whoever comes to stand in the same row of ten at the end stands there in the order of the lanes, so that nobody crosses
  const ends = (list, place) => { for (let from = 0; from < list.length; from += lanes) [...list.slice(from, from + lanes)].sort((a, b) => a.column - b.column).forEach((one, c) => { one.end = place(Math.floor(from / lanes), c, Math.min(lanes, list.length - from)); }); };
  // a row that is not full begins at the left of whoever looks at it from the start, like a line of writing; the only one stands in the middle
  const through = byRow.filter(({ i }) => figures[i].fate === 'through'), first = (n) => (through.length <= lanes ? (lanes - n) / 2 : lanes - n), shift = (row) => (small && row % 2 ? room / 2 : 0);
  ends(through, (r, c, n) => { const z = FINISH - r * (small ? 0.45 : 0.9); return { x: lane(first(n) + c), z: z >= FLOOR_ENDS ? z : z - 1.9 }; });
  ends(byRow.filter(({ i }) => figures[i].fate === 'unknown'), (r, c, n) => ({ x: lane(lanes - n + c), z: zs.at(-1) - 1.4 - r * deep }));
  for (const one of byRow) {
    const f = figures[one.i], x = lane(one.column) + shift(one.row), z = FRONT - one.row * behind, legs = [];
    let t = 0, at = { x, z };
    const to = (next, wait = 0) => { const long = Math.hypot(next.x - at.x, next.z - at.z); if (long > 0) legs.push({ from: t, till: t + long / SPEED, a: at, b: next }); t += long / SPEED; at = next; if (wait) { legs.push({ from: t, till: t + wait, a: at, b: at }); t += wait; } };
    const block = blocks.get(f.at), last = f.fate === 'through' || f.fate === 'unknown' ? null : gates.find((g) => g.step === f.at);
    for (const g of gates.filter((one) => f.again.includes(one.step) && (!last || one.z <= last.z))) { to({ x, z: g.z - 1 }); to({ x: MID - 5.6, z: g.z - 1.6 }, WAIT / f.again.length); to({ x, z: g.z + 0.4 }); }
    if (last) {
      const n = nth(f.at), place = { x: ASIDE.from + ASIDE.wide * (1 - (n % across) / (across - 1)), z: block.front - Math.floor(n / across) * deep };
      const before = f.fate === 'elsewhere' ? Math.min(last.z - 2.4, place.z) : last.z - 1; // who left on the way never came as far as the gate
      if (before > at.z) to({ x, z: before }, f.fate === 'elsewhere' ? 0 : REFUSED);
      to(place);
    } else {
      const straight = Math.min(one.end.z - 1, zs.at(-1) + (f.fate === 'through' ? 0.8 : -4));
      if (straight > at.z) to({ x, z: straight });
      to(one.end);
    }
    people[one.i] = { legs, home: t, end: at, changed: !!f.changed, fate: f.fate, step: f.at };
  }
  const usual = Math.max(...people.map((p) => p.home)) + TURN, seconds = Math.min(LONGEST, usual), haste = usual / seconds;

  /** Between the legs, corners are cut a little, as people do. */
  const placeAt = (p, t) => { const leg = p.legs.find((l) => t < l.till); if (!leg || t >= p.home) return p.end; const k = Math.max(0, Math.min(1, (t - leg.from) / (leg.till - leg.from))); return { x: leg.a.x + (leg.b.x - leg.a.x) * k, z: leg.a.z + (leg.b.z - leg.a.z) * k }; };
  function at(i, time) {
    const p = people[i], t = Math.max(0, time) * haste, here = placeAt(p, t), a = placeAt(p, t - 0.18), b = placeAt(p, t + 0.18), dx = b.x - a.x, dz = b.z - a.z, moving = Math.hypot(dx, dz) > 0.1 && t < p.home;
    const back = Math.max(0, Math.min(1, (t - p.home) / TURN)), side = Math.sign(p.end.x - MID) || 1;
    return { x: here.x, y: heightAt(here.z), z: here.z, heading: t >= p.home ? side * Math.PI * back * back * (3 - 2 * back) : moving ? Math.atan2(dx, dz) : 0, moving };
  }
  return { people, gates, blocks: [...blocks].map(([step, b]) => ({ step, ...b })), seconds, haste, small, at };
}
