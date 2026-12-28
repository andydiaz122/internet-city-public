// The picture of the visitor, made anew from the vault, and what the goal desk may propose from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createForecasts, NOBODY } from '../forecast.js';
import { WORDS } from './help.mjs';
import { pictureFrom, proposals } from '../known.js';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const { items: lines, scales } = read('items'), DEED = { id: 'cook', board: 'deeds' }, PAIR = { id: 'pair', board: 'taste', marks: [['a'], ['b']] }, items = [...lines, DEED, PAIR];
const forecasts = createForecasts({ items, shares: { words: WORDS, days: { cook: { weekday: 0.6, weekend: 0.6 } }, taste: { pair: 0.5 }, scales } });
/** Answers in one direction: agree = 5 is as conscientious, assertive … as one can say. */
const said = (steps, of = lines) => of.filter((l) => l.scale.startsWith('ipip')).map((l, i) => ({ at: 1000 + i, value: { value: l.keyed === -1 ? 6 - steps : steps, item: l.id, board: 'words' } }));

test('the picture made from the vault is the one that grew answer by answer', () => {
  const day = 20_810, entries = [...said(4).slice(0, 9), { at: 2000, value: { value: 3, item: 'cook.week', of: 'cook', board: 'deeds', days: 7, day: day - 1 } }, { at: 2001, value: { value: 1, item: 'cook', board: 'deeds', day } }, { at: 2002, value: { value: 0, item: 'pair', board: 'taste', marks: PAIR.marks } }];
  let grown = NOBODY;
  for (const { at, value: { value, item } } of entries.slice(0, 9)) grown = forecasts.learn(grown, lines.find((l) => l.id === item), value, at);
  grown = forecasts.learn(grown, { ...DEED, id: 'cook.week', of: 'cook', days: 7, day: day - 1 }, 3, 2000);
  grown = forecasts.learn(grown, { ...DEED, day }, 1, 2001);
  grown = forecasts.learn(grown, PAIR, 0, 2002);
  assert.deepEqual(pictureFrom(forecasts, items, [...entries].reverse()), grown, 'in whatever order the vault gives them');
});

test('an answer to a question that is gone, or one that makes no sense, is left out and nothing else', () => {
  const good = said(4).slice(0, 3), bad = [{ at: 5, value: { value: 3, item: 'long-gone' } }, { at: 6, value: { value: 'often', item: lines[5].id } }, { at: 7, value: { value: 9, item: lines[6].id } }];
  assert.deepEqual(pictureFrom(forecasts, items, [...bad, ...good]), pictureFrom(forecasts, items, good));
  assert.deepEqual(pictureFrom(forecasts, items, []), NOBODY);
});

test('what the goal desk may propose follows the answers, is modest, and is missing where answers are', () => {
  const of = (entries) => proposals(forecasts.scales(pictureFrom(forecasts, items, entries)));
  const high = of(said(5)), low = of(said(1)), middle = of(said(3));
  assert.ok(Object.keys(high).length >= 8);
  for (const id of Object.keys(high)) {
    assert.ok(high[id].value > 0.4 && high[id].value < 3, `${id} ${high[id].value}`);
    assert.ok(low[id].value < middle[id].value && middle[id].value < high[id].value, id);
    assert.ok(high[id].from.length > 1 && high[id].from.every((name) => /^[A-Z]/.test(name)));
  }
  assert.deepEqual(of([]), {});
  assert.deepEqual(Object.keys(of(said(4, lines.filter((l) => ['ipip-C5', 'ipip-C4'].includes(l.scale))))).sort(), ['c_job_context', 'c_training', 'perseverance_academic']);
});

test('every question that gets a proposal is one the goal desk asks', async () => {
  const { gateMap } = JSON.parse(fs.readFileSync(new URL('../../goals/data/evidence.json', import.meta.url))), asked = new Set(gateMap.flatMap((g) => g.predictors.map((p) => p.row)));
  for (const id of Object.keys(proposals(forecasts.scales(pictureFrom(forecasts, items, said(5)))))) assert.ok(asked.has(id), id);
});
