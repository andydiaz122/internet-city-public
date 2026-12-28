// An address that has no building yet gets one: on an empty lot, out of the ground, while you watch.
import { Matrix4, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { random } from '../geometry/random.js';
import { createSigns } from '../materials/signs.js';
import { SITES } from '../web/sites.js';
import { LOTS, makeSpec, totalHeight } from './plan.js';
import { buildBuilding } from './city.js';

const PUBLIC = /\.(org|edu|gov|mil|int|museum|ac\.[a-z]{2}|gov\.[a-z]{2})$/;
const STYLES = ['castiron', 'tenement', 'painted', 'limestone', 'modern', 'warehouse'];
const PAINT = {
  castiron: ['#dcd6c8', '#b9c4bd', '#cbb994'], tenement: ['#9a4f38', '#7d4030', '#a9654a', '#8c6a52'], painted: ['#d8c9a8', '#b7c4cc', '#d9b9a2', '#c9d0c8'],
  limestone: ['#cfc5b1', '#c0b7a6'], modern: ['#c4c8ca', '#3a3d40', '#e2ded6'], warehouse: ['#8b4a35', '#6e4a3c', '#93796a'],
};
const HOUSES = ['#8a5f4b', '#7c5546', '#94695a', '#a07a62', '#6f4c3f'];

/** A site's own colour, calmed down until it could be paint on a shopfront. */
function calm(hex, fallback) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return fallback;
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  const grey = 0.3 * r + 0.59 * g + 0.11 * b;
  [r, g, b] = [r, g, b].map((v) => grey + (v - grey) * 0.62);
  const light = (0.3 * r + 0.59 * g + 0.11 * b) / 255, k = light > 0.42 ? 0.42 / light : light < 0.12 ? 1 : 1;
  const out = [r, g, b].map((v) => Math.round(Math.max(18, Math.min(235, v * k))));
  if (light < 0.04 || light > 0.96) return fallback;
  if (out[2] > 170 && out[0] < 60 && out[1] < 60) return '#2c3a63'; // pure blue belongs to links
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** @param {{lots?:object, dust?:object, rollers?:object}} o the fences of the empty lots, what a rising building shakes off, and the roller doors of garages */
export function createAdditions({ scene, materials, engine, ways, city, lots = null, dust = null, rollers = null }) {
  const standing = new Map(); // lot id -> addition
  const empty = LOTS.filter((l) => l.empty);

  function chooseLot(kind, host, from) {
    const own = kind !== 'site', street = own ? 'localhost' : PUBLIC.test(host) ? 'org' : 'com'; // people live and programs work on Localhost Lane
    const free = empty.filter((l) => !standing.has(l.id));
    const near = (l) => new Vector3().setFromMatrixPosition(l.matrix).distanceTo(from);
    const pick = (list) => list.sort((a, b) => near(a) - near(b))[0];
    const found = pick(free.filter((l) => l.arm === street)) || pick(free.filter((l) => l.arm !== 'localhost' || own)) || pick(free);
    if (found) return found;
    // Every lot is taken: the house that has stood longest without a visit makes room.
    const oldest = [...standing.values()].filter((a) => !a.used).sort((a, b) => a.lastVisit - b.lastVisit)[0];
    remove(oldest);
    return oldest.lot;
  }

  /** @param {{key:string, kind:'site'|'profile'|'local', url:string, name:string, via:string, colour?:string, line?:string, lot?:string}} what
   *  @param {{seconds?:number, from?:Vector3}} o  @returns an addition; `risen` resolves when it stands */
  function build(what, { seconds = 3.4, from = new Vector3() } = {}) {
    const host = new URL(what.url).host.replace(/^www\./, '');
    const lot = empty.find((l) => l.id === what.lot && !standing.has(l.id)) || chooseLot(what.kind, host, from);
    const r = random(what.key);
    const house = what.kind === 'profile', garage = what.kind === 'local', front = what.house?.front ?? {}, style = house ? 'brownstone' : garage ? 'warehouse' : front.style ?? r.pick(STYLES);
    const wall = house ? r.pick(HOUSES) : front.wall ?? r.pick(PAINT[style]), own = calm(what.colour, r.pick(['#2f3b2c', '#32414a', '#5a2a24', '#3b352a', '#23463a']));
    const look = { style, wall, trim: house ? wall : r.pick(['#e8e0d0', '#d8cdb8', '#efe9dc']), sash: '#2a2826', door: own, awning: house || front.awning === false ? null : front.awning ?? own, metal: '#1d1e20', sign: what.name.length > 26 ? host : what.name };
    SITES[what.key] = { id: what.key, url: what.url, name: what.name, via: what.via, line: what.line || '', look, ...(garage && { garage }) };
    const spec = makeSpec(`${lot.id}-${what.key}`, { width: lot.width, floors: house ? 4 : garage ? 1 : r.int(3, 5), ground: house ? 'stoop' : garage ? 'garage' : 'shop', of: what.key });
    if (garage) spec.trade = ['computers', 'stationery']; else if (front.trade) spec.trade = front.trade;
    const height = (l) => (l && l.spec ? totalHeight(l.spec) : 0);
    const row = LOTS.filter((l) => l.arm === lot.arm && l.side === lot.side).sort((a, b) => a.s - b.s), i = row.indexOf(lot);
    [spec.left, spec.right] = lot.side > 0 ? [height(row[i + 1]), height(row[i - 1])] : [height(row[i - 1]), height(row[i + 1])];

    const signs = createSigns(materials, { size: 1024 }), batch = new Batch();
    const built = buildBuilding(batch.at(lot.matrix), spec, { materials, signs, engine });
    signs.finish();
    const group = batch.build(materials, { name: `added-${what.key}` });
    const tall = totalHeight(spec) + 3;
    group.position.y = -tall;
    scene.add(group);

    const world = (m) => new Matrix4().multiplyMatrices(lot.matrix, m);
    const door = { lot, site: what.key, at: world(new Matrix4().makeTranslation(built.door.x, 0, 0)), door: built.door };
    const page = built.page && { lot, site: what.key, kind: 'shop', matrix: world(built.page.matrix), width: built.page.width, height: built.page.height };
    for (const o of built.obstacles) ways.add({ matrix: world(new Matrix4().makeTranslation(o.x, 0, o.z)), w: o.w, d: o.d });
    if (built.roller) rollers?.add(what.key, { matrix: world(built.roller.matrix), width: built.roller.width, height: built.roller.height, text: spec.sign });
    lot.spec = spec;
    lots?.show(lot.id, false, { quick: seconds <= 0 });
    if (seconds > 0) dust?.raise(lot.matrix, lot.width, seconds);
    const addition = { ...what, lot, spec, group, door, page, tall, age: 0, seconds, used: false, lastVisit: performance.now(), signs };
    addition.risen = new Promise((ok) => { addition.settle = ok; });
    standing.set(lot.id, addition);
    city.doors.push(door);
    if (seconds <= 0) place(addition, 1);
    return addition;
  }

  function place(a, k) {
    a.group.position.y = -a.tall * (1 - k);
    a.group.updateMatrix();
    a.group.updateMatrixWorld(true);
    rollers?.lift(a.key, a.group.position.y);
    if (k === 1 && a.settle) { a.settle(); a.settle = null; engine.replay?.add(a.group); }
  }

  function remove(a) {
    standing.delete(a.lot.id);
    a.lot.spec = null;
    lots?.show(a.lot.id, true);
    rollers?.remove(a.key);
    delete SITES[a.key];
    engine.replay?.drop(a.group);
    scene.remove(a.group);
    a.group.traverse((m) => m.geometry && m.geometry.dispose());
    for (const s of a.signs.sheets) s.map.dispose();
    city.doors.splice(city.doors.indexOf(a.door), 1);
    a.onRemove?.();
  }

  return {
    build, remove, standing,
    find: (key) => [...standing.values()].find((a) => a.key === key) || null,
    get rising() { return [...standing.values()].some((a) => a.settle); },
    update(dt) {
      for (const a of standing.values()) {
        if (!a.settle) continue;
        a.age += dt;
        const t = Math.min(1, a.age / a.seconds);
        // Heavy things start slowly, arrive slowly and settle a hand's width.
        place(a, t === 1 ? 1 : Math.min(1, 1.006 * (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)));
      }
    },
  };
}
