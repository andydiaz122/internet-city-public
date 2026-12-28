// The other people on the map: a dot for each of them, and the name beside it where there is a free place for one.
import { setAttr, setText, svg } from '../dom.js';
import { plain } from '../words.js';

const DOT = 5, HIGH = 7, AWAY = 8; // half the room a dot takes, half the height of a name, and the distance between the two
// Right of the dot, left of it, below it, above it.
const SIDES = [
  { anchor: 'start', x: AWAY, y: 4.5, from: 0 }, { anchor: 'end', x: -AWAY, y: 4.5, from: -1 },
  { anchor: 'middle', x: 0, y: 14, from: -0.5 }, { anchor: 'middle', x: 0, y: -14, from: -0.5 },
];
export const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const nameOf = (p) => plain(p.name, 24) || 'Somebody';

export function createPeople() {
  const root = svg('g', { class: 'others' }), marks = new Map();

  function markOf(key, name) {
    let mark = marks.get(key);
    if (!mark) {
      const label = svg('text');
      mark = { node: svg('g', {}, svg('circle', { r: 3.5 }), label), label, name: null, long: 0, side: SIDES[0] };
      marks.set(key, mark);
      root.append(mark.node);
    }
    if (mark.name !== name || !mark.long) {
      mark.name = name;
      setText(mark.label, name);
      mark.label.classList.remove('away'); // what is not drawn has no length
      mark.long = mark.label.getComputedTextLength();
    }
    return mark;
  }

  /** @param taken boxes on the sheet that no name may touch: the names of the streets, and you */
  function place(list, toScreen, width, taken) {
    const spots = list.map((p) => toScreen(p.x, p.z));
    const full = [...taken, ...spots.map(([x, y]) => ({ left: x - DOT, right: x + DOT, top: y - DOT, bottom: y + DOT }))];
    const keys = list.map((p, i) => p.id ?? i), here = new Set(keys);
    for (const [key, mark] of marks) if (!here.has(key)) { mark.node.remove(); marks.delete(key); }
    list.forEach((p, i) => {
      const mark = markOf(keys[i], nameOf(p)), [x, y] = spots[i];
      setAttr(mark.node, 'transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      const boxOn = (s) => { const left = x + s.x + s.from * mark.long; return { left, right: left + mark.long, top: y + s.y - HIGH, bottom: y + s.y + HIGH }; };
      // The side it is on already comes first: names of people who walk past each other must not jump about.
      const side = [mark.side, ...SIDES].find((s) => { const b = boxOn(s); return b.left > 2 && b.right < width - 2 && !full.some((f) => meets(b, f)); });
      mark.label.classList.toggle('away', !side);
      if (!side) return;
      mark.side = side;
      full.push(boxOn(side));
      setAttr(mark.label, 'x', side.x);
      setAttr(mark.label, 'y', side.y);
      setAttr(mark.label, 'text-anchor', side.anchor);
    });
  }
  return { root, place };
}

/** The same for ears. */
export function sayWho(list) {
  if (!list.length) return 'Nobody else is in the city.';
  return `${list.length === 1 ? 'One other person is' : `${list.length} other people are`} in the city: ${list.slice(0, 12).map(nameOf).join(', ')}${list.length > 12 ? ' and more' : ''}.`;
}
