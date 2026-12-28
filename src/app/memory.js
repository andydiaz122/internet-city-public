// What the city remembers between two visits, in the words the rest of the page uses. It is kept in the visitor's vault (me.js).
const OLD = 'internet-city'; // until December 2026 all of this was kept by the browser itself
const SETTINGS = { sound: true, quality: 'medium', calm: false };

export function createMemory(me) {
  const quietly = (work) => { try { work(); } catch (error) { console.warn(`Not remembered: ${error.message}`); } };
  const put = (kind, value, more) => quietly(() => me.put(kind, value, more));
  /** One of the visitor's own values; an empty one takes it away. */
  const own = (kind) => (value) => { if (value === '' || value === null) me.remove(kind, kind).catch(() => {}); else put(kind, value); };
  const read = {
    name: () => me.one('name') ?? '',
    look: () => me.one('look') ?? null,
    settings: () => ({ ...SETTINGS, ...me.one('settings') }),
    visits: () => me.one('visits') ?? 0,
    town: () => me.one('town') ?? 0,
    visited: () => me.all('door').map(({ at, value }) => ({ ...value, at: new Date(at).toISOString() })),
    built: () => me.all('house').map(({ value }) => value).reverse(),
    links: () => me.all('thread').map(({ value }) => value).reverse(),
  };
  const write = { name: own('name'), look: own('look') };
  const walking = (id) => ({ source: 'walking', id });
  return {
    get: (key) => read[key](),
    set: (key, value) => write[key](value),
    /** One more visit, to the city or to its `town`: whoever knows the one has still to be shown the keys of the other. While the vault does not answer nobody
     *  knows how many there were, and a guess would take the place of the true number. */
    count: (where = 'visits') => { if (me.knows(where)) put(where, read[where]() + 1, { source: 'walking' }); },
    setting: (key, value) => quietly(() => me.alter('settings', (now) => ({ ...SETTINGS, ...now, [key]: value }))),
    /** @param {{key:string,url:string,name:string,lot:string}} door */
    visit: (door) => put('door', door, walking(door.key)),
    hasVisited: (key) => me.all('door').some((e) => e.id === key),
    keep: (house) => put('house', house, walking(house.key)),
    drop: (key) => { me.remove('house', key).catch(() => {}); },
    /** Two houses, by their keys: the visitor has followed a link from the one to the other. */
    link: (from, to) => { const id = [from, to].sort().join(' '); if (!me.all('thread').some((e) => e.id === id)) put('thread', [from, to], walking(id)); },
    forget: () => me.erase(),
  };
}

/** Brings what the browser has kept so far into the vault, once. It goes from the browser only when the vault has it. */
export async function moveIn(me, storage) {
  let old = null;
  try { old = JSON.parse(storage.getItem(OLD)); } catch { return false; }
  if (!old || !me.kept) return false;
  const walked = { source: 'walking' }, jobs = [];
  const add = (kind, value, more) => { if (value !== null && value !== undefined && value !== '') try { jobs.push(me.put(kind, value, more).saved); } catch { /* what does not fit is not worth a stop */ } };
  if (!me.one('name')) add('name', old.name);
  if (!me.one('look')) add('look', old.look);
  if (!me.one('settings')) add('settings', old.settings);
  if (!me.one('visits')) add('visits', old.visits, walked);
  const doors = (old.visited || []).filter((d) => d?.key), known = new Set(me.all('door').map((e) => e.id)), fresh = doors.filter((d) => !known.has(d.key));
  if (fresh.length) jobs.push(me.putMany('door', fresh.map(({ at, ...door }) => door), { ...walked, ids: fresh.map((d) => d.key), at: fresh.map((d) => Date.parse(d.at) || Date.now()) }).saved);
  for (const house of old.built || []) if (house?.key) add('house', house, { ...walked, id: house.key });
  for (const pair of old.links || []) if (Array.isArray(pair)) add('thread', pair, { ...walked, id: [...pair].sort().join(' ') });
  if (!(await Promise.all(jobs)).every(Boolean)) return false;
  storage.removeItem(OLD);
  return true;
}
