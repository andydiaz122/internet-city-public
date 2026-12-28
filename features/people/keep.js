// What this part keeps about its visitor, all of it in the vault: whom they have added, whom they have sent away, which posts they found good, who walked on
// which day, and the codes of those who said no. Never a text somebody else has written.
import { fromKey, keyOf, readProfile } from './address.js';
import { sentAway } from './choose.js';

const MET = 'people met', NO = 'people no', GOOD = 'people good ', OFF = 'people off', DAYS = 3;
export const dayOf = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function createKeep(me, { now = Date.now } = {}) {
  const note = (id) => me.all('note').find((e) => e.id === id)?.value ?? null, strings = (list) => (Array.isArray(list) ? list.filter((s) => typeof s === 'string') : []);
  /** The vault may refuse, or be out of reach: then the visitor hears it, and nothing pretends to have been kept. */
  const put = async (kind, value, more) => { try { await me.put(kind, value, more).saved; return null; } catch (error) { return error.message || 'That could not be kept.'; } };
  const noted = (id, value) => put('note', value, { source: 'you', id });
  const self = {
    ready: () => me.load('note').catch(() => {}),
    /** Entries from anywhere: another program may have written them, or an old version of this one. */
    added: () => me.all('person').flatMap(({ value }) => {
      const account = [value?.accounts].flat().find(Boolean), who = fromKey(typeof account === 'string' ? account : `${account?.network}:${account?.handle}`);
      return who && typeof value.name === 'string' ? [{ ...who, name: value.name, fields: strings(value.fields), added: true, ...(who.network === 'invented' && value.profile && typeof value.profile === 'object' ? { invented: value.profile } : {}) }] : [];
    }),
    rules: () => me.all('rule').map((e) => e.value).filter((r) => r && typeof r === 'object'),
    met: () => { const days = note(MET)?.days; return (Array.isArray(days) ? days : []).filter((d) => d && typeof d.day === 'string').map((d) => ({ day: d.day, keys: strings(d.keys) })); },
    said: () => new Set(strings(note(NO)?.codes)),
    good: (key) => note(GOOD + key)?.post ?? null,
    get off() { return Boolean(note(OFF)); },
    /** Changes whenever something changes that decides who walks here or what they say; not when somebody has merely walked. */
    state: () => JSON.stringify([self.added(), self.rules(), self.off, me.all('note').filter((e) => String(e.id).startsWith(GOOD)).map((e) => [e.id, e.value?.post])]),

    async add(typed) {
      const who = readProfile(typed);
      if (who.no) return { no: who.no };
      const key = keyOf(who);
      if (self.added().some((p) => keyOf(p) === key)) return { no: `@${who.handle} is on your list already.` };
      for (const e of self.away()) if (sentAway(who, [e.value], '')) me.remove('rule', e.id); // whoever is asked back comes
      const failed = await put('person', { name: `@${who.handle}`, accounts: [{ network: who.network, handle: who.handle }] }, { source: 'you', id: key });
      return failed ? { no: failed } : { key };
    },
    /** The name on the list is the one the profile gives itself, once it has been read. */
    async called(key, name) { const old = me.all('person').find((e) => e.id === key); if (old && name && old.value.name !== name) await put('person', { ...old.value, name: String(name).slice(0, 120) }, { source: 'you', id: key }); },
    remove(key) { me.remove('person', key); me.remove('note', GOOD + key); },
    away: () => me.all('rule').filter((e) => e.value?.what === 'never' && e.value.of === 'author' && String(e.id).startsWith('people ')),
    never: (person) => { const key = keyOf(person); me.remove('note', GOOD + key); return put('rule', { what: 'never', of: 'author', name: person.handle }, { source: 'you', id: `people ${key}` }); },
    comeAgain: (id) => me.remove('rule', id),
    mark: (key, post) => (post ? noted(GOOD + key, { post }) : me.remove('note', GOOD + key)),
    saysNo: (code) => (self.said().has(code) ? null : noted(NO, { codes: [...self.said(), code].slice(-2000) })),
    walked(day, keys) { const before = self.met(), today = before.find((d) => d.day === day); if (keys.length && !keys.every((k) => today?.keys.includes(k))) return noted(MET, { days: [{ day, keys: [...new Set([...(today?.keys ?? []), ...keys])].slice(0, 100) }, ...before.filter((d) => d.day !== day)].slice(0, DAYS) }); return null; },
    turn: (on) => (on ? me.remove('note', OFF) : noted(OFF, { since: dayOf(now()) })),
  };
  return self;
}
