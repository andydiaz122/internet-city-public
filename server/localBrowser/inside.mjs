// What we run inside a page. Every function here is turned into text and evaluated in Chrome, so none of them may use
// anything from outside its own body. All but `withoutSystemWindows` run in a world of their own: they see the same
// document as the page, but the page can neither see nor call them.

export const WORLD = 'internet-city';
export const TELL = 'internetCityTell';
export const HANDS = 'internetCityHands';

/** Runs at the start of every document and frame. Reports what is under the pointer, stops robot checks, and stands in for what
 *  a picture of a page cannot show: the system's own menu for <select>, its calendar and colour windows, and links to other
 *  programs. `judged` comes from page.mjs and says what this page looks like right now: { check, short }. */
export function watch(tellName, handsName, judged) {
  if (globalThis[handsName]) return;
  const tell = (message) => { try { globalThis[tellName](JSON.stringify(message)); } catch { /* the page is being closed */ } };
  const ours = new Set(['http:', 'https:', 'about:', 'blob:', 'data:', 'javascript:']);
  const foreign = (address) => { try { return !ours.has(new URL(address, document.baseURI).protocol); } catch { return false; } };

  // Many sites go from page to page with a script, and change the title whenever it suits them.
  if (window === top) {
    let title = '';
    const read = () => { if (document.title !== title) { title = document.title; tell({ kind: 'title', title: title.slice(0, 500) }); } };
    addEventListener('DOMContentLoaded', () => { if (document.head) new MutationObserver(read).observe(document.head, { childList: true, subtree: true, characterData: true }); read(); });
  }

  // Scrollbars are not drawn here, so no page needs to keep a place free for one.
  const bare = new CSSStyleSheet();
  bare.replaceSync(':root, body { scrollbar-gutter: auto !important }');
  document.adoptedStyleSheets.push(bare);

  // A robot check lets us in by sending us on, and some do that at once. Here none gets past us, however busy the computer is:
  // nothing goes on before this has run. Once a check, always a check, for some change their words before they go on. That can
  // happen before the page is complete, so we look whenever more of it has come. An article about robot checks looks like one
  // too, until its text is there.
  let check = false;
  function isCheck() {
    const now = judged();
    check = now.check || (check && now.short);
    if (!now.short) arriving.disconnect(); // with so much to say already it will not become one
    return check;
  }
  const arriving = new MutationObserver(() => { if (document.getElementsByTagName('*').length < 500) isCheck(); else arriving.disconnect(); });
  arriving.observe(document, { childList: true, subtree: true });
  addEventListener('DOMContentLoaded', () => { arriving.disconnect(); if (isCheck() && window === top) tell({ kind: 'check', top: true }); });
  globalThis.navigation?.addEventListener('navigate', (event) => {
    const { url, sameDocument } = event.destination;
    if (!sameDocument && event.navigationType !== 'traverse' && isCheck()) { // "traverse": the way back, which we take ourselves
      event.preventDefault();
      tell({ kind: 'check', top: window === top });
    } else if (foreign(url)) { // mailto:, tel: and the like. Chrome refuses them too, but only after it has thrown the page away
      event.preventDefault();
      tell({ kind: 'foreign', url: url.slice(0, 2048) });
    }
  });

  // --- what is under the pointer
  const linkOf = (path) => { const a = path.find((n) => /^(a|area)$/i.test(n.nodeName) && n.href); return a ? String(a.href.baseVal ?? a.href) : ''; };
  function overText(x, y) {
    const at = document.caretPositionFromPoint?.(x, y);
    if (at?.offsetNode?.nodeType !== Node.TEXT_NODE) return false;
    const range = document.createRange();
    range.selectNodeContents(at.offsetNode);
    return [...range.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
  }
  let last = '';
  function look(event) {
    const path = event.composedPath(), el = path.find((n) => n.nodeType === Node.ELEMENT_NODE);
    if (!el) return;
    const style = getComputedStyle(el), link = linkOf(path);
    let cursor = style.cursor.split(',').pop().trim();
    if (cursor === 'auto') cursor = link ? 'pointer' : style.userSelect !== 'none' && overText(event.clientX, event.clientY) ? 'text' : 'default';
    const tip = path.find((n) => typeof n.title === 'string' && n.title && n !== document)?.title || '';
    const text = JSON.stringify({ kind: 'under', cursor, link: link.slice(0, 2048), tip: tip.slice(0, 500) });
    if (text !== last) tell(JSON.parse(text));
    last = el.nodeName === 'IFRAME' ? '' : text; // a frame answers for itself; say it again when the pointer comes back
  }
  for (const name of ['mousemove', 'mouseover']) addEventListener(name, look, { capture: true, passive: true });

  // With Cmd, Ctrl, Shift or the middle button a link asks for a tab of its own. There is only this one, so we are told
  // instead, after the page has had its say.
  function ownTab(event) {
    if (!event.isTrusted || event.defaultPrevented || !(event.button === 1 || (event.button === 0 && (event.metaKey || event.ctrlKey || event.shiftKey)))) return;
    const link = linkOf(event.composedPath());
    if (!/^https?:/i.test(link)) return;
    event.preventDefault();
    tell({ kind: 'window', url: link.slice(0, 2048) });
  }
  for (const name of ['click', 'auxclick']) addEventListener(name, ownTab);

  // --- fields for which the system would open a window of its own, on the visitor's screen instead of in the picture
  const pickers = new Set(['color', 'date', 'datetime-local', 'month', 'time', 'week']);
  const isPicker = (el) => el?.nodeName === 'INPUT' && pickers.has(el.type);
  const isMenu = (el) => el?.nodeName === 'SELECT' && !el.multiple && el.size <= 1 && getComputedStyle(el).appearance !== 'base-select';
  const asked = new Map();
  let lastAsked = 0;
  function ask(field, what) {
    const id = ++lastAsked, box = field.getBoundingClientRect();
    asked.clear();
    asked.set(id, field);
    // Inside a frame we do not know where the frame is; the visitor's last click says it well enough.
    tell({ ...what, id, box: window === top ? { x: box.x, y: box.y, width: box.width, height: box.height } : null });
  }
  const offer = (select) => !select.disabled && ask(select, {
    kind: 'choices', selected: select.selectedIndex,
    items: [...select.options].slice(0, 1000).map((o) => {
      const group = o.closest('optgroup');
      return { text: (o.label || o.text).trim().slice(0, 200), off: o.disabled || Boolean(group?.disabled), group: group ? group.label.slice(0, 200) : '', hidden: o.hidden };
    }),
  });
  const say = (field) => { for (const name of ['input', 'change']) field.dispatchEvent(new Event(name, { bubbles: true, composed: name === 'input' })); };
  function choose(select, index) {
    const option = select.options[index];
    if (!option || option.disabled || index === select.selectedIndex) return;
    select.selectedIndex = index;
    say(select);
  }
  addEventListener('mousedown', (event) => {
    const select = event.composedPath().find(isMenu);
    if (!select || event.button !== 0) return;
    event.preventDefault();
    select.focus();
    offer(select);
  }, true);
  const refusePicker = (field) => { if (!field.disabled && !field.readOnly) tell({ kind: 'picker', type: field.type }); };
  /** What Enter does in every other field: it presses the first button that sends the form. */
  function sendForm(form) {
    const button = form && [...form.elements].find((el) => el.type === 'submit');
    if (button) button.click(); else form?.requestSubmit();
  }
  addEventListener('click', (event) => {
    const field = event.composedPath().find(isPicker);
    if (!field) return;
    event.preventDefault();
    // A date can be typed in, so only a click on its little calendar, at the right end, asks for the window.
    if (event.isTrusted && (field.type === 'color' || event.clientX > field.getBoundingClientRect().right - 30)) refusePicker(field);
  }, true);
  addEventListener('keydown', (event) => {
    const field = event.composedPath()[0], arrow = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (isPicker(field) && (['F4', ' ', 'Enter'].includes(event.key) || (event.altKey && arrow))) {
      event.preventDefault();
      if (event.key !== 'Enter' || field.type === 'color') refusePicker(field);
      else sendForm(field.form);
    }
    if (!isMenu(field) || event.metaKey || event.ctrlKey || !(arrow || [' ', 'Enter', 'F4'].includes(event.key))) return;
    event.preventDefault();
    if (!arrow || event.altKey) { offer(field); return; }
    let to = field.selectedIndex + arrow;
    while (field.options[to] && (field.options[to].disabled || field.options[to].hidden)) to += arrow;
    choose(field, to);
  }, true);

  // --- things the city asks for
  const active = () => { let el = document.activeElement; while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement; return el; };
  globalThis[handsName] = {
    choose(id, index) {
      const field = asked.get(id);
      asked.delete(id);
      if (field?.isConnected && Number.isInteger(index)) choose(field, index);
    },
    /** Is this the document that has the keyboard? A frame holds the focus of its parents too. */
    focused: () => document.hasFocus() && document.activeElement?.nodeName !== 'IFRAME',
    selection() {
      const el = active();
      if (el?.type === 'password') return '';
      if (typeof el?.value === 'string' && typeof el.selectionStart === 'number') return el.value.slice(el.selectionStart, el.selectionEnd);
      return String(getSelection());
    },
    /** Lets the page handle a paste itself, as editors do. False: nobody did, so the text has to be typed in. */
    paste(text) {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true, composed: true });
      return !(active() || document.body || document.documentElement).dispatchEvent(event);
    },
  };
}

/** The one thing that has to run beside the page's own scripts: they can ask for those system windows without any event we
 *  could stop. */
export function withoutSystemWindows() {
  const pickers = new Set(['color', 'date', 'datetime-local', 'month', 'time', 'week']);
  const { click } = HTMLElement.prototype, { showPicker } = HTMLInputElement.prototype;
  Object.assign(HTMLInputElement.prototype, {
    showPicker() { if (!pickers.has(this.type)) showPicker.call(this); },
    click() { if (this.isConnected || !pickers.has(this.type)) click.call(this); },
  });
  Object.assign(HTMLSelectElement.prototype, { showPicker() {} });
}

/** Is everything in view there, and has the page stopped growing? Asked again and again while a picture waits. */
export function finished() {
  // Some pages are built from pieces with a document of their own (open shadow roots), and no search enters those by itself.
  const roots = [document];
  let parts = 0;
  for (const root of roots) for (const el of root.querySelectorAll('*')) { parts += 1; if (el.shadowRoot) roots.push(el.shadowRoot); }
  const waiting = roots.flatMap((root) => [...root.querySelectorAll('img')]).filter((i) => {
    if (i.complete || !i.currentSrc) return false;
    const r = i.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }).length;
  const { body } = document, shown = (el) => { const { width, height, top, bottom } = el.getBoundingClientRect(); return width > 8 && height > 8 && bottom > 0 && top < innerHeight && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }); };
  // A world of its own often prepares itself behind a curtain. Its word may come from a style sheet, but it has a telling name.
  const world = [...document.querySelectorAll('canvas')].some((c) => { const { width, height } = c.getBoundingClientRect(); return width * height > (innerWidth * innerHeight) / 2; });
  const curtain = world && [...body.querySelectorAll('[id*=load i], [class*=load i], [id*=splash i], [class*=splash i], progress, [role=progressbar]')]
    .some((el) => (/(^|[\s_-])(pre)?load(ing|er)|splash/i.test(`${el.id} ${el.getAttribute('class') || ''}`) || /^progress/i.test(el.getAttribute('role') || el.nodeName)) && shown(el));
  const moving = document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
  return {
    ready: document.readyState === 'complete', fonts: document.fonts.status === 'loaded', waiting, moving, curtain,
    shape: `${parts} ${body?.scrollHeight} ${body?.textContent.length}`,
  };
}

/** Where the lowest thing one can see ends, in page pixels. A page that fills any window still has a real height. */
export function measure() {
  const root = document.scrollingElement || document.documentElement;
  if (root.scrollHeight > innerHeight + 1) return root.scrollHeight;
  const solid = new Set(['IMG', 'VIDEO', 'CANVAS', 'SVG', 'IFRAME', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'OBJECT', 'EMBED', 'HR']);
  const line = document.createRange();
  let bottom = 0;
  const walk = (parent, depth) => {
    for (const el of parent.children) {
      const style = getComputedStyle(el), box = el.getBoundingClientRect(), name = el.nodeName.toUpperCase();
      if (style.display === 'none' || Number(style.opacity) < 0.01) continue;
      const seen = style.visibility !== 'hidden';
      const drawn = solid.has(name) || parseFloat(style.borderBottomWidth) > 0 || style.boxShadow !== 'none';
      if (seen && drawn && box.width > 1 && box.height > 1) bottom = Math.max(bottom, box.bottom);
      for (const text of el.childNodes) {
        if (!seen || text.nodeType !== Node.TEXT_NODE || !text.data.trim()) continue;
        line.selectNodeContents(text);
        const { height, bottom: end } = line.getBoundingClientRect();
        if (height) bottom = Math.max(bottom, end);
      }
      if (name === 'SVG' || depth > 80) continue;
      walk(el, depth + 1);
      if (el.shadowRoot) walk(el.shadowRoot, depth + 1);
    }
  };
  if (document.body) walk(document.body, 0);
  return Math.min(Math.ceil(bottom), root.scrollHeight) || root.scrollHeight;
}

/** What a person would see, for judging whether the site let us in. */
export function impression() {
  // Pages that turn us away are short. Reading all the text of a long one would only hold it up.
  const long = document.getElementsByTagName('*').length > 2500;
  // What stands in the pieces a page is built from (open shadow roots) counts as well; neither innerText nor a search enters them.
  const roots = [document], all = (selector) => roots.flatMap((root) => [...root.querySelectorAll(selector)]);
  if (!long) for (const root of roots) for (const el of root.querySelectorAll('*')) if (el.shadowRoot) roots.push(el.shadowRoot);
  const text = long ? '' : [document.body, ...roots.slice(1).flatMap((root) => [...root.children])].map((el) => el?.innerText || '').join(' ').replace(/\s+/g, ' ').trim();
  const checks = ['#challenge-form', '#challenge-running', '#cf-challenge-running', '#px-captcha', '.anomaly-modal__title', '#captcha-form', '[id^="sec-if-cpt"]',
    'iframe[src*="captcha-delivery.com"]', 'iframe[src*="/recaptcha/"][src*="bframe"]', 'iframe[src*="challenges.cloudflare.com"]', 'div.cf-turnstile', 'div.h-captcha', 'div.g-recaptcha'];
  // Many ordinary pages have a check that only watches and never shows itself: an invisible box, a frame far outside.
  const standsThere = (el) => {
    if (el.nodeName !== 'IFRAME') return !el.matches('[data-size=invisible], [data-appearance=interaction-only], :has(.grecaptcha-badge)');
    const { width, height, right, bottom } = el.getBoundingClientRect();
    return width > 40 && height > 40 && right > 0 && bottom > 0 && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  };
  return {
    status: performance.getEntriesByType('navigation')[0]?.responseStatus || 200,
    title: document.title, text: text.slice(0, 4000), length: long ? 1e6 : text.length, links: all('a[href], area[href]').length,
    fields: all('input:not([type=hidden], [type=submit], [type=button], [type=checkbox]), textarea, select').filter((e) => e.getClientRects().length).length,
    pictures: all('img, canvas, video, svg, iframe, object, embed').some((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 40; }),
    checks: checks.filter((selector) => all(selector).some(standsThere)),
  };
}
