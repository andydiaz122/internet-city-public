// One fallen ginkgo leaf on its back with its rim curled up: a loose fan and a thin stem. The shader cuts the notched
// outline out of the fan (see ../shaders/leaf.js), so the edge stays smooth however close you come.
// Local frame: +z from the stem to the rim, y up. uv.y is 0 on the fan and below 0 on the stem.
import { BufferAttribute, BufferGeometry } from 'three/webgpu';

export const LEAF = { radius: 0.05, half: 1.2 }; // metres from the foot of the fan to its rim; angle from its middle to a flank
const LOOSE = 1.08; // the fan reaches this much further than the longest lobe

const curl = (x, z) => 6.2 * x * x + 2.6 * z * z;

function build(parts, stem) {
  const p = [], n = [], uv = [], index = [];
  const add = (x, z, v = 0, y = curl(x, z)) => {
    const l = Math.hypot(12.4 * x, 1, 5.2 * z);
    p.push(x, y, z); n.push((-12.4 * x) / l, 1 / l, (-5.2 * z) / l); uv.push(0, v);
    return p.length / 3 - 1;
  };
  const foot = add(0, 0), reach = (LEAF.radius * LOOSE) / Math.cos(LEAF.half / parts);
  const rim = Array.from({ length: parts + 1 }, (_, i) => { const a = LEAF.half * ((2 * i) / parts - 1); return add(Math.sin(a) * reach, Math.cos(a) * reach); });
  for (let i = 0; i < parts; i++) index.push(foot, rim[i], rim[i + 1]);
  if (stem) {
    const w = 0.0011, a = add(-w, 0.004, -0.1, 0.0004), b = add(w, 0.004, -0.1, 0.0004), c = add(0.0065, -0.05, -1, 0.006), d = add(0.0048, -0.05, -1, 0.006);
    index.push(a, b, c, a, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

export const leafShape = build(6, true);
export const simpleLeafShape = build(3, false);
