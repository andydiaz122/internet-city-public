// The steps of people as bytes: eight for each of them. The page and the server use the same two functions.
//
//   byte 0      version
//   byte 1-5    the sender's clock in ms, best counted from the opening of the street. It starts again after 2^40 ms, so compare only differences
//   byte 6      how many steps follow
//   8 a step    seat, age (4 ms each), x and z (cm from the base, 2 bytes each), heading (256 to a turn), speed (0.1 m/s) with the wave as its highest bit
//   3 a card    seat, number of the card (2 bytes): this person's name or clothes have changed. The card itself comes as text, once.
//
// What arrives may be from anybody, so unpack() never throws because of what the bytes say, makes room only for what is really
// there, and passes on nothing about a seat that the reader does not know. A server knows one seat for each connection: its owner's.

export const VERSION = 1;
export const SEATS = 256; // in one street
export const FASTEST = 12; // metres a second, the same as LIMITS.speed in web/presence/rules.js
const HEAD = 7, STEP = 8, CARD = 3, CM = 100, AGE = 4, TURN = 2 * Math.PI, REACH = 32_767, OLDEST = 255 * AGE, CARDS = 65_536, CLOCK = 2 ** 40;
const MOST = HEAD + SEATS * (STEP + CARD);
const HERE = Object.freeze({ x: 0, z: 0 });
const SORRY = 'This page and this city speak different versions, so you cannot see the others. Loading the page again may help.';

/**
 * Somebody whose step cannot be written is left out, and everybody else is still told of: one odd visitor must not silence a street.
 * @param {{seat:number, x:number, z:number, heading?:number, speed?:number, age?:number, wave?:boolean, card?:number}[]} people
 *   age: how many ms before `tick` they were there; card: only when name or clothes have changed since the last message
 * @param {{base?:{x:number, z:number}, tick:number, left?:(person:object, why:string)=>void}} o  base: the middle of the street's map, the same for
 *   everybody in it; tick: the sender's clock in ms; left: is told who was left out and why
 * @returns {Uint8Array}
 */
export function pack(people, { base = HERE, tick, left = () => {} } = {}) {
  if (!Array.isArray(people) || people.length > SEATS - 1) throw new RangeError(`pack: a list of at most ${SEATS - 1} people`);
  if (!Number.isFinite(tick) || tick < 0) throw new RangeError('pack: tick must be a time in ms');
  const fair = people.filter((person) => { const why = whyNot(person, base); if (why) left(person, why); return !why; });
  const cards = fair.filter(hasCard), bytes = new Uint8Array(HEAD + fair.length * STEP + cards.length * CARD), view = new DataView(bytes.buffer), time = Math.round(tick) % CLOCK;
  bytes[0] = VERSION;
  bytes[1] = Math.floor(time / 2 ** 32);
  view.setUint32(2, time % 2 ** 32);
  bytes[6] = fair.length;
  fair.forEach((person, i) => writeStep(bytes, view, HEAD + i * STEP, person, base));
  cards.forEach(({ seat, card }, i) => { const at = HEAD + fair.length * STEP + i * CARD; bytes[at] = seat; view.setUint16(at + 1, card); });
  return bytes;
}

const hasCard = ({ card }) => card !== undefined && card !== null, below = (value, end) => Number.isInteger(value) && value >= 0 && value < end;
const cmFrom = (value, base) => Math.round((value - base) * CM);
/** Why this step cannot be written, or an empty text. */
function whyNot(person, base) {
  const { seat, x, z, heading = 0, speed = 0, age = 0, card } = person ?? {};
  if (!below(seat, SEATS)) return `${seat} is no seat`;
  if (!(Math.abs(cmFrom(x, base.x)) <= REACH && Math.abs(cmFrom(z, base.z)) <= REACH)) return 'too far from the base';
  if (![heading, speed, age].every(Number.isFinite)) return 'no proper heading, speed or age';
  return hasCard(person) && !below(card, CARDS) ? `${card} is no card` : '';
}

function writeStep(bytes, view, at, { seat, x, z, heading = 0, speed = 0, age = 0, wave = false }, base) {
  bytes[at] = seat;
  bytes[at + 1] = Math.round(Math.min(Math.max(age, 0), OLDEST) / AGE);
  view.setInt16(at + 2, cmFrom(x, base.x));
  view.setInt16(at + 4, cmFrom(z, base.z));
  bytes[at + 6] = Math.round((heading / TURN) * 256) & 255;
  bytes[at + 7] = Math.round(Math.min(Math.max(speed, 0), FASTEST) * 10) | (wave ? 128 : 0);
}

const nothing = (why, message = '') => ({ time: 0, people: [], refused: { why, message } });

/**
 * @param {Uint8Array|ArrayBuffer} data  whatever the connection delivered
 * @param {{has(seat:number):boolean}} known  a Map or Set of the seats this reader may hear about; steps of all others are left out
 * @param {{base?:{x:number, z:number}, inside?:(x:number, z:number)=>boolean}} o  inside: can anybody stand there? (insideCity in web/presence/rules.js)
 * @returns {{time:number, people:{seat:number, x:number, z:number, heading:number, speed:number, age:number, wave:boolean, card:number|null}[], refused:null|{why:'version'|'broken', message:string}}}
 *   time: the sender's clock; refused: nothing in it was used. why 'version' comes with a sentence for the visitor.
 */
export function unpack(data, known, { base = HERE, inside = everywhere } = {}) {
  if (typeof known?.has !== 'function') throw new TypeError('unpack: known must be a Map or a Set of seats');
  const bytes = data instanceof Uint8Array ? data : data instanceof ArrayBuffer ? new Uint8Array(data) : null;
  if (!bytes || !bytes.length) return nothing('broken');
  if (bytes[0] !== VERSION) return nothing('version', SORRY);
  if (bytes.length < HEAD || bytes.length > MOST) return nothing('broken');
  const steps = bytes[6], end = HEAD + steps * STEP;
  if (end > bytes.length || (bytes.length - end) % CARD) return nothing('broken');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), cards = new Map(), people = [], told = new Set();
  for (let at = end; at < bytes.length; at += CARD) if (known.has(bytes[at])) cards.set(bytes[at], view.getUint16(at + 1));
  for (let at = HEAD; at < end; at += STEP) {
    const person = readStep(bytes, view, at, base);
    if (!known.has(person.seat) || told.has(person.seat) || person.speed > FASTEST || !inside(person.x, person.z)) continue;
    told.add(person.seat); // one step for each person and message, or one message could be a whole dance
    people.push({ ...person, card: cards.get(person.seat) ?? null });
  }
  return { time: bytes[1] * 2 ** 32 + view.getUint32(2), people, refused: null };
}
const everywhere = () => true;

function readStep(bytes, view, at, base) {
  const turn = bytes[at + 6];
  return {
    seat: bytes[at],
    x: base.x + view.getInt16(at + 2) / CM, z: base.z + view.getInt16(at + 4) / CM,
    heading: ((turn > 128 ? turn - 256 : turn) / 256) * TURN,
    speed: (bytes[at + 7] & 127) / 10, age: bytes[at + 1] * AGE, wave: bytes[at + 7] > 127,
  };
}

/** A step as web/presence/track.js and rules.js want it: [x, y, z, heading, speed along x, speed along z]. */
export const toPlace = ({ x, z, heading, speed }, y = 0) => [x, y, z, heading, Math.sin(heading) * speed, Math.cos(heading) * speed];
/** And back. Who slides along a wall goes as fast as the way they look; who is pushed backwards stands. */
export const toStep = ([x, , z, heading, vx, vz]) => ({ x, z, heading, speed: Math.min(FASTEST, Math.max(0, vx * Math.sin(heading) + vz * Math.cos(heading))) });
