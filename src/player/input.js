// Keys, mouse, trackpad and fingers, turned into what the visitor means: walk this way, look over there, pick that.
const WALK_KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const TURN_KEYS = { ArrowLeft: 1, ArrowRight: -1 };
const DRAG = 5; // pixels before a press becomes a drag

/** @param {{canvas:HTMLElement, onKey:(event:KeyboardEvent)=>boolean, enabled:()=>boolean, turns?:boolean}} o
 *  onKey gets every key press first and returns true when it used it; enabled: does the world listen at all right now? turns: the arrows to the left and right turn the head,
 *  see `turn`, instead of walking: where one stands before a table or a door, and has no mouse */
export function createInput({ canvas, onKey, enabled, turns = false }) {
  const down = new Set(), picks = new Set(), fingers = new Map();
  let yaw = 0, pitch = 0, zoom = 1, press = null, pinch = 0;

  const input = {
    pointer: { x: 0, y: 0, over: false },
    get walk() {
      let x = 0, y = 0;
      if (enabled()) for (const code of down) { const k = turns && TURN_KEYS[code] ? null : WALK_KEYS[code]; if (k) { x += k[0]; y += k[1]; } }
      const n = Math.hypot(x, y) || 1;
      return { x: x / n, y: y / n };
    },
    /** 1 to the left, -1 to the right, 0 when no key asks for it. */
    get turn() { return turns ? [...down].reduce((sum, code) => sum + (TURN_KEYS[code] || 0), 0) : 0; },
    get run() { return down.has('ShiftLeft') || down.has('ShiftRight'); },
    get dragging() { return Boolean(press && press.moved); },
    /** What the hand did since the last call. */
    take() { const o = { yaw, pitch, zoom }; yaw = pitch = 0; zoom = 1; return o; },
    onPick(fn) { picks.add(fn); },
    release() { down.clear(); press = null; fingers.clear(); },
    dispose() { for (const [target, type, fn, options] of listeners) target.removeEventListener(type, fn, options); },
  };
  const listeners = [];
  const on = (target, type, fn, options) => { target.addEventListener(type, fn, options); listeners.push([target, type, fn, options]); };

  on(window, 'keydown', (e) => {
    if (onKey(e)) { e.preventDefault(); return; }
    if (!enabled() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (WALK_KEYS[e.code] || e.code.startsWith('Shift')) { down.add(e.code); if (WALK_KEYS[e.code]) e.preventDefault(); }
  });
  on(window, 'keyup', (e) => {
    down.delete(e.code);
    if (e.key === 'Meta') down.clear(); // macOS never reports keys let go while Cmd is held
  });
  on(window, 'blur', () => input.release());
  on(document, 'visibilitychange', () => { if (document.hidden) input.release(); });

  on(canvas, 'pointerdown', (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (fingers.size === 1) press = { id: e.pointerId, x: e.clientX, y: e.clientY, button: e.button, moved: false, at: e.timeStamp };
    else { press = null; pinch = spread(); }
  });
  on(canvas, 'pointermove', (e) => {
    input.pointer = { x: e.clientX, y: e.clientY, over: true };
    const finger = fingers.get(e.pointerId);
    if (!finger) return;
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y;
    finger.x = e.clientX; finger.y = e.clientY;
    if (fingers.size >= 2) { const now = spread(); if (pinch > 0 && now > 0) zoom *= pinch / now; pinch = now; return; }
    if (!press) return;
    if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG) press.moved = true;
    if (press.moved) { const k = 2.6 / window.innerHeight; yaw += dx * k; pitch += dy * k * 0.8; }
  });
  const up = (e) => {
    fingers.delete(e.pointerId);
    if (press && press.id === e.pointerId) {
      if (!press.moved && press.button === 0 && e.type === 'pointerup' && enabled()) for (const fn of picks) fn({ x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' });
      press = null;
    }
  };
  on(canvas, 'pointerup', up);
  on(canvas, 'pointercancel', up);
  on(canvas, 'pointerleave', () => { input.pointer = { ...input.pointer, over: false }; });
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  on(canvas, 'wheel', (e) => {
    e.preventDefault();
    if (!enabled()) return;
    // A trackpad swipes in both directions in small steps: that turns the head. A mouse wheel or a pinch moves closer.
    const wheel = e.deltaMode === 1 || (!e.deltaX && Math.abs(e.deltaY) >= 100 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || wheel) zoom *= Math.exp(clamp(e.deltaY, 60) * (e.ctrlKey ? 0.012 : 0.0035));
    else { yaw -= clamp(e.deltaX, 80) * 0.0022; pitch -= clamp(e.deltaY, 80) * 0.0014; }
  }, { passive: false });

  function spread() { const [a, b] = [...fingers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  return input;
}
const clamp = (v, m) => Math.max(-m, Math.min(m, v));
