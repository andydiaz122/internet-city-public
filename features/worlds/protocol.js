// What a world and a city say to each other, and what either of them lets through. Both sides read everything with these functions,
// because whatever arrives may come from anybody. Pure: no network, no clock, no page.
//
// Text is JSON, bytes are the steps of packets.js. Whatever matters is signed: { type, said, sign }, where `said` is the very text that was
// signed. It always names the world and the number this world made up for this one conversation, so that nobody can use it a second time.
//
//   world -> city   world { version, name, id, nonce, people, unseen, days }     first, to everybody
//                   welcome { seat, people: [{ seat, id, card }], unseen, said, sign }   said: `mine` from the hello, the proof that this world holds its key
//                   join { seat, id, card }   card { seat, card }   leave { seat }   say { seat, text }   unseen { count }
//                   receipt { said, sign }   sorry { why }   and for the mailbox: done { n, … }   letter { box, number, bytes }
//   city -> world   hello { said: { version, how, id, world, nonce, mine, card, friends, shut }, sign }   how: walk, look (without a card) or mail; mine: a number of the city's own
//                   card, shut, forget { said, sign }   say { text }   here {}: still there   post, read, follow, unfollow { n, box, … }
//
// About a visitor a world learns: the internet address of their computer; without a card nothing else. With one, the key they have for this world
// alone, the card, what goesAlong() finds, each door they shut or open while they are there, their steps, their waving and what they say. The mailbox
// has a key of its own; whoever runs the world sees which boxes that key asks for. The page says all of this before it happens (pages/worldsPage.js),
// and the city writes down what has gone (city/visit.mjs, city/mail.mjs).
import { VERSION } from './packets.js';
import { LIMITS as WALK, cleanLook, cleanText } from '../../src/web/presence/rules.js';

export { VERSION };
export const LIMITS = {
  ...WALK, line: 60, worldName: 40, hears: 12, // metres
  list: 200, // friends that go along with a card; boxes one line may follow
  shut: 1000, // doors: as many as a vault remembers people. One more would stand open without a word
  receipt: 1000, // letters of a receipt, so that it fits into the vault. A world needs about 350
  message: 98_304, envelope: 65_536, box: 1000, days: 30, // an envelope of 64 kB is a third longer as text
  letters: 600, weight: 16_000_000, // a visitor and hour
  perAddress: 5,
  hello: 4000, // ms for the first words
  strangers: 1000, strangersAt: 200, // lines that have not said them yet, of about 15 kB each: in all, and from one address
};
/** Why a world ends a conversation: the codes of the websocket, and what the city makes of them. */
export const CLOSE = { bye: 1000, leaving: 1001, rude: 1008, broken: 1011, later: 1013, elsewhere: 4001, version: 4002, crowd: 4003, full: 4004, strange: 4005, room: 4006 };

const KEY = /^[\w-]{43}$/, SIGN = /^[\w-]{86}$/, BOX = /^[0-9a-f]{32}$/;
export const isKey = (text) => typeof text === 'string' && KEY.test(text);
export const isBox = (text) => typeof text === 'string' && BOX.test(text);
const isSeat = (n) => Number.isInteger(n) && n >= 0 && n < 256, count = (n) => (Number.isInteger(n) && n >= 0 && n < 1e6 ? n : 0);

/** Any text -> an object, or null. */
export function parse(text) {
  try { const got = JSON.parse(text); return got && typeof got === 'object' && !Array.isArray(got) ? got : null; } catch { return null; }
}

/** What a card holds, and nothing else gets onto one. Whom the visitor knows in that world does not stand on it but goes along with it: goesAlong(). */
export function cleanCard(input) {
  const { name, look, line } = input && typeof input === 'object' ? input : {};
  return { name: cleanText(name, LIMITS.name), look: cleanLook(look) || {}, line: cleanText(line, LIMITS.line) };
}

/** The keys that go to a world together with a card: of friends the visitor has made in this world, so that it puts them into the same street, and of
 *  people there on whom they have shut the door, so that it keeps them apart. The page counts them with this function and the city sends what it gives.
 *  @param {{id:string, value:object}[]} met  everybody the visitor has met anywhere, the newest first  @param {string} address  of the world
 *  @returns {{friends:string[], shut:string[]}} */
export function goesAlong(met, address) {
  const there = met.filter(({ id, value }) => value?.world === address && isKey(id)), of = (what, most) => there.filter(({ value }) => value[what]).slice(0, most).map(({ id }) => id);
  return { friends: of('friend', LIMITS.list), shut: of('shut', LIMITS.shut) };
}

/** @returns {{said:string, sign:string}} */
export function signed(who, purpose, what) { const said = JSON.stringify(what); return { said, sign: who.sign(`world ${purpose}`, Buffer.from(said)) }; }
/** What was signed, or null when it was not, or not by them, or not for this conversation. */
export function opened(holds, id, purpose, message, { world, nonce } = {}) {
  if (typeof message?.said !== 'string' || message.said.length > LIMITS.message || !SIGN.test(message.sign) || !holds(id, `world ${purpose}`, Buffer.from(message.said), message.sign)) return null;
  const what = parse(message.said);
  return what && (world === undefined || what.world === world) && (nonce === undefined || what.nonce === nonce) ? what : null;
}

const person = (p) => (isSeat(p?.seat) ? { seat: p.seat, ...(isKey(p.id) ? { id: p.id, card: cleanCard(p.card) } : { id: null, card: null }) } : null);
/** What a city believes a world to have said. Everything else is null, whatever it is. */
export const FROM_WORLD = {
  world: ({ version, name, id, nonce, people, unseen, days }) => (Number.isInteger(version) && isKey(id) && isKey(nonce)
    ? { type: 'world', version, name: cleanText(name, LIMITS.worldName) || 'A world without a name', id, nonce, people: count(people), unseen: count(unseen), days: count(days) } : null),
  welcome: ({ seat, people, unseen, said, sign }) => (Array.isArray(people) && people.length < 256 && (seat === null || isSeat(seat))
    ? { type: 'welcome', seat, people: people.map(person).filter((p) => p && p.seat !== seat), unseen: count(unseen), said, sign } : null),
  join: (m) => { const p = person(m); return p && { type: 'join', ...p }; },
  card: ({ seat, card }) => (isSeat(seat) ? { type: 'card', seat, card: cleanCard(card) } : null),
  leave: ({ seat }) => (isSeat(seat) ? { type: 'leave', seat } : null),
  say: ({ seat, text }) => { const words = cleanText(text, LIMITS.talk); return isSeat(seat) && words ? { type: 'say', seat, text: words } : null; },
  unseen: ({ count: n }) => ({ type: 'unseen', count: count(n) }),
  receipt: ({ said, sign }) => ({ type: 'receipt', said, sign }),
  sorry: ({ why }) => ({ type: 'sorry', why: String(why).slice(0, 20) }),
};
export function fromWorld(text) {
  const message = parse(text);
  return message && Object.hasOwn(FROM_WORLD, message.type) ? FROM_WORLD[message.type](message) : null;
}

const HERE = /^(localhost|127\.0\.0\.1|\[::1\])$/;
/** What somebody typed -> the address of a world, always written the same way: it is also the name of the key for it.
 *  @returns {{address:string, name:string, here:boolean}|{sorry:string}} here: on this very computer */
export function readWorldAddress(input) {
  const text = String(input ?? '').trim();
  if (!text) return { sorry: 'Type the address of a world first, such as city.example.' };
  if (text.length > 200 || /\s/.test(text)) return { sorry: 'That is not an address. An address looks like city.example.' };
  let url;
  try { url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `wss://${text}`); } catch { return { sorry: 'That is not an address. An address looks like city.example.' }; }
  const here = HERE.test(url.hostname);
  if (!/^(wss|ws|https|http):$/.test(url.protocol)) return { sorry: 'That is not the address of a world.' };
  if (url.username || url.password) return { sorry: 'An address with a name or a password in it is not opened.' };
  if (!here && /^(ws|http):$/.test(url.protocol)) return { sorry: 'That line would not be closed: others on the way could read along. A world needs an address that begins with wss:// or https://.' };
  if (!here && !url.hostname.includes('.')) return { sorry: 'That is not an address. An address looks like city.example.' };
  const path = url.pathname.replace(/\/+$/, ''), host = here ? `127.0.0.1:${url.port || 80}` : url.host;
  return { address: `${here ? 'ws' : 'wss'}://${host}${path}`, name: `${host}${path}`, here };
}
export const placeOf = (address) => `world:${address}`, mailPlaceOf = (address) => `mail:${address}`;
