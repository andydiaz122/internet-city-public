// The links between the sites, as wires over the roofs. Which one goes where: wires/net.js. What they hang on: wires/poles.js.
// All wires together are one ribbon that turns its flat side to the eye. Now and then a light runs along one: a packet.
import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { random } from '../geometry/random.js';
import { createNet, lineOf } from './wires/net.js';
import { buildPole, perch } from './wires/poles.js';

const DOWN = 0.9; // seconds until a wire that is no longer wanted has been pulled in
const PACE = 15, EVERY = [1.6, 4.5]; // metres a second a packet travels, seconds between two of them
const FLOCKS = 9; // spans with birds on them

/** @returns {{group:Group, set:(pairs:[object, object][], o?:{seconds?:number})=>void, update:(dt:number)=>void}}
 *  set: every wire there is just now, each between two lots of plan.js, no pair twice. Those that are new grow from the first lot to the
 *  second for `seconds` (0: they hang at once), those that are missing come down. Called with an unchanged list many times. */
export function createWires({ materials }) {
  const group = new Group(), net = createNet(), material = materials.get('wire'), { packets } = material.userData, r = random('packets');
  group.name = 'wires';
  group.userData.bake = false;
  let lines = new Map(), stands = null, wait = 2;
  const mesh = Object.assign(new Mesh(new BufferGeometry(), material), { name: 'wires', frustumCulled: false, visible: false });
  group.add(mesh);

  function set(pairs, { seconds = 0 } = {}) {
    const hung = net.hang(pairs);
    if (!hung) return;
    const next = new Map();
    for (const [key, wire] of hung.wires) {
      const old = lines.get(key);
      next.set(key, old?.wire === wire ? old : { wire, ...measured(lineOf(wire)), out: seconds > 0 ? 0 : Infinity, pull: seconds });
    }
    for (const [key, line] of lines) if (!next.has(key) && seconds > 0) next.set(key, { ...line, wire: null, out: Math.min(line.out, line.long), pull: -DOWN });
    lines = next;
    lay();
    raise(hung.poles);
  }

  /** Room for every wire in one mesh, and every point where it belongs. */
  function lay() {
    mesh.geometry.dispose();
    const all = [...lines.values()], count = all.reduce((n, l) => n + l.points.length, 0);
    const at = new Float32Array(count * 6), way = new Float32Array(count * 8), run = new Float32Array(count * 4), index = [];
    let v = 0;
    all.forEach((line, number) => {
      line.first = v;
      line.number = number;
      line.points.forEach((p, i) => {
        const a = line.points[Math.max(0, i - 1)], b = line.points[Math.min(line.points.length - 1, i + 1)], long = a.distanceTo(b);
        for (const side of [-1, 1]) {
          at.set([p.x, p.y, p.z], v * 3);
          way.set([(b.x - a.x) / long, (b.y - a.y) / long, (b.z - a.z) / long, side], v * 4);
          run.set([line.at[i], number], v * 2);
          v++;
        }
        if (i) index.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2);
      });
    });
    const ribbon = new BufferGeometry();
    ribbon.setAttribute('position', new BufferAttribute(at, 3));
    ribbon.setAttribute('way', new BufferAttribute(way, 4));
    ribbon.setAttribute('run', new BufferAttribute(run, 2));
    ribbon.setIndex(index);
    mesh.geometry = ribbon;
    mesh.visible = count > 0;
    for (const p of packets) p.value.set(-1, 0); // numbers have changed hands
    for (const line of all) if (line.pull) draw(line);
  }

  /** As much of a wire as has been pulled out; the rest waits folded up at its end. */
  function draw({ points, at, first, out, long }) {
    const { position } = mesh.geometry.attributes, end = Math.min(out, long);
    let k = 1;
    while (k < at.length - 1 && at[k] < end) k++;
    const tip = points[k - 1].clone().lerp(points[k], (end - at[k - 1]) / (at[k] - at[k - 1] || 1));
    points.forEach((p, i) => { const q = at[i] <= end ? p : tip; position.setXYZ(first + i * 2, q.x, q.y, q.z); position.setXYZ(first + i * 2 + 1, q.x, q.y, q.z); });
    position.needsUpdate = true;
  }

  function raise(poles) {
    if (stands) { group.remove(stands); stands.traverse((o) => o.geometry?.dispose()); }
    const batch = new Batch(), spans = [];
    for (const pole of poles) buildPole(batch, pole);
    for (const [key, { points, spans: own, pull }] of lines) for (const { from, to } of own) if (!pull && to - from > 7) spans.push({ key: `${key} ${from}`, points: points.slice(from, to + 1) });
    // Birds like the wires that hang over open ground, and only one of those that run side by side.
    const seen = new Set(), over = spans.filter(({ points }) => { const m = points[points.length >> 1], k = `${Math.round(m.x / 5)} ${Math.round(m.z / 5)}`; return !seen.has(k) && seen.add(k) && Math.min(Math.abs(m.x), Math.abs(m.z)) < 9; });
    over.map((s) => [random(s.key)(), s]).sort((a, b) => a[0] - b[0]).slice(0, FLOCKS).forEach(([, s]) => perch(batch, s.points, `birds ${s.key}`));
    stands = batch.build(materials, { castShadow: false, name: 'poles' });
    group.add(stands);
  }

  function send(line) {
    const free = packets.find((p) => p.value.x < 0);
    if (free && line) free.value.set(line.number, 0);
  }

  return {
    group, set,
    update(dt) {
      for (const [key, line] of lines) {
        if (!line.pull) continue;
        line.out += (dt * line.long) / line.pull;
        if (line.out >= line.long) { line.pull = 0; send(line); } else if (line.out <= 0 && line.pull < 0) { lines.delete(key); lay(); break; }
        draw(line);
      }
      const all = [...lines.values()].filter((l) => !l.pull);
      for (const p of packets) if (p.value.x >= 0) { p.value.y += dt * PACE; if (p.value.y > (all.find((l) => l.number === p.value.x)?.long ?? 0) + 2) p.value.set(-1, 0); }
      wait -= dt;
      if (wait < 0 && all.length) { wait = r.range(...EVERY); send(r.pick(all)); }
    },
  };
}

/** Metres from the beginning of a line to each of its points. */
function measured({ points, spans }) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + points[i].distanceTo(points[i - 1]));
  return { points, spans, at, long: at.at(-1) };
}
