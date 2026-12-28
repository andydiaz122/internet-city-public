// What passers-by carry: a phone and a shopping bag.
import { Matrix4, MeshStandardNodeMaterial } from 'three/webgpu';
import { float, mix, positionGeometry, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { mergeParts } from '../../geometry/batch.js';
import { Mesher, box, tube } from '../../geometry/shapes.js';

const PHONE = { w: 0.074, h: 0.154, d: 0.009 };
export const phoneShape = () => box(PHONE.w, PHONE.h, PHONE.d, { bevel: 0.0028 });

export function phoneMaterial() {
  const m = new MeshStandardNodeMaterial(), p = positionGeometry, rim = vec2(p.x.abs().sub(PHONE.w / 2 - 0.004), p.y.abs().sub(PHONE.h / 2 - 0.005)), screen = smoothstep(0.0006, -0.0006, rim.x.max(rim.y)).mul(p.z.greaterThan(PHONE.d / 2 - 0.001));
  // A page being read: pale, with a few darker lines of text.
  const row = p.y.div(0.011).fract(), text = smoothstep(0.30, 0.36, row).mul(smoothstep(0.62, 0.56, row)).mul(smoothstep(0.030, 0.029, p.x.add(p.y.div(0.011).floor().mul(12.9898).sin().mul(0.012)).abs()));
  m.colorNode = mix(vec3(0.012), vec3(0.02), screen);
  m.emissiveNode = mix(vec3(0.85, 0.92, 1.0), vec3(0.22, 0.25, 0.30), text).mul(screen).mul(0.55);
  m.roughnessNode = mix(float(0.35), float(0.12), screen);
  m.metalnessNode = float(0);
  return m;
}

/** A paper shopping bag that hangs from y = 0; its broad side looks to x. */
export function bagShape({ long = 0.30, deep = 0.115, tall = 0.35, drop = 0.135 } = {}) {
  const m = new Mesher(), a = long / 2, b = deep / 2, top = -drop, low = -drop - tall;
  // Seven centimetres above the floor of the bag the sides fold inwards a little.
  const ring = (y, k) => [[b * k, y, a], [b * k, y, -a], [0.012, y, -a + 0.004], [-b * k, y, -a], [-b * k, y, a], [-0.012, y, a - 0.004]], up = ring(top, 0.82), down = ring(low, 1);
  let run = 0;
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, p = down[i], q = down[j], ux = q[0] - p[0], uz = q[2] - p[2], l = Math.hypot(ux, uz), n = [-uz / l, 0, ux / l];
    m.quad(p, q, up[j], up[i], n, [run, 0], [run + l, 0], [run + l, tall], [run, tall]);
    run += l;
  }
  m.quad([b, low, a], [-b, low, a], [-b, low, -a], [b, low, -a], [0, -1, 0], [0, 0], [deep, 0], [deep, long], [0, long]);
  const handle = (x) => tube([[x, top - 0.05, 0.07], [x, top, 0.068], [x * 0.35, -0.012, 0.028], [x * 0.35, -0.012, -0.028], [x, top, -0.068], [x, top - 0.05, -0.07]], 0.0032, { sides: 5, caps: false });
  return mergeParts([m.build(), handle(b * 0.84), handle(-b * 0.84)].map((geometry) => ({ geometry, matrix: new Matrix4(), tint: [1, 1, 1], grime: 0 })));
}

/** @param colour vec3 node */
export function paper(colour, { noise }) {
  const m = new MeshStandardNodeMaterial(), at = uv(), crumple = texture(noise, at.div(0.19)).g.sub(0.5), fold = smoothstep(0.004, 0.0, at.y.sub(0.075).abs()).add(smoothstep(0.004, 0.0, at.y.sub(0.31).abs()));
  m.colorNode = colour.mul(crumple.mul(0.22).add(1)).mul(texture(noise, at.div(0.013)).a.sub(0.5).mul(0.10).add(1)).mul(float(1).sub(fold.mul(0.16)));
  m.roughnessNode = float(0.84);
  m.metalnessNode = float(0);
  m.side = 2;
  return m;
}
