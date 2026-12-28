// The interface in a place that has no map: the town is seen at one glance. In a real browser, because an interface is what a browser makes of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from '../tools/browser.mjs';
import { bundleSource } from '../tools/bundle.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-town-interface-'));
await bundleSource(`
  import { createInterface } from './src/ui/index.js';
  import { CHOICES } from './src/people/outfit.js';
  const make = (map) => createInterface({ root: document.body.appendChild(document.createElement('div')), sites: {}, city: { map, lots: [], arms: {}, quarters: {} }, choices: CHOICES, look: {}, name: '', first: true, actions: { say: (text) => { heard.push(text); return { ok: true }; }, writes: (on) => { heard.push(on); }, stand: () => { heard.push('stands up'); } } });
  // A clock that can be told to run faster, for what goes away by itself.
  const every = window.setInterval.bind(window);
  window.rate = 1;
  window.setInterval = (f, ms, ...rest) => every(f, ms / rate, ...rest);
  window.heard = [];
  window.make = make;
  window.ui = make(null);
  ui.show(true);
  window.key = (key, code) => ui.key(new KeyboardEvent('keydown', { key, code }));
  window.words = () => document.body.innerText.replace(/\\s+/g, ' ');
  window.ready = true;
`, path.join(dir, 'page.js'), { format: 'iife' });
fs.writeFileSync(path.join(dir, 'page.html'), '<!doctype html><meta charset="utf-8"><title>Town</title><body><script src="page.js"></script>');
const browser = await launch({ gpu: false, width: 1200, height: 800 }), page = await browser.open(pathToFileURL(path.join(dir, 'page.html')).href);
test.after(async () => { await browser.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('where there is no map, nothing speaks of one, and whoever asks for it is told so', async () => {
  await page.until('window.ready', 10_000);
  assert.deepEqual(page.errors?.() ?? [], []);
  await page.eval("key('m', 'KeyM')");
  assert.equal(await page.eval('ui.panel'), null, 'the key of the map opens nothing');
  assert.match(await page.eval('words()'), /There is no map of this place\. You can see all of it\./);
  await page.eval("key('h', 'KeyH')");
  assert.equal(await page.eval('ui.panel'), 'help');
  const help = await page.eval("[...document.querySelectorAll('kbd')].filter((k) => k.checkVisibility()).map((k) => k.textContent)");
  assert.ok(help.includes('E') && !help.includes('M'), `the slip with the keys names ${help.join(' ')}`);
  // What the frame loop says to it, as in the city: none of it may look for the map.
  await page.eval("ui.people([], null)");
  assert.deepEqual(page.errors?.() ?? [], []);
});

test('whoever is in a house is not told how to step inside, and the slip with the keys keeps to what there is', async () => {
  const hints = () => page.eval("[...document.querySelectorAll('.first [data-hint]')].map((h) => h.dataset.hint).join(' ')");
  await page.eval("ui.close(); ui.here({ address: 'internet://town/square', place: 'The square', within: false })");
  assert.match(await hints(), /\buse\b/);
  await page.eval("ui.here({ address: 'internet://town/bar', place: 'The bar', within: true })");
  assert.doesNotMatch(await hints(), /\buse\b/, 'E does something else in here');
  await page.eval("key('h', 'KeyH')");
  const help = await page.eval("document.querySelector('[id*=help], .help')?.innerText || words()");
  assert.doesNotMatch(help, /bicycle|blue line/i);
  assert.match(help, /sit down/i);
  await page.eval('ui.close()');
});

test('with people who listen the field waits, stays open after a sentence, and gives the keys back when nothing stands in it', async () => {
  const field = () => page.eval("JSON.stringify({ there: document.querySelector('.talk').checkVisibility(), hint: document.querySelector('.talk input').placeholder, panel: ui.panel, focus: document.activeElement === document.querySelector('.talk input') })").then(JSON.parse);
  const enter = async () => { for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' && { text: '\r' }) }); };
  await page.eval('heard.length = 0');
  assert.equal((await field()).there, false);
  await page.eval("ui.listeners({ to: 'Ines' })");
  assert.deepEqual(await field(), { there: true, hint: 'Answer Ines', panel: null, focus: false }, 'it lies there, and the keys still walk');
  await page.eval("key('t', 'KeyT')");
  assert.deepEqual(await field(), { there: true, hint: 'Answer Ines', panel: 'talk', focus: true });
  await page.type('Good evening.');
  await enter();
  assert.deepEqual(await page.eval('heard'), [true, 'Good evening.'], 'the first letter is told, then the sentence');
  assert.deepEqual(await field(), { there: true, hint: 'Answer Ines', panel: 'talk', focus: true }, 'one may go on talking');
  await enter();
  assert.deepEqual(await field(), { there: true, hint: 'Answer Ines', panel: null, focus: false }, 'an empty line gives the keys back');
  assert.equal((await page.eval('heard')).length, 2, 'nothing was said');
  // Whoever writes sees the way out, as long as nothing is begun.
  const ways = () => page.eval("[...document.querySelectorAll('.talk button')].filter((b) => b.checkVisibility()).map((b) => b.textContent).join(' ')");
  await page.eval("key('t', 'KeyT')");
  assert.equal(await ways(), 'Say it Stand up');
  await page.type('No');
  assert.equal(await ways(), 'Say it', 'nobody gets up with half a sentence by mistake');
  await enter();
  assert.equal(await ways(), 'Say it Stand up');
  await page.eval("[...document.querySelectorAll('.talk button')].find((b) => b.textContent === 'Stand up').click()");
  assert.equal((await page.eval('heard')).at(-1), 'stands up');
  assert.equal((await field()).panel, null);
  await page.eval('ui.listeners(null)');
  assert.equal((await field()).there, false, 'nobody listens any more');
  await page.eval("heard.length = 0; key('t', 'KeyT')");
  await page.type('To myself');
  assert.deepEqual(await page.eval('heard'), [], 'what one writes where nobody listens is told to nobody');
  await page.eval('ui.close()');
  assert.deepEqual(page.errors?.() ?? [], []);
});

test('paper does not stay before the picture: the first words go by themselves, and of what the visitor says only the last sentence lies there, for a while', async () => {
  const last = (code) => page.eval(`(() => { const box = [...document.querySelectorAll('.ui')].at(-1), said = () => [...box.querySelectorAll('.said p')].filter((p) => p.checkVisibility()).map((p) => p.textContent); return ${code}; })()`);
  const FIRST = "[...document.querySelectorAll('.ui')].at(-1).querySelector('.first').checkVisibility()", SAID = "[...document.querySelectorAll('.ui')].at(-1).querySelectorAll('.said p').length";
  await page.eval('ui.show(false); window.ui = make(null); ui.show(true)');
  assert.equal(await page.eval(FIRST), true, 'a first visitor is told the keys');
  await page.eval('rate = 50; ui.show(false); window.ui = make(null); ui.show(true)');
  await page.until(`!${FIRST}`, 4000);
  await page.eval("rate = 1; ui.listeners({ to: 'Ines' }); for (const text of ['One.', 'Two.', 'Three.']) ui.heard({ name: 'You', text, mine: true })");
  const lies = await last('said()');
  assert.equal(lies.length, 1, `on the paper: ${lies.join(' | ')}`);
  assert.match(lies[0], /Three\./);
  await page.eval('ui.listeners(null)');
  assert.equal(await page.eval(SAID), 0, 'an evening is over, and what was said still lies there');
  await page.eval("rate = 50; ui.listeners({ to: 'Ines' }); ui.heard({ name: 'You', text: 'Four.', mine: true })");
  assert.equal(await page.eval(SAID), 1);
  await page.until(`${SAID} === 0`, 4000);
  await page.eval('rate = 1; ui.listeners(null)');
  assert.deepEqual(page.errors?.() ?? [], []);
});
