// What the city has to know about a site before it can build a house for it: its name, its colour, and how it may be shown.
//   live     the site lets other pages show it
//   stream   it does not, so the private browser on this computer opens it
//   outside  it turns that browser away too, wants a login, or is a file: the visitor's own browser opens it
// What was seen is remembered for a day. What follows from it is decided anew each time, because it depends on our own address.
import { DAY, HOUR, createCache } from './cache.mjs';
import { safeFetch } from './fetch.mjs';
import { framing } from './framing.mjs';
import { CityError, within } from './lookups.mjs';
import { clean, pickIcon, readHtml } from './readHtml.mjs';
import { checkUrl, resolvePublic } from './urlPolicy.mjs';

const ACCEPT = { accept: 'text/html,application/xhtml+xml,*/*;q=0.5' };
const ENOUGH = 1_000_000; // bytes: what a page says about itself stands at its beginning (readHtml.mjs)
const PATIENCE = 12_000; // ms the private browser gets to say whether it is let in; its answer still counts next time
const GLANCE = 80; // ms for those who cannot wait: enough for an answer that is remembered
const memory = createCache();
const SHAPE = 2; // of what look() returns. Count up when that changes: yesterday's notes are still in .cache/

// Pages of these are never read, not even their titles (see docs/WEB.md). Their own frames for single posts may be shown.
const LEFT_ALONE = { 'x.com': 'X', 'twitter.com': 'X', 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok', 'reddit.com': 'Reddit' };
const OFFICIAL_FRAMES = new Set(['platform.twitter.com', 'publish.twitter.com', 'embed.reddit.com']);

/** The name of the site if its pages are left alone, otherwise null. */
export function leftAlone(url) {
  const host = new URL(url).hostname;
  if (OFFICIAL_FRAMES.has(host)) return null;
  return Object.entries(LEFT_ALONE).find(([known]) => host === known || host.endsWith(`.${known}`))?.[1] ?? null;
}
class LeftAlone extends Error { constructor(url) { super('left alone'); this.url = url; } }

const short = (url) => new URL(url).hostname.replace(/^www\./, '');
export const onlyOutside = (url) => `${short(url)} does not let other pages show it, so it opens in your own browser.`;

/** @param {string} address
 *  @param {{quick?:boolean, fetch?:typeof safeFetch, policy?:{checkUrl:Function, resolvePublic:Function}, probe?:null|((url:string)=>Promise<{ok:boolean, reason?:string, title?:string}>), ancestor?:string, cache?:object, patience?:number, log?:Function}} o
 *    quick: do not wait for the private browser, which may need many seconds; probe: asks it; ancestor: the origin of the page that would hold the frame
 *  @returns {Promise<{url:string, host:string, title:string, name:string, description:string, via:'live'|'stream'|'outside', reason:string, colour:string|null, icon:string|null, status:number, unsure?:true}>}
 *    unsure: only after a quick question. The private browser is still finding out; "stream" may become "outside" */
export async function siteInfo(address, { quick = false, fetch = safeFetch, policy = { checkUrl, resolvePublic }, probe = null, ancestor = 'http://127.0.0.1:4646', cache = memory, patience = PATIENCE, log = console.warn, own = null } = {}) {
  const url = policy.checkUrl(address), asked = withoutHash(url);
  if (leftAlone(url)) return untouched(url.href);
  let page, second = null, unsure = false;
  try {
    page = await cache.remember(`page ${SHAPE} ${asked}`, () => look(asked, { fetch, policy, own }));
  } catch (error) {
    if (error instanceof LeftAlone) return untouched(error.url); // a short link led there
    if (!MAYBE_ONLY_US.has(error.code)) throw error;
    // Some sites leave programs waiting, or send everybody without cookies in circles. A browser may still get an answer.
    second = await askBrowser(asked);
    if (!second) throw error;
    page = { url: asked, status: 0, refused: true, title: '', name: '', description: '', colour: null, icon: null };
  }
  const who = short(page.url), allowed = !page.refused && framing(page.rules, { page: page.url, ancestor }).allowed;
  if (page.file) return tell('outside', `This address of ${who} is a file and not a page, so it opens in your own browser.`);
  if (page.status === 401 || (page.signIn && !allowed)) return tell('outside', `${who} asks you to sign in first, so it opens in your own browser.`);
  if (allowed) return tell('live', `${who} lets other pages show it.`);
  second ??= await askBrowser(page.url, quick);
  const closed = 'does not let other pages show it';
  if (second && !second.ok) return tell('outside', `${who} ${page.refused ? '' : `${closed} and `}${TURNED_AWAY[second.reason] ?? 'cannot be shown by the private browser'}, so it opens in your own browser.`);
  return tell('stream', `${who} ${!page.refused ? closed : page.status ? 'turned our question away' : 'did not answer our question'}, so a private browser on this computer opens it.`);

  function tell(via, reason) {
    const final = new URL(page.url), name = page.name || short(final);
    if (!final.hash) final.hash = url.hash; // a redirect keeps the part behind the #, as in a browser
    const title = page.title || clean(second?.ok ? String(second.title || '') : '', 200) || name;
    return { url: final.href, host: final.hostname, title, name, description: page.description, via, reason, colour: page.colour, icon: page.icon, status: page.status, ...(page.house && { house: page.house }), ...(unsure && { unsure }) };
  }

  /** Whether the private browser is let in, or null when it cannot tell. */
  async function askBrowser(target, hurry = false) {
    if (!probe) return null;
    const answer = cache.remember(`probe ${target}`, async () => {
      const { ok, reason, title } = await probe(target);
      if (!ok && PASSING.has(reason)) throw new CityError(503, 'passing', `it met with a passing trouble (${reason})`);
      return { ok, reason, title };
    }, { keep: ({ ok }) => (ok ? DAY : HOUR) }); // a site that was in a bad mood gets another chance soon
    try { return await within(hurry ? GLANCE : patience, answer, 'it took too long'); } catch (error) {
      answer.catch(() => {}); // it goes on, and is remembered when it ends well after all
      unsure = hurry && error.code === 'timeout';
      if (error.code !== 'unavailable' && !unsure) log(`The private browser cannot tell whether ${short(target)} lets it in: ${error.message}`);
      return null;
    }
  }
}

const MAYBE_ONLY_US = new Set(['timeout', 'unreachable', 'redirects']);
// What localBrowser.mjs says when it was not let in, as the middle of a sentence ...
const TURNED_AWAY = { robot_check: 'stops automated browsers with a robot check', refused: 'turns automated browsers away', empty: 'shows automated browsers an empty page' };
// ... and what may be over in a minute and therefore decides nothing.
const PASSING = new Set(['timeout', 'unreachable', 'trouble', 'busy', 'script', 'not_yet', 'no_page']);
const withoutHash = (url) => { const copy = new URL(url); copy.hash = ''; return copy.href; };

function untouched(url) {
  const { hostname } = new URL(url), name = leftAlone(url);
  return { url, host: hostname, title: name, name, description: '', via: 'outside', reason: onlyOutside(url), colour: null, icon: null, status: 0 };
}

/** One look at the page: everything we keep about it, as plain data. */
async function look(url, { fetch, policy, own }) {
  const guarded = { ...policy, checkUrl(text) { const next = policy.checkUrl(text); if (leftAlone(next)) throw new LeftAlone(next.href); return next; } };
  const answer = await fetch(url, { headers: ACCEPT, policy: guarded, maxBytes: ENOUGH, firstPart: true });
  const { headers, status, url: final } = answer, type = String(headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  // This is how sites turn programs away; what such an answer says about frames need not hold for the page itself.
  const refused = [403, 406, 429, 503, 999].includes(status) || 'cf-mitigated' in headers;
  const isPage = !type || /^(text\/html|application\/xhtml\+xml)$/.test(type);
  const said = isPage && !refused ? readHtml(answer.body, headers['content-type']) : null;
  return {
    url: final, status, refused, signIn: final !== url && isSignIn(final),
    file: !refused && (/^\s*attachment/i.test(headers['content-disposition'] || '') || !(isPage || SHOWN.test(type))),
    rules: { 'x-frame-options': headers['x-frame-options'], 'content-security-policy': headers['content-security-policy'] },
    title: said?.title || (isPage ? '' : fileName(final)), name: said?.name || '', description: said?.description || '', colour: said?.colour || null, icon: said ? iconOf(said, final, policy) : null,
    house: said && status === 200 ? await ownWords(final, { fetch, policy: guarded, own }) : null,
  };
}
/** What the website itself says about its house, if it has the file for it (features/worlds/house.js). Most have none, and nobody waits long. */
async function ownWords(page, { fetch, policy, own }) {
  try {
    const file = await own?.();
    if (!file) return null;
    const { status, body } = await fetch(new URL(file.path, page).href, { headers: { accept: 'application/json' }, policy, maxBytes: file.most, redirects: 0, timeout: 2500 });
    return status === 200 ? file.read(body.toString('utf8')) : null;
  } catch { return null; }
}

/** What Chrome shows in a sandboxed frame besides pages. PDF is not among them. */
const SHOWN = /^(text\/(?!csv|calendar|vcard|rtf|tab-)|image\/|audio\/|video\/|application\/(json|xml|[\w.+-]+\+(json|xml))$)/;
const isSignIn = (url) => { const { hostname, pathname } = new URL(url); return /^(accounts?|login|signin|auth|sso|id)\./.test(hostname) || /(^|[/_.-])(log-?in|sign-?in|sso|authorize)([/_.?-]|$)/i.test(pathname); };
const fileName = (url) => { const last = new URL(url).pathname.split('/').pop(); try { return clean(decodeURIComponent(last), 200); } catch { return last; } };

function iconOf(said, page, policy) {
  const icon = pickIcon(said, page);
  try { return icon && policy.checkUrl(icon).href; } catch { return null; }
}
