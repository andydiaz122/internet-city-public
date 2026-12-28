// Real posts and people, through the networks' own public interfaces (docs/WEB.md). Each network lives in a file of its own and
// speaks one language here: Post and Profile, and errors with a sentence a visitor can read.
import { createCache } from '../cache.mjs';
import { CityError } from '../lookups.mjs';
import { checkUrl } from '../urlPolicy.mjs';
import { createBluesky } from './bluesky.mjs';
import { createGitHub } from './github.mjs';
import { createHackerNews } from './hackernews.mjs';
import { createMastodon } from './mastodon.mjs';
import { createQuestions } from './questions.mjs';
import { createX } from './x.mjs';
import { createPaidX } from './xPaid.mjs';

/** @param {{fetchJson:Function, safeFetch:Function, cacheDir?:string|null, policy?:object, env?:object, now?:()=>number, log?:(text:string)=>void}} o
 *    cacheDir: a folder of our own; null keeps answers in memory only. policy: { checkUrl, resolvePublic }, for tests with a pretend internet
 *  @returns {{feed(source:string, params?:object):Promise<{posts:object[]}>, post(url:string):Promise<object>, profile(of:string):Promise<object>}} */
export function createFeeds({ fetchJson, safeFetch, cacheDir = null, policy, env = process.env, now = Date.now, log = console.warn }) {
  const cache = createCache({ dir: cacheDir, now, log });
  const questions = { ...createQuestions({ fetchJson, safeFetch, cache, policy }), now }, token = String(env.X_BEARER_TOKEN ?? '').trim();
  const networks = new Map(Object.entries({
    x: createX({ ...questions, paid: token ? createPaidX({ ...questions, token }) : null }),
    bluesky: createBluesky(questions), hackernews: createHackerNews(questions), mastodon: createMastodon(questions), github: createGitHub(questions),
  }));

  /** A network that changes its answers must not leave the visitor with a riddle, nor us without a trace. */
  async function careful(who, work) {
    try { return await work(); } catch (error) {
      if (error instanceof CityError) throw error;
      log(`feeds: ${who}: ${error.stack || error}`);
      throw new CityError(502, 'unexpected', `${who} answered in a way this city does not understand.`);
    }
  }

  return {
    /** params: { limit } and for Bluesky and Mastodon { of }: one person's posts instead of what everybody reads */
    async feed(source, params = {}) {
      const network = networks.get(String(source));
      if (!network) throw new CityError(404, 'no_feed', 'There is no such feed. There are bluesky, hackernews and mastodon.');
      if (!network.feed) throw new CityError(404, 'no_feed', `${network.name} does not give out a feed.`);
      return careful(network.name, async () => ({ posts: await network.feed(params ?? {}) }));
    },
    async post(address) {
      const typed = String(address ?? '').trim();
      let url;
      try { url = checkUrl(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`); } catch (error) { throw new CityError(400, error.code || 'not_an_address', error.message); }
      for (const network of networks.values()) {
        const found = network.reads?.(url);
        if (found) return careful(network.name, () => network.post(found));
      }
      throw new CityError(400, 'not_a_post', 'That is not the address of a post on X, Bluesky, Mastodon or Hacker News.');
    },
    /** options: { posts }: how many of the latest posts, 10 if nobody says */
    async profile(of, options = {}) {
      const [, source, name] = String(of ?? '').trim().match(/^([a-z]+):@?(\S{1,320})$/i) || [], network = networks.get(source?.toLowerCase());
      if (!network?.profile) throw new CityError(400, 'not_a_person', 'People are looked up as x:name, bluesky:name.bsky.social, mastodon:name@server or github:name.');
      return careful(network.name, () => network.profile(name, options));
    },
  };
}
