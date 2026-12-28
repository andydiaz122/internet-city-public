// Where the other people are. Whoever cannot be made out in the picture has a slip with their name at its edge: "Robin, 40 m". It hangs on the
// side one has to turn to, and the lower, the farther round: at the top is who walks ahead, at the bottom who walks behind.
// Only people who are really there have one, never a passer-by. There is nothing to click, so nothing is blue. For ears the map says who is about.
import { el, setText } from './dom.js';
import { plain } from './words.js';

const MOST = 3; // slips at a time, the nearest people first
const KEEPS = 4; // metres: so much nearer has to be who takes the place of somebody else
const STRAIGHT = 0.2; // a fifth of a radian: who walks right ahead or right behind does not change sides at every step
const BEHIND = 2.4; // radians from straight ahead
const READ = 40; // metres: of whom only the place is known, their name can be read as far as that (visitors.js)
const TOP = 64, BOTTOM = 240, ROW = 34; // CSS pixels: below the address line, above what is said and what one stands before; from one slip to the next

// They lie at the edge of the picture and let every click through to the street.
const CSS = `
.ui .around p { position: absolute; top: 0; padding: 4px 13px; pointer-events: none; white-space: nowrap; transition: transform .14s linear; }
.ui .around .left { left: 0; }
.ui .around .right { right: 0; }
.ui:is(.reading, .busy, .low) .around { display: none; }`;

/** Metres as somebody would say them. */
const roughly = (m) => (m < 20 ? Math.round(m) : m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10);

/**
 * Who gets a slip, and on which side.
 * @param {{id, name:string, x:number, z:number, shows?:boolean}[]} list  shows: they can be made out in the picture, and their name hangs there
 * @param {{camera:PerspectiveCamera, you:{x:number, z:number}}} view
 * @param {Map} before what this said the last time: a slip keeps its place and its side as long as that is about right
 * @returns {Map<any, {name:string, far:string, arrow:string, side:string, round:number}>} round: 0 straight ahead, 1 right behind
 */
export function around(list, { camera, you }, before = new Map()) {
  const m = camera.matrixWorld.elements, half = Math.atan(1 / camera.projectionMatrix.elements[0]), found = [];
  for (const p of list) {
    const name = plain(p.name, 24), dx = p.x - camera.position.x, dz = p.z - camera.position.z, metres = Math.hypot(p.x - you.x, p.z - you.z);
    const angle = Math.atan2(m[0] * dx + m[2] * dz, -(m[8] * dx + m[10] * dz) / Math.hypot(m[8], m[10])), off = Math.abs(angle);
    if (!name || (p.shows ?? (off < half && metres < READ))) continue;
    const was = before.get(p.id), side = was && Math.min(off, Math.PI - off) < STRAIGHT ? was.side : angle < 0 ? 'left' : 'right';
    found.push({ id: p.id, name, side, far: `${roughly(metres)} m`, arrow: off < half ? '↑' : off > BEHIND ? '↓' : angle < 0 ? '←' : '→', round: off / Math.PI, order: metres - (was ? KEEPS : 0) });
  }
  return new Map(found.sort((a, b) => a.order - b.order).slice(0, MOST).map((f) => [f.id, f]));
}

export function createOthers() {
  const root = el('div', { class: 'around', 'aria-hidden': true }, el('style', { text: CSS })), slips = new Map();
  let now = new Map();

  function slipOf(id, side) {
    let slip = slips.get(id);
    if (slip?.side === side) return slip;
    slip?.node.remove();
    slip = { side, node: el('p', { class: `paper ${side}` }), at: null };
    slips.set(id, slip);
    root.append(slip.node);
    return slip;
  }

  return {
    root,
    /** Is called several times a second; in between the slips glide. @param {object} [view] see above; without it nobody knows where the picture looks */
    place(list, view) {
      now = view ? around(list, view, now) : new Map();
      for (const [id, slip] of slips) if (!now.has(id)) { slip.node.remove(); slips.delete(id); }
      const way = Math.max(ROW * MOST, innerHeight - TOP - BOTTOM), free = { left: TOP, right: TOP };
      for (const [id, { name, side, far, arrow, round }] of [...now].sort(([, a], [, b]) => a.round - b.round)) {
        const slip = slipOf(id, side), at = Math.max(free[side], Math.round(TOP + round * way));
        free[side] = at + ROW;
        setText(slip.node, side === 'left' ? `${arrow} ${name}, ${far}` : `${name}, ${far} ${arrow}`);
        if (slip.at !== at) { slip.at = at; slip.node.style.transform = `translateY(${at}px)`; }
      }
    },
  };
}
