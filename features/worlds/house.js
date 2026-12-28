// What a website may say about its own house: one small file at /.well-known/internet-city.json. It is read like everything from outside, each
// field by itself, as text and with a limit; what does not fit is left out. Nothing in it can run, and nothing leads anywhere but to https.
import { cleanText } from '../../src/web/presence/rules.js';

export const PATH = '/.well-known/internet-city.json';
export const LIMITS = { bytes: 8192, name: 40, line: 90, links: 8, stall: 12, address: 200 };

/** What a house can be built of, and how src/world/additions.js calls it. */
export const MATERIALS = { brick: 'tenement', painted: 'painted', stone: 'limestone', iron: 'castiron', steel: 'modern', warehouse: 'warehouse' };
/** What can stand in the window: its name in src/world/shopfronts/goods.js, and the room behind it. */
export const GOODS = {
  books: ['books', 'books'], paper: ['stationer', 'stationery'], newspapers: ['newsagent', 'news'], pictures: ['gallery', 'gallery'], maps: ['mapmaker', 'maps'], toys: ['toys', 'toys'], records: ['records', 'records'],
  bicycles: ['bikes', 'workshop'], computers: ['computers', 'stationery'], phones: ['phoneShop', 'phones'], clothes: ['tailor', 'tailor'], glasses: ['opticians', 'optician'], bread: ['bakery', 'bakery'], groceries: ['delicatessen', 'deli'], chess: ['chess', 'parlour'],
};
// No louder, darker or brighter than the houses that stand there already, so that nobody can shout down the street. Brick may be strong; every
// other hue is there only as a tint. warm, other: the most between the strongest and the weakest of red, green and blue. An awning may say more.
const WALL = { warm: 0.39, other: 0.19, dark: 0.2, light: 0.88 }, AWNING = { warm: 0.45, other: 0.3, dark: 0.12, light: 0.62 };

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
/** @returns {string|null} the nearest colour that fits, or null when it is none */
export function paint(hex, { warm, other, dark, light } = WALL) {
  const m = typeof hex === 'string' && /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255), high = Math.max(r, g, b), low = Math.min(r, g, b), middle = (high + low) / 2, reach = high - low;
  const brick = r > g && g >= b && g - b <= 0.8 * reach, lightness = clamp(middle, dark, light), k = reach ? Math.min(reach, brick ? warm : other, 1 - Math.abs(2 * lightness - 1)) / reach : 0;
  return `#${[r, g, b].map((v) => Math.round(clamp(lightness + (v - middle) * k, 0, 1) * 255).toString(16).padStart(2, '0')).join('')}`;
}

const one = (table, word) => (typeof word === 'string' && Object.hasOwn(table, word) ? word : null);
const some = (list, most) => (Array.isArray(list) ? list.slice(0, most).filter((entry) => entry && typeof entry === 'object') : []);
function secure(address) {
  if (typeof address !== 'string' || address.length > LIMITS.address) return null;
  try { const url = new URL(address); return url.protocol === 'https:' && !url.username && !url.password && !url.port && /\.[a-z][a-z0-9-]+$/i.test(url.hostname) ? url.href : null; } catch { return null; }
}

/** @param {string|object} input the text of the file  @returns {object|null} only what is there and fits; null when that is nothing */
export function readHouse(input) {
  let said = input;
  if (typeof input === 'string') { if (new TextEncoder().encode(input).length > LIMITS.bytes) return null; try { said = JSON.parse(input); } catch { return null; } }
  if (!said || typeof said !== 'object' || Array.isArray(said)) return null;
  const house = {
    name: cleanText(said.name, LIMITS.name), line: cleanText(said.line, LIMITS.line), material: one(MATERIALS, said.material), colour: paint(said.colour), awning: said.awning === false ? false : paint(said.awning, AWNING), window: one(GOODS, said.window),
    links: some(said.links, LIMITS.links).map(({ name, url }) => ({ name: cleanText(name, LIMITS.name), url: secure(url) })).filter(({ name, url }) => name && url),
    stall: some(said.stall, LIMITS.stall).map(({ name, line, url }) => ({ name: cleanText(name, LIMITS.name), line: cleanText(line, LIMITS.line), url: secure(url) })).filter(({ name }) => name).map(filled),
  };
  return Object.keys(filled(house)).length ? filled(house) : null;
}
const filled = (entry) => Object.fromEntries(Object.entries(entry).filter(([, value]) => value === false || (Array.isArray(value) ? value.length : value)));

/** The same for src/world/additions.js, in its words. */
export function frontOf({ material, colour, awning, window: goods }) {
  return filled({ style: MATERIALS[material], wall: colour, awning, trade: GOODS[goods] });
}
/** What server/siteInfo.mjs needs to ask a website for its file. */
export const ownWords = { path: PATH, most: LIMITS.bytes, read(text) { const house = readHouse(text); return house && { ...house, front: frontOf(house) }; } };
