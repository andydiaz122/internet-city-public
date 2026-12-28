// Builds elements. Text always goes in as text, never as HTML.
const SVG = 'http://www.w3.org/2000/svg';

// `aria-disabled` alone says nothing: these want the word "true", all others only want to be there.
const written = (name, value) => (value === true ? (name.startsWith('aria-') ? 'true' : '') : String(value));

function fill(node, props, children) {
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, written(key, value));
  }
  for (const child of children.flat(3)) if (child !== null && child !== undefined && child !== false) node.append(child);
  return node;
}

export const el = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const svg = (tag, props, ...children) => fill(document.createElementNS(SVG, tag), props, children);

/** An action. It looks like a link and is a real button, so keyboards and screen readers know what to do with it. */
export const action = (label, run, props = {}) => el('button', { type: 'button', class: 'link', onclick: run, ...props }, label);

/** Changes the page only when something is different: these are called many times a second. */
export function setText(node, text) { if (node.textContent !== text) node.textContent = text; }
export function setHidden(node, hidden) { if (node.hidden !== hidden) node.hidden = hidden; }
export function setAttr(node, name, value) {
  if (value === null || value === undefined || value === false) { if (node.hasAttribute(name)) node.removeAttribute(name); return; }
  const text = written(name, value);
  if (node.getAttribute(name) !== text) node.setAttribute(name, text);
}

/** Is somebody in the middle of a word in Japanese, Chinese or Korean? Enter then only ends that word. (229: Safari's way of saying it.) */
export const isComposing = (e) => e.isComposing || e.keyCode === 229;

/** Are two small plain values (objects, lists, strings) the same? */
export function same(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
}
/** Calls `done` once a thing could be read for so long. Time under another slip, or in a window nobody looks at, does not count. @returns {() => void} call it off */
export function afterSeen(node, ms, done) {
  const STEP = 250;
  let left = ms;
  const timer = setInterval(() => {
    if (!document.hidden && node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) left -= STEP;
    if (left > 0 && node.isConnected) return;
    clearInterval(timer);
    done();
  }, STEP);
  return () => clearInterval(timer);
}
