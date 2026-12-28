// The mailbox for the parts that live on several computers, such as the clubs: closed envelopes in a box on a world the visitor has joined.
// The world knows the box by a number and the visitor by a key that is used for nothing else, not the one on their card. So it cannot tell from
// its own notes whose envelopes these are. Both come from the same internet address all the same, and whoever runs a world could compare that.
import { CLOSE, LIMITS, isBox, mailPlaceOf, parse } from '../protocol.js';
import { createAllowance } from '../../../src/web/presence/rules.js';
import { hello } from './greet.mjs';
import { kept } from './kept.mjs';
import { createNotes, daily } from './notes.mjs';

const PATIENCE = 20_000, IDLE = 60_000, PAUSES = [2000, 5000, 15_000, 60_000]; // ms
const UNASKED = { rate: 20, burst: 400 }; // envelopes that a world brings by itself, a second, before the city hangs up
const SORRY = { size: 'An envelope holds 64 kB at most.', often: 'This world takes no more envelopes from you for now. Try again in an hour.', room: 'The mailbox of this world is full.', broken: 'The mailbox of this world does not work just now.' };
const no = (code, message) => Object.assign(new Error(message), { code });

export function createMail({ policy, vault, identity, log, pauses = PAUSES }) {
  const notes = createNotes({ vault });
  const seen = new Map(); // `${address} ${box}` -> the newest envelope this city has fetched
  const days = new Map(); // the name of a note -> the boxes this city has asked for there on that day
  let counting = Promise.resolve(); // notes with a number in them: one after the other, or two at once would count as one
  const inTurn = (work) => { counting = counting.catch(() => {}).then(work); return counting; };
  const worlds = new Map(); // address -> { opening, line, asked: Map, follows: Map box -> { last, held, fns:Set }, timer, tries }
  let closed = false, number = 0;

  async function joined(address) {
    const known = kept(await vault(), 'world', address);
    if (!known || known.left) throw no('not_joined', 'You have not joined that world.');
    return known;
  }
  const of = (address) => { if (!worlds.has(address)) worlds.set(address, { opening: null, line: null, asked: new Map(), follows: new Map(), timer: null, tries: 0 }); return worlds.get(address); };

  /** The open line to this world's mailbox. All who need it at the same moment share one. */
  function open(address) {
    const world = of(address);
    if (closed) return Promise.reject(no('closing', 'The city is closing.'));
    if (world.line) return Promise.resolve(world);
    world.opening ??= (async () => {
      const known = await joined(address), line = await notes.reach(address, { policy });
      try { await hello(line, { how: 'mail', me: (await identity()).at(mailPlaceOf(address)), known: known.key }); } catch (error) { await notes.asked(address, known.name); throw error; }
      if (closed) { line.close(); throw no('closing', 'The city is closing.'); }
      Object.assign(world, { line, tries: 0 });
      const may = createAllowance(UNASKED, () => performance.now());
      line.take((data, binary) => { const message = binary ? null : parse(data), wanted = message?.type === 'done' && world.asked.has(message.n); if (wanted || may()) hear(world, message); else line.close(CLOSE.rude); });
      line.ws.onClose(() => {
        world.line = null;
        for (const { fail } of world.asked.values()) fail(no('gone', 'The world cannot be reached just now.'));
        world.asked.clear();
        if (world.follows.size) later(address);
      });
      return world;
    })().finally(() => { world.opening = null; });
    return world.opening;
  }
  function hear(world, message) {
    if (message?.type === 'done') { const waits = world.asked.get(message.n); world.asked.delete(message.n); if (message.sorry) waits?.fail(no(String(message.sorry), (Object.hasOwn(SORRY, message.sorry) && SORRY[message.sorry]) || SORRY.broken)); else waits?.ok(message); }
    if (message?.type === 'letter') deliver(world, message.box, message);
  }
  /** One that comes by itself. While older ones are still being fetched it has to wait for them. */
  function deliver(world, box, message) {
    const follow = world.follows.get(box), letter = follow && letterOf(message);
    if (!letter) return;
    if (follow.held) follow.held.push(letter); else give(follow, letter);
  }
  /** What the world says is an envelope, or null: a number it can have, and not more in it than anybody can post. */
  function letterOf(message) {
    if (!Number.isSafeInteger(message?.number) || typeof message.bytes !== 'string' || message.bytes.length > Math.ceil(LIMITS.envelope / 3) * 4) return null;
    return { number: message.number, bytes: Buffer.from(message.bytes, 'base64') };
  }
  /** Each envelope once and in order. */
  function give(follow, letter) {
    if (letter.number <= follow.last) return;
    follow.last = letter.number;
    for (const fn of follow.fns) try { fn({ ...letter }); } catch (error) { log(`worlds: ${error.stack || error}`); }
  }

  /** @param {()=>Promise<void>} [before]  writes down what goes out now. If it throws, nothing does */
  async function ask(address, words, before) {
    await joined(address); // they may have left it a moment ago
    const world = await open(address), n = ++number;
    await before?.();
    if (!world.line) throw no('gone', 'The world cannot be reached just now.');
    rest(address);
    return new Promise((ok, fail) => {
      const done = (fn) => (value) => { clearTimeout(timer); fn(value); }, timer = setTimeout(() => { world.asked.delete(n); fail(no('timeout', 'The world did not answer in time.')); }, PATIENCE);
      world.asked.set(n, { ok: done(ok), fail: done(fail) });
      world.line.ws.send(JSON.stringify({ ...words, n }));
    });
  }
  /** Nobody waits for anything: the line is given back after a while. */
  function rest(address) {
    const world = of(address);
    clearTimeout(world.timer);
    world.timer = setTimeout(() => { if (!world.follows.size && !world.asked.size) world.line?.close(); }, IDLE);
    world.timer.unref?.();
  }
  /** After a break: listen again, and fetch what came meanwhile. */
  function later(address) {
    const world = of(address);
    if (closed) return;
    clearTimeout(world.timer);
    world.timer = setTimeout(async () => {
      try { await joined(address); for (const [box, follow] of world.follows) await listen(address, box, follow); } catch (error) {
        if (error.code === 'not_joined') world.follows.clear(); else later(address);
      }
    }, pauses[Math.min(world.tries++, pauses.length - 1)]);
    world.timer.unref?.();
  }
  async function listen(address, box, follow) {
    follow.held = [];
    const { last } = await ask(address, { type: 'follow', box }, () => noteBox(address, box));
    follow.last ??= Number.isInteger(last) ? last : 0;
    if (last > follow.last) for (const letter of await readAll(address, box, follow.last)) give(follow, letter);
    const { held } = follow;
    follow.held = null;
    for (const letter of held) give(follow, letter);
  }
  async function readAll(address, box, after) {
    const list = [];
    for (let more = true; more;) {
      const last = list.at(-1)?.number ?? after, answer = await ask(address, { type: 'read', box, after: last }, () => noteBox(address, box));
      for (const letter of Array.isArray(answer.letters) ? answer.letters.slice(0, LIMITS.box).map(letterOf) : []) if (letter && letter.number > (list.at(-1)?.number ?? after)) list.push(letter);
      more = answer.more === true && list.length < LIMITS.box && (list.at(-1)?.number ?? after) > last; // a world that brings nothing new is asked no more
    }
    const name = `${address} ${box}`;
    seen.set(name, Math.max(seen.get(name) ?? 0, after, list.at(-1)?.number ?? 0));
    return list;
  }
  const checked = ({ world, box } = {}) => { if (!isBox(box)) throw no('box', 'The name of a box is 32 hexadecimal digits.'); return [String(world), box]; };

  /** "Every message that leaves this computer", noted by the one who sends it. A part that knows what is in the envelope says so in the visitor's
   *  own terms; else there is one entry for a world, a box and a day, and not a hundred lines for one evening at a table. */
  const note = (address, box, said) => inTurn(async () => {
    if (said?.what) return notes.write(address, { what: String(said.what).slice(0, 300), why: String(said.why ?? '').slice(0, 300) });
    const id = daily('mail', `${box.slice(0, 8)}/${address}`), count = (kept(await vault(), 'sent', id)?.count ?? 0) + 1;
    return notes.write(address, { id, what: `${count === 1 ? 'One closed envelope' : `${count} closed envelopes`} for box ${box.slice(0, 8)}…, which this world cannot open`, why: 'Something you share with others', count });
  });
  /** To ask for a box tells a world something too: that somebody at this internet address shares it. One entry for a world and a day. */
  const noteBox = (address, box) => inTurn(async () => {
    const id = daily('boxes', address), boxes = days.get(id) ?? new Set();
    if (boxes.has(box)) return;
    const count = Math.max(boxes.size + 1, kept(await vault(), 'sent', id)?.count ?? 0);
    await notes.write(address, { id, what: `The name${count === 1 ? ' of one box' : `s of ${count} boxes`}, to fetch the closed envelopes in ${count === 1 ? 'it' : 'them'}, under a key that is used for nothing else, and your internet address`, why: 'Your city looks there for what others share with you', count });
    days.set(id, boxes.add(box));
  });

  return {
    /** @param {{what:string, why?:string}} [said]  what is in it, for the visitor alone: the world never hears of it */
    async post(where, bytes, said) {
      const [address, box] = checked(where), body = Buffer.from(bytes);
      if (!body.length || body.length > LIMITS.envelope) throw no('size', SORRY.size);
      return (await ask(address, { type: 'post', box, bytes: body.toString('base64') }, () => note(address, box, said))).number;
    },
    async read(where, after = 0) { const [address, box] = checked(where); return readAll(address, box, after); },
    /** New ones: everything after what this city has read from the box, so that nothing is lost between reading and following; and if it has read
     *  nothing yet, everything from now on. @returns {() => void} what stops it */
    follow(where, fn) {
      const [address, box] = checked(where), world = of(address), first = !world.follows.has(box);
      if (first) world.follows.set(box, { last: seen.get(`${address} ${box}`) ?? null, held: [], fns: new Set() });
      const follow = world.follows.get(box);
      follow.fns.add(fn);
      if (first) listen(address, box, follow).catch((error) => { if (error.code !== 'not_joined') later(address); });
      return () => { if (!follow.fns.delete(fn) || follow.fns.size || world.follows.get(box) !== follow) return; world.follows.delete(box); if (world.line) ask(address, { type: 'unfollow', box }).catch(() => {}); };
    },
    /** The visitor has left that world: nothing more goes there. */
    left(address) { const world = worlds.get(address); if (!world) return; world.follows.clear(); clearTimeout(world.timer); world.line?.close(); for (const name of [...seen.keys()]) if (name.startsWith(`${address} `)) seen.delete(name); },
    close() { closed = true; for (const { line, timer } of worlds.values()) { clearTimeout(timer); line?.close(); } },
  };
}
