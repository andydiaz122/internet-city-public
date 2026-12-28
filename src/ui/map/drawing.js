// Draws the city as a printed plan. After Nolli's plan of Rome: what is closed to you is hatched, what you can enter is left white.
import { svg } from '../dom.js';
import { plain } from '../words.js';
import { extent, footprints, outline } from './footprints.js';
import { quarterDoors } from './quarters.js';

const TREE = 1.5, FIRST_YEAR = 2006, ROOMY = 9; // ROOMY: from so many pixels a metre on names move into their houses
const n = (v) => +v.toFixed(2);
const circle = (x, z, r) => `M${n(x - r)} ${n(z)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** @param doorOf (lot) => {name, visited, url|null} for a building one can enter, else null
 *  @param {{lot:string, points:{x:number, z:number}[]}[]} web the lines on the pavement */
export function drawPlan(city, doorOf, web = []) {
  const { arms, square, street, trees = [] } = city;
  const plan = footprints(city).map((f) => ({ ...f, door: doorOf(f.lot) }));
  const quarters = quarterDoors(city.quarters);
  const quiet = plan.filter((f) => !f.door && !f.lot.empty), empty = plan.filter((f) => !f.door && f.lot.empty), doors = [...plan.filter((f) => f.door), ...quarters];

  const kerbs = Object.values(arms).map(({ dir, right, length }) => [-1, 1].map((side) => {
    const p = (s) => [n(dir.x * s + right.x * side * street.road), n(dir.z * s + right.z * side * street.road)].join(' ');
    return `M${p(square.half)}L${p(square.half + length)}`;
  }).join('')).join('');
  // The sides away from the light are drawn heavier, so the blocks stand up from the paper.
  const shade = plan.filter((f) => !f.lot.empty || f.door).map(({ box }) => `M${n(box.left)} ${n(box.bottom)}H${n(box.right)}V${n(box.top)}`).join('');

  const hatch = svg('pattern', { id: 'ui-hatch', width: 4, height: 4, patternUnits: 'userSpaceOnUse' }, svg('path', { d: 'M-1 1L1 -1M0 4L4 0M3 5L5 3', class: 'hatch' }));
  const route = svg('path', { class: 'route' }), been = new Set(doors.filter((f) => f.door.visited).map((f) => f.lot.id));
  const threads = [false, true].map((visited) => [visited, web.filter((w) => been.has(w.lot) === visited)]).filter(([, some]) => some.length)
    .map(([visited, some]) => svg('path', { class: `thread${visited ? ' visited' : ''}`, d: some.map(({ points }) => `M${points.map((p) => `${n(p.x)} ${n(p.z)}`).join('L')}`).join('') }));
  const marks = new Map(doors.map((f) => [f.lot.id, svg('g', { class: `door${f.door.visited ? ' visited' : ''}`, 'data-lot': f.lot.id }, svg('path', { class: 'house', d: outline(f.corners) }), f.inner && svg('path', { class: 'inner', d: f.inner }), svg('path', { class: 'step', d: `M${f.step.map((p) => p.map(n).join(' ')).join('L')}` }))]));
  const ground = svg('g', { class: 'ground' },
    svg('path', { class: 'kerb', d: kerbs }), ...threads,
    trees.length && svg('path', { class: 'tree', d: trees.map((t) => circle(t.x, t.z, TREE)).join('') }),
    svg('path', { class: 'free', d: empty.map((f) => outline(f.corners)).join('') }),
    svg('path', { class: 'quiet', d: quiet.map((f) => outline(f.corners)).join('') }),
    svg('path', { class: 'shade', d: shade }),
    ...marks.values(), route);

  // Names keep their size whatever the scale of the map is, so they live in a layer of their own.
  const labels = [];
  const add = (node, x, z, turn, more = {}) => { labels.push({ node, x, z, turn, ...more }); return node; };
  const names = svg('g', { class: 'names' },
    Object.values(arms).map((a) => {
      const middle = square.half + a.length / 2, upright = Math.abs(a.dir.z) > 0.5;
      return add(svg('text', { class: 'street', dx: '.15em' }, a.name), a.dir.x * middle, a.dir.z * middle, upright ? -90 : 0, { arm: a, from: square.half, to: square.half + a.length });
    }),
    arms.timeline && [[new Date().getFullYear(), 5], [FIRST_YEAR, arms.timeline.length - 6]].map(([year, s]) => add(svg('text', { class: 'year' }, String(year)), 0, -(square.half + s), 0)),
    add(svg('text', { class: 'street square', dx: '.1em' }, 'X Square'), 0, -9, 0),
    plan.filter((f) => f.door || f.lot.spec?.name).map((f) => {
      const text = plain(f.door?.name || f.lot.spec.name.split(',')[0], 32), // on a map "Sign My Guestbook, stationers" is "Sign My Guestbook"
        { at, east, turn } = f.name;
      const kind = !f.door ? 'filler' : f.door.visited ? 'name visited' : 'name';
      return add(svg('text', { class: kind, 'data-lot': f.door ? f.lot.id : null }, text), ...at, turn, { of: f, rank: !f.door ? 2 : f.lot.arm === 'square' ? 0 : 1, east });
    }),
    quarters.map((f) => add(svg('text', { class: 'name', 'data-lot': f.lot.id }, f.door.name), f.label.x, f.label.z, 0, { of: f, level: f.label.anchor })));
  return { plan, doors, marks, ground, names, labels, hatch, route, reach: extent(city) };
}

/** A street's name stands in the middle of that part of the street one can see. `open` is the part of the sheet nothing lies on. */
export function placeStreets(labels, { k, x, y }, open) {
  for (const l of labels.filter((s) => s.arm)) {
    const { dir } = l.arm, upright = Math.abs(dir.z) > 0.5, sign = upright ? dir.z : dir.x, shift = upright ? y : x, first = upright ? open.top : open.left, last = upright ? open.bottom : open.right;
    const a = Math.max(l.from, Math.min(l.to, ((sign > 0 ? first : last) - shift) / (k * sign))), b = Math.max(l.from, Math.min(l.to, ((sign > 0 ? last : first) - shift) / (k * sign)));
    l.x = upright ? 0 : (sign * (a + b)) / 2;
    l.z = upright ? (sign * (a + b)) / 2 : 0;
    l.node.classList.toggle('away', (b - a) * k < (l.long ||= l.node.getComputedTextLength()) + 24);
  }
}

/** The places on the sheet that the names of the streets take. */
export const boxesOfStreets = (labels, toScreen) => labels.filter((l) => !l.of && !l.node.classList.contains('away')).map((l) => {
  const [x, y] = toScreen(l.x, l.z), long = (l.long ||= l.node.getComputedTextLength()) / 2, high = 7, [w, h] = l.turn ? [high, long] : [long, high];
  return { left: x - w, right: x + w, top: y - h, bottom: y + h };
});

/** Where a name stands: at 45 degrees behind its house or, once the house is large enough on the sheet, inside it, along its longer side if need be. */
export function placeName(l, k) {
  if (l.level) return { x: l.x, z: l.z, turn: 0, shift: 0, anchor: l.level };
  const { box, name } = l.of, w = (box.right - box.left) * k, h = (box.bottom - box.top) * k, long = (l.long ||= l.node.getComputedTextLength()) + 14;
  l.inside = k >= ROOMY && Math.max(w, h) >= long;
  if (l.inside) return { x: (box.left + box.right) / 2, z: (box.top + box.bottom) / 2, turn: w >= long ? 0 : -90, shift: 0, anchor: 'middle' };
  return { x: name.at[0], z: name.at[1], turn: name.turn, shift: name.east ? 7 : -7, anchor: name.east ? 'start' : 'end' };
}

/** How far the names that are shown reach beyond the city itself, in pixels, on each side of it. */
export function overhang(labels, k, reach) {
  const out = { left: 0, right: 0, top: 0, bottom: 0 }, half = 8; // half as high as a line
  for (const l of labels.filter((x) => x.of && !x.inside && !x.node.classList.contains('away'))) {
    const { x, z, turn, shift, anchor } = placeName(l, k), long = (l.long ||= l.node.getComputedTextLength()), from = shift - { start: 0, middle: long / 2, end: long }[anchor];
    const [east, south] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)], [wide, high] = [half * Math.abs(south), half * Math.abs(east)];
    for (const at of [from, from + long]) {
      const px = x * k + at * east, py = z * k + at * south;
      out.left = Math.max(out.left, reach.left * k - px + wide);
      out.right = Math.max(out.right, px + wide - reach.right * k);
      out.top = Math.max(out.top, reach.top * k - py + high);
      out.bottom = Math.max(out.bottom, py + high - reach.bottom * k);
    }
  }
  return out;
}

/** Which names have room at this scale. Inside a quarter all names are parallel, so only the distance between two lines counts. */
export function chooseNames(labels, k, reach) {
  const taken = new Map();
  for (const l of labels.filter((x) => x.of && !x.level).sort((a, b) => a.rank - b.rank)) {
    if (l.inside) { l.node.classList.remove('away'); continue; }
    const quarter = `${l.x > 0}${l.z > 0}`, across = ((l.turn < 0 ? l.x + l.z : l.x - l.z) / Math.SQRT2) * k;
    const lines = taken.get(quarter) || [], room = l.rank === 2 ? 16.5 : 13.5;
    const far = ((l.long ||= l.node.getComputedTextLength()) + 8) / k / Math.SQRT2, endX = l.x + (l.east ? far : -far), endZ = l.z + (l.z > 0 ? far : -far);
    const inside = l.rank < 2 || (endX > reach.left && endX < reach.right && endZ > reach.top && endZ < reach.bottom);
    const shown = inside && lines.every((a) => Math.abs(a - across) >= room);
    if (shown) taken.set(quarter, [...lines, across]);
    l.node.classList.toggle('away', !shown);
  }
}
