// The shopfront designs. Each knows how to make its piers, what goes under and over a window, and the fascia with its cornice.
// A front is built by buildFront(): it walks along the bays of a layout and asks the design for the pieces.
// s = { b, ctx, r, L, look, spec, side, paint, trim } travels through all of them; s.face is how far the piers stand out.
import { linear, mixTint, scaleTint } from '../../geometry/colour.js';
import { CAST_IRON, TIMBER } from './fronts/joinery.js';
import { ARCH, LANDMARK, STONE, TILE } from './fronts/masonry.js';
import { DECO, STEEL } from './fronts/modern.js';
import { glazed } from './fronts/shared.js';
import { cornerSign, DESIGNS } from './layout.js';
import { pageWindow, shopWindow } from './windows.js';

const DESIGN = { timber: TIMBER, castiron: CAST_IRON, tile: TILE, steel: STEEL, arch: ARCH, stone: STONE, deco: DECO, landmark: LANDMARK };

export const designOf = (name) => DESIGN[name] || DESIGN.timber;

/** z of the board or frieze that carries the name, and how far it leans. */
export const BOARDS = {
  timber: [0.07, 0.04],
  castiron: [0.07, 0],
  tile: [0.045, 0],
  steel: [0.05, 0],
  arch: [0, 0],
  stone: [0.075, 0],
  deco: [0.1, 0],
  landmark: [0.6, 0],
};

/** Everything of one front that is architecture. The doors, rooms and goods come after. */
export function buildFront(s) {
  const d = designOf(s.L.design), m = DESIGNS[s.L.design], z = -m.pane;
  s.L.piers.forEach((p) => d.pier(s, p));
  for (const bay of s.L.bays) {
    if (glazed(bay)) d.under(s, bay);
    if (bay.kind !== 'shutter') d.over(s, bay);
    if (bay.kind === 'page')
      pageWindow(s.b, s.L.page, { f: m.frame, kind: d.frame, material: d.material, paint: s.sash, picture: s.look.room[0], inside: 0.55 * s.look.room[1] });
    if (bay.kind === 'window')
      shopWindow(s.b, s.r, {
        x: bay.x,
        w: bay.w,
        y0: s.L.bands.sill - m.frame,
        y1: s.L.bands.top + m.frame,
        z,
        f: m.frame,
        kind: d.frame,
        material: d.material,
        paint: s.sash,
        ...d.window(s, bay),
      });
  }
  if (s.side) d.side?.(s);
  else {
    d.top(s);
    const c = cornerSign(s.spec);
    if (c) d.corner(s, (c * s.spec.width) / 2);
  }
}

export const stoneTint = (spec) => mixTint([1, 1, 1], scaleTint(linear(spec.colours.trim), 1.5), 0.45);
