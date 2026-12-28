// The private browser, tested with a real Chrome on a pretend internet (tests/localBrowser/internet.mjs). Nothing here
// leaves this computer.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { findChrome, startChrome } from '../server/localBrowser/chrome.mjs';
import { macAction } from '../server/localBrowser/input.mjs';
import { createLivePages } from '../server/localBrowser/live.mjs';
import { openPage } from '../server/localBrowser/page.mjs';
import { BrowserError } from '../server/localBrowser/pipe.mjs';
import { settle } from '../server/localBrowser/settle.mjs';
import { createShots } from '../server/localBrowser/shots.mjs';
import { judge } from '../server/localBrowser/verdict.mjs';
import { createLocalBrowser } from '../server/localBrowser.mjs';
import { createPolicyProxy } from '../server/policyProxy.mjs';
import { jpegSize, pretendInternet, pretendVisitor } from './localBrowser/internet.mjs';
import { alive, chromeOf, profiles, sleep, socketsOf, until } from './localBrowser/processes.mjs';

const refusal = (code, words) => (error) => { assert.equal(error.code, code, `${error.code}: ${error.message}`); assert.match(error.message, words); return true; };

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-shots-'));
const open = [];
function browserOn({ policy }, more = {}) {
  const own = createLocalBrowser({ ...policy, cacheDir: fs.mkdtempSync(path.join(folder, 'shots-')), ...more });
  open.push(own);
  return own;
}
// Shared by the tests that do not need one of their own. Each has room for three live pages, and `stills` takes pictures.
let net, browser, second, stills;
let bare; // a Chrome without the rest around it
before(async () => {
  net = await pretendInternet();
  [browser, second, stills] = [1, 2, 3].map(() => browserOn(net));
  const proxy = await createPolicyProxy(net.policy), chrome = await startChrome({ proxyPort: proxy.port, extra: ['--unsafely-treat-insecure-origin-as-secure=http://a.example.net'] });
  bare = { chrome, async close() { await chrome.close(); await proxy.close(); } };
});
after(async () => {
  await Promise.all([bare?.close(), ...open.map((browser) => browser.close())]);
  net.close();
  fs.rmSync(folder, { recursive: true, force: true });
  assert.deepEqual(profiles(), [], 'profiles are left behind');
});

/** A visitor in front of a page that has settled. */
async function visit(browser, wanted = WORKSHOP) {
  const visitor = pretendVisitor();
  browser.attach(visitor.ws, wanted);
  await visitor.picture();
  await visitor.message('info', (m) => !m.loading && m.address === wanted.url && m.title);
  return visitor;
}
const WORKSHOP = { url: 'http://a.example.net/workshop', width: 800, height: 600 };

describe('the private browser', { concurrency: 4 }, () => {
  const heard = (from, words) => until(`the page to notice "${words}"; it noticed ${JSON.stringify(net.said.slice(from))}`, () => net.said.slice(from).includes(words)).catch((error) => { throw new Error(`${error.message}; at last ${JSON.stringify(net.said.slice(from))}`); });

  // ---- what a page can reach ----

  test('a page reaches nothing on this computer, by whatever way it tries', async () => {
    const home = await pretendInternet(), browser = browserOn(home);
    try {
      const visitor = pretendVisitor();
      browser.attach(visitor.ws, { url: 'http://a.example.net/thief', width: 800, height: 600 });
      await until('the thief to finish', () => home.requests.includes('a.example.net/done'));
      await sleep(1000); // for what is still on its way
      assert.deepEqual(home.knocks, []);
      assert.equal(home.packets, 0);
      assert.deepEqual(home.said, [], 'no address of this computer is told to a page');
      // From outside: all connections stay between Chrome and us, and nobody calls out into the network at home (port 5353).
      const sockets = await socketsOf(process.pid), harmless = /^(TCP 127\.0\.0\.1:\d+(->127\.0\.0\.1:\d+)?|UDP (\*|127\.0\.0\.1):(?!5353$)\d+)$/;
      if (process.platform === 'darwin') assert.ok(sockets.length > 5, 'there is something to see');
      assert.deepEqual(sockets.filter((socket) => !harmless.test(socket)), []);
    } finally { await browser.close(); home.close(); }
  });

  test('the same page does reach it when the rules allow everything, so the test above means something', async () => {
    const home = await pretendInternet(), browser = browserOn({ policy: home.lawless });
    try {
      const visitor = pretendVisitor();
      browser.attach(visitor.ws, { url: 'http://a.example.net/thief', width: 800, height: 600 });
      const ways = () => new Set(home.knocks.map((line) => line.split(' ')[1]?.replace(/^http:\/\/[^/]+/, '')));
      for (const way of ['/img', '/iframe', '/script', '/video', '/stylesheet', '/fetch', '/post', '/beacon', '/xhr', '/socket', '/events', '/worker', '/worker-socket', '/form', '/redirected']) await until(`${way} to be a way in`, () => ways().has(way));
    } finally { await browser.close(); home.close(); }
  });

  // ---- still pictures ----

  test('a still picture: sharp, complete, kept, and taken once for everybody who asks', async () => {
    const url = 'http://a.example.net/late', wanted = { url, width: 640, height: 400 };
    const before = net.requests.length;
    const [one, two] = await Promise.all([stills.shot(wanted), stills.shot(wanted)]);
    assert.equal(one.file, two.file);
    assert.deepEqual(jpegSize(fs.readFileSync(one.file)), { width: 960, height: 600 });
    assert.equal(one.title, 'Late');
    const asked = net.requests.slice(before).filter((r) => r === 'a.example.net/late');
    assert.equal(asked.length, 1);
    assert.deepEqual(await stills.shot(wanted), one);
    assert.equal(net.requests.slice(before).filter((r) => r === 'a.example.net/late').length, 1, 'the second picture came from the cache');
    assert.notEqual((await stills.shot({ ...wanted, width: 320 })).file, one.file);
    // The picture that came 700 ms late is on it: a red square where the page was still empty at first.
    assert.ok(fs.statSync(one.file).size > 3000);
  });

  test('a page may keep what it shows inside its own pieces, and is not empty for that', async () => {
    const [pieces, sealed, spinner, check] = await Promise.all(['pieces', 'sealed', 'spinner', 'pieces-check'].map((name) => stills.probe(`http://a.example.net/${name}`)));
    assert.deepEqual([pieces.reason, sealed.reason, spinner.reason, check.reason], ['', '', 'empty', 'robot_check']);
    const began = Date.now();
    await stills.shot({ url: 'http://a.example.net/pieces', width: 600, height: 400 });
    assert.ok(Date.now() - began > 750, 'its picture is worth waiting for');
  });
  test('a world that is still behind its curtain is photographed when the curtain has gone', async () => {
    const { file } = await stills.shot({ url: 'http://a.example.net/curtain', width: 640, height: 400 });
    assert.ok(net.said.includes('curtain up'));
    assert.ok(fs.statSync(file).size > 40_000, `an empty picture: ${fs.statSync(file).size} bytes`);
  });
  test('a curtain gets more time than anything else, but not for ever', async () => {
    const began = Date.now(), look = (curtain) => ({ ready: true, fonts: true, waiting: 0, moving: false, shape: 'the same', curtain: curtain() });
    const page = (curtain) => ({ passed: new Set(['networkAlmostIdle']), ask: async () => look(curtain) }), after = () => Date.now() - began;
    const [soon, stuck] = await Promise.all([settle(page(() => after() < 500), began + 200, { curtain: 5000 }), settle(page(() => true), began + 200, { curtain: 1400 }).then((done) => [done, after()])]);
    assert.equal(soon, true);
    assert.deepEqual([stuck[0], stuck[1] > 1500 && stuck[1] < 2600], [false, true], `${stuck[1]} ms`);
  });

  test('how tall the content is, for pages that are shorter and longer than the window', async () => {
    const [short, tall] = await Promise.all(['', 'tall'].map((name) => stills.shot({ url: `http://a.example.net/${name}`, width: 600, height: 500 })));
    assert.equal(short.title, 'A & B');
    assert.ok(short.contentHeight > 90 && short.contentHeight < 200, `short: ${short.contentHeight}`);
    assert.equal(tall.contentHeight, 3000);
  });

  test('a page that never finishes is photographed as it is, after nine seconds', async () => {
    const began = Date.now();
    const { title } = await stills.shot({ url: 'http://a.example.net/endless', width: 600, height: 400 }), took = Date.now() - began;
    assert.equal(title, 'Endless');
    assert.ok(took > 8500 && took < 20_000, `${took} ms`); // on a busy computer the rest around it takes its time as well
  });

  test('a page that turns us away gives words instead of a picture, and is left in peace', async () => {
    const shot = (place) => stills.shot({ url: `http://${place}`, width: 600, height: 400 });
    await assert.rejects(shot('a.example.net/check'), refusal('robot_check', /robot check.*own browser/));
    const asked = net.requests.filter((r) => r === 'a.example.net/check').length;
    await assert.rejects(shot('a.example.net/check'), refusal('robot_check', /robot check/));
    assert.equal(net.requests.filter((r) => r === 'a.example.net/check').length, asked, 'not asked again at once');
    await assert.rejects(shot('a.example.net/denied'), refusal('refused', /does not let/));
    await assert.rejects(shot('a.example.net/broken'), refusal('trouble', /problem of its own/));
    await assert.rejects(shot('a.example.net/blank'), refusal('empty', /empty page/));
    await assert.rejects(shot('a.example.net/file'), refusal('file', /sends a file/));
    await assert.rejects(shot('home.example.net/'), refusal('private', /./));
    await assert.rejects(shot('a.example.net/redirect'), refusal('port', /./));
    await assert.rejects(stills.shot({ url: 'http://127.0.0.1/', width: 600, height: 400 }), refusal('ip', /./));
    await assert.rejects(stills.shot({ url: 'file:///etc/hosts', width: 600, height: 400 }), refusal('scheme', /./));
  });

  test('probe says whether a site can be used here', async () => {
    assert.deepEqual(await stills.probe('http://a.example.net/'), { ok: true, reason: '', message: '', title: 'A & B' });
    const { ok, reason, message } = await stills.probe('http://a.example.net/check');
    assert.deepEqual({ ok, reason }, { ok: false, reason: 'robot_check' });
    assert.match(message, /own browser/);
    assert.equal((await stills.probe('http://a.example.net/nothing')).ok, true, 'a page that says "not found" can be read');
    assert.equal((await stills.probe('http://home.example.net/')).reason, 'private');
  });

  test('a robot check is never passed, not even one that would let everybody in', async () => {
    const own = await pretendInternet(), browser = browserOn(own), size = { width: 600, height: 400 };
    try {
      await Promise.all(['check', 'gate', 'quick-gate'].map(async (place) => {
        const url = `http://a.example.net/${place}`, times = () => own.requests.filter((r) => r === `a.example.net/${place}`).length;
        await assert.rejects(browser.shot({ url, ...size }), refusal('robot_check', /own browser/));
        assert.equal((await browser.probe(url)).reason, 'robot_check');
        // Stepping in from the street: there is nothing to show but words.
        const first = pretendVisitor();
        await browser.attach(first.ws, { url, ...size });
        assert.equal((await first.message('failed')).code, 'robot_check');
        assert.equal(first.ws.closed.code, 1008);
        assert.equal(times(), 3);
        // Coming from another page: that one stays, or is there again. The second time must not get us in either, with what
        // the check has handed out the first time.
        const { ws, messages, say, message } = await visit(browser, { url: 'http://b.example.net/basket', ...size });
        for (const time of [1, 2]) {
          const at = messages.length;
          say('go', { url });
          const no = await message('blocked', () => true, at);
          assert.deepEqual([no.reason, no.address], ['robot_check', url]);
          await sleep(600); // long enough for the check to let us in, if it could
          assert.equal(messages.filter((m) => m.type === 'info').at(-1).address, 'http://b.example.net/basket');
          assert.equal(messages.slice(at).filter((m) => m.type === 'blocked').length, 1);
          assert.equal(times(), 3 + time);
        }
        // What the visitor has elsewhere is none of the check's business.
        const before = own.said.length;
        say('reload');
        await until('the basket to be asked for', () => own.said.length > before);
        assert.deepEqual(own.said.slice(before).filter((words) => !/things=three/.test(words)), []);
        ws.close(1000);
      }));
      assert.equal((await browser.shot({ url: 'http://a.example.net/checked-frames', ...size })).title, 'With frames');
      assert.equal((await browser.probe('http://a.example.net/form')).ok, true, 'a form with a check beside it can be used');
      assert.equal((await browser.shot({ url: 'http://a.example.net/shell', ...size })).title, 'Shop', 'a site that is still empty and has an invisible check is no check');
      assert.equal((await browser.probe('http://a.example.net/article')).ok, true, 'an article about robot checks is no check');
      assert.equal((await browser.probe('http://a.example.net/box')).reason, 'robot_check', 'a page with nothing but a check to tick');
      await sleep(500);
      assert.deepEqual(own.requests.filter((r) => r.startsWith('behind')), []);
    } finally { await browser.close(); own.close(); }
  });

  test('a robot check cannot use the time a slow computer needs to leave it', async () => {
    const behind = () => net.requests.filter((r) => r.startsWith('behind'));
    const slow = { ...bare.chrome, async send(method, ...rest) { if (method === 'Page.getNavigationHistory') await sleep(1500); return bare.chrome.send(method, ...rest); } };
    await Promise.all(['gate', 'quick-gate', 'usher-gate', 'unfinished-gate'].map(async (place) => {
      const url = `http://a.example.net/${place}`, told = [];
      const page = await openPage(slow, { width: 600, height: 400, policy: net.policy, tell: (kind, what) => { if (kind === 'blocked') told.push(what.reason); } });
      try {
        await page.go('http://b.example.net/basket');
        await page.go(url);
        await until(`${place} to be left`, () => told.length && page.info.address === 'http://b.example.net/basket');
        assert.deepEqual([told, behind()], [['robot_check'], []]);
      } finally { await page.close(); }
    }));
  });

  test('a page behind a name and a password says so, holds nothing up, and does not colour the next one', async () => {
    assert.equal((await browser.probe('http://a.example.net/locked')).reason, 'refused');
    const { ws, messages, say, message } = await visit(browser, { url: 'http://a.example.net/other', width: 600, height: 400 });
    let at = messages.length;
    say('go', { url: 'http://a.example.net/locked' });
    assert.match((await message('blocked', () => true, at)).message, /name and a password.*own browser/);
    at = messages.length;
    say('back');
    await message('info', (m) => m.address === 'http://a.example.net/other' && !m.loading && m.title === 'Other', at);
    // Such a page inside another one: nobody waits for a window that nobody sees.
    const from = net.said.length;
    say('go', { url: 'http://a.example.net/around-locked' });
    await message('info', (m) => m.address === 'http://a.example.net/around-locked' && !m.loading && m.title, at);
    await heard(from, 'locked 401');
    // An answer that never became a page: what is not spoken here (https on a door for http) must not stick to the page we stay on.
    say('go', { url: 'https://a.example.net/other' });
    assert.match((await message('blocked', () => true, at)).message, /did not answer, or its connection is not safe/);
    await sleep(200);
    assert.equal(messages.slice(at).filter((m) => m.type === 'blocked').length, 1);
    ws.close(1000);
  });

  test('a site that never answers is given up with words, and the page stays where it is', async () => {
    const sent = [], impatient = { ...bare.chrome, send(method, ...more) {
      sent.push(method);
      return method === 'Page.navigate' && more[0].url.endsWith('/never.gif') ? Promise.reject(new BrowserError('slow', `${method} took too long.`)) : bare.chrome.send(method, ...more);
    } };
    const told = [], page = await openPage(impatient, { width: 400, height: 300, policy: net.policy, tell: (kind, what) => { if (kind === 'blocked') told.push(what.message); } });
    try {
      await page.go('http://a.example.net/other');
      await until('the page to be there', () => page.info.address === 'http://a.example.net/other');
      await assert.rejects(page.go('http://a.example.net/never.gif'), refusal('timeout', /^a\.example\.net did not answer in time\.$/));
      assert.deepEqual(told, ['a.example.net did not answer in time.']);
      assert.ok(sent.includes('Page.stopLoading'), 'it must not come after all and take the visitor away');
      assert.equal(page.info.address, 'http://a.example.net/other');
    } finally { await page.close(); }
  });

  test('leaving a page that is still arriving is no trouble worth a word', async () => {
    const told = [], page = await openPage(bare.chrome, { width: 400, height: 300, policy: net.policy, tell: (kind, what) => { if (kind === 'blocked') told.push(what); } });
    const at = (address) => until(address, () => page.info.address === address);
    try {
      await page.go('http://a.example.net/other');
      await at('http://a.example.net/other');
      for (const leave of [() => page.back(), () => page.send('Runtime.evaluate', { expression: 'location.href = "/other"' }), () => page.go('http://a.example.net/other')]) {
        await page.go('http://a.example.net/half');
        await at('http://a.example.net/half');
        await leave();
        await at('http://a.example.net/other');
      }
      await sleep(300);
      assert.deepEqual(told, []);
      await page.go('http://a.example.net/dead').catch(() => {});
      assert.deepEqual(told.map(({ address, reason }) => [address, reason]), [['http://a.example.net/dead', 'unreachable']], 'one that does not arrive at all is');
    } finally { await page.close(); }
  });

  test('pages are not offered what opens a window of the system, reaches a device or fetches something huge', async () => {
    const page = await openPage(bare.chrome, { width: 400, height: 300, policy: net.policy });
    try {
      await page.go('http://a.example.net/other');
      const names = ['EyeDropper', 'PaymentRequest', 'PublicKeyCredential', 'PresentationRequest', 'documentPictureInPicture', 'showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker', 'NDEFReader', 'TCPSocket',
        'Translator', 'LanguageDetector', 'LanguageModel', 'Summarizer', 'Writer', 'Rewriter', 'Proofreader', 'navigator.share', 'navigator.usb', 'navigator.hid', 'navigator.serial', 'navigator.bluetooth', 'navigator.contacts',
        'navigator.xr', 'navigator.mediaDevices.getDisplayMedia'];
      const asks = ['geolocation', 'notifications', 'camera', 'microphone', 'clipboard-read', 'clipboard-write', 'midi', 'local-fonts', 'window-management', 'screen-wake-lock', 'idle-detection'];
      const { result } = await page.send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: `(async () => ({
        there: ${JSON.stringify(names)}.filter((name) => name.split('.').reduce((o, key) => o?.[key], window) !== undefined),
        secure: isSecureContext && 'clipboard' in navigator, // otherwise half of these would be missing anyway
        pictureInPicture: document.pictureInPictureEnabled,
        allowed: (await Promise.all(${JSON.stringify(asks)}.map(async (name) => [name, (await navigator.permissions.query({ name })).state]))).filter(([, state]) => state !== 'denied'),
        printed: [1].map(() => { const t = performance.now(); print(); return performance.now() - t < 5000; })[0],
        honest: navigator.webdriver && /HeadlessChrome/.test(navigator.userAgent),
      }))()` });
      assert.deepEqual(result.value, { there: [], secure: true, pictureInPicture: false, allowed: [], printed: true, honest: true });
    } finally { await page.close(); }
  });

  // ---- a live page ----

  test('a live page: pictures, mouse, wheel, keys, text, clipboard, menus', async () => {
    const visitor = await visit(browser), from = net.said.length;
    const { ws, messages, pictures, say, message, click, drag, type, press } = visitor;
    assert.deepEqual(jpegSize(pictures[0].data), { width: 1200, height: 900 }, 'one and a half pixels per page pixel');

    // A press changes the page, and the change arrives as a new picture.
    const before = pictures.length;
    await click(100, 40);
    await heard(from, 'click true 1');
    await visitor.picture(before);

    await click(100, 90, { button: 0 });
    type('hello');
    await heard(from, 'field=hello');
    say('compose', { text: 'に' });
    await heard(from, 'field=helloに');
    say('text', { text: '日' });
    await heard(from, 'field=hello日');
    press('Backspace');
    say('paste', { text: ' and more' });
    await heard(from, 'field=hello and more');

    await click(100, 150);
    say('paste', { text: 'mine' }); // editors handle a paste themselves
    await heard(from, 'own paste');

    // Choosing words with a double click and copying them.
    await click(85, 210, { clicks: 2 });
    await heard(from, 'dblclick beta');
    say('copy');
    assert.equal((await message('copied')).text.trim(), 'beta');
    await drag([20, 210], [300, 210]);
    say('copy');
    assert.match((await message('copied', (m) => m.text.trim() !== 'beta')).text, /^alpha beta gamma\s*$/);

    await drag([28, 248], [120, 248]);
    await until('the slider', () => net.said.slice(from).some((t) => /^slider (4\d|5\d)$/.test(t)));
    await drag([420, 250], [520, 250]);
    await heard(from, 'dragged 500');
    await click(300, 450, { button: 2 });
    await heard(from, 'contextmenu true 2');

    say('wheel', { x: 650, y: 60, dx: 0, dy: 120 });
    await heard(from, 'box 120');
    for (let i = 0; i < 5; i++) say('wheel', { x: 300, y: 500, dx: 0, dy: 40 });
    await heard(from, 'page 200');
    say('wheel', { x: 300, y: 500, dx: 0, dy: -900 });
    await heard(from, 'page 0');

    // A menu field: the list comes to the visitor, and only what may be chosen can be chosen.
    await click(100, 295);
    const list = await message('choices');
    assert.deepEqual(list.items.map(({ text, off, group }) => [text, off, group]), [['red', false, ''], ['grey', true, ''], ['green', false, 'Cold'], ['blue', false, 'Cold']]);
    assert.deepEqual(list.box, { x: 20, y: 280, width: 200, height: 30 });
    say('choose', { id: list.id, index: 1 });
    await click(100, 295);
    const again = await message('choices', (m) => m.id !== list.id);
    say('choose', { id: again.id, index: 3 });
    await heard(from, 'menu blue');
    assert.ok(!net.said.includes('menu grey'));

    // Another document from another site inside the page.
    await click(660, 170);
    await heard(from, 'frame click true');
    await click(660, 220);
    type('in');
    await heard(from, 'frame field=in');

    say('pointer', { kind: 'move', x: 410, y: 150, buttons: 0 });
    const over = await message('cursor', (m) => m.link);
    assert.deepEqual([over.cursor, over.link], ['pointer', 'http://a.example.net/other']);
    say('pointer', { kind: 'move', x: 100, y: 40, buttons: 0 });
    assert.equal((await message('cursor', (m) => m.tip)).tip, 'A helpful word');
    say('pointer', { kind: 'move', x: 60, y: 210, buttons: 0 });
    await message('cursor', (m) => m.cursor === 'text');

    say('size', { width: 1000, height: 500 });
    await heard(from, 'size 1000x500 on 1000x500'); // a page that asks for the screen must not find one smaller than itself
    await visitor.until('a picture of the new size', () => pictures.some((p) => jpegSize(p.data).width === 1500));
    assert.ok(!messages.some((m) => m.type === 'failed'));
    ws.close(1000);
  });

  test('what would open a window of the system is said in words instead', async () => {
    const { ws, messages, message, click, press } = await visit(browser, { url: 'http://a.example.net/fields', width: 600, height: 400 }), from = net.said.length;
    const words = async (act) => { const at = messages.length; await act(); return message('said', () => true, at); };
    // No calendar ever opens from the left part of a date field. Only when that click was held do we touch the other places:
    // without our guard they would open windows on the screen of whoever runs this test.
    await click(40, 35);
    await heard(from, 'click date held');
    await sleep(100);
    assert.ok(!messages.some((m) => m.type === 'said'), 'the date can be typed in, so there is nothing to say');
    assert.match((await words(() => click(208, 35))).text, /Type it in/);
    assert.match((await words(() => press(' ', { code: 'Space', keyCode: 32 }))).text, /Type it in/);
    assert.match((await words(() => click(50, 85))).text, /window of the system/);
    assert.match((await words(() => click(60, 135))).text, /Files from this computer/);
    assert.deepEqual(await words(() => click(60, 185)), { type: 'said', text: 'Good evening', site: true });
    const { text, site } = await words(() => click(60, 235));
    assert.ok(site && /^Really\?.*always no/.test(text), text);
    await heard(from, 'answer false');
    // Enter in a date field sends its form, as in every other field, and opens nothing.
    const at = messages.length;
    await click(40, 285);
    press('Enter');
    await heard(from, 'sent 2020-02-03 with this');
    await sleep(100);
    assert.equal(net.said.slice(from).filter((t) => t.startsWith('sent')).length, 1);
    assert.ok(!messages.slice(at).some((m) => m.type === 'said'));
    ws.close(1000);
  });

  test('links: new windows, other programs, refused places, back and forward', async () => {
    const { ws, messages, say, message, click } = await visit(second);
    const now = () => messages.length;

    // What is refused leaves the visitor where they are, with words.
    for (const [y, reason, words, address] of [[110, 'program', /another program \(internet-city-test\)/, 'internet-city-test:someone'], [70, 'private', /./, 'http://home.example.net/'], [190, 'outside', /x\.com/, 'https://x.com/jack']]) {
      const at = now();
      await click(410, y);
      const no = await message('blocked', () => true, at);
      assert.equal(no.reason, reason);
      assert.equal(no.address, address);
      assert.match(no.message, words);
      await sleep(80);
      assert.ok(!messages.slice(at).some((m) => m.type === 'info' && m.address !== WORKSHOP.url), 'still on the same page');
    }
    // A link that wants a window of its own is only told. The city has a building for where it leads, so the page stays as it is,
    // also with Cmd or Ctrl held, which would be a new tab elsewhere, and when the page hides the click from us.
    let at = now();
    const staysAfter = async (address) => {
      assert.equal((await message('opened', () => true, at)).address, address);
      await sleep(250);
      assert.ok(!messages.slice(at).some((m) => m.type === 'info' && m.address !== WORKSHOP.url), 'still on the same page');
      assert.equal(messages.slice(at).filter((m) => m.type === 'opened').length, 1, 'told once');
      at = now();
    };
    await click(410, 30);
    await staysAfter('http://b.example.net/other');
    const key = process.platform === 'darwin' ? { meta: true } : { ctrl: true };
    for (const [x, address] of [[410, 'http://a.example.net/other'], [510, 'http://a.example.net/other?stubborn']]) {
      say('pointer', { kind: 'down', x, y: 150, button: 0, buttons: 1, clicks: 1, ...key });
      say('pointer', { kind: 'up', x, y: 150, button: 0, buttons: 0, clicks: 1, ...key });
      await staysAfter(address);
    }
    // Many sites change their address and their title without a new page.
    at = now();
    say('go', { url: 'http://a.example.net/app' });
    await message('info', (m) => m.title === 'Part one' && !m.loading, at);
    await click(100, 30);
    await message('info', (m) => m.address === 'http://a.example.net/app/two' && m.title === 'Part two', at);
    at = now();
    say('go', { url: 'http://a.example.net/tall' });
    await message('info', (m) => m.address === 'http://a.example.net/tall' && m.title === 'Tall' && !m.loading, at);
    at = now();
    say('go', { url: 'http://127.0.0.1/' });
    assert.equal((await message('blocked', () => true, at)).reason, 'ip');
    at = now();
    say('go', { url: 'http://a.example.net/broken' }); // only its status 503 says what is wrong
    assert.equal((await message('blocked', () => true, at)).reason, 'trouble');
    // Back to a page that let us in: it comes out of Chrome's memory, and is not judged by the answer of the one we left.
    at = now();
    say('back');
    await message('info', (m) => m.address === 'http://a.example.net/tall' && m.title === 'Tall', at);
    await sleep(250);
    assert.ok(!messages.slice(at).some((m) => m.type === 'blocked'));
    at = now();
    say('forward');
    const { address, reason } = await message('blocked', () => true, at);
    assert.deepEqual([address, reason], ['http://a.example.net/broken', 'trouble']);
    ws.close(1000);
  });

  test('a form that wants its answer in a new window gets it in the same one, with everything that was in it', async () => {
    const { ws, messages, message, click } = await visit(stills, { ...WORKSHOP, url: 'http://a.example.net/order' });
    const from = net.said.length, at = messages.length;
    await click(100, 40);
    await message('info', (m) => m.address === 'http://a.example.net/ordered' && m.title === 'Ordered' && m.canGoBack && !m.loading, at);
    assert.deepEqual(net.said.slice(from).filter((words) => /what=/.test(words)), ['POST what=three+bicycles']);
    assert.ok(!messages.slice(at).some((m) => m.type === 'opened'), 'no building can be asked for the answer to a form');
    ws.close(1000);
  });

  test('what Chrome cannot do while one page makes way for the next is asked again', async () => {
    let refusals = 0, info = {};
    const hasty = { ...bare.chrome, send(method, ...more) {
      if (method !== 'Page.getNavigationHistory' || !refusals) return bare.chrome.send(method, ...more);
      refusals -= 1;
      return Promise.reject(new BrowserError('protocol', `${method}: Not attached to an active page`));
    } };
    const page = await openPage(hasty, { width: 400, height: 300, policy: net.policy, tell(kind, what) { if (kind === 'info') info = what; } });
    try {
      await page.go('http://a.example.net/other');
      await until('the page', () => info.title === 'Other' && !info.loading);
      refusals = 3;
      await page.go('http://b.example.net/');
      await until('the way back', () => info.canGoBack);
      assert.equal(refusals, 0);
    } finally { await page.close(); }
  });

  test('a picture that Chrome never delivers, because another page came, holds nothing up', async () => {
    // Now and then Chrome forgets the question when pages change; here it forgets it every time, or answers far too late.
    let answer = null;
    const never = () => new Promise((ok, fail) => { answer = ok; setTimeout(fail, 20_000, new BrowserError('slow', 'took too long')).unref(); });
    const forgetful = { ...bare.chrome, send: (method, ...more) => (method === 'Page.captureScreenshot' ? never() : bare.chrome.send(method, ...more)) };
    const page = await openPage(forgetful, { width: 400, height: 300, policy: net.policy });
    try {
      await page.go('http://a.example.net/other');
      const width = async () => (await page.send('Runtime.evaluate', { expression: 'innerWidth' })).result.value;
      const lost = assert.rejects(page.picture({ format: 'jpeg' }), { code: 'replaced' }), began = Date.now();
      await until('the question', () => answer);
      const resized = page.resize(500, 300);
      await page.go('http://b.example.net/');
      await Promise.all([lost, resized]);
      assert.ok(Date.now() - began < 15_000, 'nobody waits until the patience is over');
      assert.equal(await width(), 500);
      // The late answer: Chrome has just put the size back that the page had when it was asked.
      await page.send('Emulation.setDeviceMetricsOverride', { width: 400, height: 300, deviceScaleFactor: 0, mobile: false });
      assert.equal(await width(), 400);
      answer({ data: '' });
      await until('our size to be back', async () => (await width()) === 500);
    } finally { await page.close(); }
  });

  test('a Chrome with too much to do for a picture is slow, not broken', async () => {
    const busy = { ...bare.chrome, send: (method, ...more) => (method === 'Page.captureScreenshot' ? Promise.reject(new BrowserError('protocol', `${method}: Unable to capture screenshot`)) : bare.chrome.send(method, ...more)) };
    const page = await openPage(busy, { width: 400, height: 300, policy: net.policy });
    try { await page.go('http://a.example.net/other'); await assert.rejects(page.picture({ format: 'jpeg' }), { code: 'slow' }); } finally { await page.close(); }
  });

  test('rests while nobody is inside, and never sends more than the visitor can take', async () => {
    const visitor = await visit(second, { url: 'http://a.example.net/moving', width: 1200, height: 700 });
    const { ws, pictures, say } = visitor;
    // On a busy computer few pictures come in a short time; but where none may come, none may come there either.
    const during = async (ms) => { const n = pictures.length; await sleep(ms); return pictures.length - n; };
    const moves = async () => { const n = pictures.length; await until('it to move', () => pictures.length > n + 8); };
    const rest = () => until('the last pictures on their way', async () => (await during(300)) === 0);
    await moves();
    say('active', { on: false });
    await rest();
    assert.equal(await during(500), 0, 'nobody is inside');
    say('active', { on: true });
    await moves();
    ws.buffered = 5_000_000; // a slow line
    await rest();
    assert.ok((await during(500)) <= 1, 'pictures are left out, not queued');
    ws.buffered = 0;
    await moves();
    say('drawn'); // from now on the visitor says when a picture has been drawn
    await rest();
    assert.ok((await during(400)) <= 1, 'a visitor who does not draw is waited for');
    ws.close(1000);
  });

  test('a page at rest sends one more sharp picture and then nothing', async () => {
    const { ws, pictures } = await visit(second, { url: 'http://a.example.net/tall', width: 800, height: 600 });
    await until('the sharp one', () => pictures.length > 1);
    await sleep(700);
    const n = pictures.length, sizes = pictures.map((p) => p.data.length);
    assert.ok(sizes.at(-1) > sizes[0], `the last one is the sharpest: ${sizes}`);
    await sleep(500);
    assert.equal(pictures.length, n);
    ws.close(1000);
  });

  test('refusals before the first picture reach the visitor as words', async () => {
    for (const [url, code] of [['http://home.example.net/', 'private'], ['http://127.0.0.1:22/', 'port'], ['http://a.example.net/file', 'file'], ['https://x.com/jack', 'outside']]) {
      const visitor = pretendVisitor();
      await stills.attach(visitor.ws, { url, width: 600, height: 400 });
      const failed = visitor.messages.find((m) => m.type === 'failed');
      assert.equal(failed?.code, code, `${url}: ${JSON.stringify(visitor.messages)}`);
      assert.ok(failed.message.length > 10);
      assert.equal(visitor.ws.closed.code, 1008);
    }
  });

  test('a page that hangs is told apart from a computer that is busy, also when it comes round again', async () => {
    let page;
    const said = [], browser = createLivePages({ open: async (o) => (page = await openPage(bare.chrome, { policy: net.policy, ...o })), pulse: { every: 150, silence: 500 }, log: (...all) => said.push(all) });
    const visitor = pretendVisitor(), url = 'http://a.example.net/hangs';
    browser.attach(visitor.ws, { url, width: 400, height: 300 });
    await visitor.picture();
    await visitor.message('info', (m) => !m.loading && m.title === 'Hangs');
    await sleep(500);
    assert.ok(!visitor.messages.some((m) => m.type === 'stuck'), 'nothing to say about a page that is well');
    await visitor.click(50, 50);
    await visitor.message('stuck', (m) => m.on);
    await visitor.message('stuck', (m) => !m.on); // the computer may be busy, but the page has come round
    const before = visitor.messages.length;
    visitor.say('active', { on: false });
    await sleep(100);
    await page.send('Runtime.evaluate', { expression: 'hang(1200)' });
    assert.ok(!visitor.messages.slice(before).some((m) => m.type === 'stuck'), 'a page at rest is left in peace');
    visitor.ws.close();
    await assert.rejects(stills.shot({ url: 'http://a.example.net/hangs-at-once', width: 300, height: 200 }), (error) => ['timeout', 'stuck'].includes(error.code));
    assert.deepEqual(said, []);
  });

  test('three live pages at most; the one that rested longest makes room', async () => {
    const browser = browserOn(net), url = 'http://a.example.net/', wanted = { url, width: 400, height: 300 };
    const three = [];
    for (let i = 0; i < 3; i++) three.push(await visit(browser, wanted));
    const fourth = pretendVisitor();
    await browser.attach(fourth.ws, wanted);
    assert.equal(fourth.ws.closed.code, 1013);
    assert.match(fourth.messages.at(-1).message, /3 pages open/);
    three[1].say('active', { on: false });
    const fifth = await visit(browser, wanted);
    assert.equal(three[1].ws.closed.code, 1013);
    assert.deepEqual([three[0], three[2], fifth].map((v) => v.ws.open), [true, true, true]);
    await browser.close();
    for (const { ws } of [three[0], three[2], fifth]) assert.equal(ws.closed.code, 1001);
    await assert.rejects(browser.shot({ url, width: 300, height: 300 }), refusal('closing', /closing/));
  });

  test('a page that nobody has come back to for long is put away, so that Chrome need not stay for it', async () => {
    const browser = browserOn(net, { rest: 700, idle: 100 }), wanted = { url: 'http://a.example.net/', width: 400, height: 300 };
    const [left, used] = [await visit(browser, wanted), await visit(browser, wanted)], { pid } = browser;
    for (const { say } of [left, used]) say('active', { on: false });
    await sleep(200);
    used.say('active', { on: true });
    await until('the forgotten one to be put away', () => left.ws.closed);
    assert.equal(left.ws.closed.code, 1013);
    assert.deepEqual(left.messages.at(-1), { type: 'failed', code: 'busy', message: 'This page was put away because nobody has used it for a while.' });
    await sleep(700);
    assert.ok(used.ws.open, 'somebody is using this one');
    used.say('active', { on: false });
    await until('Chrome to end', () => !alive(pid) && !browser.pid);
  });

  test('when the server is killed its Chrome ends too, and the next start clears away what it left', async () => {
    const code = `import { createLocalBrowser } from ${JSON.stringify(new URL('../server/localBrowser.mjs', import.meta.url).href)};
      const browser = createLocalBrowser({ checkUrl: (t) => new URL(t), resolvePublic: async () => ({ address: '127.0.0.1', family: 4 }), cacheDir: ${JSON.stringify(folder)} });
      browser.probe('http://a.example.net:1/').then(() => console.log('there'), (e) => console.log(e.message));`;
    async function killed({ frozen }) {
      const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
      await new Promise((ok) => child.stdout.once('data', ok));
      const pid = await until('its Chrome', () => chromeOf(child.pid));
      if (frozen) process.kill(pid, 'SIGSTOP'); // one that cannot notice anything any more
      child.kill('SIGKILL');
      await new Promise((ok) => child.once('exit', ok));
      return { child, pid };
    }
    const [one, two] = await Promise.all([killed({ frozen: false }), killed({ frozen: true })]);
    await until('Chrome to end by itself', () => !alive(one.pid)); // a tenth of a second, but not on a busy computer
    // The frozen one is still there, unless somebody on this computer has started a private Chrome in the meantime.
    const later = browserOn(net);
    await later.probe('http://a.example.net/');
    await until('the frozen one to be ended', () => !alive(two.pid));
    assert.deepEqual([...profiles(one.child.pid), ...profiles(two.child.pid)], []);
  });

  test('a Chrome that dies takes nothing with it, and the next page gets a new one', async () => {
    const browser = browserOn(net), { ws } = await visit(browser, { url: 'http://a.example.net/', width: 400, height: 300 }), { pid } = browser;
    process.kill(pid, 'SIGKILL');
    await until('the visitor to hear of it', () => ws.closed);
    assert.equal(ws.closed.code, 1012, 'a code that means: come again');
    const next = await visit(browser, { url: 'http://a.example.net/other', width: 400, height: 300 });
    assert.ok(next.ws.open && browser.pid !== pid);
    next.ws.close(1000);
  });

  test('Chrome is closed when nobody needs it for a while', async () => {
    const browser = browserOn(net, { idle: 250 });
    assert.equal(browser.pid, 0, 'none before the first need');
    await browser.shot({ url: 'http://a.example.net/', width: 400, height: 300 });
    const { pid } = browser;
    assert.ok(alive(pid));
    await until('Chrome to end', () => !alive(pid) && !browser.pid);
    await browser.shot({ url: 'http://a.example.net/other', width: 400, height: 300 });
  });
});

// Alone, because for a while it is another program that is started as Chrome.
test('a Chrome that does not start gets a successor; when that fails too, the reason is written down and nobody waits', async () => {
  const usual = process.env.CHROME_PATH, real = findChrome(), fake = path.join(folder, 'chrome'), told = [], log = (text) => told.push(text);
  const wanted = { url: 'http://a.example.net/', width: 400, height: 300 };
  try {
    process.env.CHROME_PATH = fake;
    fs.writeFileSync(fake, `#!/bin/sh\nmkdir "${fake}-has-failed" 2>/dev/null && exit 1\nexec "${real}" "$@"\n`, { mode: 0o755 });
    assert.equal((await browserOn(net, { log }).shot(wanted)).title, 'A & B');
    assert.equal(told.length, 1);
    assert.match(told[0], /did not start\. ./);
    fs.writeFileSync(fake, '#!/bin/sh\nexit 1\n');
    const browser = browserOn(net, { log });
    await assert.rejects(browser.shot(wanted), refusal('no_start', /did not start/));
    assert.equal(told.length, 3);
    await assert.rejects(browser.probe(wanted.url), refusal('no_start', /did not start/));
    assert.equal(told.length, 3, 'not tried again at once');
    // Once in some hundred starts Chrome splits itself, the new half never moves, and the old one waits for it for ever.
    fs.writeFileSync(fake, `#!/bin/sh\nsleep 600 &\necho $! > "${fake}-half"\nwait\n`);
    await assert.rejects(startChrome({ proxyPort: 9, patience: 1500 }), refusal('no_start', /did not start/));
    const half = Number(fs.readFileSync(`${fake}-half`, 'utf8'));
    assert.ok(half > 1);
    await until('the other half to be ended too', () => !alive(half), 5000);
    // It can also fall silent later on. It would not come back by itself, so it has to make room for another one.
    fs.writeFileSync(fake, `#!${process.execPath}\nlet text = '', left = 2;\nrequire('fs').createReadStream(null, { fd: 3 }).on('data', (more) => {\n  text += more;\n  for (let end; (end = text.indexOf('\\0')) >= 0; text = text.slice(end + 1)) if (left-- > 0) require('fs').writeSync(4, JSON.stringify({ id: JSON.parse(text.slice(0, end)).id, result: {} }) + '\\0');\n});\n`);
    const silent = await startChrome({ proxyPort: 9, usual: 1000 });
    open.push(silent);
    await assert.rejects(silent.send('Page.enable', {}, 'a page that may only be busy'), refusal('slow', /too long/));
    assert.ok(alive(silent.pid), 'it is asked itself first');
    await until('the silent one to be ended', () => !alive(silent.pid), 8000);
    await assert.rejects(silent.send('Browser.getVersion'), refusal('gone', /stopped/));
  } finally { if (usual === undefined) delete process.env.CHROME_PATH; else process.env.CHROME_PATH = usual; }
});

// ---- without a browser ----

test('the picture of an old copy is kept for months, any other for a day, and what is over is thrown away', async () => {
  const dir = fs.mkdtempSync(path.join(folder, 'kept-')), day = 86_400_000;
  let clock = Date.now(), taken = 0;
  const page = {
    passed: new Set(['networkAlmostIdle']), async go() {}, async close() {}, async verdict() { return { ok: true, title: 'Twitter' }; },
    async ask() { return { ready: true, fonts: true, shape: 'as before' }; }, async picture() { taken++; return Buffer.from('a picture'); },
  };
  const shot = createShots({ open: async () => page, dir, most: () => 2, now: () => clock }), size = { width: 10, height: 10 };
  const old = { url: 'https://web.archive.org/web/20061116082126if_/http://twitter.com/', ...size }, today = { url: 'https://twitter.com/', ...size };
  const [first] = await Promise.all([shot(old), shot(today)]);
  clock += 3 * day;
  assert.deepEqual(await shot(old), first);
  assert.equal(taken, 2, 'the Archive is not asked for the same page every day');
  await shot(today);
  assert.equal(taken, 3);
  await sleep(100); // the sweeping goes on beside the work
  assert.ok(fs.existsSync(first.file));
  clock += 100 * day;
  await shot({ url: 'https://a.example.net/', ...size });
  await until('all but one picture and what is known about it to be thrown away', () => fs.readdirSync(dir).length === 2); // one file goes after the other
  assert.ok(!fs.existsSync(first.file));
});

test('a picture for which nobody waits any more is not taken, and a missing network is not held against a page', async () => {
  const dir = fs.mkdtempSync(path.join(folder, 'row-')), opened = [];
  let clock = 0, finish, trouble = null;
  const page = (url) => ({
    passed: new Set(['networkAlmostIdle']), async go(to) { opened.push(to); if (trouble) throw trouble; if (/slow/.test(to)) await new Promise((ok) => { finish = ok; }); }, async close() {}, async verdict() { return { ok: true, title: url }; },
    async ask() { return { ready: true, fonts: true, shape: 'as before' }; }, async picture() { return Buffer.from('a picture'); },
  });
  const shot = createShots({ open: async () => page(''), dir, most: () => 1, now: () => clock }), of = (name) => shot({ url: `https://${name}.example.net/`, width: 10, height: 10 });
  const slow = of('slow');
  await until('the slow one to be on its way', () => finish); // asked for together, whoever the disk answers first would be the first in the row
  const forgotten = of('forgotten');
  forgotten.catch(() => {});
  clock = 50_000;
  const fresh = of('fresh');
  clock = 70_000;
  finish();
  await assert.rejects(forgotten, { code: 'slow' });
  await Promise.all([slow, fresh]);
  assert.deepEqual(opened.map((url) => new URL(url).hostname.split('.')[0]), ['slow', 'fresh']);
  for (const code of ['unknown_host', 'offline']) {
    trouble = new BrowserError(code, 'no');
    await assert.rejects(of(code), { code });
    trouble = null;
    assert.ok((await of(code)).file, 'asked again at once when the network is back');
  }
});

test('a visitor reads sentences, also when the trouble is ours', async () => {
  const told = [], heard = async (error) => {
    const { ws, messages } = pretendVisitor();
    await createLivePages({ open: () => Promise.reject(error), log: (...words) => told.push(words) }).attach(ws, { url: 'http://a.example.net/' });
    return { ...ws.closed, failed: messages.find((m) => m.type === 'failed') };
  };
  const slow = await heard(new BrowserError('slow', 'Browser.grantPermissions took too long.'));
  assert.deepEqual([slow.code, slow.failed], [1012, undefined], 'worth another try');
  assert.match(slow.reason, /^The private browser does not answer\./);
  const gone = await heard(new BrowserError('gone', 'The private browser stopped.'));
  assert.deepEqual([gone.code, gone.failed, gone.reason], [1012, undefined, 'The private browser stopped.']);
  assert.equal(told.length, 1, 'the first is written down');
  const wrong = await heard(new BrowserError('protocol', 'Page.enable: Session with given id not found.'));
  assert.deepEqual([wrong.code, wrong.failed.message], [1008, 'This page could not be opened.']);
  assert.equal(told.length, 2);
  const none = await heard(new BrowserError('no_chrome', 'This page needs Google Chrome.'));
  assert.deepEqual([none.failed.code, none.failed.message], ['no_chrome', 'This page needs Google Chrome.']);
});

test('keys that edit text on a Mac carry the name of what they do', () => {
  const action = (key, held = {}) => macAction({ key, ...held });
  assert.equal(action('ArrowLeft', { meta: true }), 'moveToLeftEndOfLine');
  assert.equal(action('ArrowLeft', { alt: true, shift: true }), 'moveWordLeftAndModifySelection');
  assert.equal(action('z', { meta: true }), 'undo');
  assert.equal(action('Z', { meta: true, shift: true }), 'redo');
  assert.equal(action('a', { meta: true }), 'selectAll');
  assert.equal(action('Backspace', { alt: true }), 'deleteWordBackward');
  assert.equal(action('a'), '');
  assert.equal(action('constructor', { meta: true }), '');
});

test('what counts as being turned away', () => {
  const page = { host: 'example.net', status: 200, headers: {}, title: 'Bicycles', text: 'All about bicycles', length: 5000, links: 40, fields: 0, pictures: true, checks: [] };
  const reason = (change) => judge({ ...page, ...change }).reason;
  assert.equal(reason({}), '');
  assert.equal(reason({ status: 403 }), '', 'a long page with a wrong status is still a page');
  assert.equal(reason({ status: 404, length: 200 }), '');
  assert.equal(reason({ title: 'Just a moment...', length: 100, status: 403 }), 'robot_check');
  for (const headers of [{ 'cf-mitigated': 'challenge' }, { 'x-vercel-mitigated': 'challenge' }, { 'x-amzn-waf-action': 'captcha' }, { server: 'DataDome' }]) assert.equal(reason({ headers }), 'robot_check');
  for (const title of ['Just a moment...', 'Making sure you\'re not a bot!', 'Attention Required! | Cloudflare', 'Security check', 'Robot Check', 'Are you a robot?', 'Example News - Are you a robot?', 'Verifying you are human. This may take a few seconds.']) assert.equal(reason({ title, length: 200 }), 'robot_check', title);
  for (const title of ['One more step to your account', 'Security checks at airports', 'Are you a robotics fan?', 'Attention', 'Verify your email', 'Making sure your bicycle is safe', 'Just a moment in time']) assert.equal(reason({ title, length: 200 }), '', title);
  for (const text of ['Press & Hold to confirm you are a human (and not a bot).', 'Please click the box below to let us know you\'re not a robot.', 'Our systems have detected unusual traffic from your computer network.', 'Verify you are human by completing the action below.']) assert.equal(reason({ text, length: 200 }), 'robot_check', text);
  for (const text of ['Press and hold the power button for ten seconds.', 'Automated requests are limited to a hundred an hour.', 'Verify your address to go on.']) assert.equal(reason({ text, length: 200 }), '', text);
  assert.equal(reason({ checks: ['.h-captcha'], length: 90, links: 1 }), 'robot_check');
  assert.equal(reason({ checks: ['.h-captcha'], length: 90, links: 1, fields: 2 }), '', 'a short form');
  assert.equal(reason({ checks: ['.g-recaptcha'] }), '', 'a form with a check beside it can be used');
  assert.equal(reason({ text: 'Your name Your message Confirm you are human Send', length: 60, links: 1, fields: 2 }), '', 'so can a small one');
  assert.equal(reason({ text: 'Type the characters you see: we just need to make sure you\'re not a robot.', length: 80, links: 1, fields: 1 }), 'robot_check');
  assert.equal(reason({ checks: ['.anomaly-modal__title'] }), 'robot_check');
  assert.equal(reason({ status: 429, length: 60 }), 'refused');
  assert.equal(reason({ text: 'Access Denied. You don’t have permission to access this.', length: 60, links: 0 }), 'refused');
  assert.equal(reason({ title: 'How to fix "Access Denied" errors' }), '', 'an article about refusals is not one');
  assert.equal(reason({ status: 502, length: 60 }), 'trouble');
  assert.equal(reason({ length: 0, text: '', links: 0, pictures: false }), 'empty');
  assert.equal(reason({ length: 0, text: '', links: 0 }), '', 'a game drawn on a canvas has no text');
});
