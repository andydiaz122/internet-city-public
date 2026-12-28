// One slip of paper that can be laid down and taken away. Its heading is its address: what you can type is what you see.
import { action, el } from './dom.js';

export function createSlip({ id, title, done = 'Close', close }) {
  const heading = el('h2', { id: `ui-${id}-title`, 'aria-label': title }, el('span', { class: 'second' }, 'internet://'), id);
  const top = el('header', {}, heading, action(done, close, { class: 'link done' }));
  const body = el('div', { class: 'body' });
  const root = el('section', { class: `paper slip ${id}`, role: 'dialog', 'aria-labelledby': heading.id, tabindex: '-1', hidden: true }, top, body);
  return {
    root, top, heading, body,
    show() { root.hidden = false; },
    hide() { root.hidden = true; },
    focus() { root.focus({ preventScroll: true }); },
  };
}

/** One choice out of a few words or colours: arrows move, the choice counts at once. */
export function createChoice({ label, options, chosen, choose, look = null }) {
  let at = Math.max(0, options.findIndex((o) => o.id === chosen));
  const buttons = options.map((o, i) => {
    const button = el('button', { type: 'button', role: 'radio', class: look ? look(o).class : 'link', style: look?.(o).style, title: look ? o.name : null, 'aria-label': look ? o.name : null, onclick: () => pick(i) }, look ? null : o.name);
    return button;
  });
  const root = el('div', { class: 'choice', role: 'radiogroup', 'aria-label': label, onkeydown: move }, buttons);

  function draw(some) {
    buttons.forEach((b, i) => { b.setAttribute('aria-checked', String(some && i === at)); b.tabIndex = i === at ? 0 : -1; });
  }
  function pick(i) {
    at = i;
    draw(true);
    choose(options[i].id);
  }
  function move(e) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step || e.metaKey || e.ctrlKey || e.altKey || !options.length) return;
    e.preventDefault();
    e.stopPropagation();
    pick((at + step + options.length) % options.length);
    buttons[at].focus();
  }
  function set(id) { const i = options.findIndex((o) => o.id === id); at = Math.max(0, i); draw(i >= 0); }
  set(chosen);
  return { root, set };
}
