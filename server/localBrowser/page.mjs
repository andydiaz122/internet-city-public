// One page in the private browser: its own cookies and storage, nothing left when it closes. Decides what a page may do
// (which addresses it may go to, what becomes of new windows, files and dialogs) and tells what happens to it.
import { OURS } from '../policyProxy.mjs';
import { leftAlone, onlyOutside } from '../siteInfo.mjs';
import { asRequested, fileWords, hostOf, isForeign, isWeb, programWords, silentWords } from './addresses.mjs';
import { HANDS, TELL, WORLD, impression, watch, withoutSystemWindows } from './inside.mjs';
import { createPasses } from './passes.mjs';
import { BrowserError } from './pipe.mjs';
import { sleep } from './settle.mjs';
import { SHORT, checkWords, isCheck, judge, looksLikeCheck } from './verdict.mjs';

const ANSWER = 25_000; // ms a site gets to answer
const POPUP = 10_000; // ms a new window gets to say where it wants to go
const PICTURE = 6000; // ms to take a picture
const BETWEEN = 2000; // ms one page may take to make way for the next
const MEMORY = 60; // documents whose answers are kept; Chrome keeps far fewer for "back"
const JUDGED = `() => { const seen = (${impression})(), short = seen.length <= ${SHORT}; return { check: (${looksLikeCheck})(seen, short), short }; }`;
const WATCH = `(${watch})(${JSON.stringify(TELL)}, ${JSON.stringify(HANDS)}, ${JUDGED})`;
const QUIET = `(${withoutSystemWindows})()`;

/** @param {object} chrome  from startChrome
 *  @param {{width:number, height:number, policy:{checkUrl:Function, resolvePublic:Function}, tell?:(kind:string, what:object)=>void}} o
 *    tell: 'info' {address, title, loading, canGoBack, canGoForward} | 'painted' {} | 'loaded' {} | 'under' {cursor, link, tip} | 'choices' {id, items, selected, box}
 *      | 'blocked' {address, reason, message} | 'opened' {address}: a link that wants a new window; the page stays as it is
 *      | 'said' {text, site?: true when these are the site's own words} | 'gone' {} */
export async function openPage(chrome, { width, height, policy, tell = () => {} }) {
  const { browserContextId } = await chrome.send('Target.createBrowserContext');
  const worlds = new Map(); // frame id -> { session, id, number } of our own world in it
  const windows = new Map(), hearing = new Set(); // windows: new ones that have not said yet where they want to go
  const answers = new Map(); // document id -> what the site answered; a document keeps its id when "back" brings it out again
  let session = '', target = '', closed = false;
  let document = '', answer = null, refusal = null, left = '', onArrival = null, replay = null, asked = '', underway = '', wanted = '', passed = new Set();
  let info = { address: '', title: '', loading: true, canGoBack: false, canGoForward: false };

  /** While one page makes way for the next there is none for a moment, and Chrome says so. Then we ask again. */
  async function send(method, params, patience) {
    for (const end = Date.now() + BETWEEN; ;) {
      try { return await chrome.send(method, params, session, patience); } catch (error) {
        if (closed || Date.now() > end || !/Not attached to an active page/.test(error.message)) throw error;
      }
      await sleep(20);
    }
  }
  const calmly = (promise) => promise.catch(() => {}); // for things that only fail when the page is gone meanwhile
  const passes = createPasses(send);
  function update(change) {
    const next = { ...info, ...change };
    if (Object.keys(next).every((k) => next[k] === info[k])) return;
    info = next;
    tell('info', info);
  }
  function refuse(address, reason, message) {
    refusal = { address, reason, message };
    tell('blocked', refusal);
  }

  // --- where the page may go. Asked once before a document is fetched and once when its answer has arrived.
  async function onDocument({ requestId, redirectedRequestId, request, frameId, responseStatusCode, responseErrorReason, responseHeaders = [] }) {
    const next = (method, more) => calmly(send(method, { requestId, ...more }));
    const stay = () => next('Fetch.failRequest', { errorReason: 'Aborted' }); // the visitor keeps the page they have
    const headers = Object.fromEntries(responseHeaders.map(({ name, value }) => [name.toLowerCase(), value])), check = isCheck(headers);
    if (frameId !== target) { // for the rest the proxy has the same rules
      if (!responseStatusCode) passes.note(frameId, request.url);
      return check ? stay() : next('Fetch.continueRequest');
    }
    const address = request.url + (request.urlFragment || '');
    // A page that is left before all of it has come is cut off, and Chrome calls that an error too. Only the one we wait for counts.
    if (responseErrorReason && requestId !== underway) return stay();
    underway = responseStatusCode ? '' : requestId;
    if (responseErrorReason || OURS in headers) {
      refuse(address, 'unreachable', responseErrorReason ? silentWords(address) : `${hostOf(address)} could not be reached.`);
      return stay();
    }
    if (check) {
      refuse(address, 'robot_check', checkWords(hostOf(address)));
      return stay();
    }
    if (responseStatusCode) {
      if (responseStatusCode < 300 || responseStatusCode > 399) answer = { status: responseStatusCode, headers };
      return next('Fetch.continueRequest');
    }
    // A robot check that we are leaving leads nowhere any more, not even through a frame of another site.
    if (left && left === document && !redirectedRequestId && !(asked && request.url === asRequested(asked))) return stay();
    answer = null; // an earlier one that never became a page
    try {
      const url = policy.checkUrl(address);
      if (leftAlone(url.href)) throw new BrowserError('outside', onlyOutside(url.href));
      await policy.resolvePublic(url.hostname);
    } catch (error) {
      refuse(address, error.code || 'unreachable', error.code ? error.message : `${hostOf(address)} could not be reached.`);
      return stay();
    }
    passes.note(frameId, request.url);
    // A form that was sent to a new window is sent again here, with everything in it.
    const again = replay?.url === request.url ? replay : null;
    replay = null;
    return next('Fetch.continueRequest', again ? { method: again.method, postData: again.postData, headers: again.headers } : {});
  }

  const opened = (address) => tell('opened', { address });
  /** A new window stands still at its first moment. We hear where it wants to go and close it. A link is only told, because the city has
   *  a building for where it leads. The answer to a form exists once, for whoever filled it in, so that one is fetched here. */
  function onWindow(popup, { targetId }) {
    const announced = wanted;
    wanted = '';
    if (isForeign(announced)) {
      // It has to run before it closes: it may share its thread with the page, which would stand still for ever.
      calmly(chrome.send('Runtime.runIfWaitingForDebugger', {}, popup));
      calmly(chrome.send('Target.closeTarget', { targetId }));
      return;
    }
    const end = () => { clearTimeout(timer); windows.delete(targetId); chrome.forget(popup); calmly(chrome.send('Target.closeTarget', { targetId })); };
    const timer = setTimeout(end, POPUP);
    // A tab that Chrome opened itself does not wait for us; it is on its way, and its address becomes known a little later.
    windows.set(targetId, { end, arrived(address) { if (isWeb(address)) { end(); opened(address); } } });
    chrome.on(popup, (method, { request }) => {
      if (method !== 'Fetch.requestPaused') return;
      end();
      const { url, urlFragment = '', headers } = request;
      if (request.method === 'GET') { opened(url + urlFragment); return; }
      replay = { url, method: request.method, postData: Buffer.from(request.postData || '').toString('base64'), headers: Object.entries(headers).map(([name, value]) => ({ name, value })) };
      calmly(go(url + urlFragment, headers.Referer)); // onDocument sends the form again
    });
    calmly(chrome.send('Fetch.enable', { patterns: [{ urlPattern: '*', resourceType: 'Document' }] }, popup));
    calmly(chrome.send('Runtime.runIfWaitingForDebugger', {}, popup));
  }

  // --- what a page and its frames tell us
  const otherProgram = (url) => refuse(url, 'program', programWords(url));
  const onOurs = {
    title: ({ title }) => update({ title }),
    foreign: ({ url }) => otherProgram(url),
    check({ top }, { session: from, contextId }) {
      if (top) return calmly(leave(document, checkWords(hostOf(info.address || asked))));
      const [frame] = [...worlds].find(([, world]) => world.session === from && world.number === contextId) || [];
      return calmly(passes.undo(frame)());
    },
    window: ({ url }) => opened(url),
    under: (what) => tell('under', what),
    choices: (what, from) => tell('choices', { ...what, from }),
    picker: ({ type }) => tell('said', { text: type === 'color' ? 'This field opens a window of the system, which cannot be shown here.' : 'The little window of this field does not open here. Type it in instead.' }),
  };
  const readTitle = async () => { const world = worlds.get(target); if (world) update({ title: await inWorld(world, 'document.title', 3000) }); };
  async function onPlace() {
    const { currentIndex, entries } = await send('Page.getNavigationHistory');
    // The empty page every window starts with is not a place one can go back to.
    const first = entries[0]?.url === 'about:blank' ? 1 : 0;
    update({ canGoBack: currentIndex > first, canGoForward: currentIndex < entries.length - 1 });
  }
  function listen(from) {
    return chrome.on(from, (method, params) => {
      const main = from === session;
      switch (method) {
        case 'Runtime.executionContextCreated': {
          const { name, id, uniqueId, auxData } = params.context;
          if (name === WORLD) worlds.set(auxData.frameId, { session: from, id: uniqueId, number: id });
          break;
        }
        case 'Runtime.executionContextDestroyed':
          for (const [frame, world] of worlds) if (world.id === params.executionContextUniqueId) worlds.delete(frame);
          break;
        case 'Runtime.executionContextsCleared':
          for (const [frame, world] of worlds) if (world.session === from) worlds.delete(frame);
          break;
        case 'Runtime.bindingCalled': {
          let what;
          try { what = JSON.parse(params.payload); } catch { break; }
          if (params.name === TELL) onOurs[what.kind]?.(what, { session: from, contextId: params.executionContextId });
          break;
        }
        case 'Target.attachedToTarget': // a frame of another site, in a process of its own
          listen(params.sessionId);
          calmly(equip(params.sessionId));
          break;
        case 'Target.detachedFromTarget': chrome.forget(params.sessionId); break;
        case 'Fetch.requestPaused': onDocument(params); break;
        case 'Page.javascriptDialogOpening': {
          calmly(chrome.send('Page.handleJavaScriptDialog', { accept: params.type === 'beforeunload' }, from));
          if (params.type !== 'beforeunload' && params.message) tell('said', { text: params.message.slice(0, 500) + (params.type === 'alert' ? '' : ' (From here the answer is always no.)'), site: true });
          break;
        }
        case 'Page.fileChooserOpened': tell('said', { text: 'Files from this computer cannot be sent from here.' }); break;
        case 'Page.windowOpen': // always comes before the window itself
          wanted = params.url;
          if (isForeign(wanted)) otherProgram(wanted);
          break;
        case 'Page.downloadWillBegin':
          refuse(params.url, 'file', fileWords(isWeb(params.url) ? params.url : info.address)); // pages also make files themselves
          break;
        case 'Page.frameNavigated':
          if (!main || params.frame.parentId) break;
          if (params.frame.unreachableUrl) { answer = null; onDeadEnd(params.frame.unreachableUrl); break; }
          refusal = null;
          left = '';
          document = params.frame.loaderId;
          if (answer) answers.set(document, answer); // it came just before
          if (answers.size > MEMORY) answers.delete(answers.keys().next().value);
          answer = null;
          update({ address: params.frame.url + (params.frame.urlFragment || ''), title: '' });
          calmly(onPlace());
          // A page that was kept for "back" is complete at once, and Chrome says nothing more about it.
          if (params.type === 'BackForwardCacheRestore') { calmly(readTitle()); tell('loaded', {}); }
          onArrival?.();
          onArrival = null;
          break;
        case 'Page.navigatedWithinDocument':
          if (params.frameId === target) { update({ address: params.url }); calmly(onPlace()); }
          break;
        case 'Page.frameStartedLoading': if (params.frameId === target) update({ loading: true }); break;
        case 'Page.frameStoppedLoading': if (params.frameId === target) { update({ loading: false }); calmly(readTitle()); tell('loaded', {}); } break;
        case 'Page.lifecycleEvent':
          if (params.frameId !== target) break;
          if (params.name === 'init') passed = new Set();
          passed.add(params.name);
          if (params.name === 'firstContentfulPaint') tell('painted', {});
          break;
        case 'Inspector.targetCrashed': if (main) lost(); break;
        default:
      }
      if (main) for (const fn of hearing) fn(method, params);
    });
  }
  /** Did the site let us in? { ok, reason, message, title } */
  async function verdict() {
    for (;;) {
      const at = document, seen = await ask(impression);
      if (at !== document) continue; // another page has taken its place meanwhile
      const what = judge({ ...seen, ...(answers.get(at) || { status: 200, headers: {} }), host: hostOf(info.address || asked) });
      if (what.reason === 'robot_check') await leave(at, what.message);
      return what;
    }
  }
  /** Some robot checks let everybody in who waits long enough, even us. That is not for us to try, so we go back to the page
   *  before. If there is none, there is nothing here to show, and the page closes. */
  async function leave(at, message) {
    if (left === at) return;
    left = at;
    asked = ''; // from here on only the way back, or where the visitor wants to go meanwhile
    const { address } = info, undo = passes.undo(target), say = () => refuse(address, 'robot_check', message);
    onArrival = () => calmly(undo()).then(say);
    if (await step(-1).catch(() => false)) return;
    onArrival = null;
    close();
    say();
  }
  /** Chrome shows its own error page. Nobody wants to stand in front of that: say what happened and step back. */
  function onDeadEnd(address) {
    if (isWeb(address)) refuse(address, 'unreachable', silentWords(address));
    else refuse(address, 'program', 'That address does not belong to the web, so it does not open here.');
    if (info.address) calmly(back());
  }
  function lost() {
    if (closed) return;
    tell('gone', {});
    close();
  }

  /** Everything a document needs before its first line runs. Chrome works through this in order, so nothing has to wait. */
  const equip = (to) => Promise.all([
    chrome.send('Page.enable', {}, to),
    chrome.send('Runtime.enable', {}, to),
    chrome.send('Runtime.addBinding', { name: TELL, executionContextName: WORLD }, to),
    chrome.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH, worldName: WORLD, runImmediately: true }, to),
    chrome.send('Page.addScriptToEvaluateOnNewDocument', { source: QUIET, runImmediately: true }, to),
    chrome.send('Page.setInterceptFileChooserDialog', { enabled: true, cancel: true }, to),
    // Frames do not wait for us: Chrome would then hold every worker as well, for ever. What we put into a frame only matters
    // once somebody has clicked in it, and it is there long before that.
    chrome.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'iframe' }] }, to),
    chrome.send('Runtime.runIfWaitingForDebugger', {}, to), // the window itself was held, see chrome.mjs
  ]);
  let shape = { width, height };
  // The screen is as large as the page. Otherwise it would be the small one that Chrome makes up when there is none.
  const size = () => send('Emulation.setDeviceMetricsOverride', { ...shape, screenWidth: shape.width, screenHeight: shape.height, deviceScaleFactor: 0, mobile: false });
  /** After taking a picture Chrome puts the size back that the page had before. A new size that came meanwhile would be lost,
   *  so the two wait for each other. */
  let turn = Promise.resolve();
  function inTurn(act) {
    const mine = turn.then(act);
    turn = mine.catch(() => {});
    return mine;
  }
  /** When another page takes the place of this one in that moment, Chrome often never answers. So nobody waits for it then;
   *  and should it answer after all, it has put the old size back, and ours is set once more. */
  const picture = (how) => inTurn(() => new Promise((ok, fail) => {
    let replaced = false;
    function hear(method, params) {
      if (method !== 'Page.frameNavigated' || params.frame.parentId) return;
      replaced = true;
      fail(new BrowserError('replaced', 'The page did not hold still for its picture.'));
    }
    hearing.add(hear);
    // "Unable to capture" is what Chrome says when the computer had no time to draw the page.
    const no = (error) => fail(/Unable to capture/.test(error.message) ? new BrowserError('slow', error.message, { cause: error }) : error);
    send('Page.captureScreenshot', how, PICTURE).then(({ data }) => ok(Buffer.from(data, 'base64')), no).finally(() => {
      hearing.delete(hear);
      if (replaced) calmly(inTurn(size));
    });
  }));

  const stopWindows = chrome.on('', (method, params) => {
    if (method === 'Target.attachedToTarget' && params.targetInfo.browserContextId === browserContextId) {
      if (params.targetInfo.targetId !== target && target) onWindow(params.sessionId, params.targetInfo);
      else if (!session) { session = params.sessionId; target = params.targetInfo.targetId; }
    } else if (method === 'Target.detachedFromTarget' && params.sessionId === session) lost();
    else if (method === 'Target.targetInfoChanged') windows.get(params.targetInfo.targetId)?.arrived(params.targetInfo.url);
  });

  chrome.gone.then(lost);

  async function close() {
    if (closed) return;
    closed = true;
    stopWindows();
    for (const { end } of windows.values()) end();
    if (session) chrome.forget(session);
    await calmly(chrome.send('Target.disposeBrowserContext', { browserContextId }));
  }

  try {
    await Promise.all([
      chrome.send('Browser.setDownloadBehavior', { behavior: 'deny', browserContextId, eventsEnabled: true }),
      chrome.send('Browser.grantPermissions', { permissions: [], browserContextId }), // none, and no questions either
      chrome.send('Target.createTarget', { url: 'about:blank', browserContextId, width, height }),
    ]);
    if (!session) throw new BrowserError('no_page', 'The private browser could not open a page.');
    listen(session);
    await Promise.all([
      size(),
      send('Page.setLifecycleEventsEnabled', { enabled: true }),
      send('Emulation.setFocusEmulationEnabled', { enabled: true }),
      send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }),
      send('Fetch.enable', { patterns: ['Request', 'Response'].map((requestStage) => ({ urlPattern: '*', resourceType: 'Document', requestStage })) }),
      equip(session),
    ]);
  } catch (error) {
    await close();
    throw error;
  }

  /** Opens an address. Rejects with words when the rules, the network or the site do not allow it; `tell` has heard of it then. */
  async function go(address, referrer) {
    const no = (reason, message) => { refuse(address, reason, message); return new BrowserError(reason, message); };
    try { policy.checkUrl(address); } catch (error) { throw no(error.code || 'not_an_address', error.message); }
    refusal = null;
    asked = address;
    const { errorText, isDownload } = await send('Page.navigate', { url: address, referrer: referrer || undefined, transitionType: 'link' }, ANSWER).catch((error) => {
      if (!['slow', 'stuck'].includes(error.code)) throw error;
      calmly(send('Page.stopLoading')); // it must not come after all and take the visitor away
      throw no('timeout', `${hostOf(address)} did not answer in time.`);
    });
    if (refusal) throw new BrowserError(refusal.reason, refusal.message);
    if (isDownload) throw new BrowserError('file', fileWords(address)); // told by the download itself
    if (errorText && errorText !== 'net::ERR_ABORTED') throw no('unreachable', silentWords(address));
  }
  /** @returns {Promise<boolean>} whether there is a page to go to */
  async function step(by) {
    const { currentIndex, entries } = await send('Page.getNavigationHistory');
    const entry = entries[currentIndex + by];
    if (!entry || entry.url === 'about:blank') return false;
    asked = entry.url;
    await send('Page.navigateToHistoryEntry', { entryId: entry.id });
    return true;
  }
  const back = () => step(-1);

  const inWorld = async ({ session: where, id, contextId }, expression, patience) => {
    const { result, exceptionDetails } = await chrome.send('Runtime.evaluate', { expression, ...(id ? { uniqueContextId: id } : { contextId }), returnByValue: true, awaitPromise: true }, where, patience);
    if (exceptionDetails) throw new BrowserError('script', exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  };
  /** Runs one of the functions from inside.mjs in the page and brings back what it returns. A page may put another document
   *  in its place at any moment, so "there is nobody" only counts when it stays that way for `patience` ms. */
  async function ask(fn, patience = 3000) {
    for (const end = Date.now() + patience; ;) {
      const world = worlds.get(target);
      try {
        if (!world) throw new BrowserError('not_yet', 'The page is not there yet.');
        return await inWorld(world, `(${fn})()`, 5000);
      } catch (error) {
        if (closed || !['not_yet', 'protocol'].includes(error.code) || Date.now() > end) throw error;
      }
      await sleep(50);
    }
  }
  /** Calls one of the "hands" in the document that has the keyboard, which may be a frame. */
  async function hands(name, ...args) {
    const all = [...worlds.values()];
    const has = await Promise.all(all.map((world) => inWorld(world, `${HANDS}.focused()`, 1500).catch(() => false)));
    const world = all[has.indexOf(true)] || worlds.get(target);
    return world && inWorld(world, `${HANDS}.${name}(${args.map((a) => JSON.stringify(a)).join(',')})`, 5000);
  }

  return {
    send, go, back, forward: () => step(1), close, ask, hands, verdict,
    reload: () => send('Page.reload'),
    resize(w, h) { shape = { width: w, height: h }; return inTurn(size); },
    /** Whether the page still does anything. One that hangs draws nothing and hears nothing, and says nothing about it. */
    answers: (patience) => send('Runtime.evaluate', { expression: '0' }, patience).then(() => true, (error) => error.code !== 'stuck'),
    /** One picture of the page as it is now, as a Buffer. Fails with 'replaced' when another page comes meanwhile. */
    picture,
    /** Hears the page's own protocol events. Returns a function that ends it. */
    on(fn) { hearing.add(fn); return () => hearing.delete(fn); },
    choose: ({ from, id }, index) => inWorld(from, `${HANDS}.choose(${Number(id)}, ${JSON.stringify(index)})`, 5000),
    get info() { return info; },
    /** Names of the moments this document has been through: 'load', 'firstContentfulPaint', 'networkAlmostIdle', ... */
    get passed() { return passed; },
    /** Closed by us, by its owner, or because the site let us no further than to its robot check. */
    get closed() { return closed; },
  };
}
