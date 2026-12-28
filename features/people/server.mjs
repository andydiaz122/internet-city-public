// The server half: who there is, and what one public profile says. Every profile is asked for at most once a day, kept for that day, and forgotten.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createCache, DAY } from '../../server/cache.mjs';
import { CityError } from '../../server/lookups.mjs';
import { fromKey, keyOf, readProfile } from './address.js';
import { createReading } from './reading.mjs';

const OWN_LIST = '.local/people.json', MOST = 500, SOON = 15 * 60_000;
const words = (value, most) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '');

/** Whose profile a list means: by network and handle, or by the address of the page. */
const whose = ({ network, handle, address }) => (network ? fromKey(`${network}:${String(handle ?? '').replace(/^@/, '')}`) : readProfile(address));
/** What a list says, as far as it can be used: a name, and a profile there is a way to. */
export const usable = (list) => (Array.isArray(list) ? list : []).slice(0, MOST).flatMap((p) => { const who = p && typeof p === 'object' ? whose(p) : null; return who?.network && who.network !== 'invented' && words(p.name, 120) ? [{ ...who, name: words(p.name, 120), fields: (Array.isArray(p.fields) ? p.fields : []).map((f) => words(f, 40)).filter(Boolean).slice(0, 8) }] : []; });

export function create({ fetchJson, safeFetch, policy, folder, cacheDir = null, log = console.warn, env = process.env, now = Date.now, feeds, root = path.join(folder, '..', '..') }) {
  const cache = createCache({ dir: cacheDir, keep: DAY, now, log }), reading = createReading({ fetchJson, safeFetch, policy, env, now, log, feeds });

  async function list(file, missing) {
    let text;
    try { text = await fs.readFile(file, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') log(`people: ${path.basename(file)} cannot be read: ${error.code}`); return missing; }
    try { return usable(JSON.parse(text).people); } catch { log(`people: ${path.basename(file)} is no list.`); return missing; }
  }
  /** What went wrong on the way is asked again soon; what a network has answered, "no" included, holds for the day. */
  const once = (key) => cache.remember(`profile ${key}`, async () => {
    try { return { ...await reading(key), at: now() }; } catch (error) {
      if (!(error instanceof CityError)) throw error;
      return { failed: { status: error.status, code: error.code, message: error.message }, at: now() };
    }
  }, { keep: (answer) => (answer.failed && !['not_found', 'not_a_name', 'no_key'].includes(answer.failed.code) ? SOON : DAY) });

  return {
    answers: {
      list: async () => { const organisations = await list(path.join(folder, 'data/organisations.json'), []), own = await list(path.join(root, OWN_LIST), null); return { json: { organisations, persons: own ?? [], from: own ? OWN_LIST : null } }; },
      profile: async (query) => {
        const who = fromKey(query.get('of'));
        if (!who || who.network === 'invented') throw new CityError(400, 'not_a_person', 'That is not a public profile on Bluesky or Mastodon.');
        const answer = await once(keyOf(who));
        if (answer.failed) throw new CityError(answer.failed.status, answer.failed.code, answer.failed.message);
        return { json: { ...answer, until: answer.at + DAY } };
      },
    },
    close() { cache.forget(); },
  };
}
