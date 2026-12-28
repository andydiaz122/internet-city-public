// The line from the page to the server half, with a pretend websocket: one click is one click, and every silence becomes a sentence.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLine } from '../line.js';

function city({ opens = true } = {}) {
  const lines = [];
  const talk = () => {
    const ws = Object.assign(new EventTarget(), { readyState: 0, sent: [], send(text) { ws.sent.push(JSON.parse(text)); }, says: (data) => ws.dispatchEvent(new MessageEvent('message', { data: typeof data === 'string' ? data : JSON.stringify(data) })), breaks() { ws.readyState = 3; ws.dispatchEvent(new Event('close')); } });
    lines.push(ws);
    queueMicrotask(() => { if (opens) { ws.readyState = 1; ws.dispatchEvent(new Event('open')); } else ws.breaks(); });
    return ws;
  };
  return { talk, lines };
}
const moment = () => new Promise((r) => setTimeout(r, 2)), silent = /The city does not answer\. What you have typed stays here/;

test('a second click while the first is under way is the same click; a later one is a new one', async () => {
  const { talk, lines } = city(), seen = [], line = createLine({ talk, changed: () => seen.push(line.busy('say', 'a')) });
  const first = line.act('say', { club: 'a', text: 'Hello.' }), second = line.act('say', { club: 'a', text: 'Hello.' }), other = line.act('say', { club: 'b', text: 'Hello.' });
  await moment();
  assert.deepEqual([lines.length, lines[0].sent.length, line.busy('say', 'a'), line.busy('tear')], [1, 2, true, false]);
  for (const { n, club } of lines[0].sent) lines[0].says({ n, ok: { club } });
  assert.deepEqual(await Promise.all([first, second, other]), [{ club: 'a' }, { club: 'a' }, { club: 'b' }]);
  assert.deepEqual([line.busy('say'), seen[0], seen.at(-1)], [false, true, false]);
  line.act('say', { club: 'a', text: 'Again.' }).catch(() => {}); await moment();
  assert.equal(lines[0].sent.length, 3);
  assert.equal(new Set(lines[0].sent.map((m) => m.id)).size, 3, 'each click has a name of its own');
  lines[0].breaks(); // so that nobody waits any longer
});
test('a refusal is a sentence, and nonsense on the line changes nothing', async () => {
  const { talk, lines } = city(), line = createLine({ talk }), said = line.act('say', { club: 'a' });
  await moment();
  for (const nonsense of ['{', 'null', '7', '{"n":99,"ok":1}']) lines[0].says(nonsense);
  lines[0].says({ n: 1, error: { message: 'You have had your one turn for today.' } });
  await assert.rejects(said, /one turn for today/);
});
test('the line breaks while something is under way: a sentence, and the next click opens a new line', async () => {
  const { talk, lines } = city(), line = createLine({ talk }), said = line.act('say', { club: 'a' });
  await moment(); lines[0].breaks();
  assert.match(await Promise.race([said.catch((error) => error.message), new Promise((r) => setTimeout(r, 500, 'still waiting'))]), silent, 'at once, and not when the patience has run out');
  const again = line.act('say', { club: 'a' }); await moment();
  assert.equal(lines.length, 2);
  lines[1].says({ n: lines[1].sent[0].n, ok: {} });
  assert.deepEqual(await again, {});
});
test('no city at all: a sentence each time, and nothing stays busy', async () => {
  const { talk } = city({ opens: false }), line = createLine({ talk });
  await line.open();
  for (let i = 0; i < 2; i++) await assert.rejects(line.act('found', {}), silent);
  assert.equal(line.busy('found'), false);
});
