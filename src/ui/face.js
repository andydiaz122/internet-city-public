// The visitor's own face in the wardrobe: the row where it is made from photos, the sheet with the sliders, and the photo that hangs beside the
// figure while it is corrected. What it shows comes through set(); what happens with the photos is none of its business.
import { action, el, setHidden, setText } from './dom.js';
import { createChoice } from './slip.js';

const HINT = 'Read on this computer and not kept. One from the front and one or two from the side, hair behind the ear: calm, mouth closed, even light. Or a film, slowly once round your head.';
const OTHERS = 'Others see the hair, the beard, the glasses and the colours, never this face.';
const SIDES = [{ id: 'front', name: 'Front', turned: 0 }, { id: 'half', name: 'Half from the side', turned: 40 }, { id: 'side', name: 'From the side', turned: 85 }];
const MOST = 3; // remarks about the photos

/** @param {{ask:Function, fold:(on:boolean)=>void}} o fold: the sheet takes the place of the clothes, or gives it back */
export function createFace({ ask, fold }) {
  let now = { busy: '', worn: false, lines: [], photos: [], groups: null, changed: false }, open = false, view = null, group = '', hanging = null, sides = null, parts = null, drawn = '';

  // ---- the row ----
  const take = (files) => { if (files?.length) ask('face', 'read', [...files]); };
  const choose = () => { const input = el('input', { type: 'file', accept: 'image/*,video/*', multiple: true, onchange: () => take(input.files) }); input.click(); };
  const make = action('From photos of you', choose), correct = action('Correct it', () => unfold(true)), other = action('Other photos', choose), off = action('Take it off', () => ask('face', 'off'));
  const acts = el('p', { class: 'acts' }, make, correct, other, off), news = el('p', { class: 'small', role: 'status', 'aria-live': 'polite' }), lines = el('div', { class: 'small second' });
  const row = el('tr', { class: 'face', ondragover: (e) => e.preventDefault(), ondrop: (e) => { e.preventDefault(); take(e.dataTransfer.files); } }, el('th', { scope: 'row' }, 'Face'), el('td', {}, acts, news, lines));

  // ---- the sheet ----
  const views = el('div'), names = el('div'), sliders = el('div', { class: 'sliders' }), undo = action('Undo all corrections', () => ask('face', 'undo'));
  const back = action('Back to the clothes', () => unfold(false));
  const sheet = el('div', { class: 'correcting', hidden: true }, el('p', { class: 'acts' }, back, undo), views, names, sliders);

  // ---- the photo ----
  const image = el('img', { alt: '', draggable: 'false' }), photo = el('figure', { class: 'paper print', hidden: true });

  async function unfold(on) {
    if (on === open || (on && !now.worn)) return;
    open = on;
    const inside = (on ? row.closest('table') : sheet)?.contains(document.activeElement);
    setHidden(sheet, !on); fold(on);
    if (!on) { view = null; ask('face', 'head', null); ask('face', 'correct', false); if (inside) correct.focus({ preventScroll: true }); draw(); return; }
    if (inside) back.focus({ preventScroll: true });
    look(now.photos.length ? 'photo-0' : 'front');
    await ask('face', 'correct', true);
  }
  /** Turns the figure: to one side, or the way a photo shows its face, which then hangs beside it. */
  function look(id) {
    const shown = now.photos[Number(/^photo-(\d+)$/.exec(id)?.[1])];
    view = id;
    ask('face', 'head', { turned: shown ? shown.yaw : SIDES.find((s) => s.id === id).turned, photo: Boolean(shown) });
    sides?.set(id);
    draw();
  }
  /** The short stroke across a line is where the photos have put it. */
  function slider({ id, words, from, to, step, value, own }) {
    const input = el('input', { type: 'range', min: from, max: to, step, style: `--own: ${(own - from) / (to - from)}`, title: 'A double click puts it back to where the photos had it', oninput: () => ask('face', 'slide', { id, value: Number(input.value) }), ondblclick: () => { input.value = own; ask('face', 'slide', { id, value: own }); } });
    input.value = value;
    return { id, input, root: el('label', {}, el('span', {}, words), input) };
  }
  /** The sliders of one group. While nothing but their values has changed they stay, or somebody would lose the one in their hand. */
  function drawSliders() {
    const list = now.groups?.find((g) => g.name === group)?.sliders || [], key = `${group} ${list.map((s) => `${s.id} ${s.own}`)}`;
    if (key !== drawn) { drawn = key; parts = list.map(slider); sliders.replaceChildren(...parts.map((p) => p.root)); return; }
    list.forEach((s, i) => { if (Number(parts[i].input.value) !== s.value) parts[i].input.value = s.value; });
  }

  function draw() {
    const { busy, worn, photos, groups, changed } = now, many = photos.length;
    setHidden(make, busy || worn); setHidden(correct, busy || !worn); setHidden(other, busy || !worn); setHidden(off, busy || !worn); setHidden(acts, Boolean(busy));
    setText(news, busy || (worn ? '' : HINT)); setHidden(news, !news.textContent);
    const remarks = busy || !worn ? [] : [...now.lines.slice(0, MOST), OTHERS];
    if (remarks.join() !== lines.dataset.says) { lines.dataset.says = remarks.join(); lines.replaceChildren(...remarks.map((text) => el('p', {}, text))); }
    if (!open) { hang(); return; }
    setHidden(undo, !changed);
    if (views.dataset.photos !== String(many)) {
      views.dataset.photos = many;
      sides = createChoice({ label: 'Seen', chosen: view, choose: look, options: [...photos.map((_, i) => ({ id: `photo-${i}`, name: many > 1 ? `As in photo ${i + 1}` : 'As in the photo' })), ...SIDES] });
      views.replaceChildren(sides.root);
    }
    if (groups && !names.firstChild) { group = groups[0].name; names.append(createChoice({ label: 'What to correct', chosen: group, options: groups.map(({ name }) => ({ id: name, name })), choose: (id) => { group = id; drawSliders(); } }).root); }
    drawSliders(); hang();
  }
  /** The photo so that its eyes and its mouth are as high up and as far apart as the figure's. */
  function hang() {
    const p = open && now.photos[Number(/^photo-(\d+)$/.exec(view)?.[1])], at = hanging;
    setHidden(photo, !p || !at);
    if (!p || !at) { image.remove(); return; }
    if (!image.isConnected) photo.append(image);
    const size = at.tall / Math.hypot(p.eyes[0] - p.mouth[0], p.eyes[1] - p.mouth[1]), px = (v) => `${Math.round(v * 10) / 10}px`;
    Object.assign(photo.style, { left: px(at.x), top: px(at.y), width: px(at.width), height: px(at.height) });
    Object.assign(image.style, { width: px(p.width * size), left: px(at.width / 2 - p.eyes[0] * size), top: px(at.eyes - at.y - p.eyes[1] * size) });
    if (image.getAttribute('src') !== p.src) { image.setAttribute('src', p.src); image.setAttribute('alt', 'The photo you compare with'); }
  }
  draw();

  return {
    row, sheet, photo,
    set(next) {
      const had = now.photos;
      now = next;
      if (open && !now.worn) { unfold(false); return; }
      if (open && had !== now.photos && now.photos.length) look('photo-0'); else draw();
    },
    /** Where the photo hangs, or null. @param {{x:number, y:number, width:number, height:number, tall:number, eyes:number}|null} print */
    beside(print) { if (JSON.stringify(print) !== JSON.stringify(hanging)) { hanging = print; hang(); } },
    /** One step back: from the sliders to the clothes. @returns {boolean} whether there was one */
    hush() { const was = open; unfold(false); return was; },
  };
}
