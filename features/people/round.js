// Who is out today and what is known about them. Profiles are read through the server half, two at a time; whoever is not to be shown is left out, and the
// lot falls on somebody else instead.
import { keyOf, pageOf } from './address.js';
import { chooseToday, sentAway } from './choose.js';
import { codeOf } from './claim.js';
import { chooseQuote } from './quotes.js';
import { dayOf } from './keep.js';

const AT_ONCE = 2, TRIES = 24; // profiles asked at the same moment; and at most, before the street stays emptier
const PATIENCE = 3, SOON = 15 * 60_000; // failures after which a network is left in peace, and for how long
const NO = { away: 'no', words: 'has said no to this city' };

/** @param {{ask:Function, keep:object, changed:()=>void, now?:()=>number}} o changed: somebody came, went, or says something else */
export function createRound({ ask, keep, changed, now = Date.now }) {
  let lists = { organisations: [], persons: [], from: null }, trouble = '', chosen = [], asked = 0, listed = false, day = dayOf(now());
  const known = new Map(), out = new Map(), running = new Map(); // key -> profile; key -> why nobody comes: { away, words, at }; key -> question
  const codeFor = (person) => codeOf(pageOf(person) ?? '');

  /** An invented profile comes with its entry in the vault, and nobody on the network is asked about it. */
  const invented = (person) => ({ key: keyOf(person), network: 'invented', handle: person.handle, name: person.name, url: null, about: String(person.invented?.about ?? ''), note: '', code: '', claimed: person.invented?.claimed === true, quotes: true, linksOnly: false, read: person.invented?.posts?.length ?? 0,
    posts: (Array.isArray(person.invented?.posts) ? person.invented.posts : []).filter((p) => p && typeof p.text === 'string').map((p, i) => ({ id: `${keyOf(person)} ${i}`, source: 'invented', url: null, author: { name: person.name, handle: person.handle }, text: p.text, time: p.time, lang: 'en', links: [], pictures: 0, card: null })), at: now(), until: now() + 864e5 });

  /** @returns {Promise<object>} the profile, or { away, words } */
  function read(person) {
    const key = keyOf(person), stays = (why) => { known.delete(key); out.set(key, { ...why, network: person.network, at: now() }); return out.get(key); };
    if (known.has(key)) return Promise.resolve(known.get(key));
    if (person.network === 'invented') { known.set(key, invented(person)); return Promise.resolve(known.get(key)); }
    if (!running.has(key)) running.set(key, ask('profile', { of: key }).then((profile) => {
      if (profile.away === 'no') keep.saysNo(codeFor(person));
      if (profile.away) return stays(profile);
      // A "no" that has gone from the profile still counts. Only the line of this city in the same profile takes it back.
      if (keep.said().has(codeFor(person)) && !profile.claimed) return stays(NO);
      known.set(key, profile); out.delete(key); trouble = '';
      if (person.added) keep.called(key, profile.name);
      return profile;
    }).catch((error) => { trouble = error.message; return stays({ away: 'failed', words: error.message }); }).finally(() => running.delete(key)));
    return running.get(key);
  }

  function everybody() {
    const mine = keep.added(), keys = new Set(mine.map(keyOf)), no = keep.said(), groups = new Set(lists.organisations.map(keyOf));
    // The lot does not fall on somebody who has said no. Whoever the visitor has named is read again each day: they may have claimed their profile since.
    return [...mine, ...[...lists.persons, ...lists.organisations].filter((p) => !keys.has(keyOf(p)) && !no.has(codeFor(p)))].map((p) => ({ ...p, organisation: groups.has(keyOf(p)) || p.invented?.organisation === true }));
  }
  function choose() {
    const failures = (network) => [...out.values()].filter((o) => o.away === 'failed' && o.network === network).length;
    chosen = keep.off ? [] : chooseToday({ people: everybody().filter((p) => !out.has(keyOf(p)) && (known.has(keyOf(p)) || failures(p.network) < PATIENCE)), rules: keep.rules(), met: keep.met(), day });
  }
  /** Asks for whoever is chosen and not known yet, and chooses again when somebody stays away. */
  async function fill() {
    choose(); changed();
    const next = chosen.filter((c) => !known.has(c.key) && !running.has(c.key)).slice(0, Math.max(0, AT_ONCE - running.size));
    if (!next.length || asked >= TRIES) return;
    asked += next.length;
    await Promise.all(next.map(async (c) => { await read(c.person); await fill(); }));
  }

  const self = {
    get trouble() { return trouble; },
    get from() { return lists.from; },
    get counts() { return { organisations: lists.organisations.length, persons: lists.persons.length, mine: keep.added().length }; },
    get busy() { return !listed || running.size > 0; },
    async start() {
      try { lists = await ask('list'); } catch (error) { trouble = error.message; }
      listed = true;
      await fill();
    },
    /** After the visitor has added, removed or sent away somebody. */
    again() { asked = 0; return fill(); },
    /** Now and then: it may be another day, a profile may have been kept for its day, and a network that did not answer may do so again. */
    tick() {
      const t = now(), late = dayOf(t) !== day;
      if (late) { day = dayOf(t); known.clear(); out.clear(); }
      const gone = [...known].filter(([, p]) => p.until <= t).map(([key]) => key), better = [...out].filter(([, o]) => o.away === 'failed' && o.at + SOON <= t).map(([key]) => key);
      for (const key of gone) known.delete(key);
      for (const key of better) out.delete(key);
      return late || gone.length || better.length ? self.again() : null;
    },
    /** Those who are out: with their profile, so that there is something to read. */
    here: () => chosen.filter((c) => known.has(c.key)).map((c) => ({ ...c, profile: known.get(c.key), organisation: c.person.organisation })),
    find: (key) => self.here().find((c) => c.key === key) ?? null,
    /** For somebody the visitor wants to know about, whether or not they are out today. */
    async look(key) { const person = everybody().find((p) => keyOf(p) === key); if (!person) return null; out.delete(key); const answer = await read(person); choose(); changed(); return answer; },
    known: (key) => known.get(key) ?? out.get(key) ?? null,
    sent: (person) => sentAway(person, keep.rules(), day),
    /** Only from posts that may be shown. */
    quote: (key) => { const p = known.get(key); return p?.posts.length ? chooseQuote(p.posts.map((post) => ({ ...post, url: post.url ?? 'invented' })), { now: now() }) : null; },
    forget(key) { known.delete(key); out.delete(key); },
    walked: () => keep.walked(day, self.here().map((c) => c.key)),
  };
  return self;
}
