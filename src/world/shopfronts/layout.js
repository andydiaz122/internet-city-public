// Where everything on a ground floor goes, as plain numbers, so the rules can be checked for the whole city without drawing it.
// Local building frame: x to the right as seen from the street, y up from the paving, z toward the street, wall at z = 0.
import { random } from '../../geometry/random.js';
import { GROUND_FLOOR } from '../plan.js';

export const TOP = GROUND_FLOOR;

const PAGE_SHAPE = 1.6;

const WIDE = 10; // fronts longer than this are the corner buildings on the square

/** Heights and widths each design likes. pier/mid: masonry or posts at the ends and between bays; frame: visible frame around a
 *  pane; sill: underside of the glass; pane: how far the glass sits behind the wall; set: how far the door does. */
export const DESIGNS = {
  timber: { pier: 0.36, mid: 0.24, door: 1.0, frame: 0.06, sill: 0.5, fascia: 0.46, cornice: 0.32, pane: 0.2, set: 0.5 },
  castiron: { pier: 0.34, mid: 0.3, door: 1.06, frame: 0.05, sill: 0.42, fascia: 0.42, cornice: 0.3, pane: 0.22, set: 0.55 },
  tile: { pier: 0.42, mid: 0.36, door: 1.0, frame: 0.06, sill: 0.6, fascia: 0.5, cornice: 0.2, pane: 0.18, set: 0.42 },
  steel: { pier: 0.26, mid: 0.12, door: 1.1, frame: 0.045, sill: 0.36, fascia: 0.72, cornice: 0.16, pane: 0.26, set: 0.3 },
  arch: { pier: 0.52, mid: 0.46, door: 1.08, frame: 0.07, sill: 0.46, fascia: 0, cornice: 0.16, pane: 0.3, set: 0.4 },
  stone: { pier: 0.56, mid: 0.46, door: 1.1, frame: 0.06, sill: 0.52, fascia: 0.44, cornice: 0.32, pane: 0.28, set: 0.45 },
  deco: { pier: 0.4, mid: 0.3, door: 1.0, frame: 0.055, sill: 0.48, fascia: 0.56, cornice: 0.14, pane: 0.16, set: 0.6 },
  landmark: { pier: 0.7, mid: 0.62, door: 1.7, frame: 0.07, sill: 0.42, fascia: 0.3, cornice: 0.18, pane: 0.34, set: 0.5 },
};

/** Heights shared by every bay of a front. `door` is the head of the doors, where the transom lights begin. */
function bandsOf(design, pageHeight, wide) {
  const d = DESIGNS[design];
  const sill = wide ? 0.36 : d.sill, top = sill + pageHeight;
  const cornice = wide ? Math.min(d.cornice, 0.2) : d.cornice;
  const fascia = [Math.max(top + d.frame + 0.015, TOP - cornice - d.fascia), TOP - cornice];
  return { sill, top, door: 2.3, fascia, cornice: [TOP - cornice, TOP] };
}

/** Lay bays between piers. kinds: [[kind, clear width]] from left to right; what is left over goes to the piers. */
function line(length, kinds, pier, mid) {
  const used = kinds.reduce((sum, [, w]) => sum + w, 0) + 2 * pier + (kinds.length - 1) * mid;
  const spare = Math.max(0, length - used), share = spare / (kinds.length + 1);
  const bays = [], piers = [];
  let x = -length / 2;
  const stand = (w, end) => {
    piers.push({ x: x + w / 2, w, end });
    x += w;
  };
  stand(pier + share, true);
  kinds.forEach(([kind, w], i) => {
    bays.push({ kind, x: x + w / 2, w });
    x += w;
    stand((i === kinds.length - 1 ? pier : mid) + share, i === kinds.length - 1);
  });
  return { bays, piers };
}

/** The street front of a shop. `plan` for quiet shops: 'centre' (door between two windows), 'side' or 'flat' (a second door to the flats). */
export function shopLayout(spec, design, plan = 'side') {
  const d = DESIGNS[design], L = spec.width, wide = L > WIDE, r = random(spec.seed + '-bays');
  const full = wide ? 3.3 : 2.75, flip = r.chance(0.5);
  const pier = wide ? Math.max(d.pier, 0.46) : Math.min(d.pier, L * 0.06), mid = d.mid;
  if (spec.enter) {
    const room = L - 2 * pier - d.door - mid;
    const pageW = Math.min(full * PAGE_SHAPE, room - 2 * d.frame), pageH = pageW / PAGE_SHAPE, hole = pageW + 2 * d.frame;
    const spare = room - hole - mid;
    let kinds = [['door', d.door], ['page', hole]];
    if (wide)
      kinds = [['page', hole], ['door', d.door], ['window', Math.min(spare, 4.2)]];
    else if (spare >= 0.95) kinds.push([spare >= 1.25 || r.chance(0.5) ? 'window' : 'flat', Math.min(spare, 1.7)]);
    // The page window of a corner building stands next to the second street, where most people come from.
    if (wide ? spec.corner === 'right' : flip) kinds.reverse();
    const bands = bandsOf(design, pageH, wide), front = line(L, kinds, pier, mid);
    const bay = front.bays.find((b) => b.kind === 'page');
    const page = { x: bay.x, y: bands.sill + pageH / 2, w: pageW, h: pageH, z: -d.pane };
    return { design, length: L, bands, ...front, page, wide };
  }
  const bands = bandsOf(design, full, wide);
  const room = L - 2 * pier;
  let kinds;
  if (plan === 'centre' && room > 5) {
    const w = (room - 2 * mid - d.door - 0.15) / 2;
    kinds = [['window', w], ['door', d.door + 0.15], ['window', w]];
  } else if (plan === 'flat' && room > 5.4)
    kinds = [['flat', 0.95], ['window', room - 0.95 - d.door - 2 * mid], ['door', d.door]];
  else if (plan === 'shutter')
    kinds = [['flat', 0.95], ['shutter', room - 0.95 - mid]];
  else
    kinds = [['door', d.door], ['window', room - d.door - mid]];
  if (flip) kinds.reverse();
  return { design, length: L, bands, ...line(L, kinds, pier, mid), page: null, wide };
}

/** Where the door stands, from the middle of the front, known before anything is built: nobody may park before it.
 *  @param look from lookOf(spec) in trades.js */
export const doorOf = (spec, look) => (spec.ground === 'stoop' ? stoopLayout(spec).door : shopLayout(spec, look.design, look.plan).bays.find((bay) => bay.kind === 'door')).x;

/** The second front of a corner building, along the side street. No page and no blue here: windows and a side door. */
export function sideLayout(spec, design, front) {
  const d = DESIGNS[design], L = spec.depth, r = random(spec.seed + '-side');
  const pier = Math.max(d.pier, 0.46), mid = d.mid, room = L - 2 * pier - 3 * mid - 1.05;
  const w = room / 3, kinds = [['window', w], ['window', w], ['window', w]];
  kinds.splice(r.int(1, 2), 0, ['side', 1.05]);
  return { design, length: L, bands: front.bands, ...line(L, kinds, pier, mid), page: null, wide: true };
}

/** Which end of each front meets the other street: the building corner sits at the end nearest to it. */
export const cornerSign = (spec) => (spec.corner === 'left' ? -1 : spec.corner === 'right' ? 1 : 0);

/** A house with a stoop: steps up to a raised parlour floor, windows above, a half-sunk basement below. */
export function stoopLayout(spec) {
  const L = spec.width, r = random(spec.seed + '-stoop'), wide = L > WIDE;
  const risers = spec.enter ? 7 : r.int(7, 9);
  const floor = risers === 7 ? 1.26 : risers === 8 ? 1.34 : 1.4;
  const tread = Math.min(0.27, 1.62 / (risers - 1));
  const doorW = L < 5 ? 1.0 : wide ? 1.36 : 1.14, surround = L < 5 ? 0.2 : 0.27;
  const doorH = 2.12, transom = TOP - 0.42 - floor - doorH;
  // Rows of these houses were built as sets, so most have the stoop on the same side.
  const side = spec.corner ? -cornerSign(spec) : r.chance(0.75) ? 1 : -1;
  const pageW = spec.enter ? (wide ? 3.3 : Math.min(3.04, L - 3.1)) : 0;
  const edge = wide ? 0.9 : 0.34;
  const doorX = side * (L / 2 - edge - surround - doorW / 2);
  const inner = doorX - side * (doorW / 2 + surround); // where the windows may begin
  const from = side > 0 ? -L / 2 + 0.32 : inner + 0.34, to = side > 0 ? inner - 0.34 : L / 2 - 0.32;
  const windows = [];
  let page = null;
  if (spec.enter) {
    const pageH = pageW / PAGE_SHAPE, y = Math.min(floor + 0.16, 3.62 - pageH);
    const x = wide ? doorX - side * (doorW / 2 + surround + 0.7 + pageW / 2) : (from + to) / 2;
    page = { x, y: y + pageH / 2, w: pageW, h: pageH, z: -0.2 };
    if (wide) spread(side > 0 ? from : x + pageW / 2 + 0.7, side > 0 ? x - pageW / 2 - 0.7 : to, windows);
  } else spread(from, to, windows);
  function spread(a, b, list) {
    const n = Math.max(1, Math.round((b - a) / 1.9)), step = (b - a) / n, w = Math.min(1.16, step - 0.36);
    for (let i = 0; i < n; i++) list.push({ x: a + step * (i + 0.5), w });
  }
  return {
    length: L,
    wide,
    side,
    risers,
    floor,
    tread,
    reach: (risers - 1) * tread,
    windows,
    page,
    door: { x: doorX, y: floor, w: doorW, h: doorH, transom, surround, set: 0.42 },
    parlour: { y: floor + 0.36, h: 3.66 - floor - 0.36 },
    basement: (page && !wide
      ? [{ x: page.x - page.w * 0.27, w: 0.95 }, { x: page.x + page.w * 0.27, w: 0.95 }]
      : [...windows,...(page ? [{ x: page.x - 0.8, w: 0.95 }, { x: page.x + 0.8, w: 0.95 }] : [])]
    ).map((o) => ({ x: o.x, w: Math.min(o.w, 1.0), y: 0.26, h: floor - 0.26 - 0.36 })),
  };
}
