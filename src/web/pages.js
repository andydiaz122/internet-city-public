// Every window onto the web. From afar it shows a still picture of the page, close by the page itself runs in it,
// and when you step inside it is yours to use.
//
// The live page is a DOM element behind the canvas (see engine/cutout.js). There are three places for live pages: the
// big screen, the nearest shop and the nearest post, so at most one heavy site runs at a time.
import { LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Texture, Vector3 } from 'three/webgpu';
import * as api from './api.js';
import { createFrame } from './frame.js';
import { KINDS, createPaper, showOn } from './litPage.js';
import { createStream } from './stream.js';
import { layYear, printYear, yearSheet } from './yearBelow.js';

export { pageLight } from './litPage.js';

const SLOT = { screen: 0, shop: 1, post: 2 };
const NEAR = { screen: 70, shop: 9, post: 6 }; // metres: closer than this the real page starts
const STILL = { screen: 400, shop: 90, post: 70 };
const KEEP = 1.5; // a page keeps running until you are this many times further away
const FORGET = 1.25; // and its picture is given back when you are this many times further away than it is seen from: each takes 3 MB on the graphics chip
const LEFT_OPEN = 5; // so many pages stay open after their visitor has left; then the oldest is closed
const EARSHOT = 14; // metres: a page that cannot be silenced only stays open while you are this near
const HARD = 24; // ms per picture: the walk stutters
const AGAIN = [20, 60, 180, 600]; // seconds until a picture that did not come is asked for once more, and so on with the last
const PASSING = new Set(['timeout', 'busy', 'closing', 'closed', 'gone', 'slow', 'no_page', 'not_yet', 'unavailable', 'broken', 'offline', 'unknown_host']); // reasons that may be over by then
const PAGE_WIDTH = { screen: 560, shop: 1280, post: 560 };

const SETTLES = 10; // seconds during which a 3D world that has come still says "loading": as long as nobody steps inside, its picture is the better sight
const APPEARS = 0.6, ARRIVES = 0.45, CLEARS = 0.35; // seconds: a picture fades in, the page itself takes its place, the glass gets out of the way

const eye = new Vector3(), out = new Vector3(), centre = new Vector3();

const towards = (from, to, step) => from + Math.sign(to - from) * Math.min(Math.abs(to - from), step);

/** @param {{engine:object, scene:Object3D, open?:(content:object)=>object}} o  open: what makes a running page */
export function createPages({ engine, scene, open = (content) => (content.via === 'stream' ? createStream : createFrame)(content) }) {
  const panes = new Set(), live = [null, null, null], asked = new Set(), drawing = new Set();
  const left = []; // { pane, content, view }, the oldest first: pages somebody has used, out of sight and silent like tabs in the background
  let used = null, grown = 0, growTo = 0, since = 0, slowFor = 0;

  /** A place where a page can appear.
   *  @param {{kind:'shop'|'post'|'screen', matrix:Matrix4, width:number, height:number, near?:number, far?:number, pageWidth?:number}} at the pane, +z toward the reader;
   *    near, far: metres from which the page itself and its picture are there, if not as usual for this kind; pageWidth: how many pixels wide its pages are
   *  @returns the pane; as long as its `hidden` is true its picture is fetched and its page may start, but nothing is shown: its house does not stand yet */
  function addPane(at) {
    const pane = { ...at, content: null, usual: null, still: 'none', picture: null, failures: 0, askAgain: Infinity, mesh: null, distance: Infinity, facing: false, tooHeavy: false, hidden: false };
    panes.add(pane);
    return pane;
  }

  /** A mere description of a pane would take its content without a word and fail only when somebody steps inside. */
  function known(pane) {
    if (!pane?.still) throw new Error('Nobody has added this pane yet: pages.addPane({ kind, matrix, width, height }) returns one that can show a page.');
  }

  /** What usually hangs in the pane. `url` a page; `element()` our own paper instead of a page; `picture()` its picture from
   *  afar; `address` and `year` when the page is known under another address or from another time; `waits` a page that starts
   *  only when somebody steps inside; `heavy` a 3D world of its own; `referrer` the referrer policy of its frame, for the few that must know where they are;
   *  `version()` for our own papers: another number means that they have changed, and that their picture from afar has to be made again;
   *  `entered()` is called when somebody has stepped inside;
   *  `yearBelow` a year to print where the page leaves its sheet blank; `widest` how many pixels wide the page can use at most. */
  function setContent(pane, content) {
    known(pane);
    if (pane.usual) hang(pane, null);
    put(pane, content);
    for (const page of left.filter((p) => p.pane === pane)) { left.splice(left.indexOf(page), 1); page.view.close(); }
  }

  /** Something else in the same pane for a while; null brings back what usually hangs there. */
  function hang(pane, content) {
    known(pane);
    const usual = pane.usual ? pane.usual.content : pane.content;
    if ((content || usual) === pane.content) return;
    if (!pane.usual) { // its picture is kept, so that the window is not empty when it comes back
      pane.usual = { content: usual, still: pane.still, picture: hangUp(pane, null) };
    }
    if (content && content !== usual) { put(pane, content); return; }
    put(pane, null);
    const { still, picture } = pane.usual;
    Object.assign(pane, { content: usual, still: still === 'asked' ? 'none' : still, usual: null });
    hangUp(pane, picture);
    if (picture) pane.mesh.material.userData.fade = 1;
  }

  function put(pane, content) {
    closeLive(pane);
    takeDown(pane);
    Object.assign(pane, { still: 'none', failures: 0, askAgain: Infinity });
    pane.tooHeavy = false;
    pane.content = content && { via: 'live', title: '', pageWidth: pane.pageWidth ?? PAGE_WIDTH[pane.kind], ...content };
    // The sheet is there from the first moment, long before its picture, so that its shader is made together with all the others.
    if (content && !pane.mesh) scene.add(pane.mesh = createPaper(pane, engine.pipeline?.eye.now.texture));
  }
  /** Another picture on the sheet, or none. @returns the one that hung there */
  function hangUp(pane, picture) {
    const was = pane.picture;
    pane.picture = picture;
    if (pane.mesh) showOn(pane.mesh, picture);
    return was;
  }
  const takeDown = (pane) => hangUp(pane, null)?.dispose();

  const pageHeight = (pane, width) => Math.round((width * pane.height) / pane.width);
  const yearOn = (pane, { yearBelow: year, contentHeight, pageWidth: width }, used = contentHeight) => (year ? layYear({ width, height: pageHeight(pane, width), used, year }) : null);

  /** @param {Set} row  pictures under way: those from the server (`asked`) are slow, those we draw ourselves (`drawing`) never wait for them */
  async function takeStill(pane, row) {
    const { content } = pane;
    pane.still = 'asked';
    pane.shows = content.version?.();
    row.add(pane);
    try {
      let image;
      if (content.picture) image = await content.picture(content.pageWidth, pageHeight(pane, content.pageWidth));
      else {
        const shot = await api.shot(content.url, { width: content.pageWidth, height: pageHeight(pane, content.pageWidth) });
        image = shot.bitmap;
        content.contentHeight = shot.contentHeight;
      }
      if (pane.content !== content) return;
      showStill(pane, image, yearOn(pane, content));
      pane.still = 'ready';
      signYear(live[SLOT[pane.kind]]); // the page may have been faster than its picture, which tells how much of the sheet it takes
    } catch (error) {
      if (pane.content !== content) return;
      const wait = PASSING.has(error.code) ? AGAIN[Math.min(pane.failures++, AGAIN.length - 1)] : undefined;
      Object.assign(pane, { still: 'failed', askAgain: wait ? performance.now() + wait * 1000 : Infinity });
      content.stillError = error.message;
    } finally { row.delete(pane); }
  }

  function showStill(pane, picture, year) {
    const image = year ? printYear(picture, year) : picture;
    const map = new Texture(image);
    map.colorSpace = SRGBColorSpace;
    map.minFilter = LinearMipmapLinearFilter; map.magFilter = LinearFilter;
    map.anisotropy = 16;
    map.flipY = !(image instanceof ImageBitmap && image.flippedForGpu);
    map.needsUpdate = true;
    map.userData.press = 'page'; // letters keep all their pixels
    const { fade } = pane.mesh.material.userData; // where a picture hangs already, the new one takes its place at once
    takeDown(pane);
    hangUp(pane, map);
    pane.mesh.material.userData.fade = fade;
  }

  /** The page as somebody left it in this window: the one that always hangs there, or the one at this address. */
  function leftOpen(pane) {
    const { content } = pane, same = (p) => p.content === content || (pane.usual && p.content.via === content.via && [p.content.url, p.view.info.url].includes(content.url));
    const at = left.findIndex((p) => p.pane === pane && same(p));
    return at < 0 ? null : left.splice(at, 1)[0].view;
  }

  function openLive(pane) {
    const slot = SLOT[pane.kind], cutout = engine.cutouts[slot], { content } = pane;
    if (live[slot]) endLive(slot);
    const run = { pane, slot, cutout, content, ready: false, failed: null, opacity: 0, clear: 0, closing: false, started: performance.now(), close() {}, setActive() {} };
    live[slot] = run;
    cutout.glass = KINDS[pane.kind].glass;
    const width = content.pageWidth, height = pageHeight(pane, width);
    cutout.place({ matrix: pane.matrix, width: pane.width, height: pane.height, pageWidth: width });
    run.ready = new Promise((ok) => { run.settle = (error) => { run.failed = error || null; run.isReady = !error; run.arrived = performance.now(); ok(run); }; });
    try {
      if (content.element) {
        const element = content.element();
        element.classList.add('paper');
        cutout.element.append(element);
        run.page = element;
        run.close = () => element.remove();
        run.loaded = true;
        run.settle();
      } else {
        const again = leftOpen(pane), view = again || open({ ...content, width, height });
        if (again) view.rest(false); else cutout.element.append(view.element);
        run.view = view;
        run.page = view.element;
        signYear(run);
        run.again = Boolean(again);
        run.setActive = (on) => view.setActive(on);
        run.loaded = view.info?.state === 'ready';
        const stop = view.onInfo((info) => { run.info = info; if (info.state === 'ready') run.loaded = true; if (info.tall) { run.tall = info.tall; signYear(run); } onChange(run); });
        run.close = () => {
          stop();
          run.year?.remove();
          const stays = run.visited && run.isReady && view.rest && view.info.state !== 'failed' && (view.keeps || (content.heavy && pane.distance < EARSHOT));
          if (!stays) { view.close(); view.element.remove(); return; }
          view.rest(true);
          left.push({ pane, content, view });
          if (left.length > LEFT_OPEN) left.shift().view.close();
        };
        view.ready.then(() => run.settle(), (e) => run.settle(e)).then(() => { run.info ||= view.info; onChange(run); });
      }
      run.page.inert = true; // only looked at so far: neither Tab nor a screen reader finds the way into it
    } catch (error) { run.settle(error); }
    return run;
  }

  /** A page may take the keyboard although nobody is in it: Chrome lets it for a few seconds after its last click (see ALLOW in
   *  frame.js). Then it goes back to being a picture until somebody steps inside. */
  function noThieves() {
    const at = globalThis.document?.activeElement;
    for (const run of live) if (at && run?.page && run !== used?.run && run.page.contains?.(at)) calmDown(run);
  }
  globalThis.window?.addEventListener?.('blur', () => setTimeout(noThieves)); // the keyboard has left for a page, and is there a moment later
  globalThis.window?.addEventListener?.('online', () => { for (const pane of panes) if (pane.askAgain < Infinity) pane.askAgain = 0; }); // the computer has found its network again

  /** The year stands below the running page only while it is known how much of the sheet the post takes. Its picture tells that for the width of the
   *  picture; at another width the lines break elsewhere, and X's frame says how tall the post has become. */
  function signYear(run) {
    if (!run?.view) return;
    const { content, cutout, tall } = run, takes = (cutout.pageWidth === content.pageWidth && content.contentHeight) || (tall * content.pageWidth) / cutout.pageWidth;
    const year = takes > 0 ? yearOn(run.pane, content, takes) : null;
    run.year?.remove();
    run.year = year && yearSheet(year);
    if (!year) return;
    run.year.style.opacity = yearShows(run);
    cutout.element.append(run.year);
  }
  const yearShows = (run) => (used?.run === run ? Math.max(0, 1 - grown * 4) : 1); // a window has another shape than a sheet
  function newWidth(run) { run.tall = 0; signYear(run); }

  function endLive(slot) {
    const run = live[slot];
    if (!run) return;
    if (!run.isReady && !run.failed) run.settle(new Error('This page was closed before it arrived.')); // nobody goes on waiting for it
    run.close();
    Object.assign(run.cutout, { opacity: 0, through: 0, clear: 0 });
    live[slot] = null;
  }
  const closeLive = (pane) => live.forEach((run, slot) => { if (run && run.pane === pane) endLive(slot); });

  /** Closes what was left open and loads again what runs, for a visitor who wants to be a stranger everywhere. */
  function startOver() {
    for (const { view } of left.splice(0)) view.close();
    for (const run of live) run?.view?.reload();
  }

  let onChange = () => {};

  /** Several times a second: which pictures to fetch and which pages to run. */
  function decide() {
    noThieves();
    eye.copy(engine.camera.position);
    const waiting = [];
    const best = [null, null, null];
    for (const pane of panes) {
      centre.setFromMatrixPosition(pane.matrix);
      out.setFromMatrixColumn(pane.matrix, 2);
      const to = eye.clone().sub(centre);
      pane.distance = to.length();
      pane.facing = out.dot(to) > 0.05 * pane.distance;
      if (!pane.content) continue;
      const guestInUse = pane.usual && used?.pane === pane; // you are looking at the page itself, nobody needs its picture
      if (pane.still === 'ready' && used?.pane !== pane && pane.content.version && pane.content.version() !== pane.shows) pane.still = 'none';
      const seenFrom = pane.far ?? STILL[pane.kind];
      if (pane.still === 'ready' && !pane.usual && pane.distance > seenFrom * FORGET) { takeDown(pane); pane.still = 'none'; }
      if ((pane.still === 'none' || (pane.still === 'failed' && performance.now() > pane.askAgain)) && pane.distance < seenFrom && !guestInUse) waiting.push(pane);
      const slot = SLOT[pane.kind], run = live[slot];
      const reach = (pane.near ?? NEAR[pane.kind]) * (run && run.pane === pane ? KEEP : 1);
      if (pane.content.via === 'stream' || pane.content.via === 'outside' || pane.content.waits || pane.tooHeavy || !pane.facing || pane.distance > reach) continue;
      const score = pane.distance * (run && run.pane === pane ? 0.75 : 1);
      if (!best[slot] || score < best[slot].score) best[slot] = { pane, score };
    }
    for (const page of left.filter((p) => !p.view.keeps && p.pane.distance > EARSHOT)) { left.splice(left.indexOf(page), 1); page.view.close(); page.pane.tooHeavy = false; }
    waiting.sort((a, b) => a.distance - b.distance);
    const busy = used?.run.content.via === 'stream'; // one private browser does both: whoever uses a page there comes before pictures for other windows
    for (const pane of waiting) { const row = pane.content.picture ? drawing : asked; if (row.size < (row === asked && busy ? 0 : 3)) takeStill(pane, row); }
    best.forEach((b, slot) => {
      const run = live[slot];
      if (used && (run && run.pane === used.pane)) return;
      if (run && (!b || b.pane !== run.pane)) { if (!run.closing) lastLook(run); run.closing = true; }
      else if (run) run.closing = false;
      // While somebody uses a page no other one starts beside it.
      if (!run && b && !used) openLive(b.pane);
    });
  }

  /** What the window shows when the page has gone: the page as it was last seen, if it can be asked for its picture. */
  async function lastLook({ pane, content, view, isReady }) {
    const image = isReady && view?.picture ? await view.picture().catch(() => null) : null;
    if (!image || pane.content !== content) return;
    showStill(pane, image, yearOn(pane, content));
    pane.still = 'ready';
  }

  /** A page that makes the city stutter is a world of its own. In the street it goes back to being a picture until somebody steps
   *  inside, and whoever uses it gets the whole graphics chip for it (see main.js). */
  function watchSpeed(dt) {
    const run = live[SLOT.shop], mine = used?.run === run;
    const telling = run?.isReady && (mine ? used.arrived && !run.content.heavy && run.content.via !== 'stream' : !used && performance.now() - run.started > 4000);
    slowFor = telling && engine.stats().msMean > HARD ? slowFor + dt : 0;
    if (slowFor < 2.5) return;
    slowFor = 0;
    run.content.heavy = true;
    if (!mine) calmDown(run);
  }
  function calmDown(run) {
    run.pane.tooHeavy = true;
    run.closing = true;
  }

  function update(dt) {
    since += dt;
    if (since > 0.25) { decide(); watchSpeed(since); since = 0; }
    grown += (growTo - grown) * (1 - Math.exp(-dt * 9));
    if (Math.abs(growTo - grown) < 0.002) grown = growTo;
    live.forEach((run, slot) => {
      if (!run) return;
      const mine = used?.run === run, busy = run.content.heavy && performance.now() < run.arrived + SETTLES * 1000;
      const waits = busy && !mine && !run.covers && !run.opacity && run.pane.still === 'ready';
      const want = run.isReady && !waits && !run.closing && !run.pane.hidden ? 1 : 0;
      run.opacity = towards(run.opacity, want, dt / ARRIVES);
      run.cutout.opacity = run.opacity;
      // The glass gives way to whoever steps inside, and closes behind him. Around a page that outgrows its window there is none.
      run.clear = run.covers || (mine && grown > 0) ? 1 : towards(run.clear, mine ? 1 : 0, dt / CLEARS);
      run.cutout.clear = run.clear * run.clear * (3 - 2 * run.clear);
      if (mine) fit(run);
      if (run.year) run.year.style.opacity = yearShows(run);
      if (run.closing && run.opacity === 0) endLive(slot);
    });
    for (const pane of panes) {
      if (!pane.mesh) continue;
      const { mesh, mesh: { material: { userData: seen } }, picture, hidden } = pane;
      if (picture && !hidden) seen.fade = Math.min(1, seen.fade + dt / APPEARS);
      const run = live.find((one) => one?.pane === pane);
      seen.open = run?.opacity ?? 0; // the page and its paper change places at the very same line
      seen.clear = run?.cutout.clear ?? 0;
      mesh.visible = !hidden && (seen.fade > 0 || seen.open > 0);
    }
  }

  // While you use a page its size in pixels follows the window, like in any browser, and it can grow over the whole window.
  function fit(run) {
    const { pane, cutout } = run, { camera, size } = engine;
    const distance = Math.max(0.1, out.setFromMatrixColumn(pane.matrix, 2).dot(centre.copy(camera.position).sub(eye.setFromMatrixPosition(pane.matrix))));
    const tall = 2 * distance * Math.tan((camera.fov * Math.PI) / 360), pixels = size.height / tall;
    const margin = 34 / pixels; // the address line stays free
    const width = pane.width + (tall * camera.aspect - pane.width) * grown, height = pane.height + (tall - margin - pane.height) * grown;
    const matrix = pane.matrix.clone();
    if (grown > 0) {
      const middle = camera.position.clone().addScaledVector(out, -distance);
      middle.y -= margin / 2;
      matrix.setPosition(eye.setFromMatrixPosition(pane.matrix).lerp(middle, grown));
    }
    const settled = grown === growTo && used.arrived;
    const { widest = run.content.pageWidth > 700 ? 1760 : run.content.pageWidth * 1.15 } = run.content;
    const pageWidth = settled ? Math.round(Math.min(width * pixels, widest)) : cutout.pageWidth;
    const other = pageWidth !== cutout.pageWidth;
    if (other) run.view?.resize?.(pageWidth, Math.round((pageWidth * height) / width));
    cutout.place({ matrix, width, height, pageWidth });
    if (other) newWidth(run);
  }

  /** Step inside: the page is loaded if it is not yet and gets mouse and keyboard. Resolves with the running page, whose `again` says that
   *  somebody has used it before, so that it may have gone on from where it began. */
  async function enter(pane, { filled = false } = {}) {
    if (used) leave();
    const slot = SLOT[pane.kind];
    let run = live[slot];
    if (!run || run.pane !== pane) run = openLive(pane); else run.again = Boolean(run.visited);
    run.closing = false;
    for (const other of live) if (other && other !== run) other.closing = true;
    run.visited = true;
    used = { pane, run, arrived: false };
    grown = growTo = filled ? 1 : 0;
    run.cutout.through = 1;
    await run.ready;
    return run;
  }
  /** The camera has arrived in front of the page: from now on it listens. Its keys come later, when somebody uses it: a page that has the
   *  keyboard keeps it, and then not even Escape reaches the city (see onKey in main.js). */
  function activate() {
    if (!used) return;
    used.arrived = true;
    engine.canvas.style.pointerEvents = 'none';
    used.run.cutout.element.style.pointerEvents = 'auto';
    if (used.run.page) used.run.page.inert = false;
    used.run.setActive(true);
    used.run.content.entered?.();
  }
  function leave() {
    if (!used) return;
    const { run } = used;
    engine.canvas.style.pointerEvents = 'auto';
    run.cutout.element.style.pointerEvents = 'none';
    run.setActive(false);
    if (run.page) run.page.inert = true;
    run.cutout.through = 0;
    run.cutout.place({ matrix: run.pane.matrix, width: run.pane.width, height: run.pane.height, pageWidth: run.content.pageWidth });
    run.view?.resize?.(run.content.pageWidth, pageHeight(run.pane, run.content.pageWidth));
    grown = growTo = 0;
    newWidth(run);
    lastLook(run);
    if (run.content.heavy) calmDown(run); // it sleeps until you come back, so that you walk away without a stutter
    else if (run.content.via === 'stream') run.closing = true;
    used = null;
    window.focus();
    engine.canvas.focus({ preventScroll: true });
  }

  /** For the opening: the running page covers the whole window. Returns set(k): 1 covers the window, 0 fits its pane. */
  function coverWindow(pane) {
    const run = live[SLOT[pane.kind]] || openLive(pane), { camera, size } = engine;
    const facing = new Vector3().setFromMatrixColumn(pane.matrix, 2), middle = new Vector3().setFromMatrixPosition(pane.matrix);
    const distance = facing.dot(camera.position.clone().sub(middle));
    const tall = 2 * distance * Math.tan((camera.fov * Math.PI) / 360), wide = tall * camera.aspect, pageWidth = size.width;
    const start = camera.position.clone().addScaledVector(facing, -distance);
    run.isReady = true;
    run.opacity = 1;
    return (k) => {
      const matrix = pane.matrix.clone().setPosition(middle.clone().lerp(start, k));
      run.cutout.place({ matrix, width: pane.width + (wide - pane.width) * k, height: pane.height + (tall - pane.height) * k, pageWidth });
      run.covers = k > 0;
      Object.assign(run.cutout, { opacity: 1, through: k > 0 ? 1 : 0, clear: run.covers ? 1 : run.cutout.clear });
    };
  }

  return {
    /** Gives the keyboard to the page somebody is in. False when none is there that could use it: it is still on its way, or a sheet of paper. */
    takeKeys() {
      if (!used?.arrived || !used.run.view?.takeKeys) return false;
      used.run.view.takeKeys();
      return true;
    },
    panes, addPane, setContent, hang, update, enter, activate, leave, closeLive, startOver, coverWindow,
    fill(on) { growTo = on ? 1 : 0; },
    get filled() { return growTo === 1; },
    get used() { return used; },
    /** The pages somebody has left open, like tabs. */
    get open() { return left.map(({ pane, content, view }) => ({ pane, title: view.info.title || content.title })); },
    /** true when the page somebody is using has faded in and keeps its size */
    get settled() { return Boolean(used && used.arrived && used.run.opacity === 1 && grown === growTo); },
    /** true while a whole site runs in a shop window beside the city */
    get crowded() { return Boolean(live[SLOT.shop]?.view); },
    running: (pane) => live.find((r) => r && r.pane === pane) || null,
    onChange(fn) { onChange = fn; },
  };
}
