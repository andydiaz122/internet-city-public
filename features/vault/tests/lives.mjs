// A city in miniature for the page of the vault: a real vault in a temporary folder, the real line to it, and sheets whose words can be read
// and whose links can be pressed. Nothing is drawn here; how it looks is seen in the real city.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after } from 'node:test';
import { createLine } from '../../../server/vault/line.mjs';
import { openVault } from '../../../server/vault/vault.mjs';
import { openMe } from '../../../src/app/me.js';
import { create } from '../page.js';
import { create as createServerHalf } from '../server.mjs';

const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'vault-page-')));
after(() => fs.rm(base, { recursive: true, force: true }));
let count = 0;
export const newPlace = () => { const own = path.join(base, String(++count)); return { folder: path.join(own, 'vault'), keyFolder: path.join(own, 'keys') }; };
export const CHEAP = { N: 1024, r: 8, p: 1 }; // see lockFor()
export const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
export async function until(what, name = String(what), ms = 8000) {
  for (const end = Date.now() + ms; ;) { const found = await what(); if (found) return found; if (Date.now() > end) throw new Error(`still not so: ${name}`); await wait(10); }
}

/** Both ends of a line. @param {(ws:object)=>void} attach the end in the server  @param {string} [refuses] it is closed at once, with these words */
function lineTo(attach, refuses) {
  const ways = new Map(), tell = (way, event) => { for (const fn of [...(ways.get(way) || [])]) fn(event); }, heard = [], gone = [];
  const page = {
    readyState: 0,
    addEventListener(way, fn, { once = false } = {}) { if (!ways.has(way)) ways.set(way, new Set()); const run = once ? (event) => { ways.get(way).delete(run); fn(event); } : fn; ways.get(way).add(run); },
    removeEventListener: (way, fn) => ways.get(way)?.delete(fn),
    async send(data) { const text = typeof data === 'string', bytes = text ? data : Buffer.from(await data.arrayBuffer()); if (page.readyState === 1) for (const fn of heard) fn(bytes, !text); },
    close(_code, reason = '') { if (page.readyState === 3) return; page.readyState = 3; for (const fn of gone) fn(); tell('close', { reason }); },
  };
  const server = { onMessage: (fn) => heard.push(fn), onClose: (fn) => gone.push(fn), close: (_code, reason) => page.close(1000, reason), send(data) { if (page.readyState === 1) setImmediate(() => tell('message', { data: typeof data === 'string' ? data : new Uint8Array(data).buffer })); } };
  setImmediate(async () => { if (refuses) return page.close(1000, refuses); page.readyState = 1; tell('open', {}); await attach(server); });
  return page;
}

// ---- sheets ----
const BLOCKS = new Set(['heading', 'p', 'large', 'small', 'box', 'columns', 'list', 'table', 'files', 'field', 'news']);
const make = (tag) => (...parts) => ({ tag, style: {}, parts });
const kit = { ...Object.fromEntries(['heading', 'p', 'large', 'small', 'quiet', 'strong', 'box', 'columns', 'list', 'news'].map((tag) => [tag, make(tag)])),
  table: (rows, { head = [] } = {}) => ({ tag: 'table', style: {}, parts: [head, ...rows].map((cells) => ({ tag: 'p', style: {}, parts: cells.map((cell) => [cell, ' ']) })) }),
  link: (text, to) => ({ tag: 'link', style: {}, parts: [text], to }), files: (o) => ({ tag: 'files', style: {}, parts: [o.label, ' ', o.hint, ' ', o.text], ...o }), field: (o) => ({ tag: 'field', style: {}, parts: [o.label, ' ', o.hint], ...o }) };
const isThere = (part) => part !== null && part !== undefined && part !== false;
export const words = (part) => (!isThere(part) ? '' : Array.isArray(part) ? part.map(words).join('') : typeof part === 'object' ? `${words(part.parts)}${BLOCKS.has(part.tag) ? '\n' : ''}` : String(part));
export const all = (part, tag) => (!isThere(part) || typeof part !== 'object' ? [] : Array.isArray(part) ? part.flatMap((one) => all(one, tag)) : [...(part.tag === tag ? [part] : []), ...all(part.parts, tag)]);

/** What somebody sees of a sheet and can do with it. */
const reader = (sheet) => ({
  sheet, text: () => words(sheet.draw(kit)), parts: () => sheet.draw(kit),
  links: () => all(sheet.draw(kit), 'link').map((l) => words(l)),
  /** @param {number} [nth] of the links with these words, from 0 */
  link(name, nth = 0) { const found = all(sheet.draw(kit), 'link').filter((l) => words(l) === name)[nth]; if (!found) throw new Error(`There is no link "${name}" on this:\n${words(sheet.draw(kit))}`); return found; },
  press(name, nth) { const { to } = this.link(name, nth); return typeof to === 'string' ? to : to(); },
  type(text) { const [field] = all(sheet.draw(kit), 'field'); field.onInput(text); return field; },
});

/** The page of the vault over a vault of its own. @param {{place?:object|null, fill?:(vault:object)=>any, code?:()=>string}} o  place null: a city that keeps nothing */
export async function openPage({ place = newPlace(), fill = () => {}, code } = {}) {
  const logs = [], said = [], saved = [], followed = [], log = (text) => logs.push(String(text)), settings = { ...place, work: CHEAP, log };
  let opened = null, down = false;
  /** Like the parts of the server: made when somebody asks, and made again when that failed. */
  const vault = () => { opened ??= openVault(settings).catch((error) => { opened = null; throw error; }); return opened; };
  const quiet = [console.warn, console.error];
  console.warn = log; console.error = log; // what the page says there must not hold a code either
  await vault().then(fill, () => {});
  let talks = 0;
  const lines = [], connect = async () => { const reached = down ? 'The city is gone.' : await vault().then(() => '', (error) => error.message), line = lineTo(async (ws) => createLine(await vault(), { log })(ws), reached); lines.push(line); return line; };
  const me = await openMe({ connect }), half = createServerHalf({ vault, log }), city = {};
  let slip = null, homeLine = null, inner = null;
  const sheets = [];
  city.me = me;
  city.sheet = (o) => { const sheet = { ...o, open: true, redraw() { this.drawn = (this.drawn || 0) + 1; } }; sheet.card = { sheet }; sheet.content = { sheet }; sheets.push(sheet); return sheet; };
  city.ui = { card(card) { const before = slip; slip = card?.sheet ?? null; before?.closed?.(); }, tell: (text) => said.push(text), open: (...what) => followed.push(what), pages() {} };
  city.travel = { inner: (_place, fn) => { inner = fn; }, show: (_pane, content) => content, door: () => ({}), follow: (address) => followed.push(address) };
  city.home = (line) => { homeLine = line; };
  city.talk = () => { talks++; const line = lineTo((ws) => half.attach(ws), down ? 'gone' : ''); lines.push(line); return line; };
  create(city, { save: (blob, name) => saved.push({ blob, name }), ...(code && { code }) });
  const content = inner('vault', {}), page = reader(content.sheet);
  return {
    page, me, place, vault, logs, said, saved, followed, sheets, homeLine, inner,
    get slip() { return slip && reader(slip); },
    /** How often the page has asked the server half of this part. */
    get talks() { return talks; },
    /** The city is started again: the vault is opened anew when somebody asks for it. */
    forget() { opened = null; },
    closeSlip: () => city.ui.card(null),
    /** The network, or the city itself, is gone; and back again. */
    cut() { down = true; for (const line of lines) line.close(1006); },
    mend() { down = false; },
    ready: () => until(() => !page.text().includes('Looking into the vault'), 'the page shows something'),
    async close() { me.close(); for (const line of lines) line.close(); [console.warn, console.error] = quiet; if (opened) await (await opened).close(); },
  };
}
