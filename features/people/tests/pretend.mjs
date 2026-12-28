// What the tests of this part share: a vault, a kit of papers that keeps words instead of drawing them, a clock, and invented people.
export const NOON = Date.parse('2026-12-23T12:00:00'), DAY = 864e5;

/** Behaves like src/app/me.js, as far as this part uses it. */
export function vault(entries = []) {
  const held = new Map(), listeners = new Map(), kind = (k) => { if (!held.has(k)) held.set(k, []); return held.get(k); }, tell = (k) => { for (const fn of listeners.get(k) ?? []) fn(); };
  const me = {
    refuses: null,
    all: (k) => kind(k), load: async (k) => kind(k),
    put(k, value, { source, id } = {}) {
      if (me.refuses) return { entry: null, saved: Promise.reject(new Error(me.refuses)) };
      const entry = { id: id ?? `${k} ${kind(k).length}`, source, value: structuredClone(value) };
      held.set(k, [entry, ...kind(k).filter((e) => e.id !== entry.id)]); tell(k);
      return { entry, saved: Promise.resolve(true) };
    },
    remove(k, id) { held.set(k, kind(k).filter((e) => e.id !== id)); tell(k); return Promise.resolve(true); },
    on(k, fn) { if (!listeners.has(k)) listeners.set(k, new Set()); listeners.get(k).add(fn); return () => listeners.get(k).delete(fn); },
    empty() { for (const k of [...held.keys()]) { held.set(k, []); tell(k); } },
  };
  for (const e of entries) held.set(e.kind, [...kind(e.kind), { id: e.id, source: e.source, value: structuredClone(e.value) }]);
  return me;
}

/** A sheet as it would be read out: every piece keeps its kind and its words. */
export function kit() {
  const node = (kind) => (...children) => ({ kind, children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== '') });
  const k = Object.fromEntries(['heading', 'p', 'large', 'small', 'quiet', 'strong', 'quote', 'box', 'columns', 'list', 'rule'].map((name) => [name, node(name)]));
  return Object.assign(k, {
    news: (text) => ({ kind: 'news', children: text ? [text] : [] }),
    link: (text, to) => ({ kind: 'link', children: [text], to }),
    table: (rows) => ({ kind: 'table', children: rows.map((row) => ({ kind: 'row', children: row.flat(Infinity) })) }),
    field: (o) => ({ kind: 'field', children: [o.label, o.hint ?? '', o.value ?? ''], ...o }),
    check: (o) => ({ kind: 'check', children: [o.label], ...o }),
  });
}
const every = (node) => (typeof node === 'string' ? [] : Array.isArray(node) ? node.flatMap(every) : node ? [node, ...node.children.flatMap(every)] : []);
export const words = (node) => (typeof node === 'string' ? node : Array.isArray(node) ? node.filter(Boolean).map(words).join(' ') : node ? node.children.map(words).join(' ') : '').replace(/\s+/g, ' ').trim();
export const links = (drawn) => every(drawn).filter((n) => n.kind === 'link');
export const pieces = (drawn, kind) => every(drawn).filter((n) => n.kind === kind);
/** Clicks on the first link with these words. */
export const press = (drawn, text, nth = 0) => { const link = links(drawn).filter((l) => words(l) === text)[nth]; if (!link) throw new Error(`There is no link "${text}". There is: ${links(drawn).map(words).join(' | ')}`); return typeof link.to === 'function' ? link.to() : link.to; };

export const post = (text, more = {}) => ({ id: more.id ?? `post ${text.slice(0, 20)}`, source: 'bluesky', url: 'https://bsky.app/profile/lanterns.example/post/1', author: { name: 'Invented Museum', handle: 'lanterns.example' }, text, time: new Date(NOON - DAY).toISOString(), lang: 'en', links: [], pictures: 0, card: null, ...more });
export const profile = (key, more = {}) => ({ key, network: key.split(':')[0], handle: key.split(':')[1], name: 'Invented Museum of Lanterns', url: 'https://bsky.app/profile/lanterns.example', about: 'An invented museum.', note: '', code: 'AAAA-BBBB', claimed: false, quotes: true, linksOnly: false, read: 20, posts: [post('A lighthouse lamp floats in a bath of mercury, so one finger is enough to turn it.')], at: NOON, until: NOON + DAY, ...more });
export const settle = async (turns = 12) => { for (let i = 0; i < turns; i++) await new Promise(setImmediate); };
