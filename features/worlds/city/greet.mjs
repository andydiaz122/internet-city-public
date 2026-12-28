// The first words with a world: who it is, whether it is still the one the visitor joined, and whether it holds the key it shows.
import { randomBytes } from 'node:crypto';
import { holds } from '../../../server/vault/identity.mjs';
import { CLOSE, VERSION, cleanCard, fromWorld, opened, signed } from '../protocol.js';
import { DialError, dial } from './dial.mjs';

const PATIENCE = 8000; // ms for each answer
const PULSE = 15_000; // ms: a sign of life for the world. It comes from here and not from the page, whose clock stands still in the background

/** What a world means when it ends a conversation: [what the page calls it, the sentence for the visitor]. Everything else is a line that broke. */
export const ENDINGS = {
  [CLOSE.version]: ['version', 'This world speaks another version than your city. One of the two needs a newer program.'],
  [CLOSE.elsewhere]: ['elsewhere', 'You went into this world from another window or computer, so you are out of it here.'],
  [CLOSE.crowd]: ['crowd', 'As many people from your internet address have come into this world with a card as it lets in from one place. Try again later, or go in without a card.'],
  [CLOSE.room]: ['room', 'More people at your internet address want to look on than this world lets in from one place, and you had looked longest. You can go in again.'],
  [CLOSE.later]: ['later', 'This world has too much to do just now. Try again in a moment.'],
  [CLOSE.full]: ['full', 'This world is full just now. Try again later.'],
  [CLOSE.rude]: ['rude', 'This world has put you out: more came from your city than it accepts.'],
  [CLOSE.strange]: ['strange', 'This world did not accept your signature, so you are not in it.'],
};
export const NONSENSE = 'What comes from this world makes no sense, so your city has hung up.';

/** The line, and the greeting.  @returns {Promise<{ws:object, greeting:object, next(type:string):Promise<object>, close(code?:number):void}>} */
export async function knock(address, { policy, patience = PATIENCE }) {
  const ws = await dial(address, { policy, patience });
  const waiting = [], early = [], name = new URL(address).host;
  let ended = null, taken = null;
  const settle = () => { for (const w of [...waiting]) { const at = early.findIndex((m) => m.type === w.type); if (at >= 0) w.ok(early.splice(at, 1)[0]); else if (ended !== null) w.fail(new DialError(ENDINGS[ended]?.[0] || 'gone', ENDINGS[ended]?.[1] || `${name} has hung up.`)); } };
  ws.onClose((code) => { ended = code; settle(); });
  ws.onMessage((data, binary) => { if (taken) return taken(data, binary); const message = binary ? null : fromWorld(data); if (message && early.length < 50) { early.push(message); settle(); } return undefined; });
  /** The next message of this kind; throws when it does not come. */
  const next = (type) => new Promise((ok, fail) => {
    const done = (fn) => (value) => { clearTimeout(timer); waiting.splice(waiting.indexOf(entry), 1); fn(value); };
    const entry = { type, ok: done(ok), fail: done(fail) }, timer = setTimeout(() => { ws.close(); entry.fail(new DialError('no_world', `Something answers at ${name}, but it does not speak like a world.`)); }, patience);
    waiting.push(entry);
    settle();
  });
  const greeting = await next('world');
  if (greeting.version !== VERSION) { ws.close(); throw new DialError('version', ENDINGS[CLOSE.version][1]); }
  return { ws, greeting, next, close: (code) => ws.close(code), take(fn) { taken = fn; for (const message of early.splice(0)) fn(JSON.stringify(message), false); } };
}

/** Shows the card, or says that there is none, and checks the world's own signature.
 *  @param {{how:'walk'|'look'|'mail', me:object|null, card?:object, friends?:string[], shut?:string[], known?:string|null, note?:()=>Promise<void>, pulse?:number}} o  me: who the visitor is there; known: the key this world had when the visitor joined it;
 *    note: writes down what goes out now. If it throws, nothing does */
export async function hello({ ws, greeting, next }, { how, me, card, friends = [], shut = [], known = null, note, pulse = PULSE }) {
  if (known && known !== greeting.id) { ws.close(); throw new DialError('changed', 'Another world answers at this address now: it does not have the key of the one you joined. It got nothing of you but your internet address.'); }
  await note?.();
  const mine = randomBytes(32).toString('base64url'), said = { version: VERSION, how, id: how === 'look' ? null : me.id, world: greeting.id, nonce: greeting.nonce, mine, ...(how === 'walk' && { card: cleanCard(card), friends, shut }) };
  // Without a card there is no key either: nothing by which this world could know the visitor again.
  ws.send(JSON.stringify({ type: 'hello', ...(how === 'look' ? { said: JSON.stringify(said) } : signed(me, 'hello', said)) }));
  const welcome = await next('welcome');
  if (!opened(holds, greeting.id, 'proof', welcome, { nonce: mine })) { ws.close(); throw new DialError('strange', 'This world cannot prove that it is the one it says it is. Your city has hung up.'); }
  const beat = setInterval(() => ws.send('{"type":"here"}'), pulse);
  beat.unref();
  ws.onClose(() => clearInterval(beat));
  return welcome;
}
