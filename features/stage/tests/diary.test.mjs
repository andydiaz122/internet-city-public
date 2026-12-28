// What stays of a rehearsal, and when somebody is asked how it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../demo.mjs';
import { AFTERWARDS, added, dayOf, isDay, kept, practised, sayDay, unasked, waiting } from '../diary.js';

const NOON = new Date(2027, 0, 12, 12).getTime(), entry = (value, id = '1') => ({ id, source: 'practice', at: NOON, value });
const FIELDS = ['scene', 'when', 'runs', 'sentenceTried', 'realDate', 'whatTheySaidFirst', 'whatWasNotRehearsed', 'result', 'whenNext'];

test('words are kept only by those who want it, and never more than fit', () => {
  const o = { scene: 'no-thanks', runs: 2, now: NOON, sentence: ' No, thank you. ', realDate: '2027-02-01' };
  assert.deepEqual(practised({ ...o, keepWords: false }), { scene: 'no-thanks', when: '2027-01-12', runs: 2, realDate: '2027-02-01' });
  assert.equal(practised({ ...o, keepWords: true }).sentenceTried, 'No, thank you.');
  assert.equal('sentenceTried' in practised({ ...o, keepWords: 'yes' }), false);
  assert.ok(practised({ ...o, keepWords: true, sentence: 'a'.repeat(9000) }).sentenceTried.length <= 600);
  assert.equal('realDate' in practised({ ...o, realDate: 'soon' }), false);
  const full = added(practised({ ...o, keepWords: true }), Object.fromEntries(AFTERWARDS.map(([key]) => [key, 'b'.repeat(9000)])));
  assert.deepEqual(Object.keys(full).sort(), [...FIELDS].sort());
  assert.ok(JSON.stringify(full).length < 6000, 'The vault takes no more.');
});

test('the day is the day of the visitor, late in the evening too', () => {
  assert.equal(dayOf(new Date(2027, 0, 12, 23, 59).getTime()), '2027-01-12');
  assert.equal(dayOf(new Date(2027, 0, 12, 0, 1).getTime()), '2027-01-12');
  assert.equal(sayDay('2027-01-02'), '2 January 2027');
  for (const no of ['2027-02-30', '2027-13-01', '27-1-1', '', null, undefined, 5, '2027-01-02T00:00']) { assert.equal(isDay(no), false, String(no)); assert.equal(sayDay(no), ''); }
});

test('the question comes the day after, once, and not to somebody who has answered or wants no question', () => {
  const at = (realDate, more = {}) => [entry({ scene: 'ask-for-pay', realDate, ...more })];
  assert.equal(waiting(at('2027-01-13'), NOON).length, 0);
  assert.equal(waiting(at('2027-01-12'), NOON).length, 0);
  assert.equal(waiting(at('2027-01-12'), NOON, { today: true }).length, 1);
  assert.equal(waiting(at('2027-01-11'), NOON).length, 1);
  assert.equal(waiting(at('2027-01-11', { result: 'A date.' }), NOON).length, 0);
  assert.equal(waiting(at('2027-01-11', { whatTheySaidFirst: 'Sit down.' }), NOON).length, 0);
  assert.equal(waiting(at('2026-12-20'), NOON).length, 0, 'After two weeks nobody asks any more.');
  assert.equal(waiting([entry(unasked({ scene: 'ask-for-pay', realDate: '2027-01-11' }))], NOON).length, 0);
});

test('nonsense in the vault is passed over', () => {
  for (const list of [null, undefined, 'no', {}, [null, 5, {}, { value: null }, { value: { scene: 7 } }, { value: 'x' }]]) { assert.deepEqual(kept(list), []); assert.deepEqual(waiting(list, NOON), []); }
  assert.equal(kept([entry({ scene: 'gone-since' }), null]).length, 1);
});

test('the invented visitor has one talk to be asked about and one to come', () => {
  const list = demo(NOON).map((e, i) => ({ id: String(i), ...e }));
  assert.ok(list.every((e) => e.kind === 'rehearsal' && e.source === 'practice' && e.at < NOON));
  assert.deepEqual(waiting(list, NOON).map((e) => e.value.scene), ['ask-for-pay']);
  assert.equal(kept(list).length, 2);
});
