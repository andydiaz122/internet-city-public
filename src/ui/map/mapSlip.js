// The map as something to hold: lay it down, move it, bring it closer, put a finger on a door.
import { action, el, setAttr, setText, svg } from '../dom.js';
import { createSlip } from '../slip.js';
import { plain } from '../words.js';
import { fitHosts, printAddress } from '../addressText.js';
import { boxesOfStreets, chooseNames, drawPlan, overhang, placeName, placeStreets } from './drawing.js';
import { nextDoor } from './footprints.js';
import { compass, createScale, legend } from './furniture.js';
import { createPeople, meets, sayWho } from './people.js';

const CLOSEST = 18, READABLE = 3.2, FINGER = 26, STEP = 1.5, PACE = 2.5; // PACE: metres a second on foot, as player/walker.js walks
const SLOP = 5; // a hand that moves less than this has clicked
const WHITE = 14; // px round the whole city and its names
const NARROW = matchMedia('(max-width: 700px)'); // the same line as in style.css: there the scale and the slip about a door lie at the bottom edge

/** @param o.town () => {built, visited:Set<lotId>, line, web}, o.intentOf (door) => intent */
export function createMap({ city, sites, town, intentOf, go, close }) {
  const slip = createSlip({ id: 'map', title: 'Map', close });
  const larger = action('Larger', () => zoom(STEP)), smaller = action('Smaller', () => zoom(1 / STEP)), tools = el('div', { class: 'tools' }, larger, smaller);
  slip.top.insertBefore(tools, slip.top.lastChild);
  const sheet = svg('svg', { class: 'sheet', 'aria-hidden': 'true' });
  const scale = createScale(city.pace || PACE);
  const doorList = el('div', { class: 'doors unseen', role: 'group', 'aria-label': 'Doors of the city. The arrow keys go from one to the next.', onkeydown: arrows });
  const about = el('div', { class: 'paper about', role: 'group', 'aria-label': 'This door', hidden: true });
  const edges = el('div', { class: 'edges' }, el('div', { class: 'inset' }, legend()), el('div', { class: 'inset' }, scale.root));
  const company = el('p', { class: 'unseen' });
  const rose = compass();
  slip.body.append(sheet, rose, edges, company, doorList, about);
  slip.body.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') zoom(STEP); else if (e.key === '-') zoom(1 / STEP); else if (e.key === '0') fit(); else return;
    e.preventDefault();
    e.stopPropagation();
  });

  let drawing = null, view = { k: 3, x: 0, y: 0 }, size = { w: 0, h: 0 }, bars = { top: 0, bottom: 0 }, framed = null, smallest = 1, rim = null, here = { x: 0, z: 0, heading: Math.PI }, people = [], streets = [], chosen = null, asked = null;
  const youMark = svg('path', { class: 'you', d: 'M0 -12L7.5 9L0 4.5L-7.5 9Z' }), others = createPeople();

  function doorOf(lot) {
    const { built, visited } = town(), addition = built.find((b) => b.lot === lot.id);
    if (addition) return { name: plain(addition.title, 40) || addition.url, line: '', url: addition.url, visited: visited.has(lot.id), addition };
    const site = lot.spec?.enter && lot.spec.site && sites[lot.spec.site];
    return site ? { name: plain(site.name, 40), line: plain(site.line, 90), url: site.id === 'home' ? '127.0.0.1' : site.url, visited: visited.has(lot.id), site: site.id } : null;
  }

  function draw() {
    drawing = drawPlan(city, doorOf, town().web);
    sheet.replaceChildren(svg('defs', {}, drawing.hatch), drawing.ground, drawing.names, svg('g', { class: 'moving' }, others.root, youMark));
    const again = chosen && drawing.doors.find((d) => d.lot.id === chosen.lot.id), old = document.activeElement?.dataset?.lot;
    doorList.replaceChildren(...drawing.doors.map((d, i) => el('button', {
      type: 'button', 'data-lot': d.lot.id, tabindex: d === (again || drawing.doors[0]) ? '0' : '-1',
      'aria-label': [d.door.name, d.door.line, city.arms[d.lot.arm]?.name || 'X Square', d.door.visited ? 'visited' : ''].filter(Boolean).join('. '),
      onfocus: () => point(drawing.doors[i], true), onblur: () => point(null), onclick: () => tellAbout(drawing.doors[i], true),
    })));
    if (old) doorList.querySelector(`[data-lot="${CSS.escape(old)}"]`)?.focus();
    if (again) { chosen = again; markChosen(true); }
    place();
    drawLine();
  }

  // ---- the view ----

  const toScreen = (x, z) => [x * view.k + view.x, z * view.k + view.y];
  /** The largest scale at which the whole city lies on the sheet, and the white it needs round it for the names that stick out: at the top these end
   *  below the heading. Which names are shown depends on the scale, so this takes a few rounds. */
  function measure() {
    size = { w: sheet.clientWidth, h: sheet.clientHeight };
    framed = null;
    const { reach, labels } = drawing, out = { left: 0, right: 0, top: 0, bottom: 0 };
    for (let round = 0; round < 3; round++) {
      rim = { left: WHITE + out.left, right: WHITE + out.right, top: out.top ? slip.top.offsetHeight + out.top : WHITE, bottom: WHITE + out.bottom };
      smallest = Math.min((size.w - rim.left - rim.right) / (reach.right - reach.left), (size.h - rim.top - rim.bottom) / (reach.bottom - reach.top));
      placeNames(smallest);
      for (const [side, far] of Object.entries(overhang(labels, smallest, reach))) out[side] = Math.max(out[side], far);
    }
  }
  const isSmall = () => Math.min(size.w, size.h) < 600;
  /** A map larger than its sheet runs under the heading, the legend and the scale: these then get white ground and a hairline, as the insets of a printed map have. */
  function frame(on) {
    if (on === framed) return;
    framed = on;
    slip.root.classList.toggle('framed', on);
    bars = on ? { top: slip.top.offsetHeight, bottom: NARROW.matches ? edges.offsetHeight : 0 } : { top: 0, bottom: 0 };
  }
  /** The whole city, or on a small sheet the part around you, large enough to read. */
  function fit() {
    measure();
    const { reach } = drawing, k = Math.max(smallest, isSmall() ? READABLE : 0), whole = k === smallest;
    const cx = whole ? (reach.left + reach.right) / 2 : here.x, cz = whole ? (reach.top + reach.bottom) / 2 : here.z;
    frame(!whole);
    const { left, right, top, bottom } = whole ? rim : { ...bars, left: 0, right: 0 };
    look({ k, x: (left + size.w - right) / 2 - cx * k, y: (top + size.h - bottom) / 2 - cz * k });
  }
  /** The city cannot be pushed off the table. It is a cross, and between its arms is nothing to see: so the middle of the sheet stays inside its size and near one of the two axes. */
  function look({ k, x, y }) {
    const { reach } = drawing, between = (v, a, b) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
    view = { k, x: between(x, size.w * 0.6 - reach.right * k, size.w * 0.4 - reach.left * k), y: between(y, size.h * 0.6 - reach.bottom * k, size.h * 0.4 - reach.top * k) };
    const east = size.w / 2 - view.x, south = size.h / 2 - view.y, farX = Math.abs(east) - size.w * 0.4, farY = Math.abs(south) - size.h * 0.4;
    if (farX > 0 && farY > 0) { if (farX < farY) view.x += Math.sign(east) * farX; else view.y += Math.sign(south) * farY; }
    place();
  }
  function zoom(by, at = [size.w / 2, size.h / 2]) {
    const k = Math.min(CLOSEST, Math.max(smallest, view.k * by)), real = k / view.k;
    if (k === smallest && !isSmall()) { fit(); return; }
    look({ k, x: at[0] - (at[0] - view.x) * real, y: at[1] - (at[1] - view.y) * real });
  }
  function place() {
    const { k, x, y } = view, move = `translate(${x.toFixed(2)} ${y.toFixed(2)})`;
    frame(k > smallest * 1.01);
    setAttr(smaller, 'aria-disabled', k <= smallest * 1.001);
    setAttr(larger, 'aria-disabled', k >= CLOSEST);
    drawing.ground.setAttribute('transform', `${move} scale(${k.toFixed(4)})`);
    drawing.hatch.setAttribute('patternTransform', `scale(${(1 / k).toFixed(5)})`);
    drawing.names.setAttribute('transform', move);
    placeStreets(drawing.labels, view, { left: 0, right: size.w, top: bars.top, bottom: size.h - bars.bottom });
    placeNames(k);
    streets = boxesOfStreets(drawing.labels, toScreen);
    scale.set(k, NARROW.matches ? size.w * 0.55 : Math.min(size.w * 0.31, besideTheHouses()));
    placeMoving();
    placeAbout();
  }
  function placeNames(k) {
    for (const l of drawing.labels) {
      const at = l.of ? placeName(l, k) : l;
      l.node.setAttribute('transform', `translate(${(at.x * k).toFixed(1)} ${(at.z * k).toFixed(1)}) rotate(${at.turn})`);
      if (l.of) { setAttr(l.node, 'x', at.shift); setAttr(l.node, 'text-anchor', at.anchor); }
    }
    chooseNames(drawing.labels, k, drawing.reach);
  }
  /** How long the scale can be at the lower right without lying on a house. On a framed map it has white ground of its own. */
  function besideTheHouses() {
    const low = size.h - scale.TALL, houses = [...drawing.plan, ...drawing.doors].map(({ box }) => toScreen(box.right, box.bottom)).filter(([, y]) => y > low);
    return framed ? Infinity : size.w - scale.WORDS - Math.max(...houses.map(([x]) => x)) - WHITE;
  }
  function placeMoving() {
    const [x, y] = toScreen(here.x, here.z);
    setAttr(youMark, 'transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(180 - (here.heading * 180) / Math.PI).toFixed(1)})`);
    others.place(people, toScreen, size.w, [...streets, { left: x - 9, right: x + 9, top: y - 13, bottom: y + 13 }]);
    setText(company, sayWho(people));
  }
  function drawLine() {
    const { line } = town();
    drawing.route.setAttribute('d', line?.length > 1 ? `M${line.map((p) => `${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join('L')}` : '');
  }

  // ---- hands ----

  const fingers = new Map();
  let travelled = 0;
  sheet.addEventListener('pointerdown', (e) => { if (e.button) return; sheet.setPointerCapture(e.pointerId); if (!fingers.size) travelled = 0; fingers.set(e.pointerId, [e.offsetX, e.offsetY]); });
  sheet.addEventListener('pointermove', (e) => {
    const old = fingers.get(e.pointerId), now = [e.offsetX, e.offsetY];
    if (!old) { point(under(now, e.target)); return; }
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    fingers.set(e.pointerId, now);
    travelled += Math.hypot(now[0] - old[0], now[1] - old[1]);
    if (other) {
      const middle = [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2];
      zoom(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(old[0] - other[0], old[1] - other[1])), middle);
    }
    if (travelled > SLOP) look({ k: view.k, x: view.x + (now[0] - old[0]) / fingers.size, y: view.y + (now[1] - old[1]) / fingers.size });
  });
  const lift = (e) => {
    if (!fingers.delete(e.pointerId) || fingers.size || e.type === 'pointercancel' || travelled > SLOP) return;
    const [x, y] = [e.offsetX, e.offsetY], found = under([x, y], document.elementFromPoint(e.clientX, e.clientY), e.pointerType !== 'mouse');
    if (found) tellAbout(found); else hush();
  };
  sheet.addEventListener('pointerup', lift);
  sheet.addEventListener('pointercancel', lift);
  sheet.addEventListener('pointerleave', () => { if (!fingers.size) point(null); });
  sheet.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), [e.offsetX, e.offsetY]);
  }, { passive: false });

  /** The door at this spot: its name, its building, or for a finger the nearest one within reach. */
  function under([x, y], target, finger = false) {
    const id = target?.closest?.('[data-lot]')?.getAttribute('data-lot');
    if (id) return drawing.doors.find((d) => d.lot.id === id) || null;
    const wx = (x - view.x) / view.k, wz = (y - view.y) / view.k, reach = finger ? FINGER / view.k : 0;
    let best = null, least = reach;
    for (const d of drawing.doors) {
      const { box } = d, away = Math.hypot(Math.max(box.left - wx, 0, wx - box.right), Math.max(box.top - wz, 0, wz - box.bottom));
      if (away <= least) { best = d; least = away; if (!away) break; }
    }
    return best;
  }
  function point(d, byKey = false) {
    if (d === asked) return;
    for (const [x, on] of [[asked, false], [d, true]]) {
      if (!x) continue;
      drawing.marks.get(x.lot.id)?.classList.toggle('pointed', on);
      drawing.labels.find((l) => l.of?.lot.id === x.lot.id)?.node.classList.toggle('pointed', on);
    }
    asked = d;
    sheet.style.cursor = d ? 'pointer' : '';
    if (!d || !byKey) return;
    const [x, y] = toScreen(...d.middle), edge = 60;
    if (x < edge || y < edge || x > size.w - edge || y > size.h - edge) look({ k: view.k, x: view.x + size.w / 2 - x, y: view.y + size.h / 2 - y });
  }
  function arrows(e) {
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!way || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    const from = drawing.doors.find((d) => d.lot.id === e.target.dataset.lot), to = from && nextDoor(from, drawing.doors, way);
    if (!to) return;
    for (const b of doorList.children) b.tabIndex = b.dataset.lot === to.lot.id ? 0 : -1;
    doorList.querySelector(`[data-lot="${CSS.escape(to.lot.id)}"]`).focus();
  }

  // ---- one door ----

  const markChosen = (on) => { if (chosen) drawing.marks.get(chosen.lot.id)?.classList.toggle('chosen', on); };
  function tellAbout(d, byKey = false) {
    markChosen(false);
    chosen = d;
    markChosen(true);
    const leave = (walk) => () => { hush(); go(intentOf(d.door), { walk }); };
    about.replaceChildren(
      el('p', { class: 'title' }, d.door.name, el('span', { class: 'second' }, ' — '), el('span', { class: 'fits' }, printAddress(d.door.url, { brief: true, only: true }))), d.door.line && el('p', { class: 'second' }, d.door.line),
      el('p', { class: 'answers' }, action('Walk there', leave(true)), action('Go there now', leave(false))));
    about.hidden = false;
    fitHosts(about);
    clearView();
    placeAbout();
    if (byKey) about.querySelector('button').focus();
  }
  /** On a telephone the slip about a door lies at the bottom of the sheet: the door moves up from under it. */
  function clearView() {
    const [, low] = toScreen(chosen.box.right, chosen.box.bottom), over = low + 14 - (size.h - bars.bottom - about.offsetHeight);
    if (NARROW.matches && over > 0) look({ ...view, y: view.y - over });
  }
  function placeAbout() {
    if (!chosen || about.hidden) return;
    const { box, middle: [mx, mz] } = chosen, w = about.offsetWidth, h = about.offsetHeight, GAP = 6, EDGE = 10;
    const [left, top] = toScreen(box.left, box.top), [right, bottom] = toScreen(box.right, box.bottom);
    const [west, east, north, south] = [left - GAP - w, right + GAP, top - GAP - h, bottom + GAP], [outX, inX] = mx > 0 ? [east, west] : [west, east], [outY, inY] = mz > 0 ? [south, north] : [north, south];
    // Out in the quarter behind the house it covers some names, but no street and no door. Where the sheet ends too soon for that: beside the house, best on the side away from the square.
    const spots = Math.abs(mz) < Math.abs(mx) ? [[mx > 0 ? left : right - w, outY], [outX, outY], [inX, outY]] : [[outX, mz > 0 ? top : bottom - h], [outX, outY], [outX, inY]];
    const onSheet = spots.map(([x, y]) => [Math.round(Math.max(EDGE, Math.min(size.w - w - EDGE, x))), Math.round(Math.max(bars.top + EDGE, Math.min(size.h - bars.bottom - h - EDGE, y)))]);
    const [x, y] = onSheet.find(([x, y]) => !meets({ left, top, right, bottom }, { left: x, top: y, right: x + w, bottom: y + h })) ?? onSheet[0];
    about.style.transform = `translate(${x}px, ${y}px)`;
    clearEdges();
  }
  /** Compass, legend and scale are there whole or not at all: under the slip about a door they step aside. (Put away, it has no size and meets nothing.) */
  function clearEdges() {
    const over = about.getBoundingClientRect();
    for (const n of [rose, ...edges.children]) n.style.visibility = meets(over, n.getBoundingClientRect()) ? 'hidden' : '';
  }
  function hush() {
    if (about.hidden) return false;
    const back = about.contains(document.activeElement) ? chosen?.lot.id : null;
    about.hidden = true;
    clearEdges();
    markChosen(false);
    if (back) (doorList.querySelector(`[data-lot="${CSS.escape(back)}"]`) || slip.root).focus();
    chosen = null;
    return true;
  }

  new ResizeObserver(() => { if (slip.root.hidden || !drawing || (sheet.clientWidth === size.w && sheet.clientHeight === size.h)) return; fit(); }).observe(slip.root);

  return {
    ...slip, hush,
    show() { slip.show(); chosen = null; about.hidden = true; draw(); fit(); },
    hide() { hush(); point(null); fingers.clear(); slip.hide(); },
    you(p) { here = p; if (drawing && !slip.root.hidden) placeMoving(); },
    people(list) { people = list; if (drawing && !slip.root.hidden) placeMoving(); },
    town(changed) { if (!drawing || slip.root.hidden) return; if (changed) draw(); else drawLine(); },
  };
}
