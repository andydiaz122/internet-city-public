// Hands and eyes of the robot that walks through the city like a visitor: real keys, a real mouse, real clicks. It looks into
// `window.city` to see what happened, and uses it only to get back to the street between two steps.
import { sleep } from '../browser.mjs';

const KEYS = {
  Enter: ['Enter', 13], Escape: ['Escape', 27], Shift: ['ShiftLeft', 16], Tab: ['Tab', 9], '/': ['Slash', 191], '?': ['Slash', 191],
  ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39],
};
const keyOf = (key) => KEYS[key] || [`Key${key.toUpperCase()}`, key.toUpperCase().charCodeAt(0)];
const quote = JSON.stringify;

export function must(condition, message) { if (!condition) throw new Error(message); }

/** @param page from browser.open()  @param browser from launch()  @param {{out:string}} o where pictures go */
export function createRobot(page, browser, { out }) {
  const { eval: ev, send } = page, sessions = new Map();

  const dispatch = (type, key) => { const [code, windowsVirtualKeyCode] = keyOf(key); return send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode, text: type === 'keyDown' ? (key === 'Enter' ? '\r' : key.length === 1 ? key : undefined) : undefined }); };
  const robot = {
    page, ev, sleep,
    until: (expression, ms = 10_000) => page.until(expression, ms),

    // ---- hands ----

    async press(key) { await dispatch('keyDown', key); await dispatch('keyUp', key); },
    /** Holds keys down together: hold(['Shift', 'w'], 900) runs. */
    async hold(keys, ms) {
      for (const key of keys) await dispatch('keyDown', key);
      await sleep(ms);
      for (const key of [...keys].reverse()) await dispatch('keyUp', key);
    },
    type: (text) => send('Input.insertText', { text }),
    /** Letter by letter, as fingers do it. The city hears keys, and `type` presses none. */
    async keys(text) { for (const key of text) await robot.press(key); },
    click: (x, y, modifiers) => page.click(x, y, modifiers),
    moveTo: (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }),
    drag: (from, to) => page.drag(...from, ...to),
    async wheel(x, y, deltaY) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY }); },

    /** Clicks something the interface says. Fails when the words are not there or when something lies on top of them. */
    async say(words, within = '#interface') {
      const spot = await ev(`(() => {
        const all = [...document.querySelectorAll(${quote(`${within} button, ${within} a, ${within} [role=option], ${within} [role=radio], ${within} label`)})];
        const e = all.find((n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden' && n.textContent.trim().toLowerCase().startsWith(${quote(words.toLowerCase())}));
        if (!e) return { missing: all.filter((n) => n.getClientRects().length).map((n) => n.textContent.trim()).filter(Boolean).slice(0, 14) };
        const r = e.getClientRects()[0], x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
        return { x, y, covered: !(top && (e.contains(top) || top.contains(e))) && (top?.outerHTML || 'nothing').slice(0, 120) };
      })()`);
      must(!spot.missing, `The words "${words}" are not on the screen. There is: ${(spot.missing || []).join(' | ')}`);
      must(!spot.covered, `"${words}" cannot be clicked, this lies on top: ${spot.covered}`);
      await page.click(spot.x, spot.y);
      return spot;
    },
    /** Opens the address line, types and presses Enter, like in any browser. */
    async go(text) {
      await robot.press('/');
      await robot.until("city.ui.panel === 'address' && document.activeElement?.getAttribute('role') === 'combobox'", 3000);
      await robot.type(text);
      await robot.until(`document.activeElement?.value === ${quote(text)}`, 2000);
      await robot.press('Enter');
    },

    // ---- eyes ----

    shot: (name) => page.shot(`${out}/${name}.jpg`),
    /** Everything the interface says just now. */
    words: () => ev("document.querySelector('#interface').innerText.replace(/\\s+/g, ' ').trim()"),
    where: () => ev('city.walker.position.toArray()'),
    /** Pixels at which a point of the city is seen, or null when it is behind the camera or outside the picture. */
    seenAt: ([x, y, z]) => ev(`(() => { const p = city.walker.position.clone().set(${x}, ${y}, ${z}).project(city.engine.camera), px = [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; return p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 ? px : null; })()`),
    /** In a streamed page: moves the pointer over the picture until it lies on a link that matches, as a visitor does.
     *  across, down: [from, to] in parts of the picture, one of them a line of width zero */
    async findLink(regex, { across, down, steps = 60, ms = 12_000 }) {
      const rect = await robot.pageRect(), end = Date.now() + ms, on = ([a, b], i) => a + ((b - a) * i) / steps;
      while (Date.now() < end) for (let i = 0; i <= steps; i++) {
        const x = rect.x + rect.w * on(across, i), y = rect.y + rect.h * on(down, i);
        await robot.moveTo(x, y);
        await sleep(35);
        const link = await ev("city.travel.inside?.run?.info?.link || ''");
        if (regex.test(link)) return { link, x, y };
      }
      throw new Error(`The pointer found no link like ${regex}.`);
    },
    async clickLink(regex, where) {
      const { link, x, y } = await robot.findLink(regex, where);
      await page.click(x, y);
      return link;
    },
    /** Is the very same link still at that place? A page that was opened afresh stands at its top again. */
    async stillThere({ link, x, y }, ms = 8000) {
      const { x: left, y: top } = await robot.pageRect();
      await robot.moveTo(left + 3, top + 3);
      await robot.until("!city.travel.inside?.run?.info?.link", ms);
      await robot.moveTo(x, y);
      await robot.until(`city.travel.inside?.run?.info?.link === ${quote(link)}`, ms);
    },
    /** The rectangle in which the open page is seen. */
    pageRect: () => ev('(() => { const r = city.pages.used?.run.cutout.element.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, h: r.height }; })()'),
    /** Pixels of the nearest thing of a kind that a click would really hit. */
    async nearest(kind) {
      const spot = await ev(`(() => {
        const p = city.walker.position, all = [...city.things.all].filter((t) => t.kind === ${quote(kind)} && (!t.pane || t.pane.content));
        all.sort((a, b) => a.middle.distanceTo(p) - b.middle.distanceTo(p));
        for (const t of all) {
          const s = t.middle.clone().project(city.engine.camera), x = (s.x + 1) / 2 * innerWidth, y = (1 - s.y) / 2 * innerHeight;
          if (s.z < 1 && Math.abs(s.x) < 0.9 && Math.abs(s.y) < 0.9 && city.things.pick(x, y, innerWidth, innerHeight)?.thing === t) return [x, y];
        }
        return null;
      })()`);
      must(spot, `No ${kind} can be clicked from here`);
      return spot;
    },
    /** Steps outside whatever state the city is in, so that the next step starts on the street. */
    async outside() {
      await ev('city.ui.close(), city.travel.leave()');
      await robot.until('city.listening && !city.travel.inside', 5000);
    },
    /** Waits until the page somebody has entered is there. */
    async opened(ms = 30_000) {
      await robot.until('Boolean(city.travel.inside?.run)', ms);
      await robot.until('city.travel.inside.run.failed || (city.travel.inside.run.isReady && city.travel.inside.run.loaded && city.pages.used?.arrived && city.pages.used.run.opacity === 1)', ms);
      const failed = await ev('city.travel.inside.run.failed?.message || null');
      must(!failed, `The page did not open: ${failed}`);
    },
    /** Evaluates something inside a framed page of another site, which our own page can never look into.
     *  @param {RegExp} address a site may have sent its frame on to another name */
    async inFrame(address, expression, ms = 15_000) {
      const end = Date.now() + ms;
      let said = 'no frame has this address';
      while (Date.now() < end) {
        const { targetInfos } = await browser.send('Target.getTargets');
        const target = targetInfos.find((t) => t.type === 'iframe' && address.test(t.url));
        if (target) try {
          if (!sessions.has(target.targetId)) sessions.set(target.targetId, (await browser.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId);
          const { result, exceptionDetails } = await browser.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessions.get(target.targetId));
          if (exceptionDetails) said = exceptionDetails.exception?.description || exceptionDetails.text;
          else if (result.value) return result.value;
          else said = `it says ${quote(result.value)}`;
        } catch (error) { sessions.delete(target.targetId); said = error.message; }
        await sleep(250);
      }
      throw new Error(`Inside ${address}: ${said}`);
    },
  };
  return robot;
}
