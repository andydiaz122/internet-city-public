// Fronts the mason built: glazed tile, brick with a segmental arch, plain stone, and the columns of the grand houses.
import { linear, scaleTint } from '../../../geometry/colour.js';
import { archPath, collar, lathe, once, post, sawn, slab, sweep, weathered } from '../kit.js';
import { DESIGNS } from '../layout.js';
import { band, cornice, dentils } from '../parts.js';
import { archLight } from '../windows.js';
import { BEHIND, header, upended, wall } from './shared.js';

export const TILE = {
  face: 0.03,
  material: 'wood_painted',
  frame: 'timber',
  pier(s, p) {
    const y1 = s.L.bands.fascia[0], o = { x: p.x, tint: linear(s.look.tile) }, line = { x: p.x, tint: linear(s.look.tileTrim) }, w = p.w - 0.004;
    s.b.add('glazed_tile', weathered(w, y1, 0.63, { foot: 0.6, head: 0.3 }), { ...o, z: -0.285, grime: 0.06 });
    s.b.add('glazed_tile', weathered(w + 0.012, 0.3, 0.642, { foot: 0.62, head: 0.16 }), { ...line, z: -0.285 });
    for (const y of [0.45, y1 - 0.3]) s.b.add('glazed_tile', post(w + 0.008, 0.075, 0.638, 0.004), { ...line, y, z: -0.285 });
    s.b.add(
      'glazed_tile',
      collar('tile-cap', [[0, 0], [0.02, 0.01], [0.03, 0.04], [0.03, 0.075], [0, 0.08]], w, 0.03, { back: 0.3 }),
      { ...line, y: y1 - 0.09 },
    );
  },
  under(s, bay) {
    const y1 = s.L.bands.sill - 0.06, v = s.b.at({ x: bay.x });
    v.add('glazed_tile', weathered(bay.w, y1 - 0.05, 0.4, { foot: 0.6, head: 0.34 }), { z: -0.22, tint: linear(s.look.tile), grime: 0.06 });
    v.add('glazed_tile', weathered(bay.w, 0.225, 0.412, { foot: 0.6, head: 0.2 }), { z: -0.22, tint: linear(s.look.tileTrim) });
    v.add('glazed_tile', post(bay.w, 0.038, 0.408), { y: y1 - 0.14, z: -0.22, tint: linear(s.look.tileTrim) });
    v.add('stone_trim', slab(bay.w, 0.055, 0.46, 0.012), { y: y1 - 0.026, z: -0.19, tint: [1.15, 1.12, 1.05], grime: 0.15 });
  },
  over(s, bay) {
    header(s, bay, 'wood_painted');
  },
  window(s, bay) {
    return { cols: Math.max(1, Math.round(bay.w / 1.7)), transom: 0.56, small: Math.max(2, Math.round(bay.w / 0.6)), stain: linear(s.look.tileTrim) };
  },
  top(s) {
    const [y0, y1] = s.L.bands.fascia;
    band(s.b, 'glazed_tile', 'tile-frieze', [[0, 0], [0.045, 0], [0.045, y1 - y0], [0, y1 - y0]], s.spec, { y: y0, tint: linear(s.look.tileTrim) });
    cornice(s.b, s.spec, 'band', ...s.L.bands.cornice, { material: 'stone_trim', paint: [1.1, 1.06, 0.98] });
  },
  corner(s, x) {
    s.b.add(
      'glazed_tile',
      lathe('tile-corner', [[0.1, 0], [0.1, s.L.bands.fascia[0]]], 16),
      { x: x - Math.sign(x) * 0.06, z: -0.06, tint: linear(s.look.tile), grime: 0.1 },
    );
  },
};

export const ARCH = {
  face: 0,
  material: 'wood_painted',
  frame: 'timber',
  rise: 0.38,
  pier(s, p) {
    const inward = p.end ? -Math.sign(p.x) * 0.006 : 0; // the foot stands out into the opening, never over the edge of the lot
    s.b.add('limestone', post(p.w + (p.end ? 0.012 : 0.024), 0.42, 0.7, 0.015), { x: p.x + inward, z: -0.325, tint: s.stone, grime: 0.42 });
    s.b.add('limestone', post(p.w + 0.03, 0.14, 0.66, 0.012), { x: p.x, y: s.L.bands.top + 0.07 - 0.1, z: -0.3, tint: s.stone, grime: 0.12 });
  },
  under(s, bay) {
    const y1 = s.L.bands.sill - 0.07;
    s.b.add('limestone', post(bay.w, 0.2, 0.5), { x: bay.x, z: -0.26, tint: s.stone, grime: 0.48 });
    s.b.add('limestone', slab(bay.w, 0.1, 0.42, 0.015), { x: bay.x, y: y1 - 0.045, z: -0.15, tint: s.stone, grime: 0.28 });
  },
  over(s, bay) {
    const rise = Math.min(0.38, bay.w * 0.3), y = s.L.bands.top + 0.07;
    const board = bay.kind === 'page' ? s.look.board : null;
    archLight(s.b, {
      x: bay.x,
      y,
      z: -0.3,
      w: bay.w,
      rise,
      f: 0.06,
      paint: s.paint,
      board: board && linear(board),
      spokes: Math.max(1, Math.round(bay.w / 0.6) - 1),
    });
    const key = [bay.w, rise];
    s.b.add(
      'brick',
      once('arch-ring', key, () =>
        upended(sweep([[0.24, -0.03], [0.24, 0.018], [0, 0.018], [0, -0.03]], archPath(bay.w, 0, rise, { steps: 14 }), { on: 'wall', round: true })),
      ),
      { x: bay.x, y, tint: scaleTint(s.wall.tint, 0.78), grime: 0.1 },
    );
    s.b.add(
      'limestone',
      once('keystone', [], () => sawn([[-0.075, 0], [0.075, 0], [0.115, 0.34], [-0.115, 0.34]], 0.09)),
      { x: bay.x, y: y + rise - 0.03, z: 0.01, tint: s.stone },
    );
  },
  window(s, bay) {
    return { cols: Math.max(1, Math.round(bay.w / 1.5)), transom: 0, rows: 1, bar: 0.05 };
  },
  top(s) {
    wall(s, s.wall.material, s.wall.tint, { reveal: 0.32, rise: 0.38, y1: s.L.bands.cornice[0], name: 'arch' });
    cornice(s.b, s.spec, 'band', s.L.bands.cornice[0], s.L.bands.cornice[1], { material: 'limestone', paint: s.stone });
    band(
      s.b,
      'brick',
      'corbel',
      [[0, 0], [0.028, 0.0], [0.028, 0.07], [0.055, 0.07], [0.055, 0.14], [0, 0.14]],
      s.spec,
      { y: s.L.bands.cornice[0] - 0.14, short: 0.003, tint: scaleTint(s.wall.tint, 0.85) },
    );
  },
  side(s) {
    wall(s, s.wall.material, s.wall.tint, { reveal: 0.32, rise: 0.38, y1: s.L.bands.cornice[0], name: 'arch' });
  },
  corner() {},
};

export const STONE = {
  face: 0.07,
  material: 'metal_painted',
  frame: 'bronze',
  pier(s, p) {
    const y1 = s.L.bands.fascia[0], w = p.w - 0.02, o = { x: p.x, tint: s.stone };
    s.b.add('granite', post(w + 0.05, 0.42, 0.42, 0.012), { x: p.x, z: -0.11, tint: [0.75, 0.74, 0.74], grime: 0.4 });
    s.b.add('limestone', weathered(w, y1 - 0.42, 0.36, { foot: 0.42, head: 0.3 }), { ...o, y: 0.42, z: -0.11, grime: 0.06 });
    s.b.add('limestone', collar('stone-base', [[0.03, 0], [0.034, 0.03], [0.022, 0.055], [0.008, 0.07], [0.008, 0.09], [0, 0.1]], w, 0.07), { ...o, y: 0.42 });
    s.b.add(
      'limestone',
      collar(
        'stone-cap',
        [[0, 0], [0.014, 0.012], [0.014, 0.035], [0.003, 0.04], [0.003, 0.11], [0.02, 0.13], [0.05, 0.17], [0.06, 0.175], [0.06, 0.22], [0, 0.22]],
        w,
        0.07,
      ),
      { ...o, y: y1 - 0.22 },
    );
  },
  under(s, bay) {
    const y1 = s.L.bands.sill - 0.06;
    s.b.add('granite', weathered(bay.w, y1 - 0.08, 0.36, { foot: 0.55, head: 0.36 }), { x: bay.x, z: -0.19, tint: [0.75, 0.74, 0.74] });
    s.b.add('limestone', slab(bay.w, 0.09, 0.42, 0.016), { x: bay.x, y: y1 - 0.042, z: -0.17, tint: s.stone, grime: 0.18 });
  },
  over(s, bay) {
    const y0 = s.L.bands.top + DESIGNS[s.L.design].frame, h = s.L.bands.fascia[0] - y0;
    s.b.add('limestone', post(bay.w, h + BEHIND, 0.34), { x: bay.x, y: y0, z: -0.171, tint: s.stone, grime: 0.1 });
  },
  window(s, bay) {
    return { cols: Math.max(1, Math.round(bay.w / 1.5)), transom: 0.55, small: Math.max(1, Math.round(bay.w / 1.5)) * 2, bar: 0.035 };
  },
  top(s) {
    const [y0, y1] = s.L.bands.fascia, h = y1 - y0;
    band(
      s.b,
      'limestone',
      'frieze',
      [[0, 0], [0.09, 0], [0.09, 0.05], [0.075, 0.06], [0.075, h - 0.05], [0.09, h - 0.04], [0.09, h], [0, h]],
      s.spec,
      { y: y0, tint: s.stone, grime: 0.08 },
    );
    cornice(s.b, s.spec, 'stone', ...s.L.bands.cornice, { material: 'limestone', paint: s.stone });
    if (s.L.bands.cornice[1] - s.L.bands.cornice[0] > 0.25)
      dentils(s.b, 'limestone', s.spec, { y: s.L.bands.cornice[0] + 0.115, z: 0.07, w: 0.075, h: 0.075, d: 0.08, pitch: 0.16, tint: s.stone });
  },
  corner(s, x) {
    s.b.add('limestone', post(0.2, s.L.bands.fascia[0], 0.2, 0.02), { x: x - Math.sign(x) * 0.03, z: -0.03, tint: s.stone, grime: 0.12 });
  },
};

const FLUTED = (h) => [
  [0.3, 0], [0.3, 0.07], [0.315, 0.1], [0.3, 0.14], [0.262, 0.17], [0.275, 0.2], [0.25, 0.235], [0.246, h * 0.35], [0.212, h - 0.3], [0.225, h - 0.28],
  [0.212, h - 0.25], [0.225, h - 0.18], [0.27, h - 0.11], [0.275, h - 0.09],
];

export const LANDMARK = {
  ...STONE,
  face: 0.07,
  pier(s, p) {
    STONE.pier(s, p);
    const h = s.L.bands.fascia[0] - 0.34;
    s.b.add('limestone', post(0.66, 0.34, 0.62, 0.015), { x: p.x, z: 0.31, tint: s.stone, grime: 0.25 });
    s.b.add('limestone', lathe('grand-column', FLUTED(h), 18), { x: p.x, y: 0.34, z: 0.34, tint: s.stone, grime: 0.08 });
    s.b.add('limestone', post(0.6, 0.09, 0.6, 0.01), { x: p.x, y: s.L.bands.fascia[0] - 0.09, z: 0.31, tint: s.stone });
  },
  top(s) {
    const [y0, y1] = s.L.bands.fascia, h = y1 - y0;
    band(s.b, 'limestone', 'grand-frieze', [[-0.2, 0], [0.56, 0], [0.56, 0.05], [0.6, 0.07], [0.6, h], [0, h]], s.spec, { y: y0, tint: s.stone, grime: 0.08 });
    band(
      s.b,
      'limestone',
      'grand-cornice',
      [[0.6, 0], [0.64, 0.03], [0.7, 0.05], [0.74, 0.12], [0.74, 0.15], [0.0, s.L.bands.cornice[1] - y1]],
      s.spec,
      { y: y1, tint: s.stone, grime: 0.12 },
    );
  },
  corner() {},
};
