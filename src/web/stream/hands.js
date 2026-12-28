// The visitor's hands over the picture of a page: mouse, wheel, fingers, keyboard, composed text and clipboard, turned into
// messages for the private browser. The page stands in perspective, so places are read with offsetX/offsetY, which the
// browser has already bent back.

const LONGEST = 150_000; // characters in one paste
const NAMED = new Set(['Enter', 'Tab', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock']);
// With Cmd (elsewhere Ctrl) most keys belong to the visitor's own browser: a new tab, the address field, the size of
// the text. These are the ones that mean something in a page.
const WITH_COMMAND = new Set(['a', 'b', 'i', 'k', 'u', 'y', 'z', '/', 'enter', 'backspace', 'delete', 'home', 'end', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'shift', 'control', 'alt', 'meta']);
const DEEDS = { c: 'copy', x: 'cut', r: 'reload', '[': 'back', ']': 'forward' };

/** What becomes of a key: 'send' it to the page, one of the DEEDS, or '' to leave it to the city and the browser. */
export function fateOf({ key, altKey, ctrlKey, metaKey, shiftKey, isComposing, keyCode, graph }, onMac) {
  if (isComposing || keyCode === 229 || key === 'Dead' || key === 'Escape') return ''; // composed letters come as text, Esc leads outside
  const printable = [...key].length === 1;
  if (graph && printable) return 'send'; // AltGr looks like Ctrl+Alt but only writes a letter
  if (onMac ? metaKey : ctrlKey) {
    if (onMac ? ctrlKey : altKey || metaKey) return '';
    const letter = key.toLowerCase();
    if (!shiftKey && !altKey && Object.hasOwn(DEEDS, letter)) return DEEDS[letter];
    return WITH_COMMAND.has(letter) ? 'send' : '';
  }
  if (!onMac && metaKey) return key === 'Meta' ? 'send' : '';
  if (!onMac && altKey && key !== 'Alt') return { ArrowLeft: 'back', ArrowRight: 'forward' }[key] || '';
  if (key === 'F5') return 'reload';
  return printable || NAMED.has(key) ? 'send' : '';
}

/** @param {{element:HTMLElement, send:(type:string, what?:object)=>void, say:(text:string)=>void, before?:(event:KeyboardEvent)=>boolean, onMac?:boolean}} o
 *    say: words for the visitor; before: sees every key first, true means it was used */
export function createHands({ element, send, say, before = () => false, onMac = /mac/i.test(navigator.userAgentData?.platform || navigator.platform) }) {
  // The keyboard needs a real field: only there do composed letters, dictation and pasting work.
  const field = document.createElement('textarea');
  field.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:20px;margin:0;padding:0;border:0;outline:0;opacity:0;resize:none;overflow:hidden;white-space:pre;font-size:16px;pointer-events:none';
  for (const [name, value] of Object.entries({ autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', tabindex: '-1', 'aria-label': 'The keyboard writes into the page' })) field.setAttribute(name, value);
  field.disabled = true;

  let active = false, copying = null, finger = null;
  const keys = new Map(), buttons = new Map(), listeners = [];
  const on = (target, type, fn, options) => { target.addEventListener(type, fn, options); listeners.push([target, type, fn, options]); };

  const held = (e) => ({ alt: e.altKey, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey });
  const place = (e) => ({ x: Math.round(e.offsetX * 10) / 10, y: Math.round(e.offsetY * 10) / 10 });
  /** Is this event meant for the page, and not for one of our own words on top of it? */
  const forPage = (e) => active && e.target === element;

  // ---- mouse ----

  on(element, 'pointerdown', (e) => {
    if (!forPage(e)) return;
    finger = e.pointerType === 'touch' ? { id: e.pointerId, ...place(e), moved: false } : null;
    try { element.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  });
  on(element, 'mousedown', (e) => {
    if (!forPage(e)) return;
    e.preventDefault(); // or the field would lose the keyboard
    const at = place(e);
    Object.assign(field.style, { left: `${at.x}px`, top: `${at.y}px` }); // where the system shows its list of letters
    focus();
    if (e.button > 2) return;
    const what = { ...at, button: e.button, clicks: e.detail || 1, ...held(e) };
    buttons.set(e.button, what);
    send('pointer', { kind: 'down', buttons: e.buttons, ...what });
  });
  on(element, 'mousemove', (e) => { if (forPage(e)) send('pointer', { kind: 'move', ...place(e), buttons: e.buttons, ...held(e) }); });
  on(element, 'mouseup', (e) => {
    if (!active) return;
    if (e.button > 2) { e.preventDefault(); send(e.button === 3 ? 'back' : 'forward'); return; } // the side buttons of a mouse
    if (!buttons.delete(e.button)) return;
    send('pointer', { kind: 'up', ...place(e), button: e.button, buttons: e.buttons, clicks: e.detail || 1, ...held(e) });
  });
  on(element, 'mouseleave', (e) => { if (active && !buttons.size) send('pointer', { kind: 'leave', buttons: 0, ...held(e) }); });
  // A finger pushes the page along. A short touch arrives as a click by itself.
  on(element, 'pointermove', (e) => {
    if (!forPage(e) || finger?.id !== e.pointerId) return;
    const at = place(e), dx = finger.x - at.x, dy = finger.y - at.y;
    if (!finger.moved && Math.hypot(dx, dy) < 8) return;
    finger = { ...finger, ...at, moved: true };
    send('wheel', { ...at, dx, dy, ...held(e) });
  });
  on(element, 'pointercancel', () => release());
  on(element, 'wheel', (e) => {
    if (!forPage(e)) return;
    e.preventDefault();
    const unit = [1, 40, element.clientHeight][e.deltaMode] || 1;
    send('wheel', { ...place(e), dx: e.deltaX * unit, dy: e.deltaY * unit, ...held(e) });
  }, { passive: false });
  for (const type of ['contextmenu', 'auxclick', 'dragstart']) on(element, type, (e) => { if (forPage(e)) e.preventDefault(); });

  // ---- keyboard ----

  on(field, 'keydown', (e) => {
    if (!active) return;
    if (before(e)) { e.preventDefault(); e.stopPropagation(); return; }
    const graph = e.getModifierState?.('AltGraph') || false;
    const fate = fateOf({ key: e.key, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, isComposing: e.isComposing, keyCode: e.keyCode, graph }, onMac);
    if (!fate) return;
    e.preventDefault();
    e.stopPropagation();
    const what = { key: e.key, code: e.code, keyCode: e.keyCode, location: e.location, ...held(e), ...(graph && { alt: false, ctrl: false }) };
    if (fate === 'copy' || fate === 'cut') { copy(fate, what); return; }
    if (fate !== 'send') { send(fate); return; }
    send('key', { kind: 'down', repeat: e.repeat, ...what });
    // While Cmd is held macOS never tells when another key is let go.
    if (e.metaKey && e.key !== 'Meta') send('key', { kind: 'up', ...what }); else keys.set(e.code, what);
  });
  on(field, 'keyup', (e) => {
    // A key that went down in the street comes up in the street.
    if (!keys.delete(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    send('key', { kind: 'up', key: e.key, code: e.code, keyCode: e.keyCode, location: e.location, ...held(e) });
  });
  on(field, 'compositionupdate', (e) => send('compose', { text: e.data }));
  on(field, 'compositionend', (e) => { send(e.data ? 'text' : 'compose', { text: e.data }); field.value = ''; });
  on(field, 'input', (e) => {
    if (e.isComposing) return;
    if (field.value) send('text', { text: field.value }); // dictation, the system's list of signs
    field.value = '';
  });
  on(field, 'paste', (e) => {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') || '';
    if (!text) { say('Only text can be pasted here.'); return; }
    if (text.length > LONGEST) say('That text is very long. Only its beginning was pasted.');
    send('paste', { text: text.slice(0, LONGEST) });
  });
  on(field, 'blur', () => release());
  on(window, 'blur', () => release());

  /** The text arrives a moment later, but the clipboard has to be asked now, while the key is still warm. */
  function copy(fate, what) {
    copying?.fail();
    const text = new Promise((ok, fail) => { copying = { ok, fail }; setTimeout(fail, 6000); });
    const item = text.then((words) => new Blob([words], { type: 'text/plain' }));
    item.catch(() => {}); // nothing was chosen, so there is nothing to copy
    send(fate, fate === 'cut' ? what : {});
    const refused = () => text.then(() => say('Your browser did not let the city copy this text.'), () => {});
    try { navigator.clipboard.write([new ClipboardItem({ 'text/plain': item })]).catch(refused); } catch { refused(); }
  }

  function focus() { if (active) field.focus({ preventScroll: true }); }
  /** Lets go of every key and button, for example because the window lost the keyboard while they were down. */
  function release() {
    for (const what of keys.values()) send('key', { kind: 'up', ...what, alt: false, ctrl: false, meta: false, shift: false });
    for (const what of buttons.values()) send('pointer', { kind: 'up', ...what, buttons: 0 });
    keys.clear();
    buttons.clear();
    finger = null;
  }

  return {
    field, focus, release,
    setActive(next) {
      if (next === active) return;
      if (!next) release();
      active = next;
      field.disabled = !next;
      if (next) focus(); else { field.blur(); element.style.cursor = ''; element.title = ''; }
    },
    /** The text that was asked for by copy or cut. */
    copied(text) { if (text) copying?.ok(text); else copying?.fail(); copying = null; },
    /** Where the last click was, for things that have to appear there. */
    get last() { return { x: parseFloat(field.style.left), y: parseFloat(field.style.top) }; },
    dispose() { for (const [target, type, fn, options] of listeners) target.removeEventListener(type, fn, options); },
  };
}
