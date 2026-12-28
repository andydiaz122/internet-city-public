import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../demo.mjs';
import { NOBODY } from '../forecast.js';
import { createQuestions } from '../questions.js';
import { read, NOW } from './help.mjs';

test('the public questionnaire accepts every line without fabricating population frequencies', () => {
  const questions = createQuestions({ lines: read('items'), work: read('work-lines'), days: { deeds: [] }, pairs: { pairs: [] } });
  const { forecasts } = questions;
  let known = NOBODY;
  for (let i = 0; i < 70; i++) {
    const { item, counted } = forecasts.next(known, { day: 0, seed: 0 });
    assert.equal(counted, false);
    assert.throws(() => forecasts.lock(item, known, NOW), /no stranger/);
    known = forecasts.learn(known, item, 3, NOW);
  }
  assert.equal(forecasts.next(known, { day: 0, seed: 0 }), null);
  assert.ok(forecasts.scales(known).every((scale) => Number.isFinite(scale.value)));
  const predictions = demo(NOW).filter((e) => e.kind === 'forecast');
  assert.equal(predictions.length, 18);
  assert.ok(predictions.every((e) => e.value.kind === 'deeds'));
});
