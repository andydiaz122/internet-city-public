// The door of a world: one conversation for each line. Nobody gets further than the greeting without a card they have signed, or the wish
// to have none. Nothing here is ever written down, and no line of text says who came.
import { randomBytes } from 'node:crypto';
import { holds } from '../../../server/vault/identity.mjs';
import { createAllowance, cleanText, insideCity } from '../../../src/web/presence/rules.js';
import { createClock } from '../../../src/web/presence/track.js';
import { CLOSE, LIMITS, VERSION, cleanCard, isBox, isKey, opened, parse, signed } from '../protocol.js';
import { unpack } from '../packets.js';

const LATE = 1000; // ms: no step can be older, whatever a city's clock says
const IDLE = 45_000; // ms without a word. A city says every 15 s that it is still there (city/greet.mjs)
const HOUR = 3_600_000;
const BEHIND = 32_768, HEAVY = 2_000_000, PATIENT = 30_000; // bytes that wait for a reader: before the next answer is made, and before the line ends; ms until they have gone
const keys = (list, most) => [...new Set(Array.isArray(list) ? list.slice(0, most).filter(isKey) : [])];

/** @param {{who:object, name:string, streets:object, boxes:object, now:()=>number, most:number, perAddress:number, log:Function}} o who: the world's own key */
export function createDoor({ who, name, streets, boxes, now, most = 1000, perAddress = LIMITS.perAddress, log = console.error }) {
  const lines = new Set(), strangers = new Set(); // all of them; those that have not said hello yet, the oldest first
  const lettersOf = new Map(); // a key or an address -> { since, count, weight }
  const comers = new Map(); // an address -> { may, at }: who has come in from there with a card

  function attach(ws, address) {
    const line = { ws, address, nonce: randomBytes(32).toString('base64url'), how: null, id: null, street: null, seat: null, at: null, shut: new Set(), clock: createClock(), heardAt: now(), since: now(), movedAt: -Infinity, follows: new Map(), turn: Promise.resolve(),
      may: Object.fromEntries(['moves', 'talks', 'waves', 'changes', 'nonsense', 'all'].map((what) => [what, createAllowance(LIMITS[what], now)])) };
    // A line costs nothing, so nobody is turned away because of lines that say nothing: the oldest of them makes room, first at the same address. Whoever
    // says hello as soon as they are greeted is in before 200 others can have come.
    const near = [...strangers].filter((l) => l.address === address);
    if (near.length >= LIMITS.strangersAt) hangUp(near[0], CLOSE.later); else if (strangers.size >= LIMITS.strangers) hangUp(strangers.values().next().value, CLOSE.later);
    lines.add(line);
    strangers.add(line);
    ws.onClose(() => gone(line));
    // An error in here would otherwise end the whole program, because it happens inside the socket's own event.
    ws.onMessage((data, binary) => { try { hear(line, data, binary); } catch (error) { log(`a mistake in this world: ${error.stack || error}`); hangUp(line, CLOSE.broken); } });
    return ws.send(JSON.stringify({ type: 'world', version: VERSION, name, id: who.id, nonce: line.nonce, people: streets.people, unseen: streets.unseen, days: LIMITS.days }));
  }

  function hear(line, data, binary) {
    if (!lines.has(line)) return undefined;
    line.heardAt = now();
    if (!line.may.all()) return hangUp(line, CLOSE.rude);
    if (binary) return step(line, data) || line.may.nonsense() || hangUp(line, CLOSE.rude);
    const message = parse(data), act = message && Object.hasOwn(ACTIONS, message.type) ? ACTIONS[message.type] : null;
    if (act && (line.how || message.type === 'hello') && act(line, message)) return undefined;
    return line.may.nonsense() || hangUp(line, CLOSE.rude);
  }

  const mine = (line, purpose, message) => opened(holds, line.id, purpose, message, { world: who.id, nonce: line.nonce });
  // Each returns whether the message made sense. Too much of a good thing makes sense, but nothing happens.
  const ACTIONS = {
    hello(line, message) {
      const claims = parse(message.said);
      if (line.how || !claims) return false;
      if (claims.version !== VERSION) { hangUp(line, CLOSE.version); return true; }
      if (!['walk', 'look', 'mail'].includes(claims.how) || !isKey(claims.id === null ? line.nonce : claims.id)) return false;
      // Whoever only looks shows no key either, so there is nothing to check.
      if (claims.how !== 'look' && !opened(holds, claims.id, 'hello', message, { world: who.id, nonce: line.nonce })) { hangUp(line, CLOSE.strange); return true; }
      // Those with a card, those who only look and the mailboxes have places of their own. To look takes no key and costs nothing: five who do it would else
      // keep everybody at their address out. So among them whoever has looked longest makes room.
      const near = [...lines].filter((l) => l.address === line.address && l.how === claims.how && (!l.id || l.id !== claims.id)), crowded = near.length >= perAddress, goes = claims.how === 'look' && near[0];
      if (crowded && !goes) { hangUp(line, CLOSE.crowd); return true; }
      if (lines.size - strangers.size >= most) { hangUp(line, CLOSE.full); return true; }
      if (claims.how === 'walk' && !mayCome(line)) { hangUp(line, CLOSE.later); return true; }
      if (crowded) hangUp(goes, CLOSE.room); // not `later`: their city would come back at once, put out the next one, and so on without end
      line.id = claims.how === 'look' ? null : claims.id;
      // The same person at a second window, or back before the old line was noticed to be dead.
      if (line.id) for (const old of [...lines]) if (old !== line && old.id === line.id && (old.how === 'mail') === (claims.how === 'mail')) hangUp(old, CLOSE.elsewhere);
      line.how = claims.how;
      strangers.delete(line);
      const proof = isKey(claims.mine) ? signed(who, 'proof', { nonce: claims.mine, of: line.nonce }) : {};
      if (line.how === 'mail') { line.ws.send(JSON.stringify({ type: 'welcome', seat: null, people: [], unseen: 0, ...proof })); return true; }
      Object.assign(line, { card: cleanCard(claims.card), shut: new Set(line.id ? keys(claims.shut, LIMITS.shut) : []) });
      const { people, unseen } = streets.enter(line, keys(claims.friends, LIMITS.list)); // they are needed for this choice only, so nothing of them stays
      line.ws.send(JSON.stringify({ type: 'welcome', seat: line.seat, people, unseen, ...proof }));
      return true;
    },
    say(line, { text }) {
      const words = cleanText(text, LIMITS.talk);
      if (line.how === 'walk' && words && line.may.talks()) streets.say(line, words);
      return line.how === 'walk' && Boolean(words);
    },
    card(line, message) {
      const got = line.how === 'walk' && mine(line, 'card', message);
      if (got && line.may.changes()) streets.card(line, cleanCard(got.card));
      return Boolean(got);
    },
    shut(line, message) {
      const got = line.how === 'walk' && mine(line, 'shut', message);
      if (!got || !isKey(got.id) || got.id === line.id) return false;
      if (line.may.changes() && (got.on !== true || line.shut.size < LIMITS.shut)) streets.shut(line, got.id, got.on === true);
      return true;
    },
    here: () => true,
    /** Everything about them lies in this line and in their street, and both go with it. The receipt says so, and the world signs it. */
    forget(line, message) {
      if (!line.id || !mine(line, 'forget', message)) return false;
      lettersOf.delete(line.id);
      line.ws.send(JSON.stringify({ type: 'receipt', ...signed(who, 'receipt', { what: 'forgotten', world: who.id, name, id: line.id, nonce: line.nonce, at: Date.now(), days: LIMITS.days }) }));
      hangUp(line, CLOSE.bye);
      return true;
    },
    post: (line, m) => letters(line, m, async () => {
      const bytes = Buffer.from(String(m.bytes ?? ''), 'base64');
      if (!bytes.length || bytes.length > LIMITS.envelope) return { sorry: 'size' };
      if (!mayPost(line, bytes.length)) return { sorry: 'often' };
      return { number: await boxes.post(m.box, bytes) };
    }),
    read: (line, m) => letters(line, m, async () => boxes.read(m.box, Number.isInteger(m.after) ? m.after : 0), { inTurn: true }),
    follow: (line, m) => letters(line, m, async () => {
      if (line.follows.size >= LIMITS.list) return { sorry: 'often' };
      if (!line.follows.has(m.box)) line.follows.set(m.box, boxes.follow(m.box, ({ number, bytes }) => tell(line, { type: 'letter', box: m.box, number, bytes: bytes.toString('base64') })));
      return { last: boxes.last(m.box) };
    }),
    unfollow: (line, m) => letters(line, m, async () => { line.follows.get(m.box)?.(); line.follows.delete(m.box); return {}; }),
  };

  const tell = (line, message) => (line.ws.buffered > HEAVY ? hangUp(line, CLOSE.later) : line.ws.send(JSON.stringify(message)));
  /** inTurn: an answer can weigh a megabyte, and whoever asks and asks without reading would fill this world's memory. So the next one is made only
   *  when the last is on its way. */
  function letters(line, { n, box }, work, { inTurn = false } = {}) {
    if (line.how !== 'mail' || !Number.isInteger(n) || !isBox(box)) return false;
    const answer = async () => {
      if (!lines.has(line)) return;
      const got = await work().catch((error) => { if (!error.why) log(`the mailbox: ${error.message}`); return { sorry: error.why || 'broken' }; });
      if (lines.has(line)) tell(line, { type: 'done', n, ...got });
    };
    if (inTurn) line.turn = line.turn.then(() => room(line)).then(answer); else answer();
    return true;
  }
  async function room(line) {
    const since = now();
    while (lines.has(line) && line.ws.buffered > BEHIND) { if (now() - since > PATIENT) hangUp(line, CLOSE.later); else await new Promise((ok) => { setTimeout(ok, 50); }); }
  }
  /** A whole street is told of everybody who comes and goes, and of what they say and change in between. One computer that does so without end would put out
   *  everybody in it, because their cities hang up on a world that says too much. So from one address as many come in at once as may be there, then one a second. */
  function mayCome({ address }) {
    const { may } = comers.get(address) ?? { may: createAllowance({ rate: 1, burst: perAddress }, now) };
    comers.set(address, { may, at: now() });
    return may();
  }
  /** So many an hour for each visitor, and for everybody at one address together, because a new key costs nothing. */
  function mayPost({ id, address }, weight) {
    const t = now(), of = (who) => { const before = lettersOf.get(who); return before && t - before.since < HOUR ? before : { since: t, count: 0, weight: 0 }; };
    const counts = [[id, 1], [`at ${address}`, perAddress]].map(([who, times]) => ({ who, times, ...of(who) }));
    if (counts.some(({ count, weight: so, times }) => count >= times * LIMITS.letters || so + weight > times * LIMITS.weight)) return false;
    for (const { who, since, count, weight: so } of counts) lettersOf.set(who, { since, count: count + 1, weight: so + weight });
    return true;
  }

  function step(line, data) {
    if (line.how !== 'walk') return false;
    const { time, people: [place], refused } = unpack(data, { has: (seat) => seat === line.seat }, { inside: insideCity });
    if (refused || !place) return false;
    if (place.wave && line.may.waves()) line.wave = true;
    const date = dateOf(line, time - place.age);
    if (!line.may.moves()) return true;
    const { x, z, heading, speed } = place;
    line.at = { x, z, heading, speed };
    line.movedAt = date;
    line.moved = true;
    return true;
  }
  /** When a step was made, by this world's clock: never early, and at most a second late. */
  function dateOf(line, t) {
    const came = now(), earliest = Math.max(came - LATE, line.movedAt + 1);
    line.clock.hear(t, came);
    return Math.max(Math.min(earliest, came), Math.min(came, line.clock.ours(t)));
  }

  function hangUp(line, code) { gone(line); line.ws.close(code, ''); }
  function gone(line) {
    if (!lines.delete(line)) return;
    strangers.delete(line);
    for (const stop of line.follows.values()) stop();
    streets.leave(line);
  }
  const watch = setInterval(() => {
    const t = now();
    for (const line of [...lines]) if (line.how ? t - line.heardAt > IDLE : t - line.since > LIMITS.hello) hangUp(line, CLOSE.leaving);
    for (const [id, { since }] of lettersOf) if (t - since > HOUR) lettersOf.delete(id);
    for (const [address, { at }] of comers) if (t - at > perAddress * 1000) comers.delete(address); // by then as many may come at once again
  }, 1000);

  return { attach, lines, lost: (line) => hangUp(line, CLOSE.later), get size() { return lines.size; }, close() { clearInterval(watch); for (const line of [...lines]) hangUp(line, CLOSE.leaving); } };
}
