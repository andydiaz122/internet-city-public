// Reads one public profile through the city's feeds and hands on only what may be shown. Whoever asks not to be found, or not to be here, is not there: the page
// learns that this is so and nothing else about them.
import { createFeeds } from '../../server/feeds/index.mjs';
import { plainText } from '../../server/feeds/html.mjs';
import { CityError } from '../../server/lookups.mjs';
import { fromKey, keyOf, pageOf } from './address.js';
import { codeOf, readClaim } from './claim.js';
import { showable } from './fit.js';

const LATEST = 20; // posts that are read
const LOOKUP = /\/api\/v1\/accounts\/lookup\?/, ON_X = /^https:\/\/api\.x\.com\/2\/users\/by\/username\//;
/** What each network calls a wish to be left alone. */
const WISHES = { signed_in: 'asks to be shown only to people who are signed in there', marked: 'is marked there as not for everybody', private: 'is not public', unlisted: 'asks not to be found by programs or strangers', no: 'has said no to this city' };

/** @param {{fetchJson:Function, safeFetch:Function, policy?:object, env?:object, now?:()=>number, log?:Function, feeds?:object}} o feeds: tests bring their own
 *  @returns {(key:string)=>Promise<object>} */
export function createReading({ fetchJson, safeFetch, policy, env = process.env, now = Date.now, log, feeds }) {
  const flags = new Map(); // the id of a profile -> what its owner wants, which the city's feeds do not hand on
  const watching = async (url, options) => {
    const answer = await fetchJson(url, options);
    if (LOOKUP.test(String(url)) && answer?.url) flags.set(answer.url, { unlisted: answer.discoverable !== true || answer.noindex === true, answers: answer.indexable === true, fields: (Array.isArray(answer.fields) ? answer.fields : []).map((f) => `${plainText(String(f?.name ?? '')).text}: ${plainText(String(f?.value ?? '')).text}`) });
    if (ON_X.test(String(url)) && answer?.data?.protected === true) flags.set(`x:${answer.data.id}`, { closed: true });
    return answer;
  };
  const read = feeds ?? createFeeds({ fetchJson: watching, safeFetch, policy, env, now, log });
  const away = (reason) => ({ away: reason, words: WISHES[reason] });

  return async function reading(key) {
    const who = fromKey(key);
    if (!who || who.network === 'invented') throw new CityError(400, 'not_a_person', 'That is not a public profile on Bluesky or Mastodon.');
    if (who.network === 'x' && !String(env.X_BEARER_TOKEN ?? '').trim()) throw new CityError(403, 'no_key', 'X lets a program read profiles only with a paid key. Without one of your own in X_BEARER_TOKEN nobody from X walks here.');
    let profile;
    try { profile = await read.profile(key, { posts: LATEST }); } catch (error) { if (error.code in WISHES) return away(error.code); throw error; }
    const page = pageOf(who), wish = flags.get(profile.id);
    flags.delete(profile.id);
    // A server that says nothing about these wishes may be an old one, or none of this kind: then nobody can know, and silence is right.
    if (who.network === 'mastodon' && (!wish || wish.unlisted)) return away('unlisted');
    if (wish?.closed) return away('private');
    const claim = readClaim([profile.bio, ...(wish?.fields ?? [])], page);
    if (claim.no) return away('no');
    const posts = claim.quotes ? showable((profile.posts ?? []).slice(0, LATEST), { now: now() }) : [];
    return {
      key: keyOf(who), network: who.network, handle: profile.handle || who.handle, name: profile.name || who.handle, url: profile.url || page, about: String(profile.bio ?? '').slice(0, 1000), note: profile.note || '',
      code: codeOf(page), claimed: claim.claimed, quotes: claim.quotes, linksOnly: claim.linksOnly, read: (profile.posts ?? []).length,
      posts: posts.map(({ id, source, url, author, text, time, lang, links = [], images = [], card = null }) => ({ id, source, url, author: { name: author?.name ?? '', handle: author?.handle ?? '' }, text, time, lang, links: links.map((l) => ({ url: l.url, text: l.text, at: l.at })), pictures: images.length, card: card ? { url: card.url, title: card.title } : null })),
    };
  };
}
