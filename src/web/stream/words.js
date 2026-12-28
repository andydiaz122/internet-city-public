// What lies on top of the picture of a page: a strip of plain words at its foot, where the link under the pointer leads, and the
// list of a menu field, which the picture cannot show because the system draws it. Text from pages is only ever set as text.

const INK = 'color:#000;font:20px/26px "Times New Roman",Times,serif;letter-spacing:normal;text-align:left';
const LINK = 'all:unset;color:#0000ee;text-decoration:underline 1px;text-underline-offset:.13em;cursor:pointer;white-space:nowrap';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** @param {HTMLElement} parent */
export function createStrip(parent) {
  const strip = document.createElement('div'), words = document.createElement('span');
  strip.setAttribute('role', 'status');
  strip.style.cssText = `position:absolute;inset:auto 0 0;box-sizing:border-box;max-height:45%;overflow:auto;padding:11px 22px 12px;background:#fff;border-top:1px solid #000;cursor:default;visibility:hidden;${INK}`;
  words.style.cssText = 'overflow-wrap:anywhere;white-space:pre-line;margin-right:22px';
  parent.append(strip);
  let timer = null, shown = '';

  function hide() {
    clearTimeout(timer);
    shown = '';
    strip.style.visibility = 'hidden';
    strip.replaceChildren();
  }
  return {
    hide,
    get shown() { return shown; },
    /** @param {{label:string, run:Function}[]} actions  @param {{stay?:boolean}} o  stay: until something else is said */
    show(text, actions = [], { stay = false } = {}) {
      hide();
      shown = text;
      words.textContent = `${text} `;
      const all = stay ? actions : [...actions, { label: 'Close', run() {} }];
      strip.append(words, ...all.map(({ label, run }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.style.cssText = `${LINK};margin-right:22px`;
        button.addEventListener('focus', () => { button.style.outline = button.matches(':focus-visible') ? '2px solid #000' : ''; button.style.outlineOffset = '4px'; });
        button.addEventListener('blur', () => { button.style.outline = ''; });
        button.addEventListener('click', () => { hide(); run(); });
        return button;
      }));
      strip.style.visibility = 'visible';
      if (!calm()) strip.animate([{ opacity: 0 }, { opacity: 1 }], 150);
      if (!stay) timer = setTimeout(hide, Math.min(20_000, 6000 + text.length * 60));
    },
  };
}

/** An address as it reads best. What stands in front of an "@" is left out: it is there to look like the name of a site. */
function whereTo(link) {
  let url;
  try { url = new URL(link); } catch { return ''; }
  if (/^https?:$/.test(url.protocol)) return `${url.host}${url.pathname === '/' ? '' : url.pathname}${url.search}${url.hash}`;
  return url.protocol === 'javascript:' ? '' : link.slice(0, 200);
}
/** Where the link under the pointer leads: at the lower left, as in any browser, and on the right while the pointer itself is there.
 *  @param {HTMLElement} parent */
export function createLinkSign(parent) {
  const sign = document.createElement('div');
  sign.dataset.part = 'link';
  sign.setAttribute('aria-hidden', 'true');
  sign.style.cssText = `position:absolute;bottom:0;max-width:60%;box-sizing:border-box;padding:2px 10px 3px;background:#fff;border:0 solid #000;overflow:hidden;text-overflow:ellipsis;pointer-events:none;visibility:hidden;${INK};font-size:17px;line-height:23px;white-space:nowrap`;
  parent.append(sign);
  let below = false;
  parent.addEventListener('pointermove', (e) => { if (e.target === parent) below = e.offsetY > parent.clientHeight - 60 && e.offsetX < parent.clientWidth * 0.62; });
  return (link) => {
    const words = whereTo(link);
    sign.textContent = words;
    Object.assign(sign.style, { visibility: words ? 'visible' : 'hidden', left: below ? 'auto' : '0', right: below ? '0' : 'auto', borderWidth: below ? '1px 0 0 1px' : '1px 1px 0 0' });
  };
}

/** The list of a menu field. Keys come in through `key`, because the keyboard stays with the page.
 *  @param {HTMLElement} parent  @param {(choice:{id:number, index:number})=>void} choose */
export function createChoices(parent, choose) {
  const list = document.createElement('div');
  list.setAttribute('role', 'listbox');
  list.style.cssText = `position:absolute;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;padding:5px 0;background:#fff;border:1px solid #000;cursor:default;display:none;${INK}`;
  parent.append(list);
  let id = 0, rows = [], at = -1, typed = '', typedAt = 0;

  function mark(next, { scroll = true } = {}) {
    rows[at]?.row.style.removeProperty('background');
    at = next;
    const { row } = rows[at] || {};
    if (!row) return;
    row.style.background = '#dcdcdc';
    if (scroll) row.scrollIntoView({ block: 'nearest' });
  }
  function close() {
    list.style.display = 'none';
    list.replaceChildren();
    rows = [];
    at = -1;
  }
  function take() {
    const chosen = rows[at];
    close();
    if (chosen) choose({ id, index: chosen.index });
  }
  /** The next row that can be chosen, or the last one there is. */
  const step = (by) => mark(Math.min(rows.length - 1, Math.max(0, at + by)));

  function find(letter) {
    typed = performance.now() - typedAt < 900 ? typed + letter : letter;
    typedAt = performance.now();
    const from = typed.length === 1 ? at + 1 : Math.max(0, at);
    const order = rows.map((_, i) => (i + from) % rows.length);
    const found = order.find((i) => rows[i].text.toLowerCase().startsWith(typed.toLowerCase()));
    if (found !== undefined) mark(found);
  }

  return {
    close,
    get open() { return rows.length > 0; },
    /** @param {{id:number, items:{text:string, off:boolean, hidden:boolean, group:string}[], selected:number, box:{x:number,y:number,width:number,height:number}}} what */
    show({ id: of, items, selected, box }) {
      close();
      id = of;
      let group = '', first = -1;
      items.forEach(({ text, off, hidden, group: under }, index) => {
        if (hidden) return;
        if (under !== group && under) {
          const head = document.createElement('div');
          head.textContent = under;
          head.style.cssText = 'padding:3px 16px 1px;color:#555;white-space:nowrap';
          list.append(head);
        }
        group = under;
        const row = document.createElement('div');
        row.setAttribute('role', 'option');
        row.setAttribute('aria-selected', String(index === selected));
        row.setAttribute('aria-disabled', String(off));
        row.textContent = text || '\u00a0';
        row.style.cssText = `padding:1px 16px;white-space:nowrap;${under ? 'padding-left:32px;' : ''}${off ? 'color:#888;' : ''}${index === selected ? 'font-weight:700;' : ''}`;
        list.append(row);
        if (off) return;
        const mine = rows.push({ row, index, text }) - 1;
        if (index === selected) first = mine;
        row.addEventListener('mousemove', () => { if (at !== mine) mark(mine, { scroll: false }); });
        row.addEventListener('click', () => { mark(mine); take(); });
      });
      if (!rows.length) { close(); return; }
      // Below the field, or above it when there is more room.
      const below = parent.clientHeight - box.y - box.height, up = below < 180 && box.y > below;
      Object.assign(list.style, {
        display: 'block', left: `${Math.max(0, Math.min(box.x, parent.clientWidth - Math.max(box.width, 120)))}px`, minWidth: `${Math.max(box.width, 120)}px`, maxWidth: '90%',
        top: up ? 'auto' : `${box.y + box.height}px`, bottom: up ? `${parent.clientHeight - box.y}px` : 'auto', maxHeight: `${Math.max(90, Math.min(420, (up ? box.y : below) - 8))}px`,
      });
      const over = list.offsetLeft + list.offsetWidth - parent.clientWidth;
      if (over > 0) list.style.left = `${Math.max(0, list.offsetLeft - over)}px`;
      mark(Math.max(0, first));
    },
    /** @returns {boolean} true: the list used this key */
    key(event) {
      if (!rows.length || event.metaKey || event.ctrlKey) return false;
      const deeds = { ArrowDown: () => step(1), ArrowUp: () => step(-1), PageDown: () => step(8), PageUp: () => step(-8), Home: () => step(-rows.length), End: () => step(rows.length), Enter: take, Tab: take, Escape: close };
      if (deeds[event.key]) deeds[event.key]();
      else if (event.key === ' ' && performance.now() - typedAt > 900) take();
      else if ([...event.key].length === 1) find(event.key);
      else return false;
      return true;
    },
  };
}
