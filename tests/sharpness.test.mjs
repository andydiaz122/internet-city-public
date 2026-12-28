import test from 'node:test';
import assert from 'node:assert/strict';
import { createSharpness } from '../src/engine/sharpness.js';

function screen(width, height, ms = 12) {
  const engine = {
    renderer: { domElement: { width, height } }, pipeline: { setScale: (v) => engine.asked.push(v) }, asked: [],
    frameTimes: Array(100).fill(0), ms, stats: () => ({ msMean: engine.ms }),
  };
  return engine;
}
const pass = (sharpness, engine, seconds) => { for (let t = 0; t < seconds; t += 0.25) { sharpness.update(0.25); while (engine.frameTimes.length < 100) engine.frameTimes.push(0); } };

test('an ordinary window is drawn in full, a fine screen with two thirds of its pixels each way', () => {
  assert.equal(createSharpness(screen(1440, 870), 'medium').share, 1);
  const share = createSharpness(screen(2880, 1740), 'medium').share;
  assert.ok(share > 0.64 && share < 0.72, `${share}`);
  assert.equal(createSharpness(screen(5120, 2880), 'medium').share, 0.5, 'never less than half');
  assert.equal(createSharpness(screen(2880, 1740), 'high').share, 1);
  assert.equal(createSharpness(screen(1440, 870), 'low').share, 0.5);
});

test('a chip that cannot keep up gets less to do, one that can is left alone', () => {
  const engine = screen(2880, 1740), sharpness = createSharpness(engine, 'medium'), first = sharpness.share;
  pass(sharpness, engine, 30);
  assert.equal(sharpness.share, first);
  assert.equal(engine.asked.length, 1, 'the memory of the picture starts anew with every change: no change without a reason');
  engine.ms = 28;
  pass(sharpness, engine, 3);
  assert.equal(sharpness.share, first, 'a short stutter is no reason');
  pass(sharpness, engine, 4);
  const second = sharpness.share;
  assert.ok(second < first);
  pass(sharpness, engine, 60);
  assert.equal(sharpness.share, 0.5);
  sharpness.set('high');
  pass(sharpness, engine, 30);
  assert.equal(sharpness.share, 1, 'who asks for all pixels gets them, slow or not');
});

test('a site running beside the city is not a reason to draw the city with fewer pixels', () => {
  const engine = screen(2880, 1740, 28), sharpness = createSharpness(engine, 'medium'), first = sharpness.share;
  for (let t = 0; t < 30; t += 0.25) sharpness.update(0.25, false);
  assert.equal(sharpness.share, first);
});

test('another size of the window is noticed', () => {
  const engine = screen(1200, 800), sharpness = createSharpness(engine, 'medium');
  assert.equal(sharpness.share, 1);
  Object.assign(engine.renderer.domElement, { width: 3000, height: 2000 });
  pass(sharpness, engine, 1);
  assert.ok(sharpness.share < 0.7);
});
