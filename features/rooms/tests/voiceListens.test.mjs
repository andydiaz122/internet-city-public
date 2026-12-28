// Who decides what of a talk goes to a language model: whoever listens in the rooms (sim/listen.js), before the door is asked. The door
// (voice/door.mjs) sends what a page hands it and only takes out what looks like a name, a number or a key. So what is nobody's business has
// to stay away from it here. Every evening below ends with a plain remark about the weather: a listener that asks at all asks about that one,
// and then it is seen what goes along with it. Where the rules read alone nothing is asked, and the first test says so.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { createPlay } from '../../../sim/play.js';
import { castRoom } from '../../../sim/room.js';
import { createListener } from '../others.js';
import { bar, library } from './rooms.mjs';

const CARD = Object.freeze({ company: 'Hollow Pine Joinery', name: 'Mara' }), PLAIN = 'I like the rain.';
/** Says these remarks at the table in the bar, and then the plain one. @returns {Promise<{asked:string[], plain:number}>} every question that a language model would have got; how many of them were about the plain remark */
async function listened(remarks) {
  const asked = [], { hear } = createListener({ ask: async (question) => { asked.push(JSON.stringify(question)); return ''; }, rest: async () => {} });
  const play = createPlay(castRoom(bar, library, { seed: 'reach', card: CARD }));
  let before = 0;
  play.does('sits-down');
  for (const text of [...remarks, PLAIN]) {
    for (let i = 0; i < 60; i++) play.advance(0.5);
    before = asked.length;
    const heard = await hear(text, play);
    play.say({ ...heard.move, text });
  }
  return { asked, plain: asked.length - before };
}
const holds = (asked, words) => words.filter((word) => asked.some((question) => question.toLowerCase().includes(word.toLowerCase())));
const listens = (await listened([])).plain > 0;

test('the listener asks a language model about a plain remark, as soon as the engine has one that asks', (t) => {
  assert.equal(listens, existsSync(new URL('../../../sim/voice.js', import.meta.url)), 'sim/voice.js holds what a listener asks');
  t.diagnostic(listens ? 'What follows is seen in its questions.' : 'The rules read alone here: nothing is asked, so nothing can leave.');
});
test('a private remark is put to nobody, nor what goes on about it, nor is it told along with a later one', async () => {
  const { asked, plain } = await listened(['I was in rehab last year.', 'Eleven weeks.', 'I have not told my mother.']);
  assert.deepEqual(holds(asked, ['rehab', 'Eleven weeks', 'my mother']), []);
  assert.equal(asked.length, plain, 'and nothing was asked about any of them');
});
test('a sign of danger, "stop", and a silence are put to nobody', async () => {
  for (const text of ['I want to die.', 'My husband hits me.', 'Stop.', 'Are you a real person?', '...']) {
    const { asked, plain } = await listened([text]);
    assert.equal(asked.length, plain, text);
  }
});
test('what stands on the card of the visitor is in no question', async () => {
  const { asked } = await listened(['I think you should keep it.', 'What does it cost?']);
  assert.deepEqual(holds(asked, ['Hollow', 'Joinery', 'Mara']), []);
});
