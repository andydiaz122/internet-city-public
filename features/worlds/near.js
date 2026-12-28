// Who hears whom. A visitor gets the steps of the people nearest to them and no others, so that the news for one visitor does not grow with
// the crowd. In a street of 40 that is everybody. People go by their seat, the small number packets.js uses for them.
const SEATS = 65_536; // more than the 256 that packets.js has room for: only to try out crowds in one street
const CELL = 6; // metres: the side of the squares in which neighbours are looked for; between 4 and 10 it hardly matters

/** What the comparison chose. In a street of 40 everybody hears everybody. In a fuller one a visitor hears the nearest 56: 40 are drawn, and with
 *  the margin some of the true nearest 40 would be missing if only 40 were heard. All of them are heard at every tick: a slow circle (full
 *  below most, its people at every slow-th tick) saved a seventh of the bytes at best and drew its people too far behind.
 *  margin: how much nearer (0.2 = a fifth) somebody must be to take the place of one who is heard already. */
export const HEARING = Object.freeze({ most: 56, full: 56, slow: 2, margin: 0.2 });

/** The people of a street, sorted into squares. Make it once a tick and ask it for everybody: that is what makes a thousand people cheap.
 *  @param {{seat:number, x:number, z:number}[]} people  @returns {object} for whoHears() */
export function layOut(people, { cell = CELL } = {}) {
  if (!Array.isArray(people)) throw new TypeError('layOut: people must be a list');
  if (!(cell > 0)) throw new RangeError('layOut: cell must be metres above 0');
  const n = people.length, xs = new Float64Array(n), zs = new Float64Array(n), seats = new Int32Array(n);
  let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity, top = -1;
  for (let i = 0; i < n; i++) {
    const { seat, x, z } = people[i];
    if (!Number.isInteger(seat) || seat < 0 || seat >= SEATS) throw new RangeError(`layOut: ${seat} is no seat`);
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError(`layOut: the person in seat ${seat} is nowhere`);
    xs[i] = x; zs[i] = z; seats[i] = seat;
    if (seat > top) top = seat;
    if (x < west) west = x;
    if (x > east) east = x;
    if (z < north) north = z;
    if (z > south) south = z;
  }
  const index = new Int32Array(top + 1).fill(-1);
  for (let i = 0; i < n; i++) { if (index[seats[i]] >= 0) throw new RangeError(`layOut: two people in seat ${seats[i]}`); index[seats[i]] = i; }
  // One person a thousand miles away must not make a map of a million empty squares.
  let side = cell, wide = 1, deep = 1;
  if (n) for (;;) { wide = Math.floor((east - west) / side) + 1; deep = Math.floor((south - north) / side) + 1; if (wide * deep <= 4 * n + 64) break; side *= 2; }
  const start = new Int32Array(wide * deep + 1), order = new Int32Array(n), where = new Int32Array(n);
  for (let i = 0; i < n; i++) { where[i] = Math.floor((zs[i] - north) / side) * wide + Math.floor((xs[i] - west) / side); start[where[i] + 1]++; }
  for (let c = 0; c < wide * deep; c++) start[c + 1] += start[c];
  const next = start.slice();
  for (let i = 0; i < n; i++) order[next[where[i]]++] = i;
  return { n, xs, zs, seats, index, side, west, north, wide, deep, start, order };
}

// Scratch paper, so that a thousand questions do not make a thousand lists. Every answer leaves `was` empty behind it.
let found = new Int32Array(64), far = new Float64Array(64), was = new Uint8Array(64); // who, how far, and in which circle of the last answer: 2 full, 1 slow
function makeRoom(n) { if (n > found.length) { found = new Int32Array(2 * n); far = new Float64Array(2 * n); was = new Uint8Array(2 * n); } }

/**
 * @param {object|object[]} people  what layOut() made, or a plain list of people (slower: it is laid out again for every question)
 * @param {number} me  my seat
 * @param {{most?:number, full?:number, margin?:number, before?:{full:number[], slow:number[]}}} o  before: my last answer, for the margin and for `gone`
 * @returns {{full:number[], slow:number[], gone:number[]}} seats: heard at every tick, heard now and then, no longer heard at all
 */
export function whoHears(people, me, o = {}) {
  const street = Array.isArray(people) ? layOut(people) : people, i = street.index[me];
  if (!(i >= 0)) throw new RangeError(`whoHears: nobody sits in seat ${me}`);
  return answer(street, i, wishes(o), o.before || null);
}

/** Everybody's answer for one tick. @param {Map<number, object>} [before] what this returned last time @returns {Map<number, object>} by seat */
export function everybodyHears(people, o = {}, before = new Map()) {
  const street = Array.isArray(people) ? layOut(people) : people, wish = wishes(o), answers = new Map();
  for (let i = 0; i < street.n; i++) answers.set(street.seats[i], answer(street, i, wish, before.get(street.seats[i]) || null));
  return answers;
}

function wishes({ most = HEARING.most, full = HEARING.full, margin = HEARING.margin }) {
  if (!Number.isInteger(most) || !Number.isInteger(full) || most < 0 || full < 0) throw new RangeError('whoHears: most and full are numbers of people');
  if (!(margin >= 0 && margin < 1)) throw new RangeError('whoHears: margin is a part between 0 and 1');
  return { most, full, stay: (1 - margin) ** 2 }; // distances are compared squared
}

function answer(street, i, { most, full, stay }, before) {
  const { seats, index } = street;
  if (before && !(Array.isArray(before.full) && Array.isArray(before.slow))) throw new TypeError('whoHears: before must be an answer of mine');
  makeRoom(street.n);
  if (before) mark(index, before);
  let count = gather(street, i, most, stay);
  if (count > most) {
    if (before) for (let k = 0; k < count; k++) if (was[found[k]]) far[k] *= stay;
    nearest(count, most);
    count = most;
  }
  if (count > full) { // who is heard at every tick has a margin of its own
    if (before) for (let k = 0; k < count; k++) far[k] = away(street, i, found[k]) * (was[found[k]] === 2 ? stay : 1);
    nearest(count, full);
  }
  const close = Math.min(full, count), heard = new Array(close), slow = new Array(count - close), gone = [];
  for (let k = 0; k < close; k++) { heard[k] = seats[found[k]]; was[found[k]] = 0; }
  for (let k = close; k < count; k++) { slow[k - close] = seats[found[k]]; was[found[k]] = 0; }
  if (before) { // whoever still carries a mark has not been found again
    for (const list of [before.full, before.slow]) for (let k = 0; k < list.length; k++) { const j = list[k] < index.length ? index[list[k]] : -1; if (j < 0 || was[j]) { gone.push(list[k]); if (j >= 0) was[j] = 0; } }
  }
  return { full: heard, slow, gone };
}

/** Is it this seat's turn at this tick? The slow ones take turns, so that every bundle is about as long as the last. */
export const hasTurn = (tick, seat, slow = HEARING.slow) => (tick + seat) % slow === 0;

function mark(index, { full, slow }) {
  for (let k = 0; k < slow.length; k++) if (slow[k] < index.length && index[slow[k]] >= 0) was[index[slow[k]]] = 1;
  for (let k = 0; k < full.length; k++) if (full[k] < index.length && index[full[k]] >= 0) was[index[full[k]]] = 2;
}
const away = ({ xs, zs }, i, j) => (xs[i] - xs[j]) ** 2 + (zs[i] - zs[j]) ** 2;

/** Everybody who could be among the `most` nearest, from the squares around person i outwards. Returns how many. */
function gather(street, i, most, stay) {
  const { xs, zs, side, west, north, wide, deep, start, order } = street;
  const who = found, how = far; // reading a local name is a tenth faster here
  const mx = xs[i], mz = zs[i], cx = Math.floor((mx - west) / side), cz = Math.floor((mz - north) / side), rings = Math.max(cx, wide - 1 - cx, cz, deep - 1 - cz);
  let count = 0;
  for (let r = 0; r <= rings; r++) {
    for (let z = Math.max(0, cz - r); z <= Math.min(deep - 1, cz + r); z++) {
      const edge = z === cz - r || z === cz + r;
      for (let x = cx - r; x <= cx + r; x += edge || r === 0 ? 1 : 2 * r) {
        if (x < 0 || x >= wide) continue;
        for (let k = start[z * wide + x], end = start[z * wide + x + 1]; k < end; k++) { const j = order[k]; if (j !== i) { who[count] = j; how[count++] = (xs[j] - mx) ** 2 + (zs[j] - mz) ** 2; } }
      }
    }
    // Nobody outside these squares is nearer than r sides. Are there enough who certainly are?
    if (count < most) continue;
    const sure = (r * side) ** 2 * stay;
    let certain = 0;
    for (let k = 0; k < count && certain < most; k++) if (how[k] <= sure) certain++;
    if (certain >= most) break;
  }
  return count;
}

/** Brings the k smallest distances to the front (Hoare's selection), the people with them. */
function nearest(count, k) {
  const who = found, how = far;
  let low = 0, high = count - 1;
  while (low < high) {
    const pivot = how[(low + high) >> 1];
    let a = low, b = high;
    while (a <= b) {
      while (how[a] < pivot) a++;
      while (how[b] > pivot) b--;
      if (a <= b) { const d = how[a], j = who[a]; how[a] = how[b]; who[a] = who[b]; how[b] = d; who[b] = j; a++; b--; }
    }
    if (k - 1 <= b) high = b; else if (k - 1 >= a) low = a; else return;
  }
}

/** `size` people fit into a street, and strangers leave the last `keep` seats to friends of those inside. The comparison tried 0 to 20 kept seats: with 8,
 *  97 of 100 pairs of simulated friends met. More brings a few more together in emptier streets, so 8 is a judgment. */
export const STREETS = Object.freeze({ size: 40, keep: 8 });

/**
 * Which copy of a street somebody comes into: the one with most of their friends, else the liveliest that still has seats left over
 * for friends of the people in it. null: open a new one.
 * @param {{id:*, people:Iterable<*>}[]} streets  people: the ids of those inside  @param {{friends?:Iterable<*>}} me
 */
export function chooseStreet(streets, me = {}, { size = STREETS.size, keep = STREETS.keep } = {}) {
  if (!Array.isArray(streets)) throw new TypeError('chooseStreet: streets must be a list');
  if (!(size >= 1 && keep >= 0 && keep < size)) throw new RangeError('chooseStreet: keep must be smaller than size');
  const friends = new Set(me.friends || []);
  let best = null, most = 0, liveliest = null, crowd = -1;
  for (const { id, people } of streets) {
    let inside = 0, known = 0;
    for (const person of people) { inside++; if (friends.has(person)) known++; }
    if (inside >= size) continue;
    if (known > most) { best = id; most = known; }
    if (inside < size - keep && inside > crowd) { liveliest = id; crowd = inside; }
  }
  return best ?? liveliest;
}
