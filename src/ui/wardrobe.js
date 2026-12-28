// How you look, and what you are called. Every key of `choices` is drawn, a shape and its colours in one row; the world shows
// the figure while this slip lies here.
import { el, setHidden } from './dom.js';
import { plain } from './words.js';
import { createChoice, createSlip } from './slip.js';
import { colourNames, isColour } from './colourNames.js';
import { createFace } from './face.js';

const LONGEST_NAME = 24, PAUSE = 400;
const labelOf = (key) => (/^bottom/.test(key) ? 'Trousers' : plain(key.replace(/Style$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(), 30).replace(/^./, (c) => c.toUpperCase()));
/** Under which names the colours of a group of shapes may come: hair and hairColour, topStyle and top. */
const coloursOf = (key) => [`${key}Colour`, `${key}Color`, key.replace(/Style$/, '')].filter((k) => k !== key);

export function createWardrobe({ choices, look, name, ask, photos = false, close }) {
  const slip = createSlip({ id: 'wardrobe', title: 'Wardrobe', done: 'Done', close });
  let now = { ...look }, known = plain(name, LONGEST_NAME), timer = 0, busy = false, waiting = false;

  const field = el('input', { type: 'text', id: 'ui-name', maxlength: LONGEST_NAME, autocomplete: 'off', spellcheck: 'false', placeholder: 'Somebody', enterkeyhint: 'done', oninput: () => { clearTimeout(timer); timer = setTimeout(rename, PAUSE); }, onchange: rename });
  field.value = known;

  function rename() {
    clearTimeout(timer);
    const text = plain(field.value, LONGEST_NAME);
    if (text === known) return;
    known = text;
    ask('name', text);
  }
  /** New clothes may take a moment to put on. Whoever clicks through ten coats gets the last one, not a queue of ten. */
  async function dress() {
    if (busy) { waiting = true; return; }
    busy = true;
    do { waiting = false; await ask('look', { ...now }); } while (waiting);
    busy = false;
  }

  const groups = Object.entries(choices || {}).filter(([, list]) => Array.isArray(list) && list.length).map(([key, list]) => ({ key, list, colours: list.every(isColour) }));
  const shapeOf = (g) => g.colours && groups.find((s) => !s.colours && coloursOf(s.key).includes(g.key));
  for (const g of groups) {
    const names = g.colours ? colourNames(g.list) : [];
    g.choice = createChoice({
      label: shapeOf(g) ? `${labelOf(shapeOf(g).key)} colour` : labelOf(g.key), chosen: now[g.key],
      options: g.list.map((o, i) => (g.colours ? { id: o, name: names[i] } : { id: o.id, name: plain(o.name, 30) || String(o.id) })),
      choose: (id) => { now = { ...now, [g.key]: id }; showColours(); dress(); },
      look: g.colours ? (o) => ({ class: 'swatch', style: `--colour: ${o.id}` }) : null,
    });
  }
  /** Colours of something you do not wear are left out. Hair is different: its colour is that of beard and eyebrows too. */
  function showColours() {
    for (const g of groups) { const shape = shapeOf(g); if (shape && shape.key !== 'hair') setHidden(g.choice.root, now[shape.key] === 'none'); }
  }
  const row = (g) => el('tr', { class: g.colours ? 'colours' : null }, el('th', { scope: 'row' }, labelOf(g.key)), el('td', {}, [g, ...groups.filter((c) => shapeOf(c) === g)].map((part) => part.choice.root)));
  const face = createFace({ ask, fold: (on) => { setHidden(clothes, on); if (!on) showChosen(); } });
  const clothes = el('table', {}, el('tbody', {},
    el('tr', { class: 'colours' }, el('th', { scope: 'row' }, el('label', { for: field.id }, 'Name')), el('td', {}, field)),
    photos && face.row, groups.filter((g) => !shapeOf(g)).map(row)));
  slip.body.append(clothes);
  if (photos) slip.body.append(face.sheet);
  showColours();

  /** On a phone each row runs out of the window at the right: start where the chosen one can be seen. */
  function showChosen() {
    for (const b of slip.body.querySelectorAll('[aria-checked="true"]')) {
      const line = b.parentNode, at = b.offsetLeft - line.offsetLeft;
      if (at + b.offsetWidth > line.clientWidth) line.scrollLeft = at - line.clientWidth / 2;
    }
  }

  return {
    ...slip, field, photo: face.photo, face: face.set, beside: face.beside, hush: face.hush,
    show() { slip.show(); showChosen(); },
    hide() { rename(); face.hush(); slip.hide(); },
    look(next) { now = { ...now, ...next }; for (const g of groups) g.choice.set(now[g.key]); showColours(); },
    name(text) { known = plain(text, LONGEST_NAME); if (document.activeElement !== field) field.value = known; },
  };
}
