// A page whose site does not let itself be framed. The private browser on this computer opens it (server/localBrowser), its
// picture is drawn here, and what the visitor does over the picture is sent back.
//
// To the browser: pointer {kind: move|down|up|leave, x, y, button, buttons, clicks, alt, ctrl, meta, shift}, wheel {x, y, dx, dy, ...},
//   key {kind: down|up, key, code, keyCode, location, repeat, ...}, text {text}, compose {text}, paste {text}, copy, cut {key ...},
//   back, forward, reload, go {url}, size {width, height}, active {on}, choose {id, index}, drawn
// From it: pictures as binary messages, info {address, title, loading, canGoBack, canGoForward}, cursor {cursor, link, tip},
//   blocked {address, reason, message}, opened {address}, said {text, site}, choices {id, items, selected, box}, copied {text}, stuck {on}, failed {code, message}
import { renew as renewSession, socket as openSocket } from './api.js';
import { createHands } from './stream/hands.js';
import { createChoices, createLinkSign, createStrip } from './stream/words.js';

const FIRST = 60_000; // ms until the first picture: the browser may have to start, and slow sites take their time
const AGAIN = 400; // ms before a dropped connection is renewed
const SETTLE = 120; // ms a new size has to last before the page is laid out for it
// Close codes after which another try makes sense: the line broke, or the private browser did.
const DROPPED = new Set([1005, 1006, 1011, 1012]);
/** The visitor's own browser may help with these. With the others (private addresses, foreign programs) it must not. */
export const ELSEWHERE = new Set(['outside', 'robot_check', 'refused', 'empty', 'trouble', 'file', 'unreachable', 'stuck']);
/** Here another try would bring the same answer. */
export const FIRM = new Set(['outside', 'robot_check', 'file']);
const LOST = 'The connection to the private browser was lost.';
const STUCK = 'This page does not answer.';
const SILENT = 'The city does not answer any more. Start it again, then try once more.';

/** `message` can be shown to a visitor as it is. */
export class StreamError extends Error {
  constructor(code, message) { super(message); this.name = 'StreamError'; this.code = code; }
}

const hostOf = (address) => { try { return new URL(address).hostname.replace(/^www\./, '') || address; } catch { return address; } };

/** @param {{url:string, width:number, height:number, connect?:(path:string)=>WebSocket, steady?:number}} o  width, height: the page in CSS pixels
 *  @returns {{element:HTMLElement, ready:Promise<void>, setActive(on:boolean):void, navigate(url:string):void, back():void, forward():void, reload():void,
 *    resize(width:number, height:number):void, onInfo(fn:(info:object)=>void):()=>void, info:object, keeps:boolean, speaks:boolean, rest(on:boolean):void,
 *    picture():Promise<ImageBitmap|null>, close():void}}
 *    steady: ms after which a connection counts as good, so that it may be renewed again should it drop. ready: the first picture is there; fails with a StreamError. onInfo hears { url, title, loading, canGoBack, canGoForward, state, message,
 *    blocked: {address, reason, message}|null, link, opened }, where opened is told once when a link wants a new window; the page stays.
 *    keeps, rest, picture: as in frame.js, for a page that stays open after its visitor has left */
export function createStream({ url, width, height, connect = openSocket, steady: STEADY = 5000 }) {
  const element = document.createElement('div'), canvas = document.createElement('canvas');
  element.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;overflow:hidden;background:#fff;color-scheme:light;touch-action:none;user-select:none;-webkit-user-select:none`;
  canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
  canvas.setAttribute('role', 'img');
  element.append(canvas);
  const paper = canvas.getContext('bitmaprenderer', { alpha: false });

  let socket = null, size = { width, height }, told = null, closed = false, stuck = false, mayRenew = true, turn = 0, arrived = 0, drawn = 0, owed = 0;
  let steady = null, renewing = null, resizing = null, info = { url, title: '', loading: true, canGoBack: false, canGoForward: false, state: 'loading', message: '', blocked: null, link: '' };
  const listeners = new Set();
  let isReady, isNot;
  const ready = new Promise((ok, fail) => { isReady = ok; isNot = fail; });
  ready.catch(() => {}); // whoever cares listens; nobody has to
  const late = setTimeout(() => { hangUp(); fail('timeout', `${hostOf(url)} did not answer in time.`); }, FIRST);

  const linkSign = createLinkSign(element), strip = createStrip(element);
  const send = (type, what) => { if (socket?.readyState === 1) socket.send(JSON.stringify({ type, ...what })); };
  const choices = createChoices(element, (choice) => send('choose', choice));
  const hands = createHands({ element, send, say: (text) => strip.show(text), before: (event) => choices.key(event) });
  element.append(hands.field);
  element.addEventListener('pointerleave', () => linkSign(''));
  element.addEventListener('pointerenter', () => { if (told) linkSign(info.link); });

  function tell(change, once) {
    if (change.link !== undefined) linkSign(change.link);
    info = { ...info, ...change };
    for (const fn of listeners) fn({ ...info, ...once });
  }

  // ---- pictures ----

  /** Unpacked side by side; one that was overtaken is not shown any more. */
  async function draw(picture) {
    const mine = ++arrived;
    const bitmap = await createImageBitmap(picture.slice(0, picture.size, 'image/jpeg')).catch(() => null);
    if (bitmap && mine > drawn && !closed) {
      drawn = mine;
      if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) Object.assign(canvas, { width: bitmap.width, height: bitmap.height });
      paper.transferFromImageBitmap(bitmap);
      clearTimeout(late);
      if (info.state !== 'ready') { if (!info.blocked) strip.hide(); canvas.style.opacity = ''; tell({ state: 'ready', message: '' }); }
      isReady();
    } else bitmap?.close();
    // In a hidden tab nobody sees the picture. Not saying "drawn" makes the private browser rest as well.
    if (document.hidden) owed += 1; else send('drawn');
  }
  const seenAgain = () => { if (!document.hidden) for (; owed; owed -= 1) send('drawn'); };
  document.addEventListener('visibilitychange', seenAgain);

  // ---- what the private browser says ----

  /** The words often end with "in your own browser"; then the link need not say it again. */
  const elsewhere = (address, words) => ({ label: /your own browser/.test(words) ? 'Open it there' : 'Open it in your browser', run: () => window.open(address, '_blank', 'noopener,noreferrer') });
  let lastWords = null;
  const hear = {
    info({ address, title, loading, canGoBack, canGoForward }) {
      const moved = address && address !== info.url;
      if (moved) { choices.close(); if (info.blocked) strip.hide(); }
      canvas.setAttribute('aria-label', title || address || url);
      tell({ url: address || info.url, title, loading, canGoBack, canGoForward, ...(moved && { blocked: null, link: '' }) });
    },
    cursor({ cursor, link, tip }) {
      element.style.cursor = /^[a-z-]+$/.test(cursor) && CSS.supports('cursor', cursor) ? cursor : 'default';
      element.title = tip || '';
      if (link !== info.link) tell({ link });
    },
    blocked({ address, reason, message }) {
      const open = ELSEWHERE.has(reason) && /^https?:/i.test(address) ? [elsewhere(address, message)] : [];
      strip.show(message, open, { stay: ['robot_check', 'refused'].includes(reason) });
      tell({ blocked: { address, reason, message } });
    },
    opened: ({ address }) => tell({}, { opened: address }),
    said: ({ text, site }) => strip.show(site ? `${hostOf(info.url)} says: ${text}` : text),
    choices: ({ box, ...what }) => choices.show({ ...what, box: box || { ...hands.last, width: 0, height: 0 } }), // a menu inside a frame opens where the click was
    copied: ({ text }) => hands.copied(text),
    /** The page hangs, or has come round again. */
    stuck({ on }) {
      stuck = on;
      if (on) strip.show(STUCK, [{ label: 'Load it again', run: anew }], { stay: true }); else if (strip.shown === STUCK) strip.hide();
    },
    failed(words) { lastWords = words; },
  };

  // ---- the line ----

  function dial() {
    turn++;
    stuck = false;
    clearTimeout(renewing);
    lastWords = null;
    owed = 0;
    let mine;
    try { mine = connect(`/api/stream?${new URLSearchParams({ url: info.url, w: size.width, h: size.height })}`); } catch { fail('closed', SILENT); return; }
    let opened = false;
    socket = mine;
    mine.binaryType = 'blob';
    mine.onopen = () => {
      opened = true;
      if (told !== null) send('active', { on: told });
      steady = setTimeout(() => { mayRenew = true; }, STEADY);
    };
    mine.onmessage = ({ data }) => {
      if (socket !== mine) return;
      if (typeof data !== 'string') { draw(data); return; }
      const { type, ...what } = JSON.parse(data);
      if (Object.hasOwn(hear, type)) hear[type](what);
    };
    mine.onclose = ({ code, reason }) => {
      if (socket !== mine) return;
      socket = null;
      clearTimeout(steady);
      hands.release();
      choices.close();
      if (!lastWords && DROPPED.has(code) && mayRenew) { renew(); return; }
      fail(lastWords?.code || (code === 1013 ? 'busy' : 'closed'), lastWords?.message || reason || (opened ? LOST : SILENT));
    };
  }
  /** Our own program may have been started again meanwhile, and a line that is turned away does not say why. */
  async function dialAgain() {
    const mine = ++turn;
    await renewSession().catch(() => {});
    if (mine === turn) dial();
  }
  /** Once by itself, and not again before the line has held for a while. */
  function renew() {
    mayRenew = false;
    canvas.style.opacity = '.55';
    strip.show('The connection was lost. Connecting again …', [], { stay: true });
    tell({ state: 'loading', loading: true });
    renewing = setTimeout(dialAgain, AGAIN);
  }
  function fail(code, message) {
    clearTimeout(late);
    canvas.style.opacity = '.55';
    strip.show(message, [...(ELSEWHERE.has(code) ? [elsewhere(info.url, message)] : []), ...(FIRM.has(code) ? [] : [{ label: 'Try again', run: tryAgain }])], { stay: true });
    tell({ state: 'failed', loading: false, message });
    isNot(new StreamError(code, message));
  }
  function tryAgain() {
    mayRenew = true;
    strip.show('Connecting again …', [], { stay: true });
    tell({ state: 'loading', loading: true, message: '' });
    dialAgain();
  }
  /** A page that hangs is in the way of every other one, so it goes and a new one takes its place. */
  function anew() { hangUp(); tryAgain(); }
  function hangUp() {
    const was = socket;
    socket = null;
    turn++;
    clearTimeout(steady);
    clearTimeout(renewing);
    was?.close();
  }

  dial();

  return {
    element, ready,
    keeps: true, // it makes no sound, and stands still while nobody looks at it
    speaks: true, // what goes wrong is said in the page itself
    /** On: mouse and keyboard belong to the page. Off: the page rests, and nothing is sent any more. */
    setActive(on) {
      if (closed || told === Boolean(on)) return;
      told = Boolean(on);
      if (!told) { choices.close(); linkSign(''); }
      hands.setActive(told);
      send('active', { on: told });
    },
    navigate(address) {
      if (closed) return;
      if (socket && !stuck) { send('go', { url: address }); return; }
      info = { ...info, url: address, blocked: null };
      anew();
    },
    back: () => send('back'),
    forward: () => send('forward'),
    reload: () => { if (socket && !stuck) send('reload'); else if (!closed) anew(); },
    /** The old picture is stretched until the page has been laid out for its new size. */
    resize(nextWidth, nextHeight) {
      if (closed || (nextWidth === size.width && nextHeight === size.height)) return;
      size = { width: nextWidth, height: nextHeight };
      Object.assign(element.style, { width: `${nextWidth}px`, height: `${nextHeight}px` });
      choices.close();
      clearTimeout(resizing);
      resizing = setTimeout(() => send('size', size), SETTLE);
    },
    /** Out of sight. The private browser has room for few pages and may put this one away meanwhile; then it is opened again where it was. */
    rest(on) {
      element.style.display = on ? 'none' : '';
      if (!on && !closed && info.state === 'failed') tryAgain();
    },
    picture: async () => (drawn ? createImageBitmap(canvas) : null),
    onInfo(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get info() { return info; },
    close() {
      if (closed) return;
      closed = true;
      hands.setActive(false);
      hands.dispose();
      hangUp();
      strip.hide();
      clearTimeout(late);
      clearTimeout(resizing);
      document.removeEventListener('visibilitychange', seenAgain);
      listeners.clear();
      isNot(new StreamError('closed', 'The page was closed.'));
    },
  };
}
