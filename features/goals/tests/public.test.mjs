import test from 'node:test';
import assert from 'node:assert/strict';
import { createChances } from '../chances.js';
import { demo } from '../demo.mjs';
import { createDesk } from '../desk.js';
import { read, vault } from './small.mjs';

test('published rates have a federal source and no estimate is made for a missing step', () => {
  const careers = read('features/goals/data/careers.json');
  const desk = createChances({ careers, evidence: read('features/goals/data/evidence.json') });
  assert.equal(careers.careers.length, 43);
  for (const [, link, , licence] of careers.sources) {
    assert.ok(new URL(link).hostname.endsWith('.gov'));
    assert.match(careers.licences[licence][0], /US government work/);
  }
  let counted = 0;
  for (const { id, steps } of careers.careers) {
    const walk = desk.walk(id);
    for (const s of steps) {
      const step = walk.steps.find((x) => x.id === s.id);
      if (s.share == null) {
        assert.equal(step.chance, null);
        if (!s.side) assert.equal(walk.whole, null);
      } else {
        assert.ok(step.sources.length && step.sources.every((src) => src.url));
        assert.equal(step.chance.middle, s.share);
        counted++;
      }
    }
  }
  assert.ok(counted > 0);
  assert.equal(desk.walk('lawyer').upTo, null);
  assert.ok(desk.walk('software-engineer').whole);
});

test('the invented visitor can try a complete example with the published data', () => {
  const entries = demo(), desk = createDesk({ me: vault(entries) });
  desk.open({ careers: read('features/goals/data/careers.json'), evidence: read('features/goals/data/evidence.json') });
  const view = desk.view(entries.find((entry) => entry.kind === 'goal').value.goal);
  assert.equal(view.wrong, null);
  assert.ok(view.walk.whole && view.walk.chain.length > 0);
  assert.ok(view.figures.some((f) => f.changed));
});
