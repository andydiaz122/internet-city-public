// The visitor's half of the private browser, in a real Chrome: the demo's shop window stands at an angle, the city's own
// server answers, and the pages come from a pretend internet. The clipboard is a stand-in, so nobody's own is touched.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { visitDemo } from '../src/web/demo/stream/visit.mjs';
import { fateOf } from '../src/web/stream/hands.js';
import { pretendInternet } from './localBrowser/internet.mjs';
import { alive, chromeOf, profiles, sleep, until } from './localBrowser/processes.mjs';

const onMac = process.platform === 'darwin';
const key = (name, more) => ({ key: name, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, isComposing: false, keyCode: 0, graph: false, ...more });

test('which keys go to the page, and which stay with the city and the visitor\'s own browser', () => {
  const cases = [
    // [key, on a Mac, elsewhere]
    [key('a'), 'send', 'send'], [key('é'), 'send', 'send'], [key(' '), 'send', 'send'], [key('Tab'), 'send', 'send'], [key('ArrowLeft', { shiftKey: true }), 'send', 'send'],
    [key('Escape'), '', ''], [key('F11'), '', ''], [key('F5'), 'reload', 'reload'], [key('Dead'), '', ''], [key('a', { isComposing: true }), '', ''], [key('Process', { keyCode: 229 }), '', ''],
    [key('c', { metaKey: true }), 'copy', ''], [key('c', { ctrlKey: true }), 'send', 'copy'], [key('x', { metaKey: true }), 'cut', ''], [key('v', { metaKey: true }), '', ''], [key('v', { ctrlKey: true }), 'send', ''],
    [key('r', { metaKey: true }), 'reload', ''], [key('r', { ctrlKey: true }), 'send', 'reload'], [key('[', { metaKey: true }), 'back', ''], [key('ArrowLeft', { altKey: true }), 'send', 'back'],
    [key('t', { metaKey: true }), '', ''], [key('l', { ctrlKey: true }), 'send', ''], [key('w', { ctrlKey: true }), 'send', ''], [key('z', { metaKey: true, shiftKey: true }), 'send', ''],
    [key('a', { metaKey: true }), 'send', ''], [key('a', { ctrlKey: true }), 'send', 'send'], [key('i', { metaKey: true, altKey: true }), 'send', ''], [key('r', { metaKey: true, shiftKey: true }), '', ''],
    [key('@', { ctrlKey: true, altKey: true, graph: true }), 'send', 'send'], [key('@', { altKey: true }), 'send', ''], [key('f', { ctrlKey: true, metaKey: true }), '', ''],
  ];
  for (const [what, mac, other] of cases) {
    assert.equal(fateOf(what, true), mac, `on a Mac: ${JSON.stringify(what)}`);
    assert.equal(fateOf(what, false), other, `elsewhere: ${JSON.stringify(what)}`);
  }
});

/** Runs in the visitor's page before anything else: remembers what is sent, and stands in for the clipboard. */
function overhear() {
  const Line = WebSocket;
  Object.assign(window, { lines: [], sent: [], clip: null });
  window.WebSocket = class extends Line {
    constructor(...all) { super(...all); window.lines.push(this); }
    send(data) { window.sent.push(JSON.parse(data)); super.send(data); }
  };
  const write = async ([item]) => { window.clip = await (await item.getType('text/plain')).text(); };
  Object.defineProperty(navigator, 'clipboard', { value: { write } });
}

describe('the picture of a page, used through a slanted window', () => {
  const WORKSHOP = 'http://a.example.net/workshop';
  let net, page, place, close;
  before(async () => {
    net = await pretendInternet();
    ({ page, place, close } = await visitDemo({ url: WORKSHOP, policy: net.policy, prepare: `(${overhear})()`, steady: 10 * 60_000 })); // however slow this computer is, a second loss counts as one
    await page.until('demo.stream.info.title === "Workshop" && !demo.stream.info.loading');
  });
  after(async () => {
    await close?.();
    net?.close();
    await until('the private Chrome and its profile to be gone', () => !profiles().length); // on a busy computer the city does not wait for it
  });

  /** The pretend internet listens somewhere else each time, so its port is left out of what we compare. */
  const bare = (url) => url.replace(/:\d+(?=\/)/, '');
  const info = async () => { const all = await page.eval('demo.stream.info'); return { ...all, url: bare(all.url) }; };
  const strip = () => page.eval('(() => { const s = demo.stream.element.querySelector("[role=status]"); return s.style.visibility === "visible" ? s.innerText.replace(/\\s+/g, " ").trim() : ""; })()');
  /** What the page writes at its foot about the link under the pointer, and on which side. */
  const named = () => page.eval('(() => { const s = demo.stream.element.querySelector("[data-part=link]"); return s.style.visibility === "visible" ? [s.innerText, s.offsetLeft === 0 ? "left" : "right"] : []; })()');
  async function moveTo(x, y) { const at = await place(x, y); await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y }); }
  async function heard(words, from = 0) {
    for (const end = Date.now() + 30_000; Date.now() < end; await sleep(15)) { const found = net.said.slice(from).find((s) => words.test(s)); if (found) return found; }
    assert.fail(`the page never heard ${words}; it heard ${JSON.stringify(net.said.slice(from))}`);
    return '';
  }
  async function click(x, y) { const at = await place(x, y); await page.click(at.x, at.y); }
  /** One of our own words on the strip. */
  async function clickWord(word) {
    const at = await page.eval(`(() => { const r = [...demo.stream.element.querySelectorAll('[role=status] button')].find((b) => b.textContent === ${JSON.stringify(word)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await page.click(at.x, at.y);
  }
  const press = (name, code, keyCode, modifiers = 0, text) => page.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: name, code, windowsVirtualKeyCode: keyCode, modifiers, text })
    .then(() => page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: keyCode, modifiers }));
  const command = onMac ? 4 : 2;
  async function type(text) { for (const c of text) await press(c, `Key${c.toUpperCase()}`, c.toUpperCase().charCodeAt(0), c !== c.toLowerCase() ? 8 : 0, c); }
  /** Waits until the page has gone and the next one is there, also when both have the same title. */
  async function go(url, title) {
    await page.eval(`(() => {
      let left = false;
      window.arrived = false;
      const off = demo.stream.onInfo((info) => { left ||= info.loading; if (left && !info.loading && info.title === ${JSON.stringify(title)}) { window.arrived = true; off(); } });
      demo.stream.navigate(${JSON.stringify(url)});
    })()`);
    await page.until('window.arrived');
  }

  test('the picture is as large as asked for, and sharper than that', async () => {
    const { width, height, inner } = await page.eval('({ width: demo.stream.element.offsetWidth, height: demo.stream.element.offsetHeight, inner: [demo.stream.element.querySelector("canvas").width, demo.stream.element.querySelector("canvas").height] })');
    assert.deepEqual([width, height, ...inner], [1280, 800, 1920, 1200]);
    const { state, url, canGoBack, blocked } = await info();
    assert.deepEqual([state, url, canGoBack, blocked], ['ready', WORKSHOP, false, null]);
  });

  test('a click lands where the visitor sees it, in every corner of the slanted page', async () => {
    const start = net.said.length;
    await go('http://a.example.net/where', 'Where');
    assert.equal(await heard(/^wide /, start), 'wide 1280'); // no place is kept free for a scrollbar that nobody draws
    for (const [x, y] of [[5, 5], [1270, 6], [640, 400], [8, 790], [1268, 792]]) {
      const from = net.said.length;
      await click(x, y);
      const [, atX, atY] = (await heard(/^at /, from)).match(/at ([\d.]+),([\d.]+)/).map(Number);
      assert.ok(Math.abs(atX - x) <= 1.5 && Math.abs(atY - y) <= 1.5, `meant ${x},${y} and hit ${atX},${atY}`);
    }
  });

  test('the wheel and a finger push the page along', async () => {
    let from = net.said.length;
    const at = await place(600, 400);
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...at, deltaX: 0, deltaY: 300 });
    assert.equal(await heard(/^page /, from), 'page 300');
    assert.equal(await page.eval('scrollY'), 0);
    from = net.said.length;
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    for (let i = 1; i <= 10; i++) { const to = await place(600, 400 - i * 20); await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] }); }
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await heard(/^page (49[5-9]|50[0-5])$/, from);
  });

  test('typing, composed letters, selecting, copying, cutting and pasting', async () => {
    await go(WORKSHOP, 'Workshop');
    let from = net.said.length;
    await click(100, 95);
    await type('Hi');
    await heard(/^field=Hi$/, from);
    // Letters that are put together first, as in Japanese or with accents.
    await page.send('Input.imeSetComposition', { text: 'に', selectionStart: 1, selectionEnd: 1 });
    await page.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
    await heard(/^field=Hiにほん$/, from);
    await page.send('Input.insertText', { text: '日本' });
    await heard(/^field=Hi日本$/, from);
    await press('a', 'KeyA', 65, command);
    await press('c', 'KeyC', 67, command);
    await page.until('clip === "Hi日本"');
    await press('x', 'KeyX', 88, command);
    await heard(/^field=$/, from);
    from = net.said.length;
    await page.eval(`(() => { const data = new DataTransfer(); data.setData('text/plain', 'two words'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); })()`);
    await heard(/^field=two words$/, from);
    assert.equal(await page.eval('document.activeElement.value'), ''); // nothing piles up in our own field
  });

  test('dragging a slider and choosing from a menu', async () => {
    let from = net.said.length;
    const a = await place(28, 250), b = await place(212, 250);
    await page.drag(a.x, a.y, b.x, b.y);
    await heard(/^slider (9\d|100)$/, from);
    from = net.said.length;
    await click(100, 295);
    await page.until('demo.stream.element.querySelector("[role=listbox]").children.length === 5'); // four entries and the name of a group
    await press('ArrowDown', 'ArrowDown', 40);
    await press('Enter', 'Enter', 13, 0, '\r');
    await heard(/^menu green$/, from); // the grey one cannot be chosen
    from = net.said.length;
    await click(100, 295);
    await page.until('demo.stream.element.querySelector("[role=listbox]").children.length === 5');
    const row = await page.eval('(() => { const r = [...demo.stream.element.querySelectorAll("[role=option]")].find((o) => o.textContent === "blue").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
    await page.click(row.x, row.y);
    await heard(/^menu blue$/, from);
  });

  test('refusals become words, a link is named, and a new window is told while the page stays', async () => {
    await page.eval('demo.infos.length = 0');
    await click(410, 70);
    await page.until('demo.stream.info.blocked?.reason === "private"');
    assert.equal(await strip(), 'That address leads to a private network. Close');
    assert.equal((await info()).url, WORKSHOP);
    assert.ok(await page.eval('demo.infos.some((i) => i.link === "http://home.example.net/")')); // what the pointer is over
    await click(410, 30);
    await page.until('demo.infos.some((i) => i.opened)');
    await sleep(250);
    assert.deepEqual((await page.eval('demo.infos.filter((i) => i.opened).map((i) => i.opened)')).map(bare), ['http://b.example.net/other']);
    assert.equal((await info()).url, WORKSHOP);
    await go('http://b.example.net/other', 'Other');
    const { canGoBack, blocked } = await info();
    assert.deepEqual([canGoBack, blocked, await strip()], [true, null, '']);
    await page.eval('demo.stream.back()');
    await page.until('demo.stream.info.title === "Workshop"');
    // Sites that turn us away: said in words, with a way out. At a robot check we do not even go in.
    await page.eval('demo.stream.navigate("http://a.example.net/check")');
    await page.until('demo.stream.info.blocked?.reason === "robot_check"');
    assert.equal(await strip(), 'a.example.net stops automated browsers with a robot check. Open it in your own browser. Open it there');
    assert.equal((await info()).url, WORKSHOP);
    await go('http://a.example.net/denied', 'Access Denied');
    await page.until('demo.stream.info.blocked?.reason === "refused"');
    assert.match(await strip(), /does not let the private browser in.* Open it there$/);
    await go(WORKSHOP, 'Workshop');
    assert.equal(await strip(), '');
  });

  test('says where the link under the pointer leads, and never lies on it', async () => {
    await go('http://a.example.net/links', 'Links');
    const over = async (x, y, link) => { await moveTo(x, y); await page.until(`demo.stream.info.link.includes(${JSON.stringify(link)})`); return named(); };
    assert.deepEqual(await over(60, 30, 'b.example.net/other'), ['b.example.net/other?a=1#there', 'left']);
    assert.deepEqual(await over(60, 80, 'trap'), ['c.example.net/trap', 'left'], 'what stands in front of an @ is no host');
    const foot = await page.eval('demo.stream.element.clientHeight - 15');
    assert.deepEqual(await over(60, foot, 'down'), ['b.example.net/down', 'right']);
    await moveTo(500, 300);
    await page.until('!demo.stream.info.link');
    assert.deepEqual(await named(), []);
    await over(60, 30, 'b.example.net/other');
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
    await sleep(60);
    assert.deepEqual(await named(), [], 'the pointer has left the page');
    await go(WORKSHOP, 'Workshop');
  });

  test('a page rests out of sight as it is, has a picture of itself, and comes back even when it had to make room meanwhile', async () => {
    await go(WORKSHOP, 'Workshop');
    await click(100, 95);
    await type('kept');
    await heard(/^field=kept$/);
    assert.equal(await page.eval('demo.stream.keeps'), true);
    const picture = () => page.eval(`demo.stream.picture().then((image) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }), g = canvas.getContext('2d');
      g.drawImage(image, 0, 0);
      return [image.width, image.height, ...g.getImageData(60, 45, 1, 1).data]; // on the grey button
    })`);
    const [width, height, ...grey] = await picture();
    assert.deepEqual([width, height], [1920, 1200]);
    assert.ok(grey.slice(0, 3).every((v) => Math.abs(v - 0xdd) < 6), `the button is grey: ${grey}`);
    await page.eval('demo.stream.setActive(false), demo.stream.rest(true)');
    assert.equal(await page.eval('demo.stream.element.offsetWidth'), 0, 'out of sight');
    await page.eval('demo.stream.rest(false), demo.stream.setActive(true)');
    assert.equal(await page.eval('demo.stream.element.offsetWidth'), 1280);
    await type(' on');
    await heard(/^field=kept on$/); // the cursor still stands where it was
    // Three others are opened meanwhile. The private browser puts the resting one away, and its visitor finds it again at its address.
    await go('http://a.example.net/tall', 'Tall');
    await page.eval('demo.stream.setActive(false), demo.stream.rest(true)');
    await page.eval(`window.others = [1, 2, 3].map(() => demo.createStream({ url: 'http://a.example.net/other', width: 400, height: 300 })), Promise.all(others.map((o) => o.ready)).then(() => 1)`);
    await page.until('demo.stream.info.state === "failed"');
    await page.eval('others.forEach((o) => o.close())');
    await page.eval('demo.stream.rest(false), demo.stream.setActive(true)');
    await page.until('demo.stream.info.state === "ready" && demo.stream.info.title === "Tall" && !demo.stream.info.loading');
    assert.equal(bare((await info()).url), 'http://a.example.net/tall');
    assert.equal(await strip(), '');
    await go(WORKSHOP, 'Workshop');
  });

  test('what the site says is told apart from what the private browser says', async () => {
    const says = (words) => page.until(`demo.stream.element.querySelector("[role=status]").innerText.includes(${JSON.stringify(words)})`);
    await go('http://a.example.net/fields', 'Fields');
    await click(60, 135);
    await says('Files from');
    assert.equal(await strip(), 'Files from this computer cannot be sent from here. Close');
    await click(60, 185);
    await says('Good evening');
    assert.equal(await strip(), 'a.example.net says: Good evening Close');
    await clickWord('Close');
    assert.equal(await strip(), '');
    await go(WORKSHOP, 'Workshop');
  });

  test('a new size reaches the page', async () => {
    const from = net.said.length;
    await page.eval('demo.stream.resize(900, 640); demo.stream.resize(1000, 700)');
    assert.equal(await heard(/^size /, from), 'size 1000x700 on 1000x700'); // the size in between was never laid out
    await page.until('demo.stream.element.querySelector("canvas").width === 1500');
    await page.eval('demo.stream.resize(1280, 800)');
    await heard(/^size 1280x800 on 1280x800$/, from);
  });

  test('Esc leads outside, and there no key and no movement reaches the page', async () => {
    await page.eval('sent.length = 0');
    await press('Escape', 'Escape', 27);
    await page.until('document.querySelector("[name=inside]").textContent === "Step inside"');
    await type('wasd');
    await click(100, 95);
    await sleep(100);
    assert.deepEqual(await page.eval('sent.filter((m) => m.type !== "drawn")'), [{ type: 'active', on: false }]);
    assert.equal(await page.eval('document.activeElement.tagName'), 'BODY');
    await page.eval('demo.step(true)');
    assert.equal(await page.eval('document.activeElement.tagName'), 'TEXTAREA');
  });

  test('in a hidden tab the private browser rests as well', async () => {
    await go('http://a.example.net/moving', 'Moving');
    const moves = async () => { const n = await page.eval('sent.length'); await page.until(`sent.slice(${n}).filter((m) => m.type === 'drawn').length > 4`); };
    const count = (ms) => page.eval(`new Promise((ok) => { let n = 0; const line = lines.at(-1), hear = (e) => { n += typeof e.data !== 'string'; }; line.addEventListener('message', hear); setTimeout(() => { line.removeEventListener('message', hear); ok(n); }, ${ms}); })`);
    await moves();
    await page.eval('Object.defineProperty(document, "hidden", { value: true, configurable: true })');
    await until('the last pictures on their way', async () => (await count(300)) === 0);
    assert.equal(await count(500), 0);
    await page.eval('delete document.hidden; document.dispatchEvent(new Event("visibilitychange"))');
    await moves();
  });

  test('a page that hangs says so, and can be loaded again or left', async () => {
    const lines = () => page.eval('lines.length'), hears = (what) => page.eval(`lines.at(-1).dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(JSON.stringify(what))} }))`);
    await go('http://a.example.net/hangs#for-ever', 'Hangs');
    const before = await lines();
    await click(300, 200);
    await page.until('demo.stream.element.querySelector("[role=status]").innerText.includes("does not answer")');
    assert.equal(await strip(), 'This page does not answer. Load it again');
    await clickWord('Load it again');
    await page.until('demo.stream.info.state === "ready" && !demo.stream.info.loading && demo.stream.info.title === "Hangs"');
    assert.deepEqual([bare((await info()).url), await strip(), await lines()], ['http://a.example.net/hangs#for-ever', '', before + 1]);
    // From here on the words come from us, because the real ones take their time.
    await hears({ type: 'stuck', on: true });
    assert.equal(await strip(), 'This page does not answer. Load it again');
    await hears({ type: 'stuck', on: false });
    assert.equal(await strip(), '', 'it has come round');
    await hears({ type: 'stuck', on: true });
    await go(WORKSHOP, 'Workshop');
    await page.until('demo.stream.info.state === "ready"'); // the first picture may come a moment after the words
    assert.deepEqual([await strip(), await lines()], ['', before + 2], 'another address does not wait for a page that hangs');
    await go('http://a.example.net/moving', 'Moving');
    assert.equal(await lines(), before + 2);
  });

  test('when the private browser dies the page comes back by itself once, then the visitor is asked', async () => {
    const lines = await page.eval('lines.length');
    /** The city's server runs in this very process, so its private Chrome carries our number. */
    async function kill() {
      const pid = await until('the private Chrome', () => chromeOf(process.pid));
      process.kill(pid, 'SIGKILL');
      await until('it to be gone', () => !alive(pid));
    }
    await kill();
    await page.until('demo.stream.info.state === "loading"');
    assert.equal(await strip(), 'The connection was lost. Connecting again …');
    await page.until('demo.stream.info.state === "ready"');
    assert.equal(await page.eval('lines.length'), lines + 1);
    assert.equal((await info()).url, 'http://a.example.net/moving'); // where the visitor was, not where they began
    assert.equal(await strip(), '');
    await kill();
    await page.until('demo.stream.info.state === "failed"');
    assert.equal(await strip(), 'The private browser stopped. Try again');
    await clickWord('Try again');
    await page.until('demo.stream.info.state === "ready"');
    assert.equal(await strip(), '');
  });

  test('a page that cannot be opened says why; closing leaves nothing behind', async () => {
    const failure = await page.eval(`(async () => { await demo.open('http://home.example.net/'); return demo.stream.ready.then(() => 'ready', (e) => [e.name, e.code, e.message]); })()`);
    assert.deepEqual(failure, ['StreamError', 'private', 'That address leads to a private network.']);
    assert.match(await strip(), /^That address leads to a private network\. Try again$/);
    await page.eval('(async () => { await demo.open("http://a.example.net/check"); await demo.stream.ready.catch(() => {}); })()');
    assert.match(await strip(), /with a robot check\. Open it in your own browser\. Open it there$/); // trying again would not help
    const early = await page.eval(`(async () => { await new Promise((ok) => { demo.open(${JSON.stringify(WORKSHOP)}); setTimeout(ok, 20); }); const { ready } = demo.stream; demo.stream.close(); return ready.then(() => 'ready', (e) => e.code); })()`);
    assert.equal(early, 'closed');
    await page.until('lines.every((line) => line.readyState >= 2)');
    assert.deepEqual(page.errors().map((e) => e.text).filter((text) => !/40[348]|422/.test(text)), []);
  });
});
