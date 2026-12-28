// A pretend evening in the city for tests/presence.test.mjs: the real server and the real page code, with a clock that the
// test turns by hand and wires that are as slow, uneven or broken as the test wants.
import { createPresence as createServer } from '../../server/presence.mjs';
import { createPresence } from '../../src/web/presence.js';
import { turnBetween } from '../../src/web/presence/rules.js';

/** Random numbers that are the same on every run. */
export function dice(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** The server's side of a socket, without a socket. */
export function pretendSocket() {
  let onMessage = () => {}, onClose = () => {};
  const ws = {
    sent: [], ended: null, buffered: 0, open: true,
    send(text) { if (!ws.open) return false; ws.sent.push(JSON.parse(text)); return true; },
    onMessage(fn) { onMessage = fn; }, onClose(fn) { onClose = fn; },
    close(code, reason) { if (!ws.open) return; ws.open = false; ws.ended = { code, reason }; onClose(code); },
    /** What a page would send; anything that is not text goes as JSON. */
    get(message, binary = false) { onMessage(typeof message === 'string' || binary ? message : JSON.stringify(message), binary); },
    news: (part) => ws.sent.filter((m) => m.type === 'news' && m[part]).flatMap((m) => m[part]),
  };
  return ws;
}

/** @param {import('node:test').TestContext} t @param {{delay?:(now:number, up:boolean)=>number, lose?:(message:string)=>boolean, server?:object}} o
 *  delay: ms each message takes; order is kept, as on a real connection. lose: steps that never arrive. */
export function createWorld(t, { delay = () => 1, lose = () => false, server: options = {} } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let now = 5000, wire = [];
  const world = {
    get now() { return now; }, dials: [], refuse: false, hang: false, server: null,
    startServer() { world.server = createServer({ now: () => now, log: (text) => { throw new Error(text); }, ...options }); },
    async run(ms, each) {
      for (let i = 0; i < ms; i++) {
        now += 1;
        t.mock.timers.tick(1);
        const due = wire.filter((m) => m.at <= now);
        if (due.length) { wire = wire.filter((m) => m.at > now); for (const m of due) m.run(); }
        each?.(now);
        if (i % 25 === 0) for (let k = 0; k < 6; k++) await null; // promises get their turn
      }
    },
    connect() {
      world.dials.push(now);
      if (world.refuse) throw new Error('connection refused');
      let last = 0;
      const lastWay = { up: 0, down: 0 };
      const send = (way, run) => { if (world.hang) return; last = Math.max(lastWay[way], now + delay(now, way === 'up')); lastWay[way] = last; wire.push({ at: last, run }); };
      const heard = {}, fire = (kind, event = {}) => (heard[kind] || []).forEach((fn) => fn(event));
      let onMessage = () => {}, onClose = () => {};
      const ws = {
        buffered: 0, open: true,
        send(text) { if (ws.open) send('down', () => { if (page.readyState === 1) fire('message', { data: text }); }); return ws.open; },
        onMessage(fn) { onMessage = fn; }, onClose(fn) { onClose = fn; },
        close(code) { if (!ws.open) return; ws.open = false; onClose(code); send('down', () => { if (page.readyState < 2) { page.readyState = 3; fire('close', { code }); } }); },
      };
      const page = {
        readyState: 0,
        addEventListener(kind, fn) { (heard[kind] ??= []).push(fn); },
        send(text) { if (!(text.includes('"move"') && lose(text))) send('up', () => { if (ws.open) onMessage(text, false); }); },
        close() { if (page.readyState > 1) return; page.readyState = 3; send('up', () => { if (ws.open) { ws.open = false; onClose(1000); } }); },
        fail() { page.readyState = 3; fire('close', { code: 1006 }); },
      };
      const { server } = world;
      send('down', () => { page.readyState = 1; server.attach(ws); fire('open'); });
      return page;
    },
    visitor(name, look = {}) {
      const frame = { time: now };
      return Object.assign(createPresence({ connect: world.connect, name, look, now: () => now, frame: () => frame.time }), { frameAt(time) { frame.time = time; } });
    },
  };
  world.startServer();
  return world;
}

/** Walks as src/player/walker.js does. script(seconds) -> where to push: {x, z, run} or {to: {x, z}} for being put somewhere. */
function createBody(script, { x = 0, z = 10, heading = Math.PI } = {}) {
  const body = { x, z, heading, speed: 0 };
  let want = heading;
  body.step = (dt, seconds) => {
    const push = script(seconds) || {}, amount = Math.min(1, Math.hypot(push.x || 0, push.z || 0)), goal = amount * (push.run ? 6.2 : 2.5);
    if (push.to) Object.assign(body, push.to, { speed: 0 });
    body.speed += (goal - body.speed) * (1 - Math.exp(-dt * (goal > body.speed ? 7 : 11)));
    if (body.speed < 0.02) body.speed = 0;
    if (amount > 0.05) want = Math.atan2(push.x || 0, push.z || 0);
    body.heading += turnBetween(body.heading, want) * (1 - Math.exp(-dt * 9));
    body.x += Math.sin(body.heading) * body.speed * dt;
    body.z += Math.cos(body.heading) * body.speed * dt;
  };
  return body;
}

/** Ada walks, Bo watches. Returns what Bo saw, picture by picture, measured against where Ada really was 120 ms before.
 *  @param {{script:Function, seconds:number, every?:number, start?:object, lead?:number, blind?:(ms:number)=>boolean}} o
 *  every: Ada tells her place on every n-th frame. lead: ms until she does, which shifts her steps against the server's
 *  bundles. blind: when Bo's page draws nothing. */
export async function watch(t, { script, seconds, every = 1, start, lead = 80, blind = () => false, ...wires }) {
  const world = createWorld(t, wires), ada = world.visitor('Ada'), bo = world.visitor('Bo');
  await world.run(lead);
  bo.move({ x: 5, z: 5, heading: 0 });
  const body = createBody(script, start), began = world.now, truth = [], seen = [];
  let frames = 0;
  await world.run(seconds * 1000, (now) => {
    const ms = now - began;
    if (ms >= (frames * 1000) / 60) {
      ada.frameAt(now);
      body.step(1 / 60, ms / 1000);
      truth.push({ now, x: body.x, z: body.z, heading: body.heading, speed: body.speed });
      if (frames++ % every === 0) ada.move(body);
      const person = [...bo.people.values()][0];
      if (person && !blind(ms)) { bo.frameAt(now); const { x, z, heading, speed, turn, jumps } = person; seen.push({ now, ms, x, z, heading, speed, turn, jumps }); }
    }
  });
  ada.close(); bo.close(); world.server.close();
  return { truth, seen, ...measure(truth, seen) };
}

function whereAt(truth, time) {
  const i = truth.findLastIndex((p) => p.now <= time), a = truth[Math.max(0, i)], b = truth[Math.min(truth.length - 1, i + 1)];
  const k = b.now > a.now ? Math.min(1, Math.max(0, (time - a.now) / (b.now - a.now))) : 0;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

function measure(truth, seen) {
  const result = { fastest: 0, slide: 0, jerk: 0, turning: 0, wrong: 0, wrongMean: 0, jumps: 0, end: 0 };
  let before = null;
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1], b = seen[i], dt = (b.now - a.now) / 1000;
    const real = whereAt(truth, b.now - 120), wrong = Math.hypot(real.x - b.x, real.z - b.z);
    result.wrong = Math.max(result.wrong, wrong);
    result.wrongMean += wrong / (seen.length - 1);
    if (b.jumps !== a.jumps) { result.jumps++; before = null; continue; }
    const vx = (b.x - a.x) / dt, vz = (b.z - a.z) / dt, v = Math.hypot(vx, vz);
    result.fastest = Math.max(result.fastest, v);
    result.slide = Math.max(result.slide, Math.abs(v - b.speed)); // shown to move faster than the legs go, or slower
    if (before) result.jerk = Math.max(result.jerk, Math.hypot(vx - before.x, vz - before.z));
    result.turning = Math.max(result.turning, Math.abs(turnBetween(a.heading, b.heading)) / dt);
    before = { x: vx, z: vz };
  }
  result.end = Math.hypot(truth.at(-1).x - seen.at(-1).x, truth.at(-1).z - seen.at(-1).z);
  return result;
}
