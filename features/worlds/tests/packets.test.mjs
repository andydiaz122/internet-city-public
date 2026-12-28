import test from 'node:test';
import assert from 'node:assert/strict';
import { FASTEST, SEATS, VERSION, pack, toPlace, toStep, unpack } from '../packets.js';

const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const inside = (x, z) => x >= -212 && x <= 136 && z >= -152 && z <= 188; // about the city
const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
const everybody = new Set(Array.from({ length: SEATS }, (_, i) => i));
const someone = (roll, seat) => ({ seat, x: -200 + roll() * 330, z: -150 + roll() * 330, heading: (roll() - 0.5) * 20, speed: roll() * FASTEST, age: roll() * 900, wave: roll() < 0.1, ...(roll() < 0.1 ? { card: Math.floor(roll() * 65_536) } : {}) });

test('what is packed comes out again, as fine as anybody can see', () => {
  const roll = dice(1);
  for (let k = 0; k < 400; k++) {
    const people = Array.from({ length: Math.floor(roll() * 60) }, (_, i) => someone(roll, i * 3)), tick = roll() * 1e10, bytes = pack(people, { tick });
    assert.equal(bytes.length, 7 + people.length * 8 + people.filter((p) => p.card !== undefined).length * 3, 'eight bytes for each person');
    const got = unpack(bytes, everybody, { inside });
    assert.equal(got.refused, null);
    assert.ok(Math.abs(got.time - tick) <= 0.5, `time ${got.time} for ${tick}`);
    assert.equal(got.people.length, people.length);
    got.people.forEach((p, i) => {
      const q = people[i];
      assert.equal(p.seat, q.seat); assert.equal(p.wave, q.wave); assert.equal(p.card, q.card ?? null);
      assert.ok(Math.abs(p.x - q.x) <= 0.00501 && Math.abs(p.z - q.z) <= 0.00501, `${p.x}, ${p.z} instead of ${q.x}, ${q.z}`);
      assert.ok(turnBetween(p.heading, q.heading) <= Math.PI / 256 + 1e-9, `heading ${p.heading} for ${q.heading}`);
      assert.ok(p.heading > -Math.PI - 1e-9 && p.heading <= Math.PI + 1e-9);
      assert.ok(Math.abs(p.speed - q.speed) <= 0.0501 && Math.abs(p.age - q.age) <= 2.001);
    });
  }
});

test('the server clock may run for years, and a base moves the map', () => {
  const now = Date.parse('2026-12-23T12:00:00Z'), later = (ms) => unpack(pack([], { tick: now + ms }), everybody).time; assert.equal(later(150) - later(0), 150, 'differences hold for any clock');
  for (const tick of [0, 1, 2 ** 32 - 1, 2 ** 32, 2 ** 32 + 7, 5e11]) assert.equal(unpack(pack([], { tick }), everybody).time, tick);
  const base = { x: 5000, z: -900 }, [p] = unpack(pack([{ seat: 4, x: 5010.5, z: -1000.25 }], { base, tick: 1 }), everybody, { base }).people;
  assert.ok(Math.abs(p.x - 5010.5) < 1e-9 && Math.abs(p.z + 1000.25) < 1e-9 && p.speed === 0 && p.heading === 0 && !p.wave && p.card === null);
});

test('a page moves nobody but itself, and nobody hears of strangers', () => {
  const people = [{ seat: 3, x: 1, z: 1 }, { seat: 7, x: 2, z: 2, card: 9 }, { seat: 200, x: 3, z: 3 }], bytes = pack(people, { tick: 5 });
  assert.deepEqual(unpack(bytes, new Map([[7, 'the owner of this line']])).people.map((p) => [p.seat, p.x, p.card]), [[7, 2, 9]]);
  assert.deepEqual(unpack(bytes, new Map()).people, []);
  const known = new Map([[3, { name: 'Ada' }]]);
  unpack(bytes, known);
  assert.deepEqual([...known], [[3, { name: 'Ada' }]], 'who is known does not change');
  const twice = pack([{ seat: 3, x: 1, z: 1 }, { seat: 3, x: 90, z: 1 }], { tick: 5 });
  assert.deepEqual(unpack(twice, known).people.map((p) => p.x), [1], 'one step for each person and message');
});

test('places outside the city and speeds nobody has are left out, the others stay', () => {
  const bytes = pack([{ seat: 1, x: 300, z: 0 }, { seat: 2, x: 5, z: 5, speed: 12 }], { tick: 0 });
  assert.deepEqual(unpack(bytes, everybody, { inside }).people.map((p) => p.seat), [2]);
  bytes[7 + 8 + 7] = 127; // 12.7 m/s
  assert.deepEqual(unpack(bytes, everybody, { inside }).people, []);
});

test('another version is refused with a sentence, broken bytes without one', () => {
  const bytes = pack([{ seat: 1, x: 0, z: 0 }], { tick: 0 });
  for (const version of [0, 2, 77, 255]) {
    const { refused, people } = unpack(Uint8Array.from(bytes, (b, i) => (i ? b : version)), everybody);
    assert.equal(refused.why, 'version'); assert.match(refused.message, /^[A-Z].+\.$/); assert.deepEqual(people, []);
  }
  for (let end = 1; end < bytes.length; end++) assert.equal(unpack(bytes.subarray(0, end), everybody).refused?.why, 'broken', `cut after ${end}`);
  for (const odd of [new Uint8Array(0), 'text', null, undefined, 5, {}, [1, 2, 3], new Uint8Array(1e6).fill(VERSION)]) assert.equal(unpack(odd, everybody).refused.why, 'broken');
  const spoiled = unpack('x', everybody);
  spoiled.people.push('mine');
  assert.deepEqual(unpack('x', everybody).people, [], 'one answer does not spoil the next');
  assert.equal(unpack(bytes.buffer, everybody).people.length, 1, 'an ArrayBuffer will do');
  assert.equal(unpack(Buffer.concat([Buffer.from([9, 9, 9]), bytes]).subarray(3), everybody).people[0].seat, 1, 'and so will a piece of a larger one');
});

test('100,000 random, cut and damaged messages: nothing throws, nothing gets through that should not', () => {
  const roll = dice(7), known = new Map([[5, 'a'], [9, 'b'], [250, 'c']]), before = JSON.stringify([...known]);
  let read = 0, refused = 0;
  for (let k = 0; k < 100_000; k++) {
    let bytes;
    if (k % 4 === 0) { bytes = Uint8Array.from({ length: Math.floor(roll() * 90) }, () => roll() * 256); if (bytes.length && k % 8) bytes[0] = VERSION; } // noise, mostly with a proper first byte
    else {
      bytes = pack(Array.from({ length: 1 + Math.floor(roll() * 6) }, () => someone(roll, [5, 9, 250, 77][Math.floor(roll() * 4)])), { tick: roll() * 1e9 });
      if (k % 4 === 1) bytes = bytes.subarray(0, Math.floor(roll() * (bytes.length + 1)));
      if (k % 4 === 2) for (let i = 0; i < 3; i++) bytes[1 + Math.floor(roll() * (bytes.length - 1))] = roll() * 256;
      if (k % 4 === 3) bytes[6] = roll() * 256; // a count that is not true
    }
    let got;
    try { got = unpack(bytes, known, { inside }); } catch (error) { console.error(error, [...bytes]); throw error; }
    if (got.refused) { refused++; assert.equal(got.people.length, 0); continue; }
    read++;
    assert.ok(got.people.length <= known.size, 'never more people than are known');
    assert.ok(Number.isSafeInteger(got.time) && got.time >= 0);
    for (const p of got.people) {
      assert.ok(known.has(p.seat), `seat ${p.seat} is a stranger`);
      assert.ok(inside(p.x, p.z) && p.speed >= 0 && p.speed <= FASTEST && Math.abs(p.heading) <= Math.PI + 1e-9 && p.age >= 0 && p.age <= 1020, JSON.stringify(p));
      assert.ok(p.card === null || (Number.isInteger(p.card) && p.card < 65_536));
    }
  }
  assert.ok(read > 20_000 && refused > 20_000, `${read} were read and ${refused} refused, so both ways were tried`);
  assert.equal(JSON.stringify([...known]), before);
});

test('one step that cannot be written is left out and told, everybody else is still heard of', () => {
  const fair = { seat: 1, x: 0, z: 0 }, first = { seat: 2, x: 3, z: 4, card: 5 }, last = { seat: 3, x: 5, z: 6, card: 7 };
  for (const bad of [{ seat: 256 }, { seat: -1 }, { seat: 1.5 }, { seat: '1' }, { x: NaN }, { x: 400 }, { z: -400 }, { z: undefined }, { heading: Infinity }, { speed: NaN }, { age: NaN }, { card: 70_000 }, { card: 1.5 }]) {
    const told = [], odd = { ...fair, ...bad }, bytes = pack([first, odd, last], { tick: 0, left: (person, why) => told.push([person, why]) });
    assert.deepEqual(unpack(bytes, everybody).people.map((p) => [p.seat, p.x, p.card]), [[2, 3, 5], [3, 5, 7]], JSON.stringify(bad));
    assert.equal(told.length, 1); assert.equal(told[0][0], odd); assert.match(told[0][1], /\w/);
  }
  assert.deepEqual(unpack(pack([null, first], { tick: 0 }), everybody).people.map((p) => p.seat), [2]);
  // a little too fast, or from a moment that has not come: written as the nearest that can be
  assert.deepEqual(unpack(pack([{ ...fair, speed: 13, age: -5 }, { ...first, speed: -1, age: 1e9 }], { tick: 0 }), everybody).people.map((p) => [p.speed, p.age]), [[FASTEST, 0], [0, 1020]]);
});

test('wrong orders of our own are errors, and what is handed in stays as it was', () => {
  const fair = { seat: 1, x: 0, z: 0 };
  for (const tick of [undefined, NaN, -1, '5']) assert.throws(() => pack([fair], { tick }), RangeError);
  assert.throws(() => pack('nobody', { tick: 0 }), RangeError);
  assert.throws(() => pack(Array(256).fill(fair), { tick: 0 }), RangeError);
  assert.throws(() => unpack(pack([], { tick: 0 })), TypeError);
  const people = Object.freeze([Object.freeze({ ...fair, heading: 1, speed: 2.5, wave: true, card: 3 })]);
  const bytes = pack(people, Object.freeze({ tick: 9, base: Object.freeze({ x: 1, z: 1 }) })), copy = bytes.slice();
  unpack(bytes, everybody);
  assert.deepEqual(bytes, copy);
});

test('to the city\'s own way of writing a place, and back', () => {
  const place = [1, 0.15, -100, 0.7, Math.sin(0.7) * 2.5, Math.cos(0.7) * 2.5], back = toPlace(toStep(place), 0.15);
  place.forEach((v, i) => assert.ok(Math.abs(v - back[i]) < 1e-9, `${back[i]} instead of ${v}`));
  assert.equal(toStep([0, 0, 0, 0, 0, -1]).speed, 0, 'nobody walks with a speed below nothing');
  assert.ok(Math.abs(toStep([0, 0, 0, 0, 2, 1]).speed - 1) < 1e-9, 'along a wall');
  assert.ok(toStep([0, 0, 0, 0, 0, 12.0000001]).speed <= FASTEST);
});
