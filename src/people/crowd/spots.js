// Places where somebody might stop: a shop window, a wall to lean a phone call on, a bit of kerb to talk by, a bench.
import { Vector3 } from 'three/webgpu';
import { ARMS, LOTS, along } from '../../world/plan.js';
import { placesOf } from '../../world/placement.js';
import { BED } from '../../world/trees/pits.js';
import { random } from '../../geometry/random.js';
import { whereOn } from './streets.js';

const v = new Vector3(), w = new Vector3();

/** @returns {{kind:'window'|'phone'|'chat'|'seat', x, z, heading, look?:[number, number, number], mate?:{x, z, heading}, seat?:number, on:{arm, side, s}|null, taken:boolean}[]} */
export function findSpots(ground, { seed = 'spots', places = () => true } = {}) {
  const r = random(seed), spots = [], add = (s) => spots.push({ ...s, on: whereOn(s.x, s.z), taken: false });
  const world = (m, x, z) => { v.set(x, 0, z).applyMatrix4(m); return [v.x, v.z]; }, headingOf = (m, dx, dz) => { v.set(dx, 0, dz).transformDirection(m); return Math.atan2(v.x, v.z); };

  for (const lot of LOTS) {
    if (!lot.spec || !places(lot)) continue;
    const shop = lot.spec.ground === 'shop';
    for (const sx of [-1, 1]) {
      const x = sx * lot.width * r.range(0.20, 0.31), z = [0.82, 0.98, 1.15].find((d) => { const [px, pz] = world(lot.matrix, x, d); const [mx, mz] = world(lot.matrix, x + 0.66, d); return ground.free(px, pz, 0.27) && (d > 1 || ground.free(mx, mz, 0.25)); });
      if (z === undefined) continue;
      const [px, pz] = world(lot.matrix, x, z), heading = headingOf(lot.matrix, 0, -1);
      if (shop) {
        const [lx, lz] = world(lot.matrix, x + r.range(-0.4, 0.4), -0.5), [mx, mz] = world(lot.matrix, x + 0.68, z + 0.05);
        add({ kind: 'window', x: px, z: pz, heading: heading + r.range(-0.18, 0.18), look: [lx, r.range(1.0, 1.7), lz], mate: ground.free(mx, mz, 0.25) ? { x: mx, z: mz, heading: heading + r.range(-0.1, 0.2) } : null });
      } else if (r.chance(0.5)) add({ kind: 'phone', x: px, z: pz, heading: heading + Math.PI + r.range(-0.6, 0.6) });
    }
  }

  const chat = (x, z, angle) => {
    const dx = Math.sin(angle) * 0.5, dz = Math.cos(angle) * 0.5;
    if (!ground.free(x + dx, z + dz, 0.3) || !ground.free(x - dx, z - dz, 0.3)) return false;
    // Two people talking stand a little open to each other, not nose to nose.
    add({ kind: 'chat', x: x + dx, z: z + dz, heading: angle + Math.PI + 0.22, mate: { x: x - dx, z: z - dz, heading: angle - 0.22 } });
    return true;
  };
  for (const [arm, a] of Object.entries(ARMS)) for (const side of [1, -1]) for (let s = r.range(6, 12); s < a.length - 8; s += r.range(6, 11)) {
    const up = Math.atan2(a.dir.x, a.dir.z);
    for (const t of r.chance(0.72) ? [6.75, 6.6, 9.25] : [9.25, 9.1, 6.7]) { const p = along(arm, s, side * t); if (chat(p.x, p.z, up + r.range(-0.35, 0.35))) break; }
    const p = along(arm, s + 3, side * r.pick([6.5, 6.6, 9.4]));
    if (ground.free(p.x, p.z, 0.3)) add({ kind: 'phone', x: p.x, z: p.z, heading: up + r.pick([0, Math.PI, -side * Math.PI / 2]) + r.range(-0.5, 0.5) });
  }
  for (const [x, z] of [[-6, -13], [7.5, -9.5], [-9.5, 1], [10.5, 12.5], [-5.5, 14], [2, 6.5], [-13, 13.5], [12.5, -15]]) { chat(x, z, r.range(0, 6.28)); if (ground.free(x + 3, z + 2.2)) add({ kind: 'phone', x: x + 3, z: z + 2.2, heading: r.range(0, 6.28) }); }

  // People sit on the stone rim of the round beds. The benches are taken: a cat sleeps there, or somebody left a cup.
  for (const p of placesOf('tree').filter((t) => t.bed && places(t))) for (const a of [0.4, 1.9, 3.3, 4.9]) {
    const angle = a + r.range(-0.2, 0.2); w.setFromMatrixPosition(p.matrix);
    if (ground.free(w.x + Math.sin(angle) * 2.3, w.z + Math.cos(angle) * 2.3, 0.2)) add({ kind: 'seat', x: w.x + Math.sin(angle) * (BED.radius - 0.17), z: w.z + Math.cos(angle) * (BED.radius - 0.17), heading: angle, seat: BED.seat });
  }
  return spots;
}
