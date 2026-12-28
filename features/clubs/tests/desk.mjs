// A page without a browser: a kit that only remembers what was drawn, and what the pages of the clubs share.
import { atGates, clubsOf, waysOf } from '../state.js';
import { loose } from '../sheets/kit.js';

const KINDS = ['heading', 'p', 'large', 'small', 'quiet', 'strong', 'quote', 'rule', 'box', 'columns', 'list', 'steps', 'table', 'link', 'field', 'choice', 'check', 'files', 'news', 'image'];
export const createKit = () => loose(Object.fromEntries(KINDS.map((kind) => [kind, (...args) => ({ kind, args })])));
const shown = { link: ([text]) => [text], field: ([o]) => [o.label, o.hint, o.value], choice: ([o]) => [o.label, ...o.options.map((x) => x.name)], check: ([o]) => [o.label, o.note], files: ([o]) => [o.label, o.text], table: ([rows, o]) => [o?.head, rows] };
const PIECES = ['p', 'small', 'quiet', 'large', 'strong', 'box', 'heading', 'quote', 'news', 'link'];
/** Everything somebody can read, in order. What a browser would show as "[object …]" or "false" is an error. */
export function textOf(tree) {
  if (tree === null || tree === undefined || tree === false || tree === '') return '';
  if (Array.isArray(tree)) return tree.map(textOf).join(' ');
  if (typeof tree !== 'object') return String(tree);
  if (PIECES.includes(tree.kind) && tree.args.some((a, i) => Array.isArray(a) || (typeof a === 'boolean') || (a && typeof a === 'object' && !a.kind) || (tree.kind === 'link' && i === 0 && typeof a !== 'string'))) if (tree.kind !== 'link' || typeof tree.args[0] !== 'string') throw new Error(`k.${tree.kind} was given something it cannot show: ${JSON.stringify(tree.args).slice(0, 200)}`);
  return textOf(shown[tree.kind]?.(tree.args) ?? tree.args);
}
/** All pieces of one kind whose text begins like this. */
export function all(tree, kind, begins = '') {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap((t) => all(t, kind, begins));
  if (tree.kind === kind) return textOf(tree).trim().startsWith(begins) ? [tree] : [];
  return tree.kind ? all(tree.args, kind, begins) : [];
}
export function one(tree, kind, begins) { const [found] = all(tree, kind, begins); if (!found) throw new Error(`No ${kind} "${begins}" in: ${textOf(tree).slice(0, 1500)}`); return found; }
export const press = (tree, words) => one(tree, 'link', words).args[1]();
export const type = (tree, label, text) => one(tree, 'field', label).args[0].onInput(text);

/** @param {object[]} entries of the vault  @param {(act:string, given:object)=>any} act */
export function createDesk(entries = [], { now = Date.now(), act = () => ({}), busy = () => false, ready = [] } = {}) {
  const held = [...entries], asked = [], went = [];
  const me = { all: (kind) => held.filter((e) => e.kind === kind).sort((a, b) => b.at - a.at), one: (kind) => me.all(kind)[0]?.value };
  const desk = {
    me, held, asked, went, drafts: new Map(), drawn: 0, city: { travel: {} },
    line: { act: async (name, given) => { asked.push([name, given]); return act(name, given); }, busy, open() {} },
    clock: () => now, redraw() { desk.drawn++; }, follow: (to) => { went.push(to); }, ready: () => ready, placed: () => atGates(clubsOf(me), waysOf(me)), close() {},
  };
  return desk;
}
