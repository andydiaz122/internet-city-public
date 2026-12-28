// The address line while somebody types into it: one field, and under it what the text may mean.
import { action, el, isComposing } from './dom.js';
import { fitHosts, printAddress } from './addressText.js';
import { SLIPS, createFinder, entriesOf, suggest } from './suggest.js';

const PLACE_ORDER = ['square', 'timeline', 'com', 'org', 'localhost', 'home'];

/** @param o.town () => {sites, arms, visited(siteId)}, o.choose (row, {walk}), o.slip (name), o.again () => void: Enter on the untouched address */
export function createAddressField({ town, read, choose, slip, again }) {
  const list = el('div', { class: 'list', role: 'listbox', id: 'ui-suggestions', 'aria-label': 'Suggestions' });
  const input = el('input', {
    type: 'text', role: 'combobox', 'aria-label': 'Address: a site, a person, a place, or a few words', 'aria-controls': list.id, 'aria-expanded': 'true', 'aria-autocomplete': 'list',
    placeholder: 'A site, a person, or a few words', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', oninput: () => draw(), onkeydown: keys,
  });
  const words = el('div', { class: 'words' }, SLIPS.map((s) => action(s.name, () => slip(s.id))));
  const root = el('form', { class: 'asking', role: 'search', onsubmit: (e) => { e.preventDefault(); enter(false); } }, input, el('div', { class: 'paper under' }, list, words));
  let entries = [], find = () => [], rows = [], at = 0, original = '';

  const untouched = () => input.value === original || !input.value.trim();
  const places = () => PLACE_ORDER.map((id) => entries.find((e) => e.intent?.kind === 'place' && e.intent.id === id)).filter(Boolean);

  function draw() {
    rows = untouched() ? places() : suggest(input.value, { find, read, entries });
    at = untouched() ? -1 : 0;
    words.hidden = !untouched();
    list.replaceChildren(...rows.map((r, i) => el('div', { class: `row ${r.kind}`, role: 'option', id: `ui-row-${i}`, tabindex: '-1', onclick: (e) => choose(r, { walk: e.shiftKey }), onpointermove: () => mark(i) },
      el('span', { class: r.visited ? 'link visited' : 'link' }, r.name),
      r.line && el('span', { class: 'line second' }, r.line),
      r.kind !== 'place' && r.address && el('span', { class: 'fits' }, printAddress(r.address, { brief: true, only: r.kind === 'site' })))));
    fitHosts(list);
    mark(at);
  }
  function mark(i) {
    at = i;
    [...list.children].forEach((node, n) => node.setAttribute('aria-selected', String(n === at)));
    if (at >= 0 && list.children[at]) { input.setAttribute('aria-activedescendant', `ui-row-${at}`); list.children[at].scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  }
  function enter(walk) {
    if (at >= 0 && rows[at]) choose(rows[at], { walk });
    else again();
  }
  function keys(e) {
    if (isComposing(e)) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && !e.altKey && !e.metaKey && !e.ctrlKey && rows.length) { e.preventDefault(); mark(at < 0 ? (step > 0 ? 0 : rows.length - 1) : (at + step + rows.length) % rows.length); }
    if (e.key === 'Enter') { e.preventDefault(); enter(e.shiftKey); }
  }
  return {
    root, input,
    show({ text, now = '' } = {}) {
      const known = town();
      entries = entriesOf(known);
      find = createFinder(entries);
      original = now;
      input.value = text ?? now;
      draw();
    },
    focus() { input.focus({ preventScroll: true }); if (untouched()) input.select(); else input.setSelectionRange(input.value.length, input.value.length); },
    /** Puts the field into another line of the interface without losing what was typed. */
    moveTo(host) {
      if (root.parentNode === host) return;
      const typing = document.activeElement === input, { selectionStart, selectionEnd } = input;
      host.append(root);
      fitHosts(list);
      if (typing) { input.focus({ preventScroll: true }); input.setSelectionRange(selectionStart, selectionEnd); }
    },
  };
}
