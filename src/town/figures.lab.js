// Four faces at a table, looked at from every chair.
//   --view chair-1 … chair-6     what a visitor sees who sits there; the four residents have the other chairs
//   --view neutral-ines …        one face from 1.2 m: neutral, smile, listen, speak, laugh
//   --view talk-01 … talk-12     six seconds of the evening; drink-01 … drink-08: one of them drinks; laugh-1 … laugh-6
//   --view kinds                 a stool at a counter, a bench at a small table, an armchair, and somebody who stands
//   --view six, nobody          the whole table occupied and moving, and the same picture without anybody: for --perf
//   --query t=12                 the picture after so many seconds of their evening
//   --query try=ines&hair=part,bob,waves,crop    four times the same person, each with another part of the wardrobe
// Nothing moves while a picture is taken: every view plays the evening from its beginning to its own second, in steps of a sixtieth.
import { Group, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { box, turned, wallWithOpenings } from '../geometry/shapes.js';
import { PROPS } from '../../features/stage/props.js';
import { createCompany, murmur } from './figures/table.js';
import { LOOKS } from './figures/looks.js';
import { createTalk } from './figures/demo.js';

const AWAY = 40, FLOOR = 0.15, R = 1.06, TABLE = { id: 'round', x: 0, z: 0, r: 0.68, h: 0.75 }, EYES = 1.18, STEP = 1 / 60;
export const SEATS = [150, 212, 268, 331, 32, 91].map((d, i) => { const a = (d * Math.PI) / 180; return { id: `round-${i + 1}`, table: 'round', kind: 'chair', x: Math.sin(a) * R, y: FLOOR, z: Math.cos(a) * R, ry: a + Math.PI }; });
const NAMES = Object.keys(LOOKS), eyesAt = (s) => [s.x + Math.sin(s.ry) * 0.06, FLOOR + EYES, s.z + Math.cos(s.ry) * 0.06];
/** Who sits where when the visitor has chair i: the four others from their left to their right, in another order for every chair; one chair stays free on the visitor's right. */
const ORDERS = ['0123', '2031', '1302', '3120', '0213', '1032'], round = (i) => [...ORDERS[i]].map((n, k) => [NAMES[n], SEATS[(i + 1 + k) % 6]]);

export const ground = false;
/** Several pictures one after the other: name-01, name-02 … */
function strip(name, count, from, step, view) { const s = SEATS[view.chair]; return Array.from({ length: count }, (_, i) => [`${name}-${String(i + 1).padStart(2, '0')}`, { cam: eyesAt(s), look: [0, FLOOR + 0.98, 0], fov: 62, ...view, t: (view.act ? 3 : 0) + from + i * step, begins: view.act ? 3 : undefined }]); }

export const views = Object.fromEntries([
  ...SEATS.map((s, i) => [`chair-${i + 1}`, { cam: eyesAt(s), look: [0, FLOOR + 1.0, 0], fov: 62, chair: i, t: [16.6, 21.4, 33.5, 47.8, 61.2, 72.4][i], talk: true }]),
  ['kinds', { cam: [AWAY + 0.2, 1.62, 4.1], look: [AWAY, 0.85, 0], fov: 50, kinds: true, chair: 0, t: 9 }], ['kinds-left', { cam: [AWAY - 3.4, 1.5, 2.4], look: [AWAY - 0.9, 0.85, 0], fov: 45, kinds: true, chair: 0, t: 15 }],
  ...['six', 'nobody'].map((name) => [name, { cam: [1.7, FLOOR + 1.6, 2.5], look: [0, FLOOR + 0.9, 0], fov: 55, live: name, t: 3 }]),
  ...strip('talk', 12, 14, 0.5, { chair: 0, talk: true }), ...strip('laugh', 6, 0.1, 0.42, { chair: 0, act: 'laugh' }), ...strip('drink', 8, 0.1, 0.72, { chair: 4, act: 'drink', one: 'tobin', fov: 40 }),
  ...['neutral', 'smile', 'listen', 'speak', 'laugh'].flatMap((mood) => NAMES.map((id) => [`${mood}-${id}`, { face: id, mood, chair: 0, fov: 22, t: 5, cam: [0, 1.3, 1.2], look: [0, 1.3, 0] }])),
]);

function room(materials) {
  const b = new Batch(), W = 7.4, D = 6.3, H = 3.1, wall = { tint: linear('#8f6f55'), grime: 0.08 };
  b.add('wood_varnished', box(W, 0.05, D), { y: FLOOR - 0.025, tint: linear('#a07a55'), grime: 0.1 });
  b.add('stucco', box(W, 0.1, D), { y: FLOOR + H + 0.05, tint: linear('#d8cfbd') });
  b.add('stucco', box(W, H, 0.2, { base: true }), { y: FLOOR, z: -D / 2 - 0.1, ...wall });
  for (const s of [-1, 1]) b.add('stucco', box(0.2, H, D, { base: true }), { y: FLOOR, x: s * (W / 2 + 0.1), ...wall });
  for (const [z, ry] of [[D / 2 + 0.2, 0], [D / 2, Math.PI]]) b.add('stucco', wallWithOpenings(W, H, [{ x: 0, y: 0.8, w: 3.8, h: 1.75 }], { reveal: 0.25 }), { y: FLOOR, z, ry, ...wall });
  b.add('plywood', turned([[0.0001, 0.71], [0.66, 0.71], [0.68, 0.725], [0.68, 0.74], [0.672, 0.75], [0.0001, 0.75]], 48), { y: FLOOR, tint: linear('#7a5236'), grime: 0.1 });
  b.add('wood_varnished', turned([[0.3, 0], [0.3, 0.03], [0.05, 0.08], [0.05, 0.7]], 20), { y: FLOOR, tint: linear('#4a3020') });
  for (const s of SEATS) PROPS.chair(b.at({ x: s.x, y: FLOOR, z: s.z, ry: s.ry }));
  return b.build(materials, { name: 'lab room' });
}

/** The other ways to sit, somewhere else: who, where, at what. */
const COUNTER = { x: AWAY - 1.6, z: 0.55, w: 1.5, d: 0.5, h: 1.08 }, SMALL = { x: AWAY + 0.35, z: 0.62, w: 0.62, d: 0.62, h: 0.75 };
const KINDS = [
  ['tobin', { kind: 'stool', h: 0.76, x: AWAY - 1.6, y: FLOOR, z: 0, ry: 0 }, COUNTER], ['sunil', { kind: 'bench', x: AWAY + 0.35, y: FLOOR, z: 0, ry: 0 }, SMALL],
  ['margo', { kind: 'armchair', x: AWAY + 1.6, y: FLOOR, z: 0.1, ry: -0.35 }, null], ['ines', { kind: 'stand', x: AWAY - 0.65, y: FLOOR, z: 0.2, ry: 0.1 }, null],
];
function corner(materials) {
  const b = new Batch(), wood = { tint: linear('#7a5236'), grime: 0.1 }, cloth = { tint: linear('#6b5a4c'), grime: 0.1 };
  b.add('wood_varnished', box(7, 0.05, 5), { x: AWAY, y: FLOOR - 0.025, tint: linear('#a07a55'), grime: 0.1 });
  b.add('stucco', box(7, 3.1, 0.2, { base: true }), { x: AWAY, y: FLOOR, z: -1.6, tint: linear('#8f6f55'), grime: 0.08 });
  for (const t of [COUNTER, SMALL]) b.add('plywood', box(t.w, 0.045, t.d), { x: t.x, y: FLOOR + t.h - 0.0225, z: t.z, ...wood });
  for (const [dx, dz] of [[-0.7, 0], [0.7, 0]]) b.add('wood_varnished', box(0.06, COUNTER.h, 0.4, { base: true }), { x: COUNTER.x + dx, y: FLOOR, z: COUNTER.z + dz, ...wood });
  b.add('wood_varnished', box(0.06, SMALL.h, 0.06, { base: true }), { x: SMALL.x, y: FLOOR, z: SMALL.z, ...wood });
  b.add('wood_varnished', turned([[0.0001, 0.72], [0.17, 0.72], [0.18, 0.74], [0.17, 0.76], [0.0001, 0.76]], 24), { x: COUNTER.x, y: FLOOR, z: 0, ...wood });
  b.add('wood_varnished', box(0.05, 0.72, 0.05, { base: true }), { x: COUNTER.x, y: FLOOR, z: 0, ...wood }); b.add('wood_varnished', turned([[0.174, 0.241], [0.192, 0.241], [0.192, 0.259], [0.174, 0.259], [0.174, 0.241]], 30), { x: COUNTER.x, y: FLOOR, z: 0, ...wood });
  b.add('wood_varnished', box(1.3, 0.05, 0.4), { x: SMALL.x, y: FLOOR + 0.425, z: -0.02, ...wood }); for (const dx of [-0.55, 0.55]) b.add('wood_varnished', box(0.05, 0.4, 0.34, { base: true }), { x: SMALL.x + dx, y: FLOOR, z: -0.02, ...wood });
  const chair = b.at({ x: AWAY + 1.6, y: FLOOR, z: 0.1, ry: -0.35 });
  chair.add('stucco', box(0.56, 0.41, 0.60, { base: true }), { z: 0, ...cloth }); chair.add('stucco', box(0.56, 0.9, 0.16, { base: true }), { z: -0.36, ...cloth }); for (const s of [-1, 1]) chair.add('stucco', box(0.12, 0.62, 0.62, { base: true }), { x: s * 0.33, ...cloth });
  return b.build(materials, { name: 'other seats' });
}

export default async function lab({ scene, camera, materials, engine, query }) {
  const group = new Group(), eyes = new Vector3();
  scene.add(room(materials), corner(materials), group);
  let company = null, people = {}, chair = -1, played = 0, busy = false, talk = null, kind = '', live = false;

  async function sit(i, until, wanted) {
    if (chair === i && played <= until && kind === wanted) return;
    chair = i; kind = wanted; company?.close();
    company = await createCompany({ group, materials, seed: 'evening' });
    const trying = query.get('try'), part = ['hair', 'topStyle', 'hairColour', 'top', 'skin', 'build', 'glasses', 'beard'].find((k) => query.get(k));
    const dressed = (id, k) => (trying ? { ...LOOKS[trying], ...(part && { [part]: query.get(part).split(',')[k] || LOOKS[trying][part] }) } : LOOKS[id.split(' ')[0]]);
    const seated = wanted === 'kinds' ? KINDS : wanted === 'nobody' ? [] : wanted === 'six' ? SEATS.map((s, k) => [k < 4 ? NAMES[k] : `${NAMES[k - 4]} again`, s, TABLE]) : round(i).map((s) => [...s, TABLE]);
    people = Object.fromEntries(seated.map(([id, seat, table], k) => [id, company.seat({ id, look: dressed(id, k), seat, table })]));
    company.light(query.get('lamp') !== '0');
    // They get dressed before the first picture is taken.
    for (let t = 0; !company.ready; t += 1) { company.update(0, t, eyes); await new Promise((ok) => { setTimeout(ok, 4); }); }
    played = 0; talk = createTalk({ company, people });
  }
  async function show(next) {
    busy = true;
    live = Boolean(next.live);
    eyes.set(...(next.kinds || live ? next.cam : eyesAt(SEATS[next.chair ?? 0])));
    const until = Number(query.get('t')) || next.t || 0;
    await sit(next.chair ?? 0, until, next.live || (next.kinds ? 'kinds' : next.face ? `${next.mood}/${next.face}` : next.act || 'talk'));
    const p = people[next.face];
    if (p && next.mood !== 'listen') for (const o of Object.values(people)) o.look('you');
    while (played < until) {
      if (next.talk || next.live === 'six' || next.mood === 'listen') talk.update(STEP);
      if (next.act && Math.abs(played - next.begins) < STEP / 2) for (const [id, o] of Object.entries(people)) if (!next.one || next.one === id) { o.play(next.act); if (next.one) o.look('table'); }
      if (p && next.mood === 'smile' && Math.abs(played - (until - 0.9)) < STEP / 2) p.show({ smile: 0.85, brows: 0.25 });
      if (p && next.mood === 'speak') p.speak(murmur(played));
      if (p && next.mood === 'laugh' && Math.abs(played - (until - 0.85)) < STEP / 2) p.play('laugh');
      company.update(STEP, 1e6 + played, eyes); played += STEP;
    }
    if (p) { const at = p.head(), way = eyes.clone().sub(at).setY(0).normalize(); camera.position.copy(at).addScaledVector(way, 1.2).setY(FLOOR + EYES); camera.lookAt(at.x, at.y - 0.03, at.z); }
    busy = false;
  }
  await show(Object.values(views)[0]);
  await materials.ready();
  return {
    // While people change places the pictures do not count, or the camera would go off before they sit.
    update(dt, t) { if (busy || company.compiling.busy) engine.frame--; if (!busy) company.update(live ? dt : 0, live ? 2e6 + t : 0, eyes); },
    onView(view) { show(view).catch((error) => console.error(error)); },
  };
}
