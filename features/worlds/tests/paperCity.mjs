// A city without a picture: the page of this part runs in it as it does in the browser, against the real server half, and what a visitor would
// read, click and hear is a list of words.
import { Group, MeshBasicMaterial } from 'three/webgpu';
import { create } from '../page.js';
import { city, until } from './smallWorld.mjs';

const flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : [null, undefined, false, ''].includes(x) ? [] : [x]);
const kit = new Proxy({}, { get: (_, tag) => (tag === 'link' ? (text, to) => ({ tag, text, to }) : ['field', 'choice', 'check'].includes(tag) ? (o) => ({ tag, ...o }) : (...children) => ({ tag, children: flat(children) })) });
const every = (node) => [node, ...(node.children ?? []).flatMap(every)];
const wordsOf = (node) => (typeof node === 'object' ? node.text ?? (node.tag === 'field' ? `[${node.label}: ${node.value}]` : node.tag === 'check' ? `[${node.on ? 'x' : ' '}] ${node.label}` : node.tag === 'choice' ? `[${node.label}: ${node.options.map(({ name, id }) => (id === node.value ? `(${name})` : name)).join(', ')}]` : node.children.map(wordsOf).join('')) : String(node));

/** The two ends of a line inside one computer. */
function line(part) {
  const on = { open: [], close: [], message: [] }, hears = [], ends = [];
  const page = { readyState: 0, addEventListener: (what, fn) => on[what].push(fn), send: (data) => { const binary = typeof data !== 'string'; for (const fn of hears) fn(binary ? Buffer.from(data) : data, binary); }, close: () => end() };
  function end() { if (page.readyState === 3) return; page.readyState = 3; for (const fn of ends) fn(1000); for (const fn of on.close) fn({}); }
  setTimeout(() => {
    if (!part()) return end();
    page.readyState = 1;
    part().attach({ send(data) { if (page.readyState !== 1) return false; const copy = typeof data === 'string' ? data : Uint8Array.from(data).buffer; for (const fn of on.message) fn({ data: copy }); return true; }, onMessage: (fn) => hears.push(fn), onClose: (fn) => ends.push(fn), close: end, buffered: 0, get open() { return page.readyState === 1; } });
    for (const fn of on.open) fn({});
    return undefined;
  }, 1);
  return page;
}

/** A visitor in front of their screen. more: what is different in this city */
export function visitor(more = {}) {
  const home = city(more), listeners = [], lines = [], things = new Set(), told = [], heard = [], opened = [], memory = { name: '', look: null }, { box } = home;
  const sheets = new Map();
  let there = true, sheet = null; // the one being read
  const tellAll = (kind) => { for (const [of, fn] of [...listeners]) if (of === kind) fn(); };
  const put = box.put.bind(box), remove = box.remove.bind(box);
  box.put = (entry) => { const kept = put(entry); if (kept) tellAll(entry.kind); return kept; };
  box.remove = (kind, id) => { remove(kind, id); tellAll(kind); };
  const place = { walk: null, home: null, inside: null };
  const paper = {
    name: 'worlds', uses: {}, materials: { get: (name) => new MeshBasicMaterial({ name }) }, camera: {}, calm: () => more.calm ?? false,
    talk: () => { const one = line(() => (there ? home.part : null)); lines.push(one); return one; },
    me: { all: (kind) => box.all(kind), one: (kind) => box.one(kind), on: (kind, fn) => { listeners.push([kind, fn]); return () => {}; }, remove: async (kind, id) => box.remove(kind, id), put: (kind, value, { source, id }) => { const entry = box.put({ kind, id, source, value }); return { entry, saved: entry ? Promise.resolve(entry) : Promise.reject(new Error('switched off')) }; } },
    memory: { get: (what) => memory[what] }, walker: { position: { x: 0, z: 0 }, heading: 0, speed: 0 },
    ways: { add() {}, height: () => 0.15 }, pages: { addPane: (pane) => pane, setContent() {} }, sound: { play() {} },
    things: { add: (thing) => { things.add(thing); return thing; }, remove: (thing) => things.delete(thing) },
    travel: { inner: (_, open) => { place.walk = open; }, show: (thing) => { paper.travel.inside = { thing }; return { ok: true }; }, follow: (to) => opened.push(to), inside: null },
    ui: { tell: (text, o) => told.push({ text, ...o }), heard: (o) => heard.push(o), open: (what) => opened.push(what), pages() {} },
    home: (o) => { place.home = o; },
    sheet: (o) => { sheets.set(o.address, o); sheet ??= o; return { content: { element: () => ({ scrollTop: 0 }) }, redraw() {}, card: {} }; },
  };
  let drawn = null;
  const part = create(paper, { draw: (o) => { drawn = o; return { group: new Group(), update() {} }; } });
  const nodes = () => flat(sheet.draw(kit)).flatMap(every), self = {
    get drawn() { return drawn; }, home, box, part, paper, things, told, heard, opened, place, memory, lines,
    turnTo(address) { sheet = sheets.get(address); return self; },
    /** Everything that stands on the page. */
    read: () => flat(sheet.draw(kit)).map(wordsOf).join('\n'),
    links: () => nodes().filter((n) => n.tag === 'link').map((n) => n.text),
    click(words, last = false) { const all = nodes().filter((n) => n.tag === 'link' && n.text === words), one = last ? all.at(-1) : all[0]; if (!one) throw new Error(`no link "${words}" on:\n${self.read()}`); return typeof one.to === 'string' ? paper.travel.follow(one.to) : one.to(); },
    type(label, words) { const one = nodes().find((n) => n.tag === 'field' && n.label.startsWith(label)); if (!one) throw new Error(`no field "${label}"`); one.onInput(words.slice(0, one.most)); },
    tick(label, on) { nodes().find((n) => n.tag === 'check' && n.label === label).onChange(on); },
    pick(label, name) { const { options, onPick } = nodes().find((n) => n.tag === 'choice' && n.label === label); onPick(options.find((o) => o.name === name).id); }, // `id`, as in src/web/sheet.js
    sees: (words) => until(() => self.read().includes(words), `the page says "${words}":\n${self.read()}`),
    told_: (words) => until(() => told.some(({ text }) => text.includes(words)), `the city says "${words}": ${told.map((t) => t.text).join(' | ')}`),
    async goIn(address, name, { sentence = '', card = true } = {}) {
      self.type('Address', address); self.click('Look who is there'); await self.sees('What this world gets');
      if (name !== undefined) self.type('Your name', name);
      self.type('One sentence', sentence);
      self.click(card ? 'Send this card and go in' : 'Go in without a card'); await self.sees('You are in ');
    },
    /** Stands there, for as long as it takes until everybody knows. */
    stand(x, z) { Object.assign(paper.walker.position, { x, z }); part.update(0.016, performance.now() / 1000); },
    /** The one with this name, as something to turn to. */
    before: (name) => [...things].find((thing) => thing.name === name),
    /** The city's own program ends, and comes back. */
    halt() { there = false; for (const one of lines) one.close(); }, startAgain() { there = true; },
  };
  return self;
}
