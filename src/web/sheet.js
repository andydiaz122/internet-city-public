// Sheets of paper to write on: the desks, boards and cards of the parts in features/. Like the papers in papers.js they are described once and
// used twice, as something to click and type in, and as the picture that is seen from the street. So everything is styled inline, and what a
// field holds stands in its attributes: the picture knows nothing else.
//
//   const sheet = createSheet({ title: 'Your goal', address: 'internet://rehearsal/goal', follow, draw: (k) => [k.p('What do you want to become?'), k.field({ label: 'Goal', value: goal, onInput: (text) => { goal = text; } })] });
//   pages.setContent(pane, sheet.content);  ui.card(sheet.card);  sheet.redraw();   // after something has changed
import { h, pictureOf } from './papers.js';

const LINK = 'color:#00e;text-decoration:underline;text-underline-offset:.12em;cursor:pointer;background:none;border:0;padding:0;margin:0;font:inherit;text-align:left;';
const FIELD = 'display:block;width:100%;box-sizing:border-box;font:inherit;line-height:1.35;padding:.4em .5em;border:1px solid #000;border-radius:0;background:#fff;color:#000;';
const SMALL = 'font-size:.82em;line-height:1.35;color:#555;';
const LABEL = 'display:block;margin:0 0 .3em;';
const WAYS = ['click', 'input', 'change', 'keydown', 'dragover', 'drop'];
const SMALL_PICTURE = 640; // pixels along the longer side: more is not seen from the street

const acts = new WeakMap(); // element -> { click, input, change, keydown, dragover, drop }: what it does. A new drawing hands them over, so no listener is ever put on twice.
// Then they belong to another element than the one they were written for: they have to ask the event for it (event.currentTarget).
function does(element, what) {
  acts.set(element, what);
  for (const way of WAYS) element.addEventListener(way, (event) => acts.get(element)[way]?.(event));
  return element;
}

/** What `draw` gets to draw with. Every word it shows goes in as text, never as HTML. */
function createKit(follow) {
  const counts = new Map();
  /** The same thing in the next drawing is known by its name, so that whoever is using it is not disturbed. */
  const known = (element, name) => { const n = (counts.get(name) || 0) + 1; counts.set(name, n); element.dataset.key = `${name} ${n}`; return element; };
  const as = (tag, style) => (...children) => h(tag, style, ...children);
  const named = (label, hint, id) => [label && Object.assign(h('label', LABEL, label), { htmlFor: id }), hint && h('p', `${SMALL}margin:0 0 .4em;`, hint)];
  const idOf = (name) => `sheet-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${(counts.get(name) || 0) + 1}`;

  const k = {
    heading: as('h2', 'font-size:1.2em;line-height:1.25;margin:1.3em 0 .4em;'),
    p: as('p', 'margin:0 0 .8em;max-width:38em;'),
    large: as('p', 'font-size:1.3em;line-height:1.3;margin:0 0 .7em;max-width:30em;'),
    small: as('p', `${SMALL}margin:0 0 .7em;max-width:46em;`),
    quiet: as('span', `${SMALL}`),
    strong: as('strong', ''),
    quote: as('blockquote', 'margin:0 0 .8em;padding:0 0 0 1em;border-left:1px solid #000;max-width:36em;white-space:pre-wrap;overflow-wrap:anywhere;'),
    rule: () => h('hr', 'border:0;border-top:1px solid #000;margin:1.1em 0 .9em;'),
    box: (...children) => h('section', 'margin:0 0 1.1em;', ...children),
    columns: (...children) => h('div', `display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17em),1fr));gap:0 3em;`, children.map((c) => h('section', 'min-width:0;', ...[c].flat()))),
    list: (...items) => h('ul', 'list-style:none;margin:0 0 .9em;padding:0;', items.flat().map((item) => h('li', 'margin:0 0 .3em;', ...[item].flat()))),
    steps: (...items) => h('ol', 'margin:0 0 .9em;padding:0 0 0 1.6em;', items.flat().map((item) => h('li', 'margin:0 0 .5em;padding:0 0 0 .2em;', ...[item].flat()))),
    /** @param {any[][]} rows  @param {{head?:any[], right?:number[]}} o  right: the columns that hold numbers */
    table(rows, { head = null, right = [] } = {}) {
      const cell = (tag, i) => `padding:.22em 1.4em .22em 0;vertical-align:baseline;font-weight:400;text-align:${right.includes(i) ? 'right' : 'left'};${tag === 'th' ? 'color:#555;' : ''}`;
      const row = (tag) => (cells) => h('tr', '', cells.map((c, i) => h(tag, cell(tag, i), ...[c].flat())));
      return h('table', 'border-collapse:collapse;margin:0 0 .9em;', head && h('thead', '', row('th')(head)), h('tbody', '', rows.map(row('td'))));
    },
    /** @param {string|(()=>void)} to  an address, or what is to happen */
    link: (text, to, { visited = false } = {}) => {
      const b = known(h('button', visited ? LINK.replace('#00e', '#551a8b') : LINK, text), `link ${text}`);
      b.type = 'button';
      return does(b, { click: () => (typeof to === 'string' ? follow(to) : to()) });
    },
    /** One line to write on, or more. What is typed stays there until the part gives another `value`.
     *  @param {{label:string, value?:string, hint?:string, placeholder?:string, lines?:number, type?:string, most?:number, focus?:boolean, onInput?:(text:string)=>void, onEnter?:(text:string)=>void}} o */
    field({ label, value = '', hint = '', placeholder = '', lines = 1, type = 'text', most = 4000, focus = false, onInput, onEnter }) {
      const name = `field ${label}`, id = idOf(name), field = known(h(lines > 1 ? 'textarea' : 'input', `${FIELD}${lines > 1 ? 'resize:vertical;' : ''}`), name);
      field.id = id;
      field.setAttribute('maxlength', most);
      if (placeholder) field.setAttribute('placeholder', placeholder);
      if (focus) field.dataset.first = '';
      if (lines > 1) { field.setAttribute('rows', lines); field.textContent = value; } else { field.setAttribute('type', type); field.setAttribute('value', value); field.setAttribute('autocomplete', 'off'); }
      does(field, { input: (e) => onInput?.(e.currentTarget.value), keydown: (e) => { if (e.key === 'Enter' && onEnter && !e.isComposing && e.keyCode !== 229 && (lines === 1 || e.metaKey || e.ctrlKey)) { e.preventDefault(); onEnter(e.currentTarget.value); } } });
      return h('div', 'margin:0 0 .9em;max-width:36em;', ...named(label, hint, id), field);
    },
    /** A few words, one of which is chosen. @param {{label:string, options:{id:any, name:string}[], value?:any, hint?:string, spread?:boolean, onPick:(id:any)=>void}} o  spread: evenly over the line, as for five answers from "never" to "always" */
    choice({ label, options, value = null, hint = '', spread = false, onPick }) {
      const at = options.findIndex((o) => o.id === value), group = h('div', spread ? `display:grid;grid-template-columns:repeat(${options.length},1fr);gap:0 .8em;` : 'display:flex;flex-wrap:wrap;gap:.2em 1.3em;');
      group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-label', label);
      group.append(...options.map((option, i) => {
        const b = known(h('button', `${LINK}${i === at ? 'color:#000;text-decoration:none;cursor:default;font-weight:700;' : ''}`, option.name), `choice ${label} ${option.name}`);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(i === at));
        b.tabIndex = i === Math.max(0, at) ? 0 : -1;
        return does(b, { click: () => onPick(option.id), keydown(e) {
          const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
          if (!step || e.metaKey || e.ctrlKey || e.altKey) return;
          e.preventDefault();
          const next = (i + step + options.length) % options.length;
          e.currentTarget.parentNode.children[next].focus();
          onPick(options[next].id);
        } });
      }));
      return h('div', 'margin:0 0 .9em;max-width:40em;', h('p', 'margin:0 0 .25em;', label), hint && h('p', `${SMALL}margin:0 0 .3em;`, hint), group);
    },
    /** @param {{label:string, value:number, min:number, max:number, step?:number, shown?:string, onInput:(value:number)=>void}} o  shown: the value in words */
    slider({ label, value, min, max, step = 1, shown = String(value), onInput }) {
      const name = `slider ${label}`, id = idOf(name), slider = known(h('input', 'display:block;width:100%;margin:.2em 0 0;accent-color:#000;'), name);
      for (const [key, v] of Object.entries({ type: 'range', id, min, max, step, value })) slider.setAttribute(key, v); // the value last: it is cut to what fits between the others
      does(slider, { input: (e) => onInput(Number(e.currentTarget.value)) });
      return h('div', 'margin:0 0 .9em;max-width:30em;', h('div', 'display:flex;justify-content:space-between;gap:1em;', Object.assign(h('label', '', label), { htmlFor: id }), h('span', '', shown)), slider);
    },
    /** @param {{label:string, on:boolean, note?:string, onChange:(on:boolean)=>void}} o */
    check({ label, on, note = '', onChange }) {
      const name = `check ${label}`, id = idOf(name), box = known(h('input', 'margin:0;width:1em;height:1em;accent-color:#000;flex:none;translate:0 .12em;'), name);
      box.setAttribute('type', 'checkbox');
      box.id = id;
      if (on) box.setAttribute('checked', '');
      does(box, { change: (e) => onChange(e.currentTarget.checked) });
      return h('div', 'display:flex;gap:.6em;align-items:baseline;margin:0 0 .5em;max-width:38em;', box, h('div', '', Object.assign(h('label', '', label), { htmlFor: id }), note && h('div', SMALL, note)));
    },
    /** A place for files: chosen, or dropped here. They stay in the page, whatever the part then does with them.
     *  @param {{label:string, text?:string, hint?:string, accept?:string, many?:boolean, onFiles:(files:File[])=>void}} o  text: the link; accept: as in HTML, ".ics,text/calendar" */
    files({ label, text = '', hint = '', accept = '', many = false, onFiles }) {
      const take = (list) => { const files = [...list].slice(0, many ? undefined : 1); if (files.length) onFiles(files); };
      const choose = () => { const input = Object.assign(document.createElement('input'), { type: 'file', accept, multiple: many }); input.addEventListener('change', () => take(input.files)); input.click(); };
      return does(known(h('div', 'margin:0 0 .9em;max-width:36em;box-sizing:border-box;border:1px dashed #000;padding:.7em .9em;', h('p', 'margin:0 0 .2em;', label), hint && h('p', `${SMALL}margin:0 0 .4em;`, hint), k.link(text || (many ? 'Choose files' : 'Choose a file'), choose), k.quiet(' or drop ', many ? 'them' : 'it', ' here')), `files ${label}`), {
        dragover: (e) => e.preventDefault(), // only then may something be dropped
        drop: (e) => { e.preventDefault(); take(e.dataTransfer.files); },
      });
    },
    /** A picture. It has to come from here, as our pages load nothing from elsewhere: blob:, data:, or an address of our own server.
     *  @param {{src:string, alt:string, width?:string, height?:string}} o  alt: what it shows, or '' when the words beside it say so */
    image({ src, alt, width = 'auto', height = 'auto' }) {
      const picture = h('img', `display:block;width:${width};height:${height};max-width:100%;object-fit:cover;margin:0 0 .9em;`);
      for (const [key, v] of Object.entries({ src, alt })) picture.setAttribute(key, v);
      return picture;
    },
    /** An honest number is a range: a line from nothing to everything, thick from `low` to `high`, with a stroke at `middle`. All between 0 and 1. */
    range({ low, middle, high, label = '' }) {
      const pct = (v) => `${(100 * Math.min(1, Math.max(0, v))).toFixed(2)}%`, line = h('div', 'position:relative;height:1em;max-width:30em;margin:.1em 0 .5em;');
      line.setAttribute('role', 'img');
      line.setAttribute('aria-label', label || `Between ${Math.round(100 * low)} and ${Math.round(100 * high)} of 100, most likely about ${Math.round(100 * middle)}`);
      line.append(h('div', 'position:absolute;left:0;right:0;top:50%;height:1px;background:#000;'), h('div', `position:absolute;left:${pct(low)};width:${pct(high - low)};min-width:2px;top:30%;height:40%;background:#999;`), h('div', `position:absolute;left:${pct(middle)};width:3px;margin-left:-1px;top:0;height:100%;background:#000;`));
      return line;
    },
    /** A line whose words are read out when they change: "Saved.", "Nobody answers." */
    news: (text) => { const line = h('p', `${SMALL}margin:0 0 .7em;min-height:1.35em;`, text); line.setAttribute('role', 'status'); line.setAttribute('aria-live', 'polite'); return known(line, 'news'); },
    /** Something of its own, for drawings: svg('path', { d: '…' }). */
    svg(tag, attributes = {}, ...children) {
      const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, value] of Object.entries(attributes)) e.setAttribute(key, value);
      e.append(...children.flat().filter((c) => c !== null && c !== undefined));
      return e;
    },
  };
  return k;
}

/** The picture of a sheet cannot fetch anything, so the pictures on it are written out in it. One that does not come leaves its words. */
async function writeOut(sheet) {
  await Promise.all([...sheet.querySelectorAll('img')].map(async (picture) => {
    try {
      const bitmap = await createImageBitmap(await (await fetch(picture.src)).blob()), k = Math.min(1, SMALL_PICTURE / Math.max(bitmap.width, bitmap.height));
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(bitmap.width * k)), height: Math.max(1, Math.round(bitmap.height * k)) });
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      picture.setAttribute('src', canvas.toDataURL('image/webp', 0.86));
    } catch { picture.removeAttribute('src'); }
  }));
  return sheet;
}

/** Makes `old` look like `next` without taking apart what has stayed the same: whoever types, drags or reads there notices nothing. */
function morph(old, next) {
  if (old.nodeName !== next.nodeName || old.dataset?.key !== next.dataset?.key) { old.replaceWith(next); return; }
  if (old.nodeType === Node.TEXT_NODE) { if (old.data !== next.data) old.data = next.data; return; }
  if (acts.has(next)) acts.set(old, acts.get(next));
  for (const { name } of [...old.attributes]) if (!next.hasAttribute(name)) { old.removeAttribute(name); if (name === 'checked') old.checked = false; }
  for (const { name, value } of next.attributes) if (old.getAttribute(name) !== value) { old.setAttribute(name, value); if (name === 'value') old.value = value; if (name === 'checked') old.checked = true; }
  if (old.nodeName === 'TEXTAREA') { if (old.defaultValue !== next.defaultValue) { old.defaultValue = next.defaultValue; if (old.value !== next.defaultValue) old.value = next.defaultValue; } return; }
  fill(old, [...next.childNodes]);
}
function fill(root, will) {
  const was = [...root.childNodes];
  will.forEach((child, i) => { if (was[i]) morph(was[i], child); else root.append(child); });
  for (const child of was.slice(will.length)) child.remove();
}

/** @param {{title:string, address:string, draw:(kit:object)=>any[], follow:(address:string)=>void, closed?:()=>void}} o  draw: only draws, and may be asked at any time;
 *    closed: the card was put away; anything else goes to the page as it is, such as `waits` or `widest` (setContent in pages.js)
 *  @returns {{content:object, card:object, redraw:()=>void, readonly open:boolean}} content: for pages.setContent and pages.hang; card: for ui.card; open: somebody can see it close by */
export function createSheet({ title, address, draw, follow, closed, ...more }) {
  const page = h('div', 'position:absolute;inset:0;overflow:auto;background:#fff;color:#000;font:20px/1.42 "Times New Roman",Times,serif;box-sizing:border-box;padding:clamp(26px,5.5%,72px) clamp(28px,7%,96px);');
  const card = h('div', ''), greeted = new WeakSet();
  let version = 0, due = false;
  const name = () => (typeof title === 'function' ? title() : title);
  const parts = () => [draw(createKit(follow))].flat(9).filter((c) => c !== null && c !== undefined && c !== false && c !== '');
  const whole = () => [h('h1', 'font-size:2.4em;line-height:1.05;letter-spacing:-.018em;margin:0 0 .5em;', name()), ...parts()];
  /** The field that wants to be written in first gets the keyboard, once, as soon as somebody is here to write. */
  function greet(root) {
    const field = root.querySelector('[data-first]');
    if (!field || greeted.has(field)) return;
    field.focus({ preventScroll: true });
    if (document.activeElement === field) greeted.add(field);
  }
  function paint() {
    due = false;
    for (const [root, drawing] of [[page, whole], [card, parts]]) {
      if (!root.isConnected) continue;
      const at = root.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      fill(root, drawing());
      if (at && !root.contains(document.activeElement)) root.querySelector(`[data-key="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
      greet(root);
    }
  }
  return {
    content: {
      via: 'live', years: false, ...more, title: name(), url: address, address, version: () => version,
      element() { fill(page, whole()); return page; },
      async picture(width, height) { const seen = page.cloneNode(false); seen.append(...whole()); return pictureOf(await writeOut(seen), width, height); },
      entered: () => greet(page),
    },
    card: { get title() { return name(); }, body() { fill(card, parts()); return card; }, laid: () => greet(card), closed },
    /** Something has changed. However often this is called in one breath, it is drawn once. */
    redraw() { version++; if (!due) { due = true; queueMicrotask(paint); } },
    get open() { return page.isConnected || card.isConnected; },
  };
}
