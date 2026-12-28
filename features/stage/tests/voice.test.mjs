// The voice: only one that lies on this computer. One of a network would send away what is said on the stage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseVoice, createVoice } from '../voice.js';

const v = (name, lang = 'en-US', localService = true) => ({ name, lang, localService });

test('a voice of the network is never taken, not even if there is no other', () => {
  assert.equal(chooseVoice([v('Google US English', 'en-US', false)], ['Google US English']), null);
  assert.equal(chooseVoice([v('Google US English', 'en-US', false), v('Karen', 'en-AU')], ['Google']).name, 'Karen');
  assert.equal(chooseVoice([{ name: 'Nobody says', lang: 'en-US' }]), null);
  assert.equal(chooseVoice([]), null);
});

test('it speaks English, is no joke, and is the wanted one if that is there', () => {
  const list = [v('Bells'), v('Anna', 'de-DE'), v('Zarvox'), v('Samantha (Enhanced)'), v('Daniel', 'en_GB')];
  assert.equal(chooseVoice(list, ['Daniel']).name, 'Daniel');
  assert.equal(chooseVoice(list, ['Moira', 'Samantha']).name, 'Samantha (Enhanced)');
  assert.equal(chooseVoice(list, ['Moira']).name, 'Samantha (Enhanced)');
  assert.equal(chooseVoice([v('Anna', 'de-DE'), v('Bells')]), null);
});

test('without a voice, without leave, or when speaking fails there are only the words', () => {
  class Utterance { constructor(text) { this.text = text; } }
  const spoken = [], synth = { getVoices: () => [v('Karen')], speak: (u) => spoken.push(u), cancel() { spoken.length = 0; } }, o = { synth, Utterance, wanted: () => [] };
  let ended = 0;
  assert.equal(createVoice({ ...o, allowed: () => false }).say('Hello.', 'x', () => {}), false);
  assert.equal(createVoice({ ...o, synth: undefined, Utterance: undefined, allowed: () => true }).say('Hello.', 'x', () => {}), false);
  assert.equal(createVoice({ ...o, synth: { ...synth, speak() { throw new Error('no'); } }, allowed: () => true }).say('Hello.', 'x', () => {}), false);
  assert.equal(createVoice({ ...o, synth: { ...synth, getVoices() { throw new Error('no'); } }, allowed: () => true }).there, false);
  const voice = createVoice({ ...o, allowed: () => true });
  assert.ok(voice.there);
  assert.equal(voice.say('Hello.', 'x', () => { ended++; }), true);
  const [said] = spoken;
  voice.stop();
  said.onend(); said.onerror();
  assert.equal(ended, 0, 'What was stopped does not end once more.');
  voice.say('Again.', 'x', () => { ended++; });
  spoken[0].onend(); spoken[0].onend();
  assert.equal(ended, 1);
});
