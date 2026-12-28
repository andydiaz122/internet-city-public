// The visitor's own desk in the town: its lines are links, and one of them may draw itself, as the field "What lies before you?" does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawLines } from '../../../src/town/desk.js';
import { kit, nodes, open, words } from './help.mjs';

const link = (text, more = {}) => ({ text, note: '', run() {}, ...more });

test('a line of the desk at home may draw itself and stands above the links; one that cannot is a link', (t) => {
  const warned = t.mock.method(console, 'warn', () => {});
  const drawn = drawLines(kit(), [link('Your last sheet', { note: 'A full house' }), link('What lies before you?', { draw: (k) => k.field({ label: 'What lies before you?' }) })]);
  assert.equal(words(drawn), 'What lies before you? Your last sheet \u00a0 A full house'.replace(/\s+/g, ' '));
  assert.deepEqual([nodes(drawn, 'field').length, nodes(drawn, 'link').length], [1, 1], 'a field is not a link as well');
  const broken = drawLines(kit(), [link('What lies before you?', { draw() { throw new Error('no kit'); } })]);
  assert.deepEqual(nodes(broken, 'link').map(({ args }) => args[0]), ['What lies before you?']);
  assert.match(warned.mock.calls[0].arguments[0], /cannot draw itself: no kit/);
  assert.equal(words(drawLines(kit(), [])), '');
});

test('what is written on the desk at home is looked for on the page of the rooms', async () => {
  const at = await open(), line = at.the.lines.find(({ draw }) => draw), field = nodes(drawLines(kit(), [line]), 'field')[0].args[0];
  at.the.at = 'internet://town/home';
  field.onInput('I want to get to know people in a bar');
  field.onEnter('   ');
  assert.equal(at.the.at, 'internet://town/home', 'an empty field leads nowhere');
  field.onEnter('I want to get to know people in a bar');
  assert.equal(at.the.at, 'internet://home/rooms');
  assert.match(at.text(), /A weekday evening at Ines/);
});
