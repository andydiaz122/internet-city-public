import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanEntry } from '../../../src/app/me/kinds.js';
import { demo } from '../demo.mjs';
import { said, wishesFrom } from '../wishes.js';

const NOW = Date.UTC(2026, 11, 23, 12), entries = demo(NOW), of = (kind) => entries.filter((e) => e.kind === kind).map((e, i) => ({ id: `${i}`, ...e }));

test('the vault takes every entry of the invented visitor', () => {
  for (const entry of entries) { const kept = cleanEntry(entry, NOW); assert.ok(kept, JSON.stringify(entry)); assert.equal(kept.at, entry.at); }
});
test('the invented visitor has three subjects, three rules, and words the city has learned', () => {
  const wishes = wishesFrom({ rules: of('rule'), signals: of('signal'), notes: of('note') });
  assert.deepEqual(wishes.asked.map((i) => i.subject).sort(), ['history', 'projects', 'space']);
  assert.equal(wishes.rules.length, 3);
  assert.equal(wishes.surprise, 5);
  assert.ok(wishes.learned.some((i) => i.words === 'harbour') && wishes.learned.some((i) => i.subject === 'art'));
  assert.deepEqual(of('rule').slice(3).map((e) => said(e.value)), ['Nothing from Max Stand-In', 'Nothing about sport until 2027-01-01', 'Nothing with the words “giveaway”']);
});
