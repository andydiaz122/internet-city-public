// What the tests of these pages share: a vault that lives only in memory (the city's own), a kit that writes down what it is asked to draw, a city that is hardly there,
// and somebody who reads the pages and clicks on words.
import { looseMe } from '../../../src/app/me/loose.js';
import { create } from '../page.js';

export const NOW = new Date(2026, 11, 24, 12, 0).getTime();
export const DAY = 864e5;
export const calm = () => new Promise((done) => { setTimeout(done, 0); });

/** A vault in memory, open and with these entries: [{ kind, value, id, at, source }]. */
export async function vault(entries = []) { const me = await looseMe({}); for (const { kind, value, ...about } of entries) me.put(kind, value, about); return me; }

export const kit = () => new Proxy({}, { get: (_, tag) => (...args) => ({ tag, args, dataset: {} }) }); // dataset: there `first` of setting.js writes down who gets the keyboard
const walk = (x, visit) => { if (Array.isArray(x)) x.forEach((y) => walk(y, visit)); else if (x && typeof x === 'object' && x.tag) { visit(x); walk(x.args, visit); } };
export const nodes = (drawn, tag) => { const found = []; walk(drawn, (x) => { if (!tag || x.tag === tag) found.push(x); }); return found; };

const FORMS = { field: ([o]) => [o.label, o.hint, o.value], choice: ([o]) => [o.label, o.options.map(({ name }) => name)], check: ([o]) => [o.label, o.note], link: ([text]) => [text], table: ([rows, o]) => [o?.head, rows] };
const DEEPER = ['list', 'steps', 'columns', 'table', 'field', 'choice', 'check', 'link'];
/** The real kit opens one list among the children of an element and no second one inside it: what lies deeper stands on the page as "[object HTMLParagraphElement]". */
const asSet = ({ tag, args }) => (DEEPER.includes(tag) ? args : args.map((arg) => (Array.isArray(arg) ? arg.map((one) => (Array.isArray(one) && one.length ? '[object HTMLParagraphElement]' : one)) : arg)));
/** Everything that a visitor can read. A word that is no word at all is found here: `undefined` stands on a page as much as any other. */
export function words(drawn) {
  const say = (x) => (Array.isArray(x) ? x.map(say).join(' ') : typeof x === 'string' || typeof x === 'number' ? String(x) : x === undefined ? '' : !x || typeof x !== 'object' ? '' : x.tag ? say(FORMS[x.tag] ? FORMS[x.tag](x.args) : asSet(x)) : '');
  return say(drawn).replace(/\s+/g, ' ').trim();
}
const linkWith = (drawn, text) => {
  const links = nodes(drawn, 'link'), link = links.find(({ args }) => args[0] === text) ?? links.find(({ args }) => String(args[0]).startsWith(text));
  if (!link) throw new Error(`no link “${text}” among: ${links.map(({ args }) => args[0]).join(' | ')}`);
  return link;
};

/** The pages of this part in a city that is hardly there. `at` is the address one looks at; `opened` are the sheets of evenings, drawn by the part they belong to. */
export async function open({ me, entries = [], now = NOW, toss = () => 0.9, later = (then) => setTimeout(then, 0) } = {}) {
  const the = { me: me ?? await vault(entries), now, at: 'internet://home/rooms', opened: null, lines: [], left: null };
  const inner = [];
  const city = {
    me: the.me, alone: true, place: null,
    sheet({ title, address, draw }) { const sheet = { title, address, draw: () => draw(kit()), redraw() {} }; return { ...sheet, content: sheet }; },
    travel: { inner(_place, fn) { inner.push(fn); }, door: (id) => id, show(_door, content) { the.opened = content; return { ok: true }; }, follow: (address) => { the.at = address; the.going = (async () => { for (const answer of inner) { const shown = await answer(address.replace('internet://home/', ''), { walk: false }); if (shown) return shown; } return null; })(); }, outside: (url) => { the.left = url; } },
    ui: { pages() {}, card() {} }, home: (line) => the.lines.push(line),
  };
  const part = create(city, { now: () => the.now, toss, later });
  await part.loaded;
  const sheet = () => part.pages.get(the.at.replace('internet://home/', '').replace(/^evenings\/[^/]+\/chair$/, 'evenings/chair'))?.sheet ?? the.opened;
  const draw = () => sheet().draw();
  return {
    ...part, city, the, draw, text: () => words(draw()), title: () => { const { title } = sheet(); return typeof title === 'function' ? title() : title; },
    go: async (name) => { city.travel.follow(`internet://home/${name}`); await the.going; }, links: () => nodes(draw(), 'link').map(({ args }) => args[0]),
    click: async (text) => { linkWith(draw(), text).args[1](); await the.going; await calm(); },
    field: (label) => { const field = nodes(draw(), 'field').map(({ args }) => args[0]).find((one) => one.label.startsWith(label)); if (!field) throw new Error(`no field “${label}”`); return field; },
    /** The words the keyboard stands on after this has been drawn. */
    keyboard: () => nodes(draw()).filter(({ tag, args, dataset }) => dataset.first === '' || (tag === 'field' && args[0].focus)).map(words),
    write: async (label, text) => { nodes(draw(), 'field').map(({ args }) => args[0]).find((one) => one.label.startsWith(label)).onInput(text); await calm(); },
    wait: (seconds, step = 0.1) => { for (let gone = 0; gone < seconds; gone += step) { the.now += step * 1000; for (const { update } of part.pages.values()) update?.(step); } },
  };
}
