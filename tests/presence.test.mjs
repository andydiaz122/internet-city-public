import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { accept } from '../server/websocket.mjs';
import { createPresence as createServer } from '../server/presence.mjs';
import { createPresence } from '../src/web/presence.js';
import { LIMITS, cleanLook, cleanPlace, cleanText, insideCity, turnBetween } from '../src/web/presence/rules.js';
import { createClock, createTrack } from '../src/web/presence/track.js';
import { bundleSource } from '../tools/bundle.mjs';
import { createWorld, dice, pretendSocket, watch } from './presence/pretend.mjs';

const round = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
const numbers = ({ truth, seen, ...rest }) => round(rest);

// ---- what may be said, worn and where one may stand ----

test('text: control and direction characters go, letters of every script stay, nothing is cut in half', () => {
  const cases = [
    ['  Ada \n\t Lovelace  ', 'Ada Lovelace'],
    ['a\u202Eb\u2066c\u2069\u200f\u061c\u200b\ufeffd', 'abcd'], // direction and invisible characters
    ['x\u0000\u0007\u001b[31m', 'x[31m'], ['a\ud800b\udc00', 'ab'], ['a\uffffb\ufdd0\ue000', 'ab'],
    ['\u200b\u200d\u2060 \u3164\u2800', ''], ['\u0301\u0301Ada', 'Ada'],
    ['شكرا', 'شكرا'], ['שלום', 'שלום'], ['می\u200cخواهم', 'می\u200cخواهم'], ['ที่นี่', 'ที่นี่'], ['क्षत्रिय', 'क्षत्रिय'], ['東京', '東京'],
    ['Nguyễn'.normalize('NFD'), 'Nguyễn'.normalize('NFC')],
    ['<img src=x onerror=alert(1)>', '<img src=x onerror=alert(1)>'], // plain text: it is drawn, never inserted
  ];
  for (const [input, expected] of cases) assert.equal(cleanText(input, 40), expected, JSON.stringify(input));
  for (const odd of [null, undefined, 5, NaN, {}, [], ['a'], true, { toString: () => 'x' }]) assert.equal(cleanText(odd, 24), '');
  const family = '👩‍👩‍👧‍👦'; // eleven units long, one picture
  assert.equal(cleanText(family.repeat(9), 24), family.repeat(2));
  assert.equal(cleanText('x'.repeat(5_000_000), 24), 'x'.repeat(24));
  assert.ok(cleanText(`Z${'\u0301\u0302\u0303\u0304\u0305\u0306'.repeat(30)}`, 200).length <= 6, 'a tower of accents');
  const began = performance.now();
  for (const evil of ['\u200d'.repeat(1e6), ' \u200d'.repeat(1e6), '\u0301'.repeat(1e6), '👩\u200d'.repeat(1e6), 'a '.repeat(1e6)]) assert.ok(cleanText(evil, 200).length <= 200);
  assert.ok(performance.now() - began < 200, 'no text takes long to clean');
});

test('looks: a small flat object of short words, or nothing', () => {
  const look = { body: 'a', skin: '#c68e6b', top: 'hoodie-2' };
  assert.deepEqual(cleanLook(look), look);
  assert.notEqual(cleanLook(look), look);
  for (const bad of [null, 5, 'red', [], ['a'], { a: 1 }, { a: { b: 'c' } }, { a: ['b'] }, { a: 'x'.repeat(33) }, { a: '<b>' }, { a: 'url(http://x)' }, { 'a b': 'c' },
    JSON.parse('{"__proto__":"x"}'), JSON.parse('{"constructor":"x"}'), JSON.parse('{"toString":"x"}'), Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`k${i}`, 'v']))]) {
    assert.equal(cleanLook(bad), null, JSON.stringify(bad));
  }
});

test('places: finite, inside the city, at a speed people have', async () => {
  assert.deepEqual(cleanPlace([1.23456, 0.15, -100, 7, 1, 0]), [1.235, 0.15, -100, 0.717, 1, 0]);
  for (const bad of [null, 'here', [], [1, 2, 3], [NaN, 0, 0, 0, 0, 0], [Infinity, 0, 0, 0, 0, 0], ['1', 0, 0, 0, 0, 0], [null, 0, 0, 0, 0, 0], [[1], 0, 0, 0, 0, 0],
    [0, 500, 0, 0, 0, 0], [60, 0, 60, 0, 0, 0], [0, 0, 1e9, 0, 0, 0], [0, 0, 0, 0, 50, 0], [0, 0, 0, 0, 0, 0, 0], { 0: 1, length: 6 }]) assert.equal(cleanPlace(bad), null, JSON.stringify(bad));
  for (const odd of [NaN, Infinity, -Infinity, '0', null, undefined, true, [0], 0n]) for (let i = 0; i < 6; i++) assert.equal(cleanPlace(HERE.with(i, odd)), null, `${String(odd)} as number ${i}`);
  assert.ok(Math.abs(turnBetween(3.1, -3.1) - 0.0832) < 0.001);
  assert.ok(Math.abs(turnBetween(-3.1, 3.1) + 0.0832) < 0.001);

  // The server cannot load the city's plan, so it has its own numbers. Here both are at hand.
  const folder = await mkdtemp(join(tmpdir(), 'presence-'));
  try {
    await bundleSource("export * from './src/world/plan.js';", join(folder, 'plan.mjs'), { platform: 'node' });
    const { open } = await import(join(folder, 'plan.mjs'));
    let streets = 0;
    for (let x = -230; x <= 160; x += 1) for (let z = -180; z <= 210; z += 1) if (open(x, z)) { streets++; assert.ok(insideCity(x, z), `the street at ${x}, ${z} is outside the server's city`); }
    assert.ok(streets > 9000, `only ${streets} square metres of street were compared`);
    assert.ok(insideCity(0, 130) && insideCity(-150, 12), 'the quarters behind the streets belong to the city');
    assert.ok(!insideCity(60, 60) && !insideCity(0, -160) && !insideCity(0, 190) && !insideCity(140, 0) && !insideCity(-214, 0) && !insideCity(-150, 30));
  } finally { await rm(folder, { recursive: true, force: true }); }
});

// ---- how somebody else's walk looks ----

const walk = (s) => (s > 1 && s < 6 ? { z: -1 } : null);
const errands = (s) => (s < 1 ? null : s < 4 ? { z: -1 } : s < 6 ? { x: 1 } : s < 9 ? { x: 1, z: 1, run: true } : s < 11 ? null : s < 13 ? { x: -1, z: -0.05 } : null);
const calmEnough = (name, r, { wrong, fastest = 7.6, jerk = 3.5 }) => {
  const text = `${name}: ${numbers(r)}`;
  assert.ok(r.seen.length > 200, `${text}, only ${r.seen.length} pictures`);
  assert.ok(r.fastest <= fastest, `too fast, ${text}`);
  assert.ok(r.slide <= 0.06, `feet slide, ${text}`); // metres a second
  assert.ok(r.jerk <= jerk, `snaps, ${text}`);
  assert.equal(r.jumps, 0, `jumps, ${text}`);
  assert.ok(r.wrong <= wrong, `not where they were, ${text}`);
  assert.ok(r.end <= 0.06, `does not arrive, ${text}`);
};

test('a walk is shown as it was, 120 ms later', async (t) => {
  // How the steps fall between the server's bundles is chance, so every case is tried. At the worst of them one stop from a run is a little hard.
  for (let lead = 80; lead < 170; lead += 9) await t.test(`steps shifted by ${lead - 80} ms`, async (t) => {
    const r = await watch(t, { script: errands, seconds: 15, lead });
    calmEnough('calm', r, { wrong: 0.05, fastest: 6.5, jerk: 3 });
    assert.ok(r.wrongMean < 0.01, numbers(r));
  });
});
test('a walk that is told only seven times a second is still a walk', async (t) => {
  calmEnough('7.5 a second', await watch(t, { script: errands, seconds: 15, every: 8 }), { wrong: 0.2 });
});
for (const most of [30, 80]) {
  test(`up to ${most} ms of uneven delay in both directions`, async (t) => {
    const roll = dice(most);
    calmEnough(`uneven by ${most}`, await watch(t, { script: errands, seconds: 15, delay: () => 1 + roll() * most }), most === 30 ? { wrong: 0.1 } : { wrong: 0.5, jerk: 5 }); // a late "I stopped" is a hard stop
  });
}
test('every third step lost', async (t) => {
  const roll = dice(3);
  calmEnough('lossy', await watch(t, { script: errands, seconds: 15, lose: () => roll() < 0.33 }), { wrong: 0.8 });
});
test('no news for 0.4 s, again and again: they stand, then hurry a little, and never slide or snap', async (t) => {
  calmEnough('gaps', await watch(t, { script: errands, seconds: 16, delay: (now) => (now % 3000 < 400 ? 401 - (now % 3000) : 1) }), { wrong: 2.6 });
});
test('no news for 2 s in the middle of a walk', async (t) => {
  const r = await watch(t, { script: walk, seconds: 12, delay: (now) => (now > 8000 && now < 10_000 ? 10_001 - now : 1) });
  calmEnough('long gap', r, { wrong: 5.2, fastest: 5.5 });
  const during = r.seen.filter((p) => p.now > 8450 && p.now < 9950);
  assert.ok(during.every((p) => p.speed === 0 && Math.hypot(p.x - during[0].x, p.z - during[0].z) < 0.01), 'they stand while nothing is known');
});
test('who stands, stands still, also when messages come unevenly', async (t) => {
  const roll = dice(9);
  const r = await watch(t, { script: () => null, seconds: 5, delay: () => 1 + roll() * 60 });
  assert.ok(r.seen.length > 200);
  assert.ok(r.seen.every((p) => p.x === r.seen[0].x && p.z === r.seen[0].z && p.speed === 0 && p.turn === 0));
});
test('the last step is told at once and seen exactly, whenever it comes', async (t) => {
  const world = createWorld(t), ada = world.visitor('Ada'), bo = world.visitor('Bo');
  await world.run(80);
  bo.move({ x: 5, z: 5, heading: 0 });
  for (let frames = 20; frames < 50; frames++) { // the stop falls into every possible moment between two messages
    for (let i = 0; i <= frames; i++) { ada.frameAt(world.now); ada.move({ x: 0, z: 10 - i * 0.04, heading: Math.PI, speed: 2.5 }); await world.run(16); }
    const z = 10 - frames * 0.04;
    ada.frameAt(world.now); ada.move({ x: 0, z, heading: Math.PI, speed: 0 }); // and then the page says nothing more
    await world.run(400, (now) => { bo.frameAt(now); [...bo.people.values()][0]?.x; });
    const [seen] = bo.people.values();
    assert.ok(Math.abs(seen.z - z) < 0.02 && seen.speed === 0, `after ${frames} frames: at ${seen.z} instead of ${z}, speed ${seen.speed}`);
    ada.frameAt(world.now); ada.move({ x: 0, z: 10, heading: Math.PI, speed: 0 });
    await world.run(1500, (now) => { bo.frameAt(now); [...bo.people.values()][0]?.x; });
  }
  ada.close(); bo.close(); world.server.close();
});

test('a stop that is heard of far too late leaves a mistake, which goes away unseen', async (t) => {
  // Ada stops dead at a wall after four seconds, and all messages of the next half second wait.
  const r = await watch(t, { script: (s) => (s < 1 ? null : s < 4 ? { z: -1 } : { to: {} }), seconds: 16, delay: (now) => (now > 9080 && now < 9600 ? 9600 - now : 1) });
  assert.ok(r.wrong > 0.25, `the news was late enough to matter, ${numbers(r)}`);
  calmEnough('late stop', r, { wrong: 0.5 });
});
test('a turn goes the short way round, also across the back', async (t) => {
  const r = await watch(t, { script: (s) => (s < 1 ? null : { x: Math.sin(Math.PI + 0.4 * Math.sin(s * 3)), z: Math.cos(Math.PI + 0.4 * Math.sin(s * 3)) }), seconds: 8 });
  assert.ok(r.seen.some((p) => p.heading > 2.8) && r.seen.some((p) => p.heading < -2.8), 'the walk crosses the back');
  assert.ok(r.seen.every((p) => Math.cos(p.heading) < -0.8), 'never faces the other way');
  assert.ok(r.turning < 4, numbers(r));
});
test('who is suddenly elsewhere is put there, and does not fly', async (t) => {
  const r = await watch(t, { script: (s) => (s < 2 ? { z: -1 } : s < 2.02 ? { to: { x: 80, z: 3 } } : s < 5 ? { x: 1 } : null), seconds: 8 });
  assert.equal(r.jumps, 1, numbers(r));
  assert.ok(r.fastest < 5, numbers(r));
  assert.ok(r.end < 0.06, numbers(r));
  assert.ok(r.seen.every((p) => p.x < 1 || p.x > 79), 'nobody is seen on the way');
});
test('after the page was hidden, people are where they are now', async (t) => {
  const r = await watch(t, { script: walk, seconds: 9, blind: (ms) => ms > 2000 && ms < 5000 });
  assert.ok(r.slide < 0.02 || r.jumps === 1, numbers(r));
  assert.ok(r.seen.filter((p) => p.ms > 5000).every((p, i, all) => !i || Math.hypot(p.x - all[i - 1].x, p.z - all[i - 1].z) < 0.1), numbers(r));
  assert.ok(r.end < 0.06, numbers(r));
});
test('contradicting news never makes anybody faster than people are', () => {
  const track = createTrack(), roll = dice(11);
  let before = null, t = 0;
  track.add(-200, [0, 0, 0, 0, 0, 0]);
  for (let now = 0; now < 20_000; now += 16) {
    if (roll() < 0.25) track.add((t = Math.max(t + 0.5, now - roll() * 100)), [roll() * 1.4, 0, roll() * 1.4, roll() * 6, (roll() - 0.5) * 20, (roll() - 0.5) * 20]);
    const { x, z, jumps, speed, heading } = track.play(now, now - 120);
    assert.ok([x, z, speed, heading].every(Number.isFinite));
    if (before && before.jumps === jumps) assert.ok(Math.hypot(x - before.x, z - before.z) <= 0.1281, `${Math.hypot(x - before.x, z - before.z) / 0.016} m/s`);
    before = { x, z, jumps };
  }
});
test('the other clock is learned from the fastest message', () => {
  const clock = createClock(), roll = dice(2);
  assert.equal(clock.theirs(0), null);
  for (let now = 0; now < 5000; now += 80) clock.hear(now + 1000, now + 2 + roll() * 90);
  assert.ok(Math.abs(clock.theirs(6000) - 7000) < 12);
  assert.ok(Math.abs(clock.ours(7000) - 6000) < 12);
  clock.hear(50, 9000); // the server was started again
  assert.equal(clock.theirs(9000), 50);
});

// ---- the server, with a clock turned by hand ----

const HERE = [0, 0, 10, 0, 0, 0];
/** A server and a way to let time pass. */
function evening(t, options = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let now = 1000;
  const complaints = [], server = createServer({ now: () => now, log: (text) => complaints.push(text), ...options });
  t.after(() => server.close());
  return {
    server, complaints,
    pass(ms, each) { for (let i = 0; i < ms; i++) { now += 1; t.mock.timers.tick(1); each?.(now); } },
    sleep(ms) { now += ms; }, // the clock goes on, but nothing runs
    come(name, at = HERE, look) { const ws = pretendSocket(); server.attach(ws); ws.get({ type: 'hello', name, look }); if (at) ws.get({ type: 'move', at }); return ws; },
  };
}
const welcomeOf = (ws) => ws.sent.find((m) => m.type === 'welcome');

test('everybody learns about everybody, once, and only what changed', (t) => {
  const { come, pass } = evening(t);
  const ada = come('Ada', HERE, { top: '#33475b' }), bo = come('Bo', [2, 0, 10, 1, 0, 0]);
  pass(100);
  const shy = come('Cleo', null); // connected, but nobody knows where she is
  pass(1000);
  assert.deepEqual(ada.news('join').map((p) => p.name), ['Ada', 'Bo']);
  assert.equal(shy.sent.find((m) => m.type === 'welcome').people.length, 2);
  assert.deepEqual(welcomeOf(shy).people.map((p) => [p.name, p.look, p.at]), [['Ada', { top: '#33475b' }, HERE], ['Bo', {}, [2, 0, 10, 1, 0, 0]]]);
  assert.deepEqual(ada.sent.map((m) => m.type), ['ready', 'welcome', 'news'], 'nothing happens, nothing is sent');
  const ids = [ada, bo, shy].map((ws) => welcomeOf(ws).id);
  assert.equal(new Set(ids).size, 3);
  ada.get({ type: 'name', name: 'Ada L.' });
  ada.get({ type: 'look', look: { top: '#fff' } });
  ada.get({ type: 'wave' });
  ada.get({ type: 'say', text: 'hi' });
  pass(100);
  const { now, type, ...news } = bo.sent.at(-1);
  assert.deepEqual(news, { name: [[ids[0], 'Ada L.']], look: [[ids[0], { top: '#fff' }]], say: [[ids[0], 'hi']], wave: [ids[0]] });
  ada.close(1000);
  pass(100);
  assert.deepEqual(bo.sent.at(-1).leave, [ids[0]]);
  shy.close(1000);
  pass(1000);
  assert.deepEqual(bo.sent.at(-1).leave, [ids[0]], 'who was never seen does not leave');
});

test('twelve bundles a second, however much happens', (t) => {
  const { come, pass } = evening(t);
  const all = Array.from({ length: 10 }, (_, i) => come(`P${i}`, [i, 0, 10, 0, 0, 0]));
  pass(1000);
  const before = all[0].sent.length;
  let k = 0;
  pass(5000, (now) => { if (now % 50 === 0) all.forEach((ws, i) => ws.get({ type: 'move', at: [i, 0, 10 + ((k++ % 100) / 50), 0, 0, 1], t: now })); });
  const bundles = all[0].sent.length - before;
  assert.ok(bundles >= 58 && bundles <= 61, `${bundles} bundles in 5 s`);
  assert.equal(all[0].sent.at(-1).move.length, 10);
});

test('too much: twenty steps and two sentences a second, and the newest step is never lost', (t) => {
  const { come, pass } = evening(t);
  const eager = come('Eager'), other = come('Other', [1, 0, 10, 0, 0, 0]);
  pass(2000);
  for (let i = 1; i <= 100; i++) eager.get({ type: 'move', at: [i / 10, 0, 10, 0, 0, 0] });
  for (let i = 0; i < 20; i++) eager.get({ type: 'say', text: `word ${i}` });
  for (let i = 0; i < 20; i++) eager.get({ type: 'wave' });
  pass(84);
  assert.deepEqual(other.news('move').map((m) => m[2]), [10], 'one place per person and bundle, the newest');
  assert.deepEqual(other.news('say').map((s) => s[1]), ['word 0', 'word 1', 'word 2', 'word 3']);
  assert.equal(other.news('wave').length, 1);
  let n = 0;
  const said = other.news('say').length;
  pass(10_000, () => { n++; if (n % 25 === 0) eager.get({ type: 'say', text: `again ${n}` }); if (n % 10 === 0) eager.get({ type: 'move', at: [5 + (n % 20) / 10, 0, 10, 0, 0, 0] }); });
  const later = other.news('say').length - said;
  assert.ok(later >= 18 && later <= 22, `${later} sentences in 10 s`);
  assert.ok(eager.open, 'eager is not hostile');
  for (let i = 0; i < 1000; i++) eager.get({ type: 'here' });
  assert.equal(eager.ended.code, 1008, 'but a thousand messages at once are');
});

test('of a hundred steps a second the server takes twenty', (t) => {
  const { come, pass } = evening(t);
  const eager = come('Eager'), places = new Set();
  pass(2000);
  // Bundles hide how many steps are taken. Somebody who has just come is told the place that counts at that moment.
  pass(10_000, (now) => {
    if (now % 10 === 0) eager.get({ type: 'move', at: [(now % 1000) / 100, 0, 10 + Math.floor(now / 1000), 0, 0, 0] });
    const guest = come('Guest', null);
    places.add(welcomeOf(guest).people[0].at.join());
    guest.close(1000);
  });
  assert.ok(places.size >= 200 && places.size <= 215, `${places.size} steps in 10 s`); // ten of them for the quiet moment before
});

test('steps are dated by the page, within reason', (t) => {
  const { come, pass } = evening(t);
  const ada = come('Ada'), bo = come('Bo', [1, 0, 10, 0, 0, 0]);
  const ages = (send) => { const before = bo.news('move').length; send(); pass(84); return bo.news('move').slice(before).map((m) => m[1]); };
  pass(500, (now) => { if (now % 100 === 0) ada.get({ type: 'move', at: [0, 0, 10 + (now % 200) / 100, 0, 0, 0], t: now - 700 }); });
  const [normal] = ages(() => ada.get({ type: 'move', at: [0, 0, 12, 0, 0, 0], t: 1500 - 700 + 0 }));
  assert.ok(normal >= 0 && normal <= 90, `${normal}`);
  for (const t of [-1e300, 1e300, 1e12, 0, 'soon', null, {}, 1e-300]) {
    pass(200);
    const [age] = ages(() => ada.get({ type: 'move', at: [0, 0, 11 + Math.random(), 0, 0, 0], t }));
    assert.ok(age >= 0 && age <= 1100, `clock ${JSON.stringify(t)} gives an age of ${age} ms`);
  }
});

test('the forty-first visitor hears why, and gets in when somebody leaves', (t) => {
  const { come, pass, server } = evening(t);
  const all = Array.from({ length: 40 }, (_, i) => come(`P${i}`));
  pass(100);
  assert.equal(server.size, 40);
  const late = pretendSocket();
  server.attach(late);
  assert.equal(late.sent[0].type, 'full');
  assert.match(late.sent[0].message, /^40 people are out on the streets/);
  assert.equal(late.ended.code, 1013);
  assert.equal(server.size, 40);
  all[7].close(1000);
  assert.ok(welcomeOf(come('Late')));
});

test('the silent leave after 30 seconds; standing still is not silence, and neither is a sleeping computer', (t) => {
  const { come, pass, sleep, server } = evening(t);
  const silent = come('Silent'), polite = come('Polite', [1, 0, 10, 0, 0, 0]), mute = pretendSocket();
  server.attach(mute); // never even says hello
  let answered = 0;
  pass(29_000, () => { if (polite.news('ask').length > answered) { answered++; polite.get({ type: 'here' }); } });
  assert.ok(silent.open && polite.open);
  sleep(3_600_000);
  pass(900);
  assert.ok(silent.open && polite.open, 'an hour of sleep is nobody\'s fault');
  polite.get({ type: 'here' });
  pass(1_500);
  assert.ok(!silent.open && !mute.open && polite.open);
  assert.equal(silent.ended.code, 1001);
  assert.deepEqual(polite.news('leave'), [welcomeOf(silent).id]);
  assert.equal(server.size, 1);
});

test('who stops reading starts over, and one broken connection does not touch the others', (t) => {
  const { come, pass, complaints } = evening(t);
  const ada = come('Ada'), slow = come('Slow'), broken = come('Broken');
  pass(100);
  slow.buffered = 300_000;
  broken.send = () => { throw new Error('the cable is out'); };
  ada.get({ type: 'say', text: 'hello?' });
  pass(200);
  assert.equal(slow.ended.code, 1013);
  assert.equal(broken.ended.code, 1011);
  assert.match(complaints.join(), /the cable is out/);
  assert.deepEqual(ada.news('say').map((s) => s[1]), ['hello?']);
  assert.deepEqual(ada.news('leave').length, 2);
});

// ---- when the connection is lost ----

const events = (p) => { const list = []; p.onJoin((x) => list.push(`+${x.name}`)); p.onLeave((x) => list.push(`-${x.name}`)); p.onNote((n) => list.push(n.code)); return list; };

test('no server: tries again after 0.5, 1, 2, 4, 8, 15 and then every 30 seconds, and says so once', async (t) => {
  const world = createWorld(t);
  world.refuse = true;
  const ada = world.visitor('Ada'), list = events(ada);
  ada.move({ x: 0, z: 10, heading: 0 });
  assert.equal(ada.say('hello?').ok, false);
  assert.match(ada.say('hello?').message, /Nobody can hear or see you right now/);
  assert.equal(ada.wave().ok, false);
  await world.run(150_000);
  const pauses = world.dials.slice(1).map((d, i) => (d - world.dials[i]) / 1000);
  assert.ok(pauses.length >= 8, `${pauses}`);
  [0.5, 1, 2, 4, 8, 15, 30, 30].forEach((s, i) => assert.ok(pauses[i] > s * 0.79 && pauses[i] < s * 1.21 + 0.05, `pause ${i} was ${pauses[i]} s`));
  assert.deepEqual(list, ['lost']);
  world.refuse = false;
  await world.run(40_000);
  assert.deepEqual(list, ['lost', 'back']);
  assert.match(ada.say('hello').message, /Nobody else is in the city/);
  assert.equal(world.server.size, 1);
  ada.close();
  const dials = world.dials.length;
  await world.run(100_000);
  assert.equal(world.dials.length, dials, 'closed is closed');
  assert.equal(world.server.size, 0);
});

test('the server is started again: a short break goes unnoticed, after a long one people leave and return', async (t) => {
  const world = createWorld(t), ada = world.visitor('Ada'), bo = world.visitor('Bo'), list = events(bo);
  ada.move({ x: 1, z: 10, heading: 0 }); bo.move({ x: 2, z: 10, heading: 0 });
  await world.run(500);
  const before = [...bo.people.values()][0];
  assert.deepEqual(list, ['+Ada']);
  world.server.close();
  assert.equal(bo.people.size, 1, 'Ada stays in the picture');
  await world.run(100);
  assert.equal(before.speed, 0);
  world.startServer();
  await world.run(2500);
  assert.deepEqual(list, ['+Ada', '-Ada', '+Ada'], 'a new server gives new ids');
  assert.equal([...bo.people.values()][0].z, 10);

  world.server.close(); world.refuse = true;
  await world.run(5000);
  assert.deepEqual(list.slice(3), ['lost']);
  assert.equal(bo.people.size, 1);
  await world.run(2000);
  assert.deepEqual(list.slice(3), ['lost', '-Ada']);
  world.refuse = false; world.startServer();
  await world.run(20_000);
  assert.deepEqual(list.slice(3).sort(), ['+Ada', '-Ada', 'back', 'lost']);
  ada.close(); bo.close(); world.server.close();
});

test('only my own connection breaks: the others keep their places and their ids', async (t) => {
  const world = createWorld(t), ada = world.visitor('Ada'), bo = world.visitor('Bo'), list = events(bo);
  let socket = null;
  const { connect } = world;
  const cleo = createPresence({ connect: () => (socket = connect()), name: 'Cleo', now: () => world.now }), hers = events(cleo);
  for (const [p, x] of [[ada, 1], [bo, 2], [cleo, 3]]) p.move({ x, z: 10, heading: 0 });
  await world.run(500);
  const known = [...cleo.people.values()], id = cleo.me.id;
  socket.close();
  socket.fail();
  await world.run(3000);
  assert.deepEqual([...cleo.people.values()], known, 'the very same objects');
  assert.deepEqual(hers.sort(), ['+Ada', '+Bo']);
  assert.notEqual(cleo.me.id, id);
  assert.deepEqual(list, ['+Ada', '+Cleo', '-Cleo', '+Cleo']);
  for (const p of [ada, bo, cleo]) p.close();
});

test('a server that hangs is noticed after 35 seconds; standing still for an hour is not', async (t) => {
  const world = createWorld(t), ada = world.visitor('Ada'), bo = world.visitor('Bo'), list = events(bo);
  ada.move({ x: 1, z: 10, heading: 0 }); bo.move({ x: 2, z: 10, heading: 0 });
  await world.run(600_000);
  assert.deepEqual(list, ['+Ada']);
  assert.equal(world.dials.length, 2);
  world.hang = true;
  await world.run(30_000);
  assert.equal(world.dials.length, 2);
  await world.run(15_000);
  assert.ok(world.dials.length >= 4);
  ada.close(); bo.close(); world.server.close();
});

test('a full city: a sentence, patience, and a way in later', async (t) => {
  const world = createWorld(t, { server: { people: 1 } }), ada = world.visitor('Ada');
  await world.run(100);
  const bo = world.visitor('Bo'), notes = [];
  bo.onNote((n) => notes.push(n));
  bo.move({ x: 0, z: 10, heading: 0 });
  await world.run(20_000);
  assert.deepEqual(notes.map((n) => n.code), ['full']);
  assert.match(notes[0].message, /as many as fit/);
  assert.match(bo.say('hello').message, /The city is full/);
  assert.ok(world.dials.length <= 4, `knocked ${world.dials.length - 1} times in 20 s`);
  ada.close();
  await world.run(15_000);
  assert.deepEqual(notes.map((n) => n.code), ['full', 'back']);
  bo.close();
});

test('whatever connect does, the page goes on', async (t) => {
  const world = createWorld(t);
  const never = { readyState: 0, addEventListener() {}, send() {}, close() {} };
  for (const connect of [() => { throw new Error('no'); }, () => Promise.reject(new Error('no')), () => null, () => 5, () => ({}), () => never, () => Promise.resolve(never), () => new Promise(() => {})]) {
    let tries = 0;
    const again = [], ada = createPresence({ connect: (...a) => { tries++; again.push(a[1]); return connect(...a); }, name: null, look: null, now: () => world.now });
    ada.move({ x: 0, z: 10, heading: 0 }); ada.rename(undefined); ada.dress(null); ada.dress({ top: '#fff' });
    await world.run(25_000);
    assert.ok(tries >= 2 && tries <= 7, `${connect}: ${tries} tries`);
    assert.deepEqual(again, again.map((_, i) => i > 0), 'only the first try is a first one');
    assert.equal(ada.people.size, 0);
    ada.close();
  }
  const later = createPresence({ connect: async () => { await null; return world.connect(); }, name: 'Late', now: () => world.now });
  await world.run(200);
  assert.equal(later.state, 'open');
  later.close();
});

// ---- real connections ----

const presence = createServer();
const web = http.createServer((_q, r) => r.end());
// The city's server loads this part when the first visitor comes (server/parts.mjs). Until then what a page says has to wait.
web.on('upgrade', (req, socket, head) => { const ws = accept(req, socket, head); if (ws) setTimeout(() => presence.attach(ws), 25); });
await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
const url = `ws://127.0.0.1:${web.address().port}`;
const open = []; // whoever is connected; all of them go after every test, so that one that fails does not spoil the next
test.afterEach(() => { for (const p of open.splice(0)) p.close(); });
test.after(() => { presence.close(); web.closeAllConnections(); web.close(); });

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function until(what, check, ms = 15_000) { // only a limit, for a busy computer
  for (const end = Date.now() + ms; Date.now() < end; await wait(5)) { const found = check(); if (found) return found; }
  throw new Error(`waited in vain for: ${what}`);
}
function visit(name, look, at) {
  const p = createPresence({ connect: (path) => new WebSocket(url + path), name, look });
  open.push(p);
  const heard = { join: [], leave: [], say: [], wave: [], note: [] };
  p.onJoin((x, already) => heard.join.push([x.name, already])); p.onLeave((x) => heard.leave.push(x.name));
  p.onSay(({ person, text }) => heard.say.push([person.name, text])); p.onWave(({ person }) => heard.wave.push(person.name)); p.onNote((n) => heard.note.push(n));
  if (at) p.move(at);
  return Object.assign(p, { heard, named: (n) => [...p.people.values()].find((x) => x.name === n) });
}

test('five people meet, walk, talk, wave, change and leave', async () => {
  const [ada, bo, ...rest] = ['Ada', 'Bo', 'Cleo', 'Dan', 'Eve'].map((name, i) => visit(name, { body: 'a', top: `#00000${i}` }, { x: i, z: 10, heading: 1 }));
  const all = [ada, bo, ...rest];
  await until('everybody sees four others', () => all.every((p) => p.people.size === 4));
  const seen = bo.named('Ada');
  assert.deepEqual(seen.look, { body: 'a', top: '#000000' });
  assert.ok(Math.abs(seen.position.x) < 0.01 && Math.abs(seen.position.z - 10) < 0.01 && Math.abs(seen.heading - 1) < 0.01);
  assert.ok(!ada.people.has(ada.me.id), 'nobody meets themselves');
  const from = performance.now(), speeds = [];
  for (let z = 10; z > 7; await wait(16)) { // as far as the time that went by, because a busy computer waits longer than it is told
    z = Math.max(7, 10 - ((performance.now() - from) / 1000) * 2.5);
    ada.move({ x: 0, z, heading: Math.PI, speed: 2.5 });
    speeds.push(seen.speed);
  }
  const usual = speeds.sort((a, b) => a - b)[Math.floor(speeds.length / 2)];
  assert.ok(usual > 2 && usual < 3, `walks at ${usual}`);
  ada.move({ x: 0, z: 7, heading: Math.PI, speed: 0 });
  await until('Bo sees where Ada stopped', () => Math.abs(seen.z - 7) < 0.03 && seen.speed === 0);
  assert.deepEqual(ada.say('  Hello\n there '), { ok: true, text: 'Hello there' });
  assert.equal(ada.wave().ok, true);
  ada.rename('Ada Lovelace'); ada.dress({ body: 'a', top: '#ffffff' });
  await until('the others hear it', () => rest.every((p) => p.heard.say.length && p.heard.wave.length && p.named('Ada Lovelace')?.look.top === '#ffffff'));
  assert.deepEqual(bo.heard.say.map((s) => s[1]), ['Hello there']);
  assert.deepEqual(ada.heard.say, []); assert.deepEqual(ada.heard.wave, []);
  ada.close();
  await until('Ada has left', () => [bo, ...rest].every((p) => p.people.size === 3 && p.heard.leave.length === 1));
  const nameless = visit('  ', null, { x: 0, z: 0, heading: 0 });
  await until('somebody without a name gets one', () => /^Visitor \d+$/.test(nameless.me.name) && bo.named(nameless.me.name));
  assert.deepEqual(nameless.heard.join.map((j) => j[1]), [true, true, true, true], 'they were there before');
  for (const p of [bo, ...rest, nameless]) p.close();
  await until('the city is empty', () => presence.size === 0);
});

const raw = (say = []) => new Promise((ok, fail) => {
  const ws = new WebSocket(`${url}/api/presence`), end = {};
  open.push(ws);
  end.closed = new Promise((done) => { ws.onclose = (e) => done(e.code); });
  ws.onmessage = () => { ws.onmessage = null; for (const m of say) ws.send(m instanceof Uint8Array || typeof m === 'string' ? m : JSON.stringify(m)); ok(Object.assign(ws, end)); };
  ws.onerror = () => fail(new Error('no connection'));
});

test('hostile clients: nothing they send breaks the server or reaches the others unwashed', async () => {
  const ada = visit('Ada', {}, { x: 1, z: 10 }), bo = visit('Bo', {}, { x: 2, z: 10 });
  await until('they meet', () => ada.named('Bo') && bo.named('Ada'));
  const hello = { type: 'hello', name: 'Mallory', look: {} }, here = { type: 'move', at: HERE };
  const attacks = {
    'not JSON': ['', '{', 'null', '[]', '5', '"hello"', '{}', '{"type":5}', '{"type":{"a":1}}', '\u0000', '{"type":"hello"'],
    'words the server uses itself': [{ type: 'constructor' }, { type: '__proto__' }, { type: 'toString' }, { type: 'hasOwnProperty' }, { type: 'welcome', id: 'x' }, { type: 'news', leave: ['x'] }],
    'binary': [new Uint8Array(500), new Uint8Array([123, 125])],
    'before saying hello': [here, { type: 'say', text: 'boo' }, { type: 'wave' }],
    'hello twice, with an id of their own': [{ ...hello, id: ada.me.id }, { ...hello, id: 'admin' }, here],
    'places that are none': [hello, ...['[null,0,0,0,0,0]', '[1e999,0,0,0,0,0]', '["1",0,0,0,0,0]', '[0,0,1e6,0,0,0]', '[]', '{}', 'null', '[0,0,0,0,0,0,0,0,0]', '[[0],0,0,0,0,0]'].map((at) => `{"type":"move","at":${at}}`)],
    'odd clocks': [hello, ...['1e999', 'null', '"x"', '-1e308', '{}'].map((t) => `{"type":"move","at":[0,0,10,0,0,0],"t":${t}}`)],
    'words that are none': [hello, here, ...[5, null, {}, [], ['a'], true, '', '   ', '\u202e\u200b'].flatMap((x) => [{ type: 'say', text: x }])],
    'looks that are none': [hello, here, ...[5, null, 'x', [], { a: 1 }, { a: { b: {} } }].map((look) => ({ type: 'look', look })), '{"type":"look","look":{"__proto__":{"x":1}}}'],
    'too long for one message': [hello, here, { type: 'say', text: 'x'.repeat(100_000) }, { type: 'name', name: 'y'.repeat(500_000) }],
    'deeply nested': [hello, `{"type":"look","look":${'['.repeat(2000)}${']'.repeat(2000)}}`],
  };
  for (const [name, messages] of Object.entries(attacks)) {
    const ws = await raw(messages);
    await wait(100); // until the next bundle has gone out: whoever leaves before is not heard anyway
    ws.close();
    assert.ok(ws.readyState >= 2, name);
  }
  await wait(100);
  assert.deepEqual([ada, bo].map((p) => p.heard.say), [[], []], 'nobody heard a word of all this');
  const nonsense = await raw(Array.from({ length: 40 }, () => 'nonsense'));
  assert.equal(await nonsense.closed, 1008);
  const huge = await raw(['z'.repeat(2_000_000)]);
  assert.equal(await huge.closed, 1009);
  const flood = await raw([hello, ...Array.from({ length: 3000 }, () => here)]);
  assert.equal(await flood.closed, 1008);

  const mallory = await raw([{ type: 'hello', name: `\u202e<b>M\u0000allory</b>${'!'.repeat(500)}`, look: { top: 'javascript:alert(1)' } }, here, { type: 'say', text: `\u2066\u001b[31m${'long '.repeat(100)}` }]);
  const seen = await until('Mallory is seen', () => [...bo.people.values()].find((p) => p.name.startsWith('<b>')));
  await until('and heard', () => seen.text);
  assert.equal(seen.name, '<b>Mallory</b>!!!!!!!!!!');
  assert.equal(seen.name.length, 24);
  assert.deepEqual(seen.look, {});
  assert.ok(seen.text.length <= 200 && seen.text.startsWith('[31mlong long'), seen.text);
  mallory.close();

  assert.ok(ada.say('Still here?').ok);
  await until('Ada and Bo talk as if nothing had happened', () => bo.heard.say.some(([who, text]) => who === 'Ada' && text === 'Still here?'));
  assert.deepEqual([ada, bo].map((p) => p.heard.note), [[], []], 'they never lost the connection');
  ada.close(); bo.close();
  await until('the city is empty', () => presence.size === 0);
});
