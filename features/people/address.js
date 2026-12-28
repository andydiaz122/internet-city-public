// Which public profile somebody means: a handle, or the address of a profile page. Page and server read it the same way.
const HOST = /^(?=.{4,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z][a-z\d-]{1,62}$/i, NAME = /^[\w.-]{1,64}$/, DID = /^did:[a-z]+:[\w.:%-]{1,200}$/i;
/** People write @name there as well, but these are no Mastodon servers. */
const OTHERS = /(^|\.)(instagram\.com|threads\.(net|com)|facebook\.com|tiktok\.com|reddit\.com|youtube\.com|github\.com|medium\.com|substack\.com|patreon\.com|ycombinator\.com)$/i;
export const NETWORKS = Object.freeze({ bluesky: 'Bluesky', mastodon: 'Mastodon', x: 'X', invented: 'nowhere: it is invented' });
const EXAMPLE = 'Write a handle, such as @name.bsky.social or @name@mastodon.social, or the address of a profile page.';

export const keyOf = ({ network, handle }) => `${network}:${String(handle).replace(/^@/, '').toLowerCase()}`;
/** Its page on its own network, and the text its code is made from. Null for somebody invented. */
export function pageOf({ network, handle }) {
  const name = String(handle).replace(/^@/, '').toLowerCase();
  if (network === 'bluesky') return `https://bsky.app/profile/${name}`;
  if (network === 'x') return `https://x.com/${name}`;
  const [who, host] = name.split('@');
  return network === 'mastodon' && host ? `https://${host}/@${who}` : null;
}
/** 'bluesky:name.example' -> { network, handle } or null */
export function fromKey(key) {
  const [, network, handle] = /^(bluesky|mastodon|x|invented):(\S{1,320})$/.exec(String(key ?? '')) ?? [];
  if (!network) return null;
  const good = { bluesky: () => HOST.test(handle) || DID.test(handle), mastodon: () => { const [who, host, more] = handle.split('@'); return NAME.test(who) && HOST.test(host ?? '') && more === undefined && !OTHERS.test(host); }, x: () => /^\w{1,15}$/.test(handle), invented: () => /^[\w.-]{1,64}$/.test(handle) };
  return good[network]() ? { network, handle: handle.toLowerCase() } : null;
}

/** @returns {{network:string, handle:string}|{no:string}} no: a sentence for whoever typed it */
export function readProfile(typed) {
  const text = String(typed ?? '').trim();
  if (!text) return { no: EXAMPLE };
  const made = (network, handle) => fromKey(`${network}:${handle}`) ?? { no: `That is no name on ${NETWORKS[network]}. ${EXAMPLE}` };
  if (/^@[^@\s/]+@[^@\s/]+$/.test(text)) return made('mastodon', text.slice(1));
  if (/^[^@\s/]+@[^@\s/]+$/.test(text)) return { no: 'That looks like a mail address, so nobody was asked. Names on Mastodon begin with @, such as @name@mastodon.social.' };
  if (/^@[^\s/@]+$/.test(text)) return HOST.test(text.slice(1)) ? made('bluesky', text.slice(1)) : made('x', text.slice(1));
  if (HOST.test(text)) return made('bluesky', text);
  const address = /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`, url = /\s/.test(text) || !URL.canParse(address) ? null : new URL(address);
  if (!url || !/^https?:$/.test(url.protocol) || !HOST.test(url.hostname) || url.username) return { no: EXAMPLE };
  const host = url.hostname.replace(/^(www|mobile|m)\./, ''), [first = '', second = '', third = ''] = url.pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return ''; } });
  if (/(^|\.)linkedin\.com$/.test(host)) return { no: 'LinkedIn lets no program read its profiles, so nobody from there walks here.' };
  if (host === 'bsky.app') return first === 'profile' && second ? made('bluesky', second) : { no: 'That page of Bluesky is not a profile.' };
  if (host === 'x.com' || host === 'twitter.com') return first ? made('x', first.replace(/^@/, '')) : { no: 'That page of X is not a profile.' };
  if (OTHERS.test(host)) return { no: `This city reads profiles on Bluesky and Mastodon, not on ${host}.` };
  if (first.startsWith('@')) return made('mastodon', first.slice(1).includes('@') ? first.slice(1) : `${first.slice(1)}@${host}`);
  if (first === 'users' && second && !third) return made('mastodon', `${second}@${host}`);
  return { no: 'That is an address, but not one of a profile on Bluesky or Mastodon.' };
}
