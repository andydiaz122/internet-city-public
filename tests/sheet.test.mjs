// The sheets of paper that the parts in features/ write on (src/web/sheet.js), in a real browser: whoever types, drags or reads there must not
// notice that the sheet is drawn again and again, and its picture has to show what stands on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundleSource } from '../tools/bundle.mjs';
import { launch } from '../tools/browser.mjs';
import { serveStatic } from '../tools/staticServer.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-sheet-')), file = path.join(dir, 'sheet.js');
await bundleSource(`
  import { createSheet } from './src/web/sheet.js';
  import { h } from './src/web/papers.js';
  import { createHome } from './src/app/home.js';
  window.h = h; window.createHome = createHome;
  /** A new sheet lies in the page: lay((k, s, set) => [...], { ...first state }). set({ … }) changes the state and has it drawn again. */
  window.lay = (draw, state = {}, more = {}) => {
    window.s = state; window.did = []; window.drawn = 0;
    window.set = (change) => { Object.assign(state, change); sheet.redraw(); };
    window.sheet = createSheet({ title: 'A sheet', address: 'internet://registry/try', follow: (to) => did.push(['follow', to]), draw: (k) => { drawn++; return draw(k, state, set); }, ...more });
    document.getElementById('place').replaceChildren(sheet.content.element());
  };
  /** The picture from afar, as numbers from black to white: at(x, y) in pixels of the page. */
  window.seen = async (width = 800, height = 600) => { const canvas = await sheet.content.picture(width, height), { data } = canvas.getContext('2d').getImageData(0, 0, width, height); return { data, width, height }; };
  window.where = (a, b) => { let left = 1e9, top = 1e9, right = -1, bottom = -1, n = 0; for (let i = 0; i < a.data.length; i += 4) if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 60) { const x = (i / 4) % a.width, y = Math.floor(i / 4 / a.width); left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); n++; } return { left, top, right, bottom, n }; };
  window.box = (css) => { const at = document.getElementById('place').getBoundingClientRect(), b = document.querySelector(css).getBoundingClientRect(); return { left: b.left - at.left, top: b.top - at.top, right: b.right - at.left, bottom: b.bottom - at.top }; };
  window.breath = () => new Promise((ok) => setTimeout(ok));
  window.ready = true;`, file);
const NONE = Buffer.from('<!doctype html><title>A sheet</title><link rel="icon" href="data:,"><body style="margin:0"><button id="elsewhere">elsewhere</button><div id="place" style="position:absolute;left:0;top:40px;width:800px;height:600px;overflow:hidden"></div><script src="/sheet.js"></script>');
const server = await serveStatic({ root: dir, routes: { '/': { type: 'text/html; charset=utf-8', body: NONE } } });
const browser = await launch({ gpu: false, width: 900, height: 700 });
test.after(async () => {
  await browser.close();
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  if (process.env.NODE_TEST_CONTEXT) setTimeout(() => process.exit(), 300).unref(); // as in ui.test.mjs: helpers of Chrome outlive it
});
const page = await browser.open(server.url);
await page.until('window.ready === true', 10_000);

const KEY = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Tab: 9, Home: 36, End: 35 };
async function press(key) {
  const event = { key, code: KEY[key] ? key : `Key${key.toUpperCase()}`, windowsVirtualKeyCode: KEY[key] || key.toUpperCase().charCodeAt(0) }, text = key === 'Enter' ? '\r' : KEY[key] ? undefined : key;
  await page.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, ...event });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
}
const type = async (text) => { for (const letter of text) await press(letter); };
async function click(css) {
  const { x, y } = await page.eval(`(() => { const b = document.querySelector(${JSON.stringify(css)}).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()`);
  await page.click(x, y);
}
const button = (words) => `[data-key="link ${words} 1"]`;

test('whoever types is not disturbed by the sheet being drawn again after every letter', async () => {
  await page.eval(`lay((k, s, set) => [k.p('You wrote ' + s.text.length + ' letters.'), k.field({ label: 'Goal', value: s.text, onInput: (text) => set({ text }) }), s.text.length > 3 && k.p('That is enough.')], { text: '' })`);
  await click('input');
  await type('nurse');
  await press('ArrowLeft'); await press('ArrowLeft');
  await type('xy');
  assert.deepEqual(await page.eval(`breath().then(() => { const f = document.querySelector('input'); return [f.value, f.selectionStart, document.activeElement === f, s.text, document.querySelector('p').textContent]; })`), ['nurxyse', 5, true, 'nurxyse', 'You wrote 7 letters.']);
  assert.ok(await page.eval(`document.querySelector('#place').textContent.includes('That is enough.')`), 'and what comes and goes around it does so');
});
test('what somebody has typed stays until the part gives the field another value', async () => {
  await page.eval(`lay((k, s) => [k.p(String(s.n)), k.field({ label: 'Note', value: s.text, lines: 3 }), k.field({ label: 'Name', value: s.name })], { n: 0, text: 'first', name: 'Ada' })`);
  await click('textarea');
  await press('End');
  await type('more');
  await click('input');
  await press('End');
  await type('m');
  assert.deepEqual(await page.eval(`(set({ n: 1 }), breath()).then(() => [document.querySelector('textarea').value, document.querySelector('input').value])`), ['firstmore', 'Adam']);
  assert.deepEqual(await page.eval(`(set({ text: '', name: 'Orla' }), breath()).then(() => [document.querySelector('textarea').value, document.querySelector('input').value])`), ['', 'Orla'], 'sent: the line is empty again');
});
test('a link that means something else after a new drawing does only that, and once', async () => {
  await page.eval(`lay((k, { n }, set) => [k.link('Go on', () => { did.push(n); set({ n: n + 1 }); }), k.link('Proofs', 'internet://registry/proofs')], { n: 1 })`);
  for (let i = 0; i < 3; i++) await click(button('Go on'));
  await click(button('Proofs'));
  assert.deepEqual(await page.eval('did'), [1, 2, 3, ['follow', 'internet://registry/proofs']]);
});
test('the keyboard stays with the same words, wherever they stand after a new drawing', async () => {
  await page.eval(`lay((k, s, set) => [s.more && k.p('something new'), k.list(s.names.map((name) => k.link(name, () => did.push(name))))], { names: ['one', 'two', 'three'] })`);
  await page.eval(`document.querySelector('${button('two')}').focus()`);
  await page.eval(`(set({ more: true, names: ['zero', 'one', 'three', 'two'] }), breath())`);
  assert.equal(await page.eval('document.activeElement.textContent'), 'two');
  await press('Enter');
  assert.deepEqual(await page.eval('did'), ['two']);
  await page.eval(`(set({ more: false, names: ['two'] }), breath())`);
  assert.deepEqual(await page.eval(`[document.activeElement.textContent, document.querySelector('#place > div').innerText.split(/\\n+/)]`), ['two', ['A sheet', 'two']], 'and what is not there any more has gone');
});
test('a slider can be dragged while every step of it draws the sheet again', async () => {
  await page.eval(`lay((k, s, set) => [k.slider({ label: 'Hours', value: s.hours, min: 0, max: 40, shown: s.hours + ' hours', onInput: (hours) => set({ hours }) })], { hours: 0 })`);
  const { left, right, y } = await page.eval(`(() => { const b = document.querySelector('input').getBoundingClientRect(); return { left: b.left, right: b.right, y: b.top + b.height / 2 }; })()`);
  await page.drag(left + 8, y, left + (right - left) / 2, y);
  assert.deepEqual(await page.eval(`breath().then(() => [typeof s.hours, Math.abs(s.hours - 20) <= 1, document.querySelector('input').value === String(s.hours), document.querySelector('#place span').textContent === s.hours + ' hours'])`), ['number', true, true, true]);
});
test('a slider stands where its value is, also far from nought', async () => {
  await page.eval(`lay((k, s) => [k.slider({ label: 'Pounds', value: 1500, min: 1000, max: 2000, step: 50, onInput() {} })])`);
  assert.deepEqual(await page.eval(`[document.querySelector('input').value, document.querySelector('#place span').textContent]`), ['1500', '1500']);
});
test('of a few words one is chosen, with a click or with the arrows', async () => {
  await page.eval(`lay((k, s, set) => [k.choice({ label: 'How often', spread: true, options: ['never', 'rarely', 'often'].map((name, id) => ({ id, name })), value: s.at, onPick: (at) => { did.push(at); set({ at }); } })], { at: null })`);
  const state = () => page.eval(`breath().then(() => [[...document.querySelectorAll('[role=radio]')].map((b) => b.getAttribute('aria-checked') + ' ' + b.tabIndex).join(), document.activeElement.textContent])`);
  await click('[data-key="choice How often rarely 1"]');
  assert.deepEqual(await state(), ['false -1,true 0,false -1', 'rarely']);
  await press('ArrowRight');
  assert.deepEqual(await state(), ['false -1,false -1,true 0', 'often']);
  await press('ArrowRight');
  assert.deepEqual(await state(), ['true 0,false -1,false -1', 'never'], 'round the end');
  assert.deepEqual(await page.eval('did'), [1, 2, 0]);
});
test('a box is ticked, and shows what the part makes of it', async () => {
  await page.eval(`lay((k, s, set) => [k.check({ label: 'Keep only that I practised', on: s.on, note: 'not what I said', onChange: (on) => { did.push(on); if (!s.stuck) set({ on }); } })], { on: false })`);
  await click('label');
  assert.deepEqual(await page.eval('breath().then(() => [did, document.querySelector("input").checked])'), [[true], true]);
  await page.eval('(set({ on: false }), breath())');
  assert.equal(await page.eval('document.querySelector("input").checked'), false);
});
test('the field that wants to be written in gets the keyboard when somebody comes, and does not fetch it back', async () => {
  const at = () => page.eval(`breath().then(() => document.activeElement.id === 'elsewhere' ? 'elsewhere' : document.activeElement.tagName)`);
  await page.eval(`document.getElementById('elsewhere').focus(); lay((k, s) => [k.p(String(s.n)), k.field({ label: 'Goal', focus: true }), s.other && k.field({ label: 'Other', focus: true, lines: 2 })], { n: 0 })`);
  assert.equal(await at(), 'elsewhere', 'as long as the sheet is only seen from the street');
  await page.eval('sheet.content.entered()');
  assert.equal(await at(), 'INPUT');
  await page.eval(`document.getElementById('elsewhere').focus(); set({ n: 1 })`);
  assert.equal(await at(), 'elsewhere');
});
test('the place in a long sheet is kept, and drawing happens once for all changes of one moment', async () => {
  await page.eval(`lay((k, s) => [Array.from({ length: 80 }, (_, i) => k.p('Line ' + i + ' of ' + s.n))], { n: 0 }); document.querySelector('#place > div').scrollTop = 700; drawn = 0;`);
  assert.deepEqual(await page.eval(`(() => { for (let n = 1; n < 9; n++) set({ n }); return breath().then(() => [drawn, document.querySelector('#place > div').scrollTop, document.querySelector('#place p').textContent]); })()`), [1, 700, 'Line 0 of 8']);
});
test('files can be chosen or dropped, and go to what the latest drawing makes of them', async () => {
  const names = () => page.eval('did.splice(0).map((d) => d.join(" "))');
  await page.eval(`lay((k, s, set) => [k.files({ label: 'Photos', accept: 'image/*', many: s.many, onFiles: (files) => { did.push([s.n, ...files.map((f) => f.name)]); set({ n: s.n + 1 }); } })], { n: 1, many: true });
    window.drop = (...names) => { const all = new DataTransfer(), over = new DragEvent('dragover', { bubbles: true, cancelable: true }), at = document.querySelector('[data-key="files Photos 1"]'); for (const n of names) all.items.add(new File(['x'], n)); at.dispatchEvent(over); return over.defaultPrevented && !at.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: all })); };`);
  assert.equal(await page.eval(`drop('a.jpg', 'b.jpg')`), true, 'the browser itself does nothing with them');
  await page.eval('breath()');
  await page.eval(`drop('c.jpg'); drop();`);
  assert.deepEqual(await names(), ['1 a.jpg b.jpg', '2 c.jpg'], 'nothing dropped is nothing');
  await page.eval(`set({ many: false }); breath().then(() => { drop('d.jpg', 'e.jpg'); return breath(); })`);
  assert.deepEqual(await names(), ['3 d.jpg'], 'one is wanted, one is taken');
  const photo = path.join(dir, 'me.png');
  fs.writeFileSync(photo, 'x');
  const asked = new Promise((ok) => page.on((method, params) => { if (method === 'Page.fileChooserOpened') ok(params); }));
  await page.send('Page.setInterceptFileChooserDialog', { enabled: true });
  await click(button('Choose a file'));
  const { backendNodeId, mode } = await asked;
  assert.equal(mode, 'selectSingle');
  await page.send('DOM.setFileInputFiles', { backendNodeId, files: [photo] });
  await page.until('did.length > 0', 3000);
  assert.deepEqual(await names(), ['4 me.png']);
  await page.send('Page.setInterceptFileChooserDialog', { enabled: false });
});
test('a picture on the sheet can be seen from the street too, and one that does not come disturbs nothing', async () => {
  assert.deepEqual(await page.eval(`(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1300, height: 650 }), pen = canvas.getContext('2d');
    pen.fillStyle = '#c00'; pen.fillRect(0, 0, 1300, 650);
    const red = URL.createObjectURL(await new Promise((ok) => canvas.toBlob(ok)));
    lay((k, s) => [s.src && k.image({ src: s.src, alt: 'a red field', width: '300px', height: '150px' }), k.p('Below')], { src: null });
    const count = ({ data }) => { let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] > 150 && data[i + 1] < 60 && data[i + 2] < 60) n++; return n; };
    const without = count(await seen());
    set({ src: red }); await breath();
    const img = document.querySelector('#place img'); await img.decode();
    const drawn = count(await seen());
    set({ src: 'blob:nothing' }); await breath();
    const broken = await seen();
    return [without, Math.round(drawn / 1000), img.getBoundingClientRect().width, count(broken), document.querySelector('#place img') === img];
  })()`), [0, 45, 300, 0, true]);
});
test('words are only ever words', async () => {
  await page.eval(`lay((k) => [k.p('<img src=x onerror="did.push(1)">'), k.link('<b>bold</b>', () => {}), k.quote('a & b'), k.table([['<i>1</i>', 2]], { head: ['a', 'b'], right: [1] })]);`);
  assert.deepEqual(await page.eval(`breath().then(() => [document.querySelectorAll('#place :is(img, b, i)').length, document.querySelector('#place p').textContent, did.length])`), [0, '<img src=x onerror="did.push(1)">', 0]);
  assert.deepEqual(await page.eval(`(() => { const e = h('p', '', 'a', null, undefined, false, 0, ['b', [][0]]); return e.textContent; })()`), 'a0b', 'nothing is written where there is nothing, but a nought is a number');
});
test('the picture seen from the street shows what stands in the fields', async () => {
  await page.eval(`lay((k, s) => [
    k.field({ label: 'Goal', value: s.text }), k.field({ label: 'Why', value: s.why, lines: 3 }), k.check({ label: 'Yes', on: s.on, onChange() {} }), k.slider({ label: 'Hours', value: s.hours, min: 0, max: 40, shown: 'some', onInput() {} }),
    k.choice({ label: 'Which', options: [{ id: 1, name: 'this' }, { id: 2, name: 'that' }], value: s.which, onPick() {} }), k.range({ low: s.low, middle: 0.5, high: 0.8 }),
  ], { text: '', why: '', on: false, hours: 0, which: 1, low: 0.4 })`);
  const inside = (small, large) => small.n > 20 && small.left >= large.left - 2 && small.right <= large.right + 2 && small.top >= large.top - 2 && small.bottom <= large.bottom + 2;
  for (const [change, css] of [[{ text: 'WWWWWW' }, '#sheet-field-goal-1'], [{ why: 'MMMMM' }, 'textarea'], [{ on: true }, 'input[type=checkbox]'], [{ hours: 40 }, 'input[type=range]'], [{ which: 2 }, '[role=radiogroup]'], [{ low: 0.1 }, '[role=img]']]) {
    const [there, place] = await page.eval(`(async () => { const before = await seen(); set(${JSON.stringify(change)}); await breath(); return [where(before, await seen()), box(${JSON.stringify(css)})]; })()`);
    assert.ok(inside(there, place), `${css}: ${JSON.stringify({ there, place })}`);
  }
});
test('the picture is as new as the sheet, also while nobody has it open', async () => {
  assert.deepEqual(await page.eval(`(async () => {
    lay((k, s) => [k.large(s.words)], { words: 'before' });
    document.getElementById('place').replaceChildren(); // it hangs in the street, nobody is inside
    const first = await seen(), version = sheet.content.version(), open = sheet.open;
    set({ words: 'something quite different' });
    await breath();
    return [open, sheet.content.version() > version, where(first, await seen()).n > 100];
  })()`), [false, true, true]);
});
test('the visitor\'s own page: lines in their order, always as they are now, and one that breaks is only missing', async () => {
  assert.deepEqual(await page.eval(`(async () => {
    const did = [], warned = [], place = document.getElementById('place'), warn = console.warn;
    console.warn = (text) => warned.push(text);
    let note = 'nothing yet', name = '', doors = [], broken = false;
    const home = createHome({ name: () => name, visited: () => doors, built: () => [], follow: (to) => did.push(to), go: (url) => did.push(url), wardrobe: () => did.push('clothes'), forget: () => did.push('forget') });
    const { content } = home, words = () => [...place.querySelectorAll('h1, li')].map((e) => e.textContent.replace(/\\s+/g, ' ')), seen = [], look = () => { seen.push(words()); };
    home.add({ text: 'Second', run: () => did.push('second') });
    home.add({ get text() { if (broken) throw new Error('no such talk'); return 'Third'; }, run() {}, order: 60 });
    home.add({ text: 'First', get note() { return note; }, run: () => did.push('first'), order: 10 });
    place.replaceChildren(content.element()); look();
    const first = content.version(), button = place.querySelector('li button');
    button.focus(); home.update(5); home.update(5); await breath();
    seen.push(['drawn again although nothing was new', content.version() !== first]);
    note = 'one new'; broken = true; name = 'Robin'; doors = [{ name: 'A shop', url: 'https://shop.example/' }];
    home.update(0.5); await breath(); look(); // too early
    home.update(5); await breath(); look(); home.update(5); home.update(5); await breath();
    seen.push(['another picture', content.version() > first, 'whoever is there notices nothing', document.activeElement === button, warned.length]);
    for (const b of place.querySelectorAll('button')) b.click();
    console.warn = warn;
    return [content.title, ...seen, did];
  })()`), ['Your place',
    ['127.0.0.1', 'First nothing yet', 'Second', 'Third'], ['drawn again although nothing was new', false],
    ['127.0.0.1', 'First nothing yet', 'Second', 'Third'], ['Robin', 'First one new', 'Second', 'A shop'],
    ['another picture', true, 'whoever is there notices nothing', true, 1], ['clothes', 'first', 'second', 'https://shop.example/', 'forget']]);
});
test('all this time the browser had nothing to complain about', () => { assert.deepEqual(page.errors().filter((e) => !/blob:nothing|ERR_FILE_NOT_FOUND/.test(e.text)), []); });
