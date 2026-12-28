// Wire and weeds: what stands on ground nobody has built on yet.
import { DoubleSide, MeshStandardNodeMaterial } from 'three/webgpu';
import { abs, clamp, float, fract, fwidth, max, mix, normalViewGeometry, positionLocal, positionWorld, sin, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';

/** Wires on a flat sheet, as a share of each pixel they cover, so that a fence far away becomes a grey veil and not a flicker. */
function wire(at, gauge) {
  const near = abs(fract(at).sub(0.5)), pixel = fwidth(at).toVar();
  const line = (d, p) => mix(smoothstep(float(gauge).add(p), float(gauge).sub(p), d), float(gauge * 2), smoothstep(0.3, 0.9, p));
  return max(line(near.x, pixel.x), line(near.y, pixel.y)).clamp(0, 1);
}
function mesh(at, gauge, { paint, grime }) {
  const m = new MeshStandardNodeMaterial({ side: DoubleSide, transparent: true, depthWrite: false });
  m.colorNode = mix(paint, vec3(0.2, 0.1, 0.045), grime);
  m.opacityNode = wire(at, gauge);
  m.roughnessNode = mix(float(0.45), float(0.95), grime);
  m.metalnessNode = float(0.55).mul(float(1).sub(grime));
  m.userData.castShadow = false;
  return m;
}

export default {
  /** Chain link: diamonds five centimetres wide. uv in metres. tint = the zinc, grime = rust. */
  chain_link: (kit) => mesh(vec2(uv().x.add(uv().y), uv().x.sub(uv().y)).div(0.0725), 0.033, kit),
  /** The wires of a shopping cart: narrow upright rectangles. */
  cart_wire: (kit) => mesh(uv().div(vec2(0.026, 0.11)), 0.075, kit),

  /** Blades of grass and weeds. Geometry carries the height of a point above its root in uv.y; tint = colour. */
  weeds({ paint, clouds }) {
    const m = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.85 });
    const up = uv().y;
    const wind = sin(time.mul(1.7).add(positionWorld.x.mul(0.9)).add(positionWorld.z.mul(0.6))).add(sin(time.mul(3.1).add(positionWorld.x.mul(2.3))).mul(0.4));
    m.positionNode = positionLocal.add(vec3(wind.mul(up).mul(up).mul(0.05), 0, wind.mul(up).mul(up).mul(0.03)));
    m.normalNode = normalViewGeometry; // a blade is lit the same from both sides
    m.colorNode = paint.mul(mix(0.55, 1.2, clamp(up.mul(2.2), 0, 1))).mul(mix(0.8, 1.15, clouds(2.1).g));
    return m;
  },
};
