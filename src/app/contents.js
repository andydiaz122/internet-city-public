// What hangs in the window of a house for an address: the page itself, a film, an old copy, or a paper that says why not.
import { isProgram, meaning } from '../web/address.js';
import * as api from '../web/api.js';
import { drawProfile, profileElement } from '../web/cards.js';
import { filmContent, filmOf } from '../web/cinema.js';
import { ANY_SITE } from '../web/frame.js';
import { message, notice, paper, trouble } from '../web/papers.js';
import { ELSEWHERE, FIRM } from '../web/stream.js';

/** The site would not talk to our program, or not in time. The visitor's own browser may well be let in. */
const SHY = new Set(['refused', 'timeout', 'unreachable', 'too_big', 'redirects', 'busy']);
const DECIDED = new Set(['outside', 'robot_check', 'refused']); // what a site has decided is no fault, and the paper for it says so
const OURS = new Set(['timeout', 'busy', 'closed', 'gone', 'broken', 'unavailable', 'no_chrome', 'no_start', 'no_page', 'not_yet']); // the private browser has a trouble of its own; the visitor's is none the worse for it
const QUICK = { quick: true }; // nobody waits for the private browser to find out whether it is let in: the page itself will say so

export const hostOf = (url) => new URL(url).host.replace(/^www\./, '');

/** A site's own name if it is short enough for a sign, else its address. */
export function shortName(info) {
  const title = (info.title || '').split(/\s[|–—·:-]\s/)[0].trim();
  return title && title.length <= 28 ? title : hostOf(info.url);
}

/** @param {{outside:(url:string)=>void, follow:(url:string)=>void, web?:object, anySite?:boolean}} o  web: the questions of web/api.js;
 *    anySite: every site can be shown, as in the app */
export function createContents({ outside, follow, web = api, anySite = ANY_SITE }) {
  /** A program on this computer. Only the visitor's own browser ever looks at it, so its window shows a paper until somebody steps inside. */
  const program = (url) => ({ ...message(hostOf(url), url, 'A program on this computer. Step inside to use it.'), element: undefined, waits: true, years: false });

  /** What always hangs there. A shop with an old copy of a site (see sites.js) stays in that year. */
  function usual({ url, name, via, reason, copy, year, heavy }) {
    if (isProgram(url)) return program(url);
    if (copy) return { url: copy, address: url, year, title: name, via: 'live', waiting: `${hostOf(url)} as it was in ${year}, from the Internet Archive. Old copies take a moment.` };
    if (anySite) return { url, title: name, via: 'live', heavy };
    return via === 'outside' ? notice({ url, name }, reason, { outside }) : { url, title: name, via, heavy };
  }

  /** What hangs there while somebody looks at one address of that house, or null when that is the usual page. */
  async function at(site, url) {
    const film = filmOf(url), { pathname, search } = new URL(url);
    if (film) return filmContent(film, { anySite });
    if (url === site.url || (pathname === '/' && !search)) return null;
    if (isProgram(url)) return program(url);
    if (anySite) return { url, title: site.name, via: 'live' };
    if (site.id === 'x') return null;
    if (site.id === 'youtube') return { url, title: site.name, via: 'stream', years: false };
    // Many sites allow frames on some pages only, so a page of a site we show live is looked at first.
    const info = site.via === 'live' && (await web.site(url, QUICK).catch(() => null));
    if (!info) return usual({ ...site, url, copy: null });
    return info.url === site.url ? null : usual({ ...info, name: shortName(info) });
  }

  /** What a site says about itself. In the app a house needs no more than an address, so a site that says nothing gets one too. */
  async function ask(url) {
    try { return await web.site(url, QUICK); } catch (error) { if (!anySite || !SHY.has(error.code)) throw error; return { url, title: '', via: 'live' }; }
  }

  /** Resolves with what is certain about a site that was `unsure` when asked quickly, or with null when nothing has changed. */
  async function certain({ url, via, unsure }) {
    if (!unsure || anySite) return null;
    const info = await web.site(url).catch(() => null);
    return info && info.via !== via ? { via: info.via, reason: info.reason } : null;
  }

  /** The page behind an address as it is now, for a shop that usually shows an old copy. */
  async function today(url) {
    const info = await web.site(url, QUICK);
    return usual({ ...info, name: shortName(info) });
  }

  /** The same address in another year, from the Internet Archive. */
  async function inYear(url, year) {
    const was = year < 2023 ? url.replace(/^(https?:\/\/)(www\.)?x\.com\//, '$1twitter.com/') : url; // x.com was somebody else's address then
    const copy = await web.archive(was, year);
    return { url: copy.url, title: hostOf(was), via: 'live', found: copy.year, waiting: wait(was, year) };
  }
  const wait = (url, year) => `Looking for ${hostOf(url)} as it ${year ? `was in ${year}. The Internet Archive keeps old copies; fetching one` : 'is today. That'} can take a moment.`;

  return {
    usual, at, ask, certain, today, inYear,
    waiting: (url, year) => message(hostOf(url), url, wait(url, year)),
    failed: (url, error) => message(hostOf(url), url, error.message),
    /** What hangs in the place of a page that the private browser could not bring.  @param {{code:string, message:string}} error  @param {()=>void} again */
    troubled({ url, name }, { code, message: words }, again) {
      if (DECIDED.has(code)) return notice({ url, name }, words, { outside });
      return trouble(hostOf(url), url, words, [
        ...(FIRM.has(code) || !(ELSEWHERE.has(code) || OURS.has(code)) ? [] : [{ text: 'Try again', run: again }]),
        ...(ELSEWHERE.has(code) || OURS.has(code) ? [{ text: 'Open this page in your browser', run: () => outside(url) }] : []),
      ]);
    },
    silent: (url, again) => ({ years: false, ...message(hostOf(url), url, 'No program answers here just now. Start it, then ', { text: 'try again', run: again }) }),
    profile: (profile) => ({
      years: false,
      ...paper(profile.name, profile.url, () => { const e = profileElement(profile, { onLink: (link) => follow(link, meaning(link, profile)) }); e.style.position = 'absolute'; e.style.inset = '0'; return e; }),
      picture: (width, height) => drawProfile(profile, { width, height }),
    }),
  };
}
