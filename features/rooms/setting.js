// How these pages are set, beyond what the kit of a sheet knows. The kit gives back what it has drawn; here it gets a role, a place or the keyboard.
// In a test the kit only writes down what it was asked for, so everything here has to do without an element.
export const GAP = '\u2003'; // between a few words and the link behind them
const SIDE_BY_SIDE = 'display:flex;flex-wrap:wrap;gap:0 1em;line-height:1.75;'; // links with a gap that a finger does not miss, and no gap where a line begins

/** What somebody has typed may be one endless word: it gets places where the line may break. */
export const soft = (text) => String(text).replace(/\S{20}(?=\S)/gu, '$&\u200b');

/** What others have worded has straight marks around quoted words; on these pages they are curly. */
export const typeset = (text) => String(text).replace(/"([^"]*)"/g, '“$1”');

/** @param {object} o  style: added to that of the kit; everything else becomes an attribute */
export function set(element, { style = '', ...attributes }) {
  if (!element.setAttribute) return element;
  if (style) element.setAttribute('style', `${element.getAttribute('style') ?? ''}${style}`);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

/** This gets the keyboard when it comes onto the page, and a screen reader begins there. `name` makes it a new thing: another step, another focus.
 *  Only one thing on a page at a time: a sheet gives the keyboard to the first that wants it, and a second one would wait in vain. */
export function first(element, name) {
  if (!element.dataset) return element;
  element.dataset.key = name;
  element.dataset.first = '';
  if (!/^(BUTTON|INPUT|TEXTAREA)$/.test(element.nodeName)) set(element, { tabindex: '-1', style: 'outline:none;' });
  return element;
}

/** A link whose words change when it is used stays the same link, and so it keeps the keyboard. */
export function stays(link, name) { if (link.dataset) link.dataset.key = name; return link; }

/** The same word stands on a page many times, once for each evening. Read out alone it says which one it belongs to. */
export const of = (link, what) => set(link, { 'aria-label': `${link.textContent}: ${what}` });

/** What a screen reader says after the name of a field: the words of the element with this id. */
export function described(box, id) {
  const field = box.querySelector?.('input, textarea');
  if (field) set(field, { 'aria-describedby': id });
  return box;
}
/** A field whose hint is said along with its name. */
export function field(k, o) {
  const box = k.field(o), hint = o.hint && box.querySelector?.('p');
  if (!hint) return box;
  hint.id = `${box.querySelector('input, textarea').id}-hint`;
  return described(box, hint.id);
}

/** A field with more than one line in which Enter alone sends: it is a sentence, not a letter. Shift and Enter begin a new line. `enter` has to be the same function in every drawing. */
export function sends(box, enter) {
  const text = box.querySelector?.('textarea');
  if (!text) return box;
  text.onkeydown = (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); enter(event.currentTarget.value); } };
  set(text, { style: 'field-sizing:content;min-height:5.2em;max-height:16em;' }); // it grows with what is written, so that the beginning of it stays to be read
  return box;
}

/** A field for a number of two digits need not be as wide as one for a sentence. */
export function narrow(box) {
  const field = box.querySelector?.('input');
  if (field) set(field, { style: 'width:5em;', inputmode: 'numeric' });
  return box;
}

/** Links side by side. */
export const row = (k, ...links) => set(k.p(links.filter(Boolean)), { style: SIDE_BY_SIDE });

/** A few words of which several can be chosen. The chosen ones are black and bold, and a screen reader says of each whether it is pressed. */
export const several = (k, { label, options, chosen, onPick }) => k.box(k.p(label), set(k.p(options.map(({ id, name }) => {
  const on = chosen.includes(id);
  return set(k.link(name, () => onPick(id)), { 'aria-pressed': String(on), style: on ? 'color:#000;text-decoration:none;font-weight:700;' : '' });
})), { role: 'group', 'aria-label': label, style: SIDE_BY_SIDE }));

/** A frame of its own for what grows, `high` as part of the page. It stays at its last line, unless somebody has scrolled up in it to read. */
export const growing = (k, high, label, children) => set(k.box(set(k.box(...children), { role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions', style: 'margin:0;' })), {
  tabindex: '0', role: 'group', 'aria-label': label, style: `display:flex;flex-direction:column-reverse;overflow-y:auto;overscroll-behavior:contain;height:${high};border-top:1px solid #000;border-bottom:1px solid #000;padding:.6em .2em .2em 0;box-sizing:border-box;`,
});
