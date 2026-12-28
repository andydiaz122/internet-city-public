// The line at the bottom left, where browsers used to show where a link goes: what you stand in front of, and what E does.
import { action, el, same } from './dom.js';
import { plain } from './words.js';
import { fitHosts, printAddress } from './addressText.js';

const MOST_LINKS = 9; // as many as there are digits

export function createFacingLine({ use, follow }) {
  const root = el('div', { class: 'paper facing', role: 'status', 'aria-live': 'polite', hidden: true });
  let shown = null;

  // On a telephone the verb stands alone at the right: there it loses its "to" or "at".
  const verbWords = (verb) => { const [, first, last] = /^(.*?)( (?:to|at))?$/.exec(verb); return [first, last && el('span', { class: 'particle' }, last)]; };

  function draw(f) {
    const near = f.near !== false; // from afar the mouse only points at it: that is a line to read, not one to click
    const verb = plain(f.verb, 40), title = plain(f.title, 90), post = f.kind === 'post';
    const links = near ? (f.links || []).slice(0, MOST_LINKS) : [];
    // A door says whose it is by its host. A post has a date there, an empty lot a few words.
    const more = f.address && !post ? printAddress(f.address, { brief: true, only: true }) : plain(f.line, 60);
    root.classList.toggle('far', !near);
    root.classList.toggle('nameless', f.kind === 'sign'); // "on this lot" is no name: where it stands first it gets a capital
    root.replaceChildren(
      el('p', {},
        near && el('kbd', {}, 'E'),
        near ? action(verbWords(verb), use, { class: 'link verb' }) : el('span', { class: 'verb' }, verb),
        title && el('span', { class: 'title' }, title),
        more && el('span', { class: 'to second' }, el('span', { class: 'dash' }, '— '), el('span', { class: 'fits' }, more))),
      ...(links.length ? [el('ol', { 'aria-label': post ? 'Links in this post' : 'What else you can do' }, links.map((l, i) => el('li', {},
        el('kbd', {}, String(i + 1)),
        el('button', { type: 'button', class: l.visited ? 'link fits visited' : 'link fits', title: l.act ? null : plain(l.text, 200), onclick: () => follow(l) }, l.act ? plain(l.text, 60) : printAddress(l.url, { brief: true })))))] : []));
    fitHosts(root);
  }
  return {
    root,
    /** True when there is something else to read now. */
    set(f) {
      if (same(f, shown)) return false;
      shown = f ? structuredClone(f) : null;
      root.hidden = !shown;
      if (shown) draw(shown); else root.replaceChildren();
      return true;
    },
    get now() { return shown; },
    /** The link with this digit: { url } leads somewhere, { act, text } does something with what you face. */
    link: (n) => (shown?.near !== false && shown?.links?.[n - 1]) || null,
  };
}
