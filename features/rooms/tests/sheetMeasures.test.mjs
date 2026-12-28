// What the rules make of a remark, held against what somebody at the table would say who has read it. The figures are written down here as they are: whoever makes the rules
// better raises them, and whoever makes them worse finds out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { library } from '../../../sim/content/library.js';
import { MEASURES } from '../../../sim/measure.js';
import { createPlay } from '../../../sim/play.js';
import { readByRules } from '../../../sim/read.js';
import { castRoom } from '../../../sim/room.js';
import { sceneOf } from '../../../sim/scene.js';
import { VISITOR } from '../../../sim/table.js';
import { FRESH, REMARKS } from './sheetRemarks.mjs';
import { ROOM } from './sheetVisitors.mjs';

const play = createPlay(castRoom(ROOM, library, { seed: 'k', mode: 'typed' }));
play.does('comes-near');
play.advance(5);
play.does('sits-down');
play.advance(20);
const base = sceneOf(play.talk), heard = { soft: false, on: null, listensFor: null, about: false };
base.ear.learn(); // on a page it learns while the first people talk
/** The table after `own` and `last` have been said. */
const after = (own, last) => ({ ...base, askable: true, asked: Boolean(last?.asks), spoke: last?.who ?? null, recent: [own, last?.text].filter(Boolean), last: last ? { ...heard, who: last.who, to: last.to, text: last.text } : { ...heard, who: VISITOR, to: 'all', text: own } });

function agreement(remarks) {
  return Object.fromEntries(Object.entries(remarks).map(([measure, { own, last, yes, no }]) => {
    const mine = { ...readByRules(own, after('', null)).move, text: own }, sees = (text) => Boolean(MEASURES[measure]([{ ...readByRules(text, after(own, last)).move, kind: 'line', who: VISITOR }], mine, last));
    return [measure, { missed: yes.filter((text) => !sees(text)), wrong: no.filter(sees), all: yes.length + no.length }];
  }));
}
const agreed = (found) => Object.values(found).reduce((sum, { all, missed, wrong }) => sum + all - missed.length - wrong.length, 0);

test('a hundred and twenty remarks: what the rules see is there', () => {
  const found = agreement(REMARKS);
  assert.equal(Object.values(found).reduce((sum, { all }) => sum + all, 0), 120);
  assert.deepEqual(Object.entries(found).flatMap(([measure, { wrong }]) => wrong.map((text) => `${measure}: ${text}`)), [], 'nobody is said to have done what they did not do');
  assert.ok(agreed(found) >= 112, `${agreed(found)} of 120`);
});

test('forty remarks that the rules were not made for: they still see nothing that is not there, and they miss a good part', () => {
  const found = agreement(FRESH);
  assert.deepEqual(Object.entries(found).flatMap(([measure, { wrong }]) => wrong.map((text) => `${measure}: ${text}`)), []);
  assert.ok(agreed(found) >= 27, `${agreed(found)} of 40`);
  const missed = Object.values(found).reduce((sum, one) => sum + one.missed.length, 0);
  assert.ok(missed > 0, 'as long as something is missed, "did not" may not be said to anybody');
});
