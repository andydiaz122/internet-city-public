// Somebody who tries the interface: opens the demo page in a real Chrome and has real keys, a real mouse and a finger.
import { launch } from '../../tools/browser.mjs';
import { serveDemo } from '../../src/ui/demo/serve.mjs';

const KEYS = {
  '/': ['Slash', 191], '?': ['Slash', 191], '.': ['Period', 190], '-': ['Minus', 189], ' ': ['Space', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Tab: ['Tab', 9], Backspace: ['Backspace', 8],
  ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40], Home: ['Home', 36], End: ['End', 35],
};
// What the tests need to know about the page, from its side.
const EYES = `window.eyes = {
  /** True as soon as the demo stands: its script runs before this event. */
  ready: new Promise((ok) => document.addEventListener('DOMContentLoaded', () => ok(Boolean(window.demo?.ready)))),
  /** What the pretend page has told: 'there', 'mouse', 'click', each with the ?word of its address. */
  told: [],
  seen: (n) => Boolean(n) && n.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && n.getClientRects().length > 0,
  all: (css) => [...document.querySelectorAll(css)].filter(eyes.seen),
  words: (n) => (n.getAttribute('aria-label') && !n.innerText?.trim() ? n.getAttribute('aria-label') : n.innerText ?? n.textContent).replace(/\\s+/g, ' ').trim(),
  /** By the words on it, or by a selector. */
  find: (what) => (/^[.#[]/.test(what) ? eyes.all(what)[0] : eyes.all('.ui button, .ui .row > .link').find((b) => eyes.words(b) === what)),
  box: (n) => { const { left, top, right, bottom, width, height } = n.getBoundingClientRect(); return { left, top, right, bottom, width, height }; },
  spot(what) {
    const n = typeof what === 'string' ? eyes.find(what) : what;
    if (!n) return null;
    n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const b = eyes.box(n), x = (Math.max(0, b.left) + Math.min(innerWidth, b.right)) / 2, y = (Math.max(0, b.top) + Math.min(innerHeight, b.bottom)) / 2, top = document.elementFromPoint(x, y);
    return { x, y, free: n === top || n.contains(top), covering: top ? top.tagName + '.' + (top.getAttribute('class') || top.id) : 'nothing' };
  },
};
addEventListener('message', (e) => eyes.told.push(e.data));`;

// These tests read the accessibility tree from Chrome itself. What Chrome tells the assistive programs of this computer is switched off: that way has a fault that ended the whole browser now and then (macOS 27.2).
const ARGS = ['--disable-renderer-accessibility'];

// Now and then Chrome never answers. Then a test has to fail, not to wait for ever.
const LONGEST = 20000;
function answered(promise, what, limit = LONGEST) {
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`Chrome did not answer within ${limit / 1000} s: ${what}`)), limit); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// However this ends, no browser stays behind, and no folder of one.
const living = new Set();
let ending = false;
async function endEarly(code, why) {
  if (ending) return;
  ending = true;
  if (why) console.error(why);
  await Promise.all([...living].map((browser) => browser.close()));
  process.exit(code);
}
for (const [signal, code] of [['SIGTERM', 143], ['SIGINT', 130]]) process.once(signal, () => endEarly(code));
process.on('exit', () => { for (const browser of living) try { process.kill(browser.pid); } catch { /* it has gone already */ } });

export async function createVisitor({ w = 1440, h = 900 } = {}) {
  const both = await Promise.allSettled([serveDemo(), launch({ gpu: false, width: w, height: h, args: ARGS })]), [server, browser] = both.map((one) => one.value), broken = both.find((one) => one.reason);
  if (broken) { server?.close(); await browser?.close(); throw broken.reason; }
  living.add(browser);
  // A browser that has died never answers, and nobody would ever stop waiting for it: better to end here, in words.
  const pulse = setInterval(() => {
    try { process.kill(browser.pid, 0); } catch { clearInterval(pulse); endEarly(1, 'The Chrome of these tests has died, so the rest of them cannot run.'); }
  }, 1000).unref();
  const tab = await browser.open('about:blank', { w, h }), page = {
    ...tab,
    send: (method, params) => answered(tab.send(method, params), method),
    eval: (js) => answered(tab.eval(js), js.slice(0, 160)),
    until: (js, ms) => answered(tab.until(js, ms), js, ms + LONGEST),
  };
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: EYES });
  const wishes = (motion, contrast) => page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion ? 'no-preference' : 'reduce' }, { name: 'forced-colors', value: contrast ? 'active' : 'none' }, { name: 'prefers-color-scheme', value: contrast ? 'dark' : 'light' }] });
  const motion = (on) => wishes(on, false);
  await motion(false); // a slip counts as laid down when it lies there, not when it has finished appearing
  let fingers = false, opened = 0;

  const v = {
    page, eval: page.eval, server, motion,
    /** The high contrast of Windows: white on black, and every colour replaced that does not insist. */
    contrast: (on) => wishes(false, on),
    async size(width, height, { touch = false } = {}) {
      fingers = touch;
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
    },
    /** Opens the demo in one of its states. */
    async at(state, query = 'bare&plain') {
      const mark = `visit=${++opened}`; // another address each time, or the browser would only jump to the new #word
      await page.send('Page.navigate', { url: `${server.url}/index.html?${query}&${mark}#${state}` });
      await page.until(`location.search.endsWith('&${mark}') && window.eyes?.ready`, 10000);
      await v.did();
    },
    /**
     * Until the pretend page can be reached. While it is still on its way Chrome sometimes never answers a mouse that points at it,
     * and when it is there Chrome needs a moment more to know that a click is meant for it. Such a click would be lost.
     */
    async reach(which = '') {
      await page.until(`eyes.told.includes('there${which}')`, 10000);
      for (let i = 0; i < 300; i++) {
        const b = await page.eval("eyes.box(document.getElementById('page'))");
        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: (b.left + b.right) / 2 + (i % 2), y: (b.top + b.bottom) / 2 });
        if (await page.eval(`eyes.told.includes('mouse${which}')`)) return;
        await v.wait(20);
      }
      throw new Error('The mouse does not reach the pretend page.');
    },
    /** The next state on the page that is open already, which is ten times faster than opening it again. */
    async turn(state) { await page.eval(`demo.ui.close(); demo.ui.inside(null); demo.go(${JSON.stringify(state)})`); await v.did(); },
    /** Looks at many states with one question. @returns {Promise<Array<[state, answer]>>} */
    through: (states, js) => page.eval(`${JSON.stringify(states)}.map((state) => { demo.ui.close(); demo.ui.inside(null); demo.go(state); return [state, ${js}]; })`),
    async press(key, { shift = false, meta = false, ctrl = false, alt = false, code, repeat = false } = {}) {
      const [itsCode, keyCode] = KEYS[key] || (/^\d$/.test(key) ? [`Digit${key}`, key.charCodeAt(0)] : /^[a-z]$/i.test(key) ? [`Key${key.toUpperCase()}`, key.toUpperCase().charCodeAt(0)] : ['', 0]);
      const modifiers = (alt ? 1 : 0) | (ctrl ? 2 : 0) | (meta ? 4 : 0) | (shift ? 8 : 0), text = modifiers & 7 ? undefined : key === 'Enter' ? '\r' : key.length === 1 ? key : undefined;
      const event = { key, code: code || itsCode, windowsVirtualKeyCode: keyCode, modifiers };
      await page.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, autoRepeat: repeat, ...event });
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
    },
    async type(text) { for (const letter of text) await v.press(letter); },
    /** All at once, as from the clipboard; the clipboard itself belongs to whoever sits at this computer. */
    paste: (text) => page.type(text),
    async wipe() { await page.eval('document.activeElement.select()'); await v.press('Backspace'); },
    /** Clicks or taps what carries these words, and only if nothing lies on top of it. */
    async click(what, { shift = false } = {}) {
      const spot = await page.eval(`eyes.spot(${JSON.stringify(what)})`);
      if (!spot) throw new Error(`Nobody can see "${what}" here.`);
      if (!spot.free) throw new Error(`"${what}" cannot be reached: ${spot.covering} lies on top of it.`);
      await v.clickAt(spot.x, spot.y, { shift });
    },
    async clickAt(x, y, { shift = false } = {}) {
      if (fingers) {
        await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.eval('new Promise((ok) => setTimeout(ok, 30))'); // the browser turns a tap into a click a little later
        return;
      }
      const at = { x, y, modifiers: shift ? 8 : 0 };
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, ...at });
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...at });
    },
    wheel: (x, y, deltaY) => page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY }),
    /** What the interface asked the world for since the last time somebody looked. */
    did: () => page.eval('demo.calls.splice(0)'),
    walked: () => page.eval('demo.walked.splice(0)'),
    panel: () => page.eval('demo.ui.panel'),
    typing: () => page.eval('demo.ui.typing'),
    words: (css) => page.eval(`eyes.all(${JSON.stringify(css)}).map(eyes.words)`),
    seen: (what) => page.eval(`eyes.seen(eyes.find(${JSON.stringify(what)}))`),
    /** Where the keyboard is: the id, the words or the kind of the focused element. */
    focus: () => page.eval("(() => { const a = document.activeElement; return a === document.body ? 'nowhere' : a.id || eyes.words(a) || a.tagName; })()"),
    focusIn: (css) => page.eval(`Boolean(document.activeElement.closest(${JSON.stringify(css)}))`),
    wait: (ms) => page.eval(`new Promise((ok) => setTimeout(ok, ${ms}))`),
    until: (js, ms = 4000) => page.until(js, ms),
    async close() { clearInterval(pulse); await browser.close(); living.delete(browser); server.close(); },
  };
  return v;
}
