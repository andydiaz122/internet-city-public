// What the tests of the goal desk stand on: a vault in memory that takes only what the real one takes, a page that is as strict as a browser is
// lenient (what a browser would print as "[object Object]" is an error here), and just enough of a city to open the desk in.
import { readFileSync } from 'node:fs';
import { cleanEntry } from '../../../src/app/me/kinds.js';

const at = (path) => new URL(`../../../${path}`, import.meta.url);
export const read = (path) => JSON.parse(readFileSync(at(path), 'utf8'));
// Test-only examples for gates with no public numbers. These values are invented.
// The unmodified public file and its handling of gaps are tested in public.test.mjs.
function exampleCareers() {
  const data = read('features/goals/data/careers.json');
  const source = data.sources.push(['Test example', 'https://example.org/fixture', 2000, null]) - 1;
  const gate = (id, share, extra = {}) => {
    const step = data.careers.flatMap((goal) => goal.steps).find((s) => s.id === id);
    Object.assign(step, { share, of: 'people who applied in the test example', src: [source], confidence: 'low', per: 'person', ...extra });
  };
  gate('law-admission', 0.6, { years: [1, 1, 1] });
  gate('law-school', 0.9, { years: [1, 1, 1] });
  gate('bar-exam', 0.8, { first: 0.6, again: 0.5 });
  gate('nursing-admission', null, { first: 0.3, per: 'application' });
  gate('premed-courses', 0.5);
  gate('md-admission', 0.5, { first: 0.4, groups: [
    { id: 'higher', name: 'Higher test score', score: true, pass: 0.6 },
    { id: 'lower', name: 'Lower test score', score: true, pass: 0.2 },
  ] });
  gate('pharmd-admission', 0.7);
  gate('pharmd', 0.7);
  gate('naplex', 0.8, { first: 0.5, again: 0.6 });
  gate('mpje', 0.7);
  gate('college-team', 0.1, { groups: [{ id: 'basketball', name: 'Basketball', pass: 0.06 }] });
  gate('drafted', 0.01);
  return data;
}
export const FILES = { careers: exampleCareers(), evidence: read('features/goals/data/evidence.json') };

export function vault(entries = []) {
  const held = new Map(), listeners = new Map();
  let clock = 1_700_000_000_000;
  const tell = (kind) => { for (const fn of [...(listeners.get(kind) ?? [])]) fn(); };
  const me = {
    all: (kind) => held.get(kind) ?? [], load: async (kind) => me.all(kind),
    put(kind, value, { source, id = `e${clock}`, at: when = ++clock } = {}) {
      const entry = cleanEntry({ kind, source, value, id, at: when }, Date.now());
      if (!entry) throw new Error(`The vault does not take that: ${kind}`);
      held.set(kind, [entry, ...me.all(kind).filter((e) => e.id !== entry.id)].sort((a, b) => b.at - a.at));
      tell(kind);
      return { entry, saved: Promise.resolve(true) };
    },
    remove(kind, id) { held.set(kind, me.all(kind).filter((e) => e.id !== id)); tell(kind); },
    on(kind, fn) { if (!listeners.has(kind)) listeners.set(kind, new Set()); listeners.get(kind).add(fn); return () => listeners.get(kind).delete(fn); },
    /** The visitor has the city forget everything. */
    empty() { const kinds = [...held.keys()]; held.clear(); kinds.forEach(tell); },
  };
  for (const { kind, value, ...more } of entries) me.put(kind, value, more);
  return me;
}

// ---- a page ----
const openRoots = new Set(); // what somebody has before them: only that is drawn again, as in a browser
class Leaf { constructor(data) { Object.assign(this, { nodeName: '#text', nodeType: 3, data, childNodes: [] }); } get textContent() { return this.data; } remove() { cut(this); } replaceWith(next) { swap(this, next); } }
const cut = (node) => { const { parent } = node; if (parent) parent.childNodes.splice(parent.childNodes.indexOf(node), 1); node.parent = null; };
const swap = (old, next) => { const { parent } = old, i = parent.childNodes.indexOf(old); cut(next); parent.childNodes[i] = next; next.parent = parent; old.parent = null; };
class Element {
  constructor(name) { Object.assign(this, { nodeName: name.toUpperCase(), nodeType: 1, childNodes: [], held: new Map(), heard: new Map(), dataset: {}, style: {} }); }
  get attributes() { return [...this.held].map(([name, value]) => ({ name, value })); }
  setAttribute(name, value) { if (value === undefined || typeof value === 'object' || Number.isNaN(value) || String(value).includes('undefined')) throw new Error(`${this.nodeName} got ${name}=${value}`); this.held.set(name, String(value)); }
  getAttribute(name) { return this.held.get(name) ?? null; }
  hasAttribute(name) { return this.held.has(name); }
  removeAttribute(name) { this.held.delete(name); }
  addEventListener(way, fn) { this.heard.set(way, [...(this.heard.get(way) ?? []), fn]); }
  append(...nodes) {
    for (const node of nodes) {
      if (typeof node !== 'string' && typeof node !== 'number' && !(node instanceof Element) && !(node instanceof Leaf)) throw new Error(`${this.nodeName} was given ${Array.isArray(node) ? 'a list inside a list' : `${node}`}`);
      if (/undefined|NaN|\[object/.test(typeof node === 'object' ? '' : node)) throw new Error(`${this.nodeName} says “${node}”`);
      const child = typeof node === 'object' ? node : new Leaf(String(node));
      cut(child); child.parent = this; this.childNodes.push(child);
    }
  }
  remove() { cut(this); }
  replaceWith(next) { swap(this, next); }
  contains(node) { return node === this || this.childNodes.some((c) => c === node || c.contains?.(node)); }
  querySelector() { return null; } // nothing here has the keyboard
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(text) { this.childNodes = []; if (text) this.append(text); }
  get all() { return this.childNodes.flatMap((c) => (c instanceof Element ? [c, ...c.all] : [])); }
  get isConnected() { return openRoots.has(this); }
  focus() {}
}
const written = []; // what was painted in letters, on boards and on the ground
const ink = () => new Proxy({ measureText: (text) => ({ width: 50 * text.length }), fillText: (text) => written.push(text) }, { get: (o, key) => o[key] ?? (() => {}), set: () => true });
export function openPage() {
  const heard = [], happens = (way, event) => { let taken = false; for (const [w, fn] of heard) if (w === way) fn({ preventDefault() { taken = true; }, stopImmediatePropagation() { taken = true; }, ...event }); return taken; };
  class Canvas extends Element { getContext() { return ink(); } }
  globalThis.Node = { TEXT_NODE: 3 };
  globalThis.document = { createElement: (name) => (name === 'canvas' ? new Canvas(name) : new Element(name)), createElementNS: (_, name) => new Element(name), activeElement: null };
  globalThis.CSS ??= { escape: (x) => x };
  globalThis.addEventListener = (way, fn) => heard.push([way, fn]);
  /** A key goes down somewhere in the window. @returns whether somebody took it */
  return { written, press: (code, more = {}) => happens('keydown', { code, key: code, ...more }), click: (target) => happens('pointerdown', { target }) };
}

/** What somebody can read and do on a drawn sheet. */
export function reader(root) {
  const one = (what, test) => { const found = root.all.find(test); if (!found) throw new Error(`There is no ${what} here. It says: ${root.textContent.slice(0, 600)}`); return found; };
  const does = (element, way, event = {}) => { element.focus(); for (const fn of element.heard.get(way) ?? []) fn({ currentTarget: element, preventDefault() {}, ...event }); };
  return {
    get text() { return root.textContent.replace(/\s+/g, ' '); },
    get links() { return root.all.filter((e) => /^link /.test(e.dataset.key ?? '')).map((e) => e.textContent); },
    get choices() { return root.all.filter((e) => e.getAttribute('role') === 'radiogroup').map((e) => ({ label: e.getAttribute('aria-label'), options: e.childNodes.map((c) => c.textContent), chosen: e.childNodes.find((c) => c.getAttribute('aria-checked') === 'true')?.textContent ?? null })); },
    get marks() { return root.all.filter((e) => e.nodeName === 'RECT').length; },
    figures: () => root.all.filter((e) => e.nodeName === 'PATH').length,
    has: (words) => root.all.some((e) => e.dataset.key?.startsWith('link ') && e.textContent === words),
    click(words) { does(one(`link “${words}”`, (e) => e.dataset.key?.startsWith('link ') && e.textContent === words), 'click'); },
    pick(label, option) { does(one(`choice “${label}: ${option}”`, (e) => e.dataset.key?.startsWith(`choice ${label} ${option} `)), 'click'); },
    type(label, text) { const field = one(`field “${label}”`, (e) => e.dataset.key?.startsWith(`field ${label} `)); field.value = text; does(field, 'input'); return { enter: () => does(field, 'keydown', { key: 'Enter' }) }; },
  };
}
export const breath = () => new Promise((ok) => setTimeout(ok, 0));

/** A city for one part. open(address) goes there as the address line does and gives a reader of the page that hangs there. */
export async function openCity(part, { me = vault(), missing = [], size = { width: 1600, height: 900 }, calm = false, slow = 0 } = {}) {
  const { createSheet } = await import('../../../src/web/sheet.js'), { MeshStandardNodeMaterial } = await import('three/webgpu');
  const page = openPage(), did = [], inner = {}, homes = [], warned = [];
  globalThis.fetch = async (path) => { const file = path.replace(/^\//, ''); if (missing.includes(file)) return { ok: false }; return { ok: true, json: async () => read(file) }; };
  console.info = (text) => warned.push(text);
  const city = {
    me, did, page, homes, panes: { goal: 'the pane of the desk', sign: 'the board' }, calm: () => calm, hung: {}, card: null, filled: false,
    engine: { size, canvas: 'the street' }, camera: { aspect: size.width / size.height }, walker: { position: { distanceTo: () => city.away } }, away: 0,
    materials: { get: () => new MeshStandardNodeMaterial() },
    data: async (file) => { if (slow) await new Promise((ok) => setTimeout(ok, slow)); if (missing.includes(`features/goals/data/${file}`)) throw new Error('Something this part of the city needs is not there.'); return file === 'careers.json' ? FILES.careers : read(`features/goals/data/${file}`); },
    sheet: (o) => createSheet({ follow: (to) => did.push(`to ${to}`), ...o }), home: (line) => homes.push(line),
    pages: { setContent: (pane, content) => { city.hung[pane] = content; } }, things: { add: (thing) => thing },
    ui: { card(card) { if (city.card && city.card !== card) { const { closed } = city.card; city.card = null; closed?.(); } city.card = card; } },
    rig: { show: (at, seconds) => { at(0); did.push(`camera shows, ${seconds} s`); }, release: () => did.push('camera is free') },
    travel: { inner: (place, open) => { inner[place] = open; }, follow: (to) => did.push(`to ${to}`), leave: () => did.push('leaves the page'), fill: (on) => { city.filled = on; },
      show: async (thing, content) => { city.shown = content; return { ok: true }; } },
    async open(address, more = {}) { const shown = await inner.rehearsal(address.replace('internet://rehearsal/', ''), { walk: false, ...more }); return shown ? city.read() : null; },
    read() { openRoots.clear(); const root = city.shown.element(); openRoots.add(root); return reader(root); },
    readCard() { openRoots.clear(); const root = city.card.body(); openRoots.add(root); return reader(root); },
  };
  Object.assign(city, { part: await part.create(city) });
  await breath();
  return city;
}
