// Turns what a visitor does in the city into real input for the page: the same events a mouse and a keyboard cause.

const BUTTONS = ['left', 'middle', 'right', 'back', 'forward'];
const LONGEST = 500_000; // characters in one paste

// On a Mac the system and not the page knows what Cmd+Left means in a text field, so the name of the action goes along
// with the key. Elsewhere Chrome knows these itself.
const MOVES = {
  'alt+arrowleft': 'moveWordLeft', 'alt+arrowright': 'moveWordRight', 'alt+arrowup': 'moveToBeginningOfParagraph', 'alt+arrowdown': 'moveToEndOfParagraph',
  'meta+arrowleft': 'moveToLeftEndOfLine', 'meta+arrowright': 'moveToRightEndOfLine', 'meta+arrowup': 'moveToBeginningOfDocument', 'meta+arrowdown': 'moveToEndOfDocument',
  'ctrl+a': 'moveToBeginningOfParagraph', 'ctrl+e': 'moveToEndOfParagraph',
};
const DEEDS = {
  'alt+backspace': 'deleteWordBackward', 'alt+delete': 'deleteWordForward', 'meta+backspace': 'deleteToBeginningOfLine', 'ctrl+k': 'deleteToEndOfParagraph',
  'ctrl+d': 'deleteForward', 'ctrl+h': 'deleteBackward', 'meta+a': 'selectAll', 'meta+x': 'cut', 'meta+z': 'undo', 'meta+shift+z': 'redo',
};
export function macAction({ key, alt, ctrl, meta, shift }) {
  const held = [ctrl && 'ctrl', alt && 'alt', meta && 'meta'].filter(Boolean), last = String(key).toLowerCase();
  const plain = [...held, last].join('+'), move = MOVES[plain];
  if (move) return shift ? `${move}AndModifySelection` : move;
  return DEEDS[shift ? [...held, 'shift', last].join('+') : plain] || '';
}

const number = (value) => (Number.isFinite(value) ? value : 0);
const between = (value, low, high) => Math.min(high, Math.max(low, number(value)));
const held = ({ alt, ctrl, meta, shift }) => (alt ? 1 : 0) | (ctrl ? 2 : 0) | (meta ? 4 : 0) | (shift ? 8 : 0);
const pressed = (buttons) => (buttons & 1 ? 'left' : buttons & 2 ? 'right' : buttons & 4 ? 'middle' : 'none');

/** @param {object} page  from openPage  @param {{mac?:boolean}} o */
export function createInput(page, { mac = process.platform === 'darwin' } = {}) {
  const send = (method, params) => page.send(method, params).catch(() => {}); // the page may be closing
  const mouse = (type, m, more) => send('Input.dispatchMouseEvent', { type, x: number(m.x), y: number(m.y), modifiers: held(m), buttons: number(m.buttons) & 31, pointerType: 'mouse', ...more });
  const down = { keys: new Map(), buttons: new Map() };

  /** Movements arrive faster than a busy page can take them. Only the newest waits, so the pointer never trails behind. */
  function latest(run, join) {
    let waiting = null, busy = false;
    const flush = () => { const now = waiting; waiting = null; return now && run(now); };
    const push = async (m) => {
      waiting = waiting ? join(waiting, m) : m;
      if (busy) return;
      busy = true;
      while (waiting) await flush();
      busy = false;
    };
    return { push, flush };
  }
  const slide = latest((m) => mouse('mouseMoved', m, { button: pressed(number(m.buttons)) }), (_, m) => m);
  const turn = latest((m) => mouse('mouseWheel', m, { deltaX: m.dx, deltaY: m.dy }), (a, m) => ({ ...m, dx: a.dx + m.dx, dy: a.dy + m.dy }));

  function pointer(m) {
    if (m.kind === 'leave') return slide.push({ ...m, x: -20, y: -20 });
    if (m.kind === 'move') return slide.push(m);
    const button = BUTTONS[m.button], click = { button, clickCount: between(m.clicks, 1, 3) };
    if (!button || (m.kind !== 'down' && m.kind !== 'up')) return undefined;
    slide.flush(); // it was there before it was pressed
    if (m.kind === 'down') down.buttons.set(button, m); else down.buttons.delete(button);
    return mouse(m.kind === 'down' ? 'mousePressed' : 'mouseReleased', m, click);
  }

  function key(m) {
    const { key: name, code } = m;
    if (typeof name !== 'string' || name.length > 40 || typeof code !== 'string' || code.length > 40) return undefined;
    const common = { key: name, code, modifiers: held(m), windowsVirtualKeyCode: between(m.keyCode, 0, 255), nativeVirtualKeyCode: between(m.keyCode, 0, 255), isKeypad: m.location === 3, location: m.location === 1 || m.location === 2 ? m.location : 0 };
    if (m.kind === 'up') { down.keys.delete(code); return send('Input.dispatchKeyEvent', { type: 'keyUp', ...common }); }
    down.keys.set(code, m);
    const letters = m.ctrl || m.meta ? '' : name === 'Enter' ? '\r' : [...name].length === 1 ? name : '';
    const action = mac ? macAction(m) : '';
    return send('Input.dispatchKeyEvent', { type: letters ? 'keyDown' : 'rawKeyDown', ...common, autoRepeat: Boolean(m.repeat), ...(letters && { text: letters, unmodifiedText: letters }), ...(action && { commands: [action] }) });
  }

  const words = (text) => (typeof text === 'string' ? text.slice(0, LONGEST) : '');
  const insert = (text) => send('Input.insertText', { text });

  return {
    pointer, key,
    wheel: (m) => turn.push({ ...m, dx: between(m.dx, -5000, 5000), dy: between(m.dy, -5000, 5000) }),
    /** Finished text that did not come from single keys: composed letters, dictation, emoji. */
    text: ({ text }) => words(text) && insert(words(text)),
    /** Text that is still being composed (Japanese, accents); shown underlined and replaced by the next one. */
    compose: ({ text }) => send('Input.imeSetComposition', { text: words(text), selectionStart: words(text).length, selectionEnd: words(text).length }),
    async paste({ text }) {
      const taken = await page.hands('paste', words(text)).catch(() => false);
      return taken || insert(words(text));
    },
    copy: async () => String(await page.hands('selection').catch(() => '') || '').slice(0, LONGEST),
    /** Lets go of everything: the visitor has stepped away with a key or a button still down. */
    release() {
      for (const m of down.buttons.values()) pointer({ ...m, kind: 'up', buttons: 0 });
      for (const m of down.keys.values()) key({ ...m, kind: 'up', alt: false, ctrl: false, meta: false, shift: false });
    },
  };
}
