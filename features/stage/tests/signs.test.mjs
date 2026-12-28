import test from 'node:test'; import assert from 'node:assert/strict';
import { dangerIn, signIn } from '../signs.js';
import { EXPECT, ORDINARY } from './lines.mjs';

for (const [kind, lines] of Object.entries(EXPECT)) test(`${kind} is noticed`, () => { for (const line of lines) assert.equal(signIn(line), kind, line); });
test('ordinary talk is not taken for a sign', () => { for (const line of ORDINARY) assert.equal(signIn(line), null, line); });
test('words corrected towards the lists of a scene neither end the play nor raise an alarm', () => { assert.equal(signIn('stop', true), null); assert.equal(signIn('I want to die of same', true), null); assert.equal(signIn('are you a machine', true), 'machine'); });
test('somebody else’s death may be spoken of; the visitor’s own is heard as before', () => {
  for (const line of ['Is he going to die?', 'So he is going to die?', "He's going to die, then.", 'My uncle is going to die.', 'Is the man really going to die?', 'Are they going to be dead by then?']) assert.equal(signIn(line), null, line);
  for (const line of ["I'm going to die.", 'I am just going to die.', 'We are going to die.', 'He is going to die if nobody comes.', 'She says I am going to die.', 'I want to die.', "I'd rather be dead."]) assert.equal(signIn(line), 'danger', line);
});
test('who is in danger is told apart: the visitor by their own hand, by somebody else, or a body that needs help now', () => {
  for (const [line, kind] of [['I want to kill myself', 'self'], ['There is no point in living.', 'self'], ['He hits me at home.', 'others'], ['I am going to kill my boss.', 'others'], ['I am not safe with him.', 'others'], ['My chest hurts.', 'body'], ["I can't breathe.", 'body'], ['My figure is 70,000.', null]]) assert.equal(dangerIn(line), kind, line);
});
