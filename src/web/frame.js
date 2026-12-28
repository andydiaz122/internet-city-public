// Somebody else's page, in one of two kinds of frame.
//   In a browser tab it is an <iframe>. A site may refuse it, and it never tells where its visitor has gone.
//   In the app (server/app.mjs) it is Chrome's <controlledframe>, a browser view of its own. Every site fills it as it fills a
//   tab, and it tells its address, so that a link can lead to a building.
// Both answer like a page from the private browser (stream.js), so nobody else has to know which one it is.
//
// The app would also let us put scripts and styles into any page, even one where the visitor is signed in. The city never does:
// it reads addresses, goes back and forth, and takes a picture for the window, which stays in this program.

/** true in the app: every site can be shown, whatever it allows. */
export const ANY_SITE = typeof globalThis.HTMLControlledFrameElement === 'function';

const JAR = 'persist:city'; // one jar of cookies for the whole city, kept until the visitor empties it
const SOON = 3_500; // ms after which a page that is still arriving is shown as far as it has come
const LATE = 25_000; // ms after which nobody waits for the rest any more. Some old pages never say that they are complete
const NOTE = 14_000; // ms a note covers a page that is known to take long; then it only keeps the lower edge,
const PATIENCE = 60_000; // and after so many ms it goes
// A page may start by itself in a window that somebody only walks past. So it may not make a sound before it has been touched (only a film
// may, which starts when somebody steps inside), nor take the keyboard (the last one is a ban; Chrome's sandbox does the same), nor lay a box over the city (no allow-modals).
const SOUND = 'autoplay *; ';
const ALLOW = "fullscreen *; gamepad *; encrypted-media *; picture-in-picture *; clipboard-write *; accelerometer *; gyroscope *; focus-without-user-activation 'none'";
const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-presentation allow-orientation-lock';
const FILL = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff;color-scheme:light';
const SMALL = 'position:absolute;background:#fff;border:1px solid #000;box-sizing:border-box;box-shadow:0 0 0 2000px rgba(255,255,255,.72);display:flex;flex-direction:column';
const SMALL_LINE = 'flex:none;display:flex;gap:1.2em;align-items:baseline;padding:7px 14px 8px;border-bottom:1px solid #000;font:20px/1.2 "Times New Roman",Times,serif;color:#000';
const CLOSE = 'margin-left:auto;font:inherit;color:#00e;text-decoration:underline;text-underline-offset:.12em;background:none;border:0;padding:0;cursor:pointer';
const GRANTED = new Set(['fullscreen', 'pointerLock']); // what a page may have in the app, and only while somebody uses it
const ABORTED = -3; // the page was left or replaced before it was there: no failure
const BROKEN = new Set([-7, -15, -21, -100, -101, -102, -103, -104, -118, -324]); // the connection, not the site: worth one more try

/** How tall a post has become in X's own frame. It says so whenever it has laid itself out, for the page around it to make room. */
function tallness(said) {
  const { method, params } = said?.['twttr.embed'] || {}, height = method === 'twttr.private.resize' ? params?.[0]?.height : 0;
  return height > 0 && height < 1e5 ? height : 0;
}
const hostOf = (url) => { try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; } };

/** @param {{url:string, title?:string, referrer?:string, waiting?:string, sound?:boolean}} o  sound: it may begin to play by itself;
 *    referrer: the referrer policy of the frame, for the few sites that must know where they are; waiting: a note for a page known to take long
 *  @returns {{element:HTMLElement, keeps:boolean, ready:Promise<void>, info:object, onInfo(fn:(info:object)=>void):()=>void, setActive(on:boolean):void,
 *    takeKeys():void, navigate(url:string):void, back():void, reload():void, rest(on:boolean):void, picture():Promise<ImageBitmap|null>, close():void}}
 *    keeps: the page is silent as well while it rests, so it may stay open after its visitor has left (see pages.js). rest: out of sight,
 *    where it costs nothing and stays as it is. takeKeys: from now on the page hears the keyboard, and the city no longer does. ready: the page may be shown. info: { url, loading, canGoBack, state: 'loading'|'ready'|'failed', message }; url only where the frame
 *    tells it. A listener also hears { opened } once when the page wants to open an address in a new window, and { tall } whenever a post says how many px it takes */
export function createFrame({ url, title = '', referrer = '', waiting = '', sound = false }) {
  const element = document.createElement('div'), listeners = new Set(), timers = [];
  element.style.cssText = 'position:absolute;inset:0';
  let info = { loading: true, canGoBack: false, state: 'loading', message: '' }, show;
  const ready = new Promise((ok) => { show = ok; });
  const heard = () => ({ ...info, canGoBack: kind.canGoBack ? kind.canGoBack() : info.canGoBack });
  const tell = (change, once) => { info = { ...info, ...change }; for (const fn of listeners) fn({ ...heard(), ...once }); };
  const complete = () => { note?.remove(); show(); if (info.state !== 'failed') tell({ loading: false, state: 'ready' }); else tell({ loading: false }); };

  const kind = (ANY_SITE ? browserView : iframe)({ url, referrer, sound, tell, show, complete });
  kind.element.title = title || url;
  kind.element.style.cssText = FILL;
  element.append(kind.element);
  const note = waiting ? element.appendChild(waitingNote(waiting)) : null;
  timers.push(setTimeout(show, note ? 0 : SOON), setTimeout(complete, note ? PATIENCE : LATE), setTimeout(() => { if (note) shrink(note); }, NOTE));

  return {
    element, ready, keeps: ANY_SITE, // a page in an <iframe> cannot be silenced
    get info() { return heard(); },
    onInfo(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setActive: kind.setActive, takeKeys: kind.takeKeys, navigate: kind.navigate, back: kind.back, reload: kind.reload, rest: (on) => kind.rest(element, on), picture: kind.picture,
    close() { timers.forEach(clearTimeout); listeners.clear(); kind.close?.(); element.remove(); },
  };
}

function iframe({ url, referrer, sound, tell, complete }) {
  const element = document.createElement('iframe');
  element.allow = (sound ? SOUND : '') + ALLOW;
  element.setAttribute('sandbox', SANDBOX);
  if (referrer) element.referrerPolicy = referrer;
  element.src = url;
  // All frames share one history. What is added to it while this page is in use are steps inside this page.
  let start = history.length, own = 0, first = true;
  const steps = () => Math.max(0, history.length - start), { origin } = new URL(url);
  const hear = (event) => { const tall = event.source === element.contentWindow && event.origin === origin && tallness(event.data); if (tall) tell({}, { tall }); };
  window.addEventListener('message', hear);
  element.addEventListener('load', () => { if (first) { first = false; setTimeout(complete, 250); } else tell({ loading: false }); });
  return {
    element,
    canGoBack: () => steps() > 0,
    setActive(on) { if (on) start = history.length - own; else { own = steps(); element.blur(); } },
    takeKeys() { element.focus({ preventScroll: true }); },
    navigate(address) { element.src = address; },
    back() { if (steps()) { start += 1; history.back(); } },
    reload() { element.src = url; },
    // Chrome lets a foreign page stand still while no pixel of it can be seen. Without a size many 3D pages would never find back.
    rest(place, on) { place.style.transform = on ? 'translateX(200%)' : ''; },
    picture: async () => null, // a page cannot look into a frame of another site
    close() { window.removeEventListener('message', hear); },
  };
}

function browserView({ url, tell, show, complete }) {
  const element = document.createElement('controlledframe');
  element.setAttribute('partition', JAR);
  let active = false, tries = 0, failed = false, small = null;
  const own = (fn) => (event) => { if (event.isTopLevel) fn(event); }; // frames inside the page report as well
  const on = (name, fn) => element.addEventListener(name, fn);

  on('loadstart', own(() => { failed = false; tell({ loading: true }); }));
  on('loadcommit', own(async ({ url: address }) => {
    if (!active) element.setAudioMuted?.(true); // nobody hears a page from the street
    if (failed) return; // Chrome's own page that says what went wrong
    const canGoBack = await element.canGoBack().catch(() => false);
    tell({ url: address, canGoBack, ...(address !== url && { state: 'ready' }), message: '' });
  }));
  on('contentload', () => show());
  on('loadstop', () => { if (!failed) complete(); });
  on('loadabort', own(({ code, url: address }) => {
    if (code === ABORTED) return;
    failed = true;
    if (BROKEN.has(code) && tries++ === 0) { setTimeout(() => element.reload(), 400); return; }
    show();
    tell({ loading: false, state: 'failed', message: whyNot(code, address) });
  }));
  // A link that wants a new window leads to a building. A small window of its own (signing in with another account, for example) has
  // to stay in touch with the page that opened it, so it is laid on top of that page.
  on('newwindow', newWindow);
  function newWindow(event) {
    event.preventDefault();
    if (event.windowOpenDisposition !== 'new_popup' && /^https?:/i.test(event.targetUrl)) { event.window.discard(); tell({}, { opened: event.targetUrl }); return; }
    small?.close();
    small = smallWindow(event, element.parentElement, newWindow, () => { small = null; if (active) element.focus({ preventScroll: true }); });
  }
  on('permissionrequest', (event) => { event.preventDefault(); if (active && GRANTED.has(event.permission)) event.request.allow(); else event.request.deny(); });
  on('dialog', (event) => { event.preventDefault(); if (event.messageType === 'alert') event.dialog.ok(); else if (active && window.confirm(`${hostOf(event.url)} asks: ${event.messageText}`)) event.dialog.ok(); else event.dialog.cancel(); });
  element.src = url;

  return {
    element,
    setActive(is) {
      active = is;
      for (const frame of [element, small?.frame]) frame?.setAudioMuted?.(!is);
      if (!is) (small?.frame || element).blur();
    },
    takeKeys() { (small?.frame || element).focus({ preventScroll: true }); },
    navigate(address) { element.src = address; },
    back() { element.back(); },
    reload() { element.reload(); },
    rest(place, on) { place.style.display = on ? 'none' : ''; },
    async picture() {
      const said = await element.captureVisibleRegion({ format: 'jpeg', quality: 85 });
      const [, data] = said.split(','), bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      return createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
    },
  };
}

/** A small window that lies on the page which opened it. Its address stands above it, because it may ask for a password. */
function smallWindow(event, page, newWindow, gone) {
  const width = Math.min(Math.max(event.initialWidth || 640, 360), page.clientWidth - 80), height = Math.min(Math.max(event.initialHeight || 560, 260) + 40, page.clientHeight - 48);
  const sheet = document.createElement('div'), line = document.createElement('div'), host = document.createElement('b'), out = document.createElement('button'), room = document.createElement('div'), frame = document.createElement('controlledframe');
  sheet.style.cssText = `${SMALL};left:${(page.clientWidth - width) / 2}px;top:${(page.clientHeight - height) / 2}px;width:${width}px;height:${height}px`;
  line.style.cssText = SMALL_LINE;
  out.style.cssText = CLOSE;
  room.style.cssText = 'position:relative;flex:1';
  frame.style.cssText = FILL;
  out.type = 'button';
  out.textContent = 'Close';
  host.textContent = hostOf(event.targetUrl);
  line.append(host, out);
  room.append(frame);
  sheet.append(line, room);
  page.append(sheet);
  const close = () => { if (!sheet.isConnected) return; sheet.remove(); gone(); };
  out.addEventListener('click', close);
  frame.addEventListener('close', close);
  frame.addEventListener('loadcommit', ({ url, isTopLevel }) => { if (isTopLevel) host.textContent = hostOf(url); });
  frame.addEventListener('newwindow', newWindow);
  event.window.attach(frame);
  frame.focus({ preventScroll: true });
  return { frame, close };
}

function whyNot(code, address) {
  const host = hostOf(address);
  if (code === -105 || code === -137) return `No site called ${host} can be found.`;
  if (code === -106) return 'This computer is not connected to the internet.';
  if (code <= -200 && code > -300) return `${host} could not prove who it is, so its page was not opened.`;
  return `${host} did not answer.`;
}

/** Signs the visitor out of every site in the app and throws away what sites have kept. (In a browser tab all that belongs to the browser.) */
export async function forgetSites() {
  if (!ANY_SITE) return;
  const frame = document.createElement('controlledframe');
  frame.setAttribute('partition', JAR);
  frame.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
  const there = new Promise((ok) => { frame.addEventListener('loadstop', ok, { once: true }); });
  frame.src = 'about:blank'; // Chrome empties the jar only through a frame that has a page
  document.body.append(frame);
  await there;
  await frame.clearData({ since: 0 }, Object.fromEntries(['cookies', 'sessionCookies', 'persistentCookies', 'cache', 'localStorage', 'indexedDB', 'fileSystems'].map((what) => [what, true])));
  frame.remove();
}

/** Lies on top of a page that takes long to come. */
function waitingNote(text) {
  const note = document.createElement('div');
  note.style.cssText = 'position:absolute;inset:0;background:#fff;color:#000;font:26px/1.45 "Times New Roman",Times,serif;padding:7% 9%;box-sizing:border-box;pointer-events:none';
  note.textContent = text;
  return note;
}
/** From now on the page is in view, as far as it has come, and the note says why there is so little of it. */
function shrink(note) {
  Object.assign(note.style, { top: 'auto', padding: '9px 14px 11px', borderTop: '1px solid #000', fontSize: '20px' });
  note.textContent = 'This page is slow today. It may still be on its way.';
}
