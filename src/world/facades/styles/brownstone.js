// Row houses of 1860 to 1895. Four families: Italianate (hoods on consoles), Neo-Grec (cut lintels and an angled bay),
// Romanesque (round arches in rough stone) and Second Empire (slate mansard with dormers).
import { linear } from '../../../geometry/colour.js';
import { addPlants } from '../../plants.js';
import { bayLid, bayPlan, bayRoof, corbelBay, raiseBay } from '../bay.js';
import { cable, downpipe } from '../clutter.js';
import { cornice, course, PROFILES } from '../crowns.js';
import { fitWindows, raiseWall } from '../dress.js';
import { finish } from '../finish.js';
import { architrave, hood, keystone, lintel, sill } from '../heads.js';
import { bays, shift, storeys } from '../house.js';
import { Sculpt } from '../sculpt.js';
import { mansard } from '../attic.js';
import { casement, sash } from '../windows.js';

const CORNICES = ['#3b2a22', '#2a2624', '#5a3428', '#2f3d36', '#6d4a3a', '#4b3a30', '#221f1e', '#70604c'];
const CARVED = [0.49, 0.54, 0.55]; // ornament is cut from the stone of the wall and weathers a shade lighter
const SASHES = ['#2b2320', '#2b2320', '#1f1d1c', '#e3dccb', '#d9d0bd', '#4a2a20', '#26332e', '#5d4a38'];

export function brownstone(house) {
  const { spec, rng, h, paint, w } = house, c = spec.colours, corner = Boolean(house.sx);
  const kind = corner ? 'italianate' : rng.pick(w > 6 ? ['italianate', 'italianate', 'grec', 'grec', 'arches', 'mansard'] : ['italianate', 'arches', 'mansard']);
  const quiet = !spec.site;
  const look = {
    kind, wall: house.wall.tint, stoneHex: shift(c.wall, rng.range(-0.16, 0.1)), sash: linear(quiet ? rng.pick(SASHES) : c.sash),
    wide: rng.range(1.02, 1.16), crown: rng.pick(['flat', 'bow', 'gable']), panes: rng.pick([[[1, 1], [1, 1]], [[2, 1], [2, 1]], [[2, 1], [2, 1]]]),
  };
  look.stone = paint('stone_trim', look.stoneHex).map((v, i) => v * CARVED[i]);
  const all = storeys(h, spec.floors - 1, 0.09), attic = kind === 'mansard' && all.length > 1 ? all.at(-1) : null, floors = attic ? all.slice(0, -1) : all;
  const top = attic ? attic.y + 0.62 : h + 0.4, crown = { high: rng.range(0.86, 1.08), out: rng.range(0.55, 0.68) };
  const bay = kind === 'grec' ? bayPlan({ x: rng.pick([-1, 1]) * (w / 2 - 2.3), wide: 3.7, deep: rng.range(0.55, 0.72), slant: 0.55 }) : null;
  const full = bay && rng.chance(0.55); // the bay carries the cornice, or stops a storey below it
  for (const front of house.fronts) dressFront(house, front, look, floors, { top, crown, bay, full });

  const metal = paint('metal_painted', rng.chance(0.35) ? shift(look.stoneHex, -0.3) : rng.pick(CORNICES));
  cornice(house, { y: top - crown.high * 1.02, ...crown, kind: kind === 'arches' ? 'classical' : 'italianate', tint: metal, bay: full ? bay.path : [], brackets: { every: rng.range(0.95, 1.15), high: crown.high * 0.62, wide: 0.15 }, small: rng.chance(0.4) ? { count: 1 } : null, dentil: rng.chance(0.6), panels: kind !== 'arches' });
  if (full) house.up.add('roof', bayLid(bay, top - 0.02));
  const wall = { material: 'brownstone', tint: look.wall };
  if (attic) house.eaves = attic.y;
  if (attic) mansard(house, { floor: attic, top, metal, sash: look.sash, trimHex: rng.chance(0.5) ? shift(look.stoneHex, -0.1) : '#d8cfbc' });
  else finish(house, { top, wall, chimneys: rng.int(1, 2), tank: 0.04, ads: 0.08 });
}

function dressFront(house, front, look, floors, { top, crown, bay, full }) {
  const { rng, spec } = house, b = front.batch, L = front.length, here = front.main ? bay : null;
  const n = Math.max(2, Math.round(L / (L > 10 ? 2.6 : 2.35))), margin = L > 10 ? 0.7 : 0.2, pitch = (L - 2 * margin) / n, xs = bays(L, n, margin), w = Math.min(look.wide, (L - 2 * margin) / n - 0.62);
  const size = (f) => {
    const room = f.last || f === floors.at(-1) ? top - crown.high * 1.02 - f.y - 0.62 - (look.kind === 'arches' ? 0.3 : 0.5) : f.h - 0.62 - 0.62;
    return Math.min(room, [2.36, 2.18, 1.98, 1.8][f.i] ?? 1.8);
  };
  const row = (f, list, width) => list.map((x) => { const round = look.kind === 'arches' && f === floors.at(-1); return { x, y: f.y + 0.62, w: width, h: size(f), rise: round ? width / 2 : 0, floor: f.y, storey: f.i, pitch }; });
  const free = here ? xs.filter((x) => Math.abs(x - here.x) > here.wide / 2 + w / 2) : xs;
  const covered = (f) => here && (full || f !== floors.at(-1));
  const openings = floors.flatMap((f) => row(f, covered(f) ? free : xs, w));
  const common = { material: 'brownstone', tint: look.wall, reveal: 0.2, rng, top: top - crown.high, strength: 0.75, lay: house.lay, sill: 0.12 };
  raiseWall(b, openings, { ...common, x0: -L / 2, x1: L / 2, y1: top });
  const groups = [[b, openings]];
  if (here) {
    const roofline = full ? top : floors.at(-1).y - 0.12, inside = floors.filter(covered);
    const faces = raiseBay(b, here, { ...common, y0: 0.5, y1: roofline, windows: (face, i) => inside.flatMap((f) => row(f, i === 1 ? (face.length > 2.3 ? [-face.length / 4, face.length / 4] : [0]) : [0], i === 1 ? Math.min(0.92, face.length / 2 - 0.34) : 0.5)) });
    b.add('stone_trim', corbelBay(here, 0.02, 0.56), { tint: look.stone, grime: 0.18 });
    if (!full) {
      b.add('stone_trim', bayCourse(here, roofline - 0.22), { tint: look.stone, grime: 0.2 });
      b.add('metal_painted', bayRoof(here, roofline), { tint: linear('#4a4440'), grime: 0.3 });
    }
    for (const f of faces) groups.push([f.batch, f.openings, f]);
  }
  groups.forEach(([at, list], g) => {
    fitWindows(at, list, { seed: `${spec.seed}${front.main}${g}`, life: 'home', lit: 0.2, tint: look.sash, set: 0.16, unit: (o, i) => (look.kind === 'arches' && o.storey === 0 && o.w > 0.8 ? casement({ w: o.w, h: o.h, transom: 0.5, lights: [1, 1], variant: i % 3 }) : sash({ w: o.w, h: o.h, rise: o.rise, upper: o.w < 0.7 ? [1, 1] : look.panes[0], lower: o.w < 0.7 ? [1, 1] : look.panes[1], open: i % 9 === 4 ? 0.12 : 0, variant: i % 3 })) });
    list.forEach((o, i) => trimWindow(house, at, o, look, i, g > 0));
  });
  if (!front.main) return;
  const detour = here ? here.path : [];
  if (look.kind === 'grec' || look.kind === 'arches') for (const f of floors) course(house, 'stone_trim', PROFILES.band(0.12, 0.05), f.y + 0.5, { tint: look.stone, bay: covered(f) ? detour : [], grime: 0.2 });
  if (look.kind === 'arches') course(house, 'stone_trim', PROFILES.torus(0.15, 0.08), floors.at(-1).y + 0.62 + size(floors.at(-1)) - w / 2 - 0.08, { tint: look.stone, grime: 0.15 });
  course(house, 'stone_trim', PROFILES.shelf(0.2, 0.12), 0, { tint: look.stone, grime: 0.2 });
  if (rng.chance(0.55)) downpipe(b, { x: rng.pick([-1, 1]) * (L / 2 - 0.12), y0: -0.2, y1: top - crown.high - 0.35, tint: linear(shift(look.stoneHex, -0.3)) });
  if (rng.chance(0.3)) cable(b, [[-L / 2 + 0.28, 0.2], [-L / 2 + 0.28, floors[0].h + 0.35], [free[0] - w / 2 - 0.2, floors[0].h + 0.35]]);
  if (rng.chance(0.35)) for (const o of openings.filter((q) => q.storey === 0)) addPlants(b, { kind: 'windowbox', length: o.w + 0.1, height: 0.26, seed: `${spec.seed}${o.x}`, x: o.x, y: o.y + 0.02, z: 0.02 });
}

const bayCourse = (plan, y) => {
  const m = new Sculpt();
  for (const [h0, h1, o] of [[0, 0.06, 0.04], [0.06, 0.16, 0.07], [0.16, 0.22, 0.11]]) {
    const p = plan.path.map(([x, z]) => [x + Math.sign(x - plan.x) * o, z > 0 ? z + o : z]);
    for (let i = 0; i < 3; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], l = Math.hypot(bx - ax, bz - az), n = [-(bz - az) / l, 0, (bx - ax) / l];
      m.quad([ax, y + h0, az], [bx, y + h0, bz], [bx, y + h1, bz], [ax, y + h1, az], n, [0, h0], [l, h0], [l, h1], [0, h1]);
    }
    m.sheet(p.map(([x, z]) => [x, z]), [0, y + h0, 0], [1, 0, 0], [0, 0, 1]);
  }
  return m.build();
};

function trimWindow(house, b, o, look, i, inBay) {
  const at = { x: o.x, tint: look.stone, grime: 0.14 }, slim = o.w < 0.7;
  if (look.kind !== 'grec') b.add('stone_trim', sill(o.w, { high: 0.13, out: 0.1, ear: slim ? 0.06 : 0.12, deep: 0.18, feet: !slim }), { ...at, y: o.y, grime: 0.25 });
  else b.add('stone_trim', sill(o.w, { high: 0.12, out: 0.07, ear: 0.05, deep: 0.18 }), { ...at, y: o.y, grime: 0.25 });
  if (o.rise) { b.add('stone_trim', architrave(o.w, o.h, { rise: o.rise, wide: 0.17, out: 0.055, foot: 0.2 }), { ...at, y: o.y }); b.add('stone_trim', keystone(0.3, 0.2, 0.13, 0.1), { ...at, y: o.y + o.h - 0.03 }); return; }
  if (look.kind === 'grec' || inBay) { b.add('stone_trim', lintel(o.w, { kind: slim ? 'plain' : 'cut', high: 0.3, out: 0.05, ear: slim ? 0.07 : 0.14 }), { ...at, y: o.y + o.h }); return; }
  b.add('stone_trim', architrave(o.w, o.h, { wide: 0.14, out: 0.05 }), { ...at, y: o.y });
  if (look.kind === 'arches') { b.add('stone_trim', lintel(o.w, { kind: 'capped', high: 0.2, out: 0.07, ear: 0.17 }), { ...at, y: o.y + o.h + 0.12 }); return; }
  const ear = (out, most) => Math.max(0.05, Math.min(most, (o.pitch - 0.14 - o.w) / 2 - out)); // neighbouring hoods must not run into one zigzag
  if (o.storey === 0) b.add('stone_trim', hood(o.w, { crown: look.crown, out: 0.27, frieze: 0.17, ear: ear(0.27, 0.2), consoles: 0.46, pitch: 0.26 }), { ...at, y: o.y + o.h + 0.1 });
  else b.add('stone_trim', hood(o.w, { out: 0.2, frieze: 0.12, ear: ear(0.2, 0.18), consoles: o.storey === 1 ? 0.34 : 0 }), { ...at, y: o.y + o.h + 0.1 });
}
