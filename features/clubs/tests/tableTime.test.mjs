import test from 'node:test';
import assert from 'node:assert/strict';
import { appearsAt, beatFrom, checkZone, clockWords, dayOf, daysLater, minutesOf, nextBeat, timeOf, zoneWords } from '../tableTime.js';

const at = (text) => Date.parse(text), iso = (t) => new Date(t).toISOString().replace('.000', ''), BEATS = ['8:00', '18:00'], HOUR = 3_600_000;
const next = (zone, text) => iso(nextBeat(zone, BEATS, at(text)));

test('8:00 and 18:00 follow summer time, north and south and by half hours', () => {
  const cases = [
    ['America/New_York', '2026-03-07T12:59:59Z', '2026-03-07T13:00:00Z'], ['America/New_York', '2026-03-08T05:00:00Z', '2026-03-08T12:00:00Z'], // forward on 8 March
    ['America/New_York', '2026-10-31T13:00:00Z', '2026-10-31T22:00:00Z'], ['America/New_York', '2026-10-31T22:00:00Z', '2026-11-01T13:00:00Z'], // back on 1 November
    ['Europe/Berlin', '2026-03-28T17:00:00Z', '2026-03-29T06:00:00Z'], ['Europe/Berlin', '2026-10-24T16:00:00Z', '2026-10-25T07:00:00Z'],
    ['Australia/Sydney', '2026-04-04T07:00:00Z', '2026-04-04T22:00:00Z'], ['Australia/Sydney', '2026-10-03T08:00:00Z', '2026-10-03T21:00:00Z'],
    ['Asia/Kolkata', '2026-07-01T00:00:00Z', '2026-07-01T02:30:00Z'], ['Asia/Kathmandu', '2026-07-01T03:00:00Z', '2026-07-01T12:15:00Z'], ['Australia/Lord_Howe', '2026-04-04T21:00:00Z', '2026-04-04T21:30:00Z'],
  ];
  for (const [zone, from, to] of cases) assert.equal(next(zone, from), to, `${zone} after ${from}`);
});
test('a turn written exactly at 8:00 waits for 18:00, a moment earlier it does not', () => {
  const eight = at('2026-12-22T13:00:00Z');
  assert.equal(iso(nextBeat('America/New_York', BEATS, eight)), '2026-12-22T23:00:00Z');
  assert.equal(nextBeat('America/New_York', BEATS, eight - 1), eight);
  assert.equal(beatFrom('America/New_York', BEATS, eight), eight);
});
test('a whole year in nine zones: another clock says the same, and no time of the club is left out', () => {
  for (const zone of ['America/New_York', 'America/St_Johns', 'America/Santiago', 'Europe/London', 'Africa/Casablanca', 'Asia/Tehran', 'Asia/Tokyo', 'Pacific/Chatham', 'Pacific/Auckland']) {
    const clock = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'medium' }), shown = [];
    for (let t = nextBeat(zone, BEATS, at('2026-01-01T00:00:00Z')); t < at('2027-01-01T00:00:00Z') && shown.length < 800; t = nextBeat(zone, BEATS, t)) shown.push(clock.format(t));
    assert.ok(shown.every((s) => /(08|18):00:00$/.test(s)), zone);
    assert.equal(new Set(shown).size, 730, zone); // twice on each of 365 days
  }
});
test('days are days of the calendar: the same clock time, over a change of the clocks too', () => {
  assert.equal(iso(daysLater('America/New_York', at('2026-03-07T23:00:00Z'), 2)), '2026-03-09T22:00:00Z');
  assert.equal(iso(daysLater('America/New_York', at('2026-10-31T22:00:00Z'), 2)), '2026-11-02T23:00:00Z');
  assert.equal(iso(daysLater('America/New_York', at('2026-03-07T07:30:00Z'), 1)), '2026-03-08T07:30:00Z'); // 2:30 is never shown that night
  assert.equal(iso(daysLater('America/New_York', at('2026-10-31T05:30:00Z'), 1)), '2026-11-01T05:30:00Z'); // 1:30 is shown twice: the first
  const midnight = at('2026-12-22T05:00:00Z');
  assert.equal(dayOf('America/New_York', midnight) - dayOf('America/New_York', midnight - 1), 1);
});
test('the live hour: at once inside it, and it opens what was waiting', () => {
  const rules = { beats: BEATS, live: { day: 'Thursday', from: '20:00' } }, zone = 'Europe/Berlin', eight = at('2026-12-24T19:00:00Z'); // a Thursday
  assert.equal(appearsAt(zone, rules, eight - HOUR / 2), eight);
  assert.equal(appearsAt(zone, rules, eight), eight);
  assert.equal(appearsAt(zone, rules, eight + HOUR - 1), eight + HOUR - 1);
  assert.equal(iso(appearsAt(zone, rules, eight + HOUR)), '2026-12-25T07:00:00Z');
  assert.equal(iso(appearsAt(zone, rules, eight - 3 * HOUR)), '2026-12-24T17:00:00Z');
});
test('words for a time, and wrong input', () => {
  assert.equal(clockWords('America/New_York', at('2026-12-30T23:00:00Z')), 'Wednesday, December 30, 18:00');
  assert.equal(clockWords('Asia/Kolkata', at('2026-12-30T23:35:00Z')), 'Thursday, December 31, 5:05');
  assert.equal(zoneWords('America/New_York'), 'New York time'); assert.equal(zoneWords('UTC'), 'universal time');
  assert.deepEqual(['8:00', '08:05', '23:59', '24:00', '8', 8, null].map(minutesOf), [480, 485, 1439, null, null, null, null]);
  for (const zone of [undefined, null, '', '+02:00', 5]) assert.throws(() => checkZone(zone), /time zone/);
  assert.throws(() => checkZone('Mars/Olympus'), /no time zone/);
  for (const t of [NaN, Infinity, '5', undefined, 9e15]) assert.throws(() => timeOf(t), /milliseconds/);
});
