// What the tests of these pages share: the real data, a vault that lives only in memory (the city's own), a kit that writes down what it is asked to draw, and a city that is hardly there.
import { readFileSync } from 'node:fs';
import { looseMe } from '../../../src/app/me/loose.js';
import { createQuestions } from '../questions.js';

export const read = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
// Synthetic correlations for exercising prediction mechanics in tests only.
// Each scale has its own independent factor. Reversed questions use the opposite sign.
const items = read('items').items;
export const WORDS = {
  ids: items.map((item) => item.id),
  shares: items.map(() => [100, 200, 400, 200, 100]),
  related: items.map((a, i) => items.slice(0, i).map((b) => a.scale === b.scale ? 500 * a.keyed * b.keyed : 0)),
};
export const questionsOf = () => createQuestions({ words: WORDS, lines: read('items'), work: read('work-lines'), days: read('days'), pairs: read('pairs') });
export const NOW = new Date(2026, 11, 23, 16, 0).getTime();
export const DAY = 864e5;
export const calm = () => new Promise((done) => { setTimeout(done, 5); });
/** A vault in memory, open and with these entries: [{ kind, value, id, at, source }]. */
export async function vault(entries = []) { const me = await looseMe({}); for (const { kind, value, ...about } of entries) me.put(kind, value, about); return me; }

/** The same vault after the visitor has switched sources off there: what is new from them is gone from the page a moment later. What lay there under the same name still does, and the page has it again when it is opened anew. */
export function switchedOff(me, off) {
  const heard = [], there = [];
  return { ...me, openedAnew() { for (const { kind, value, ...about } of there.splice(0)) me.put(kind, value, about); }, on: (what, fn) => { if (what === 'source') heard.push(fn); return me.on(what, fn); }, switchOn() { off.length = 0; heard.forEach((fn) => fn()); },
    put(kind, value, about) {
      if (!off.includes(about.source)) return me.put(kind, value, about);
      const old = me.all(kind).find((e) => e.id === about.id), made = me.put(kind, value, about);
      return { ...made, saved: made.saved.then(() => { me.remove(kind, made.entry.id); if (old) there.push(old); return true; }) };
    } };
}

/** Every call becomes { tag, args }; words stay words. */
export function createKit() { return new Proxy({}, { get: (_, tag) => (...args) => ({ tag, args }) }); }
const walk = (x, visit) => { if (Array.isArray(x)) { x.forEach((y) => walk(y, visit)); return; } if (x && typeof x === 'object' && x.tag) { visit(x); walk(x.args, visit); } };
export const nodes = (drawn, tag) => { const found = []; walk(drawn, (x) => { if (!tag || x.tag === tag) found.push(x); }); return found; };
/** Everything a visitor could read on the page. */
export function words(drawn) {
  const say = (x) => (Array.isArray(x) ? x.map(say).join(' ') : typeof x === 'string' || typeof x === 'number' ? String(x) : !x || typeof x !== 'object' ? '' : x.tag === 'link' ? say(x.args[0]) : x.tag === 'svg' ? say(x.args.slice(2)) : x.tag ? say(x.args) : Object.entries(x).filter(([k]) => ['label', 'hint', 'note', 'text', 'value', 'name', 'options', 'placeholder'].includes(k)).map(([, v]) => say(v)).join(' '));
  return say(drawn).replace(/\s+/g, ' ').trim();
}
/** Clicks the first link that begins with these words. */
export function click(drawn, text) { const link = nodes(drawn, 'link').find((l) => String(l.args[0]).startsWith(text)); if (!link) throw new Error(`no link “${text}” among: ${nodes(drawn, 'link').map((l) => l.args[0]).join(' | ')}`); return typeof link.args[1] === 'string' ? link.args[1] : link.args[1](); }

/** As much of a city as this part uses. */
export function createCity({ me, data = async (file) => read(file.replace('.json', '')) }) {
  const seen = { sheets: new Map(), lines: [], pages: null, shown: [], followed: [] };
  let inner = null;
  const city = {
    me, data, seen, pages: { used: { arrived: true } },
    sheet({ title, address, draw }) { const sheet = { title, address, draw: () => draw(createKit()), redraws: 0, redraw() { sheet.redraws++; }, content: { address } }; seen.sheets.set(address, sheet); return sheet; },
    travel: { inside: null, inner(place, open) { inner = open; }, door: (id) => ({ door: id }), show(thing, content) { seen.shown.push(content.address); return { ok: true }; }, follow: (address) => seen.followed.push(address) },
    ui: { pages(whose, list) { seen.pages = list; }, panel: null, typing: false },
    home(line) { seen.lines.push(line); },
    open: (name) => inner(name, { walk: false }),
    page: (address) => seen.sheets.get(address).draw(),
  };
  return city;
}
