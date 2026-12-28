// Dust: soft round puffs that always face you, grow, thin out and settle. See src/world/dust.js.
//   puff   [x, y, z, moment it leaves the ground 0..1]
//   drift  [speed x, y, z in metres a second, size in metres]
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { Fn, attribute, cameraPosition, cameraWorldMatrix, float, length, max, mix, positionGeometry, positionWorld, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { SUN_DIRECTION } from '../../engine/sky.js';

const LIFE = 1.9; // seconds a puff lasts

export default {
  dust({ noise }) {
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const age = uniform(100), span = uniform(3), strength = uniform(1);
    m.userData.clock = { age, span, strength, LIFE };
    m.userData.castShadow = false;
    const puff = attribute('puff', 'vec4'), drift = attribute('drift', 'vec4');
    const own = age.sub(puff.w.mul(span)).toVar(), t = own.div(LIFE).clamp(0, 1).toVar();
    const slowing = float(1).sub(float(1).sub(t).pow(2.2)); // thrown out fast, then it only hangs there
    m.positionNode = Fn(() => {
      const middle = puff.xyz.add(drift.xyz.mul(slowing).mul(LIFE * 0.55)).add(vec3(0, t.mul(t).mul(-0.25), 0));
      const size = drift.w.mul(mix(0.35, 1.5, slowing)).mul(smoothstep(-0.001, 0, own));
      const right = cameraWorldMatrix.element(0).xyz, up = cameraWorldMatrix.element(1).xyz;
      return middle.add(right.mul(positionGeometry.x.mul(size))).add(up.mul(positionGeometry.y.mul(size)));
    })();
    const fade = varying(smoothstep(0, 0.12, t).mul(float(1).sub(t).pow(1.4)));
    const seed = varying(vec2(puff.x.mul(0.37).add(puff.w.mul(7)), puff.z.mul(0.41)));
    const at = uv().sub(0.5).mul(2), round = float(1).sub(length(at));
    const cloud = texture(noise, at.mul(0.23).add(seed)).r.mul(0.65).add(texture(noise, at.mul(0.6).add(seed.yx)).g.mul(0.35));
    const body = smoothstep(0.05, 0.75, round.add(cloud.sub(0.5).mul(0.9))).toVar();
    // Bright on the side of the sun, and brighter still when you look toward it through the dust.
    const way = positionWorld.sub(cameraPosition).normalize(), toSun = vec3(...SUN_DIRECTION.toArray());
    const through = max(way.dot(toSun), 0).pow(3);
    const lit = at.y.mul(0.32).add(0.66).add(cloud.sub(0.5).mul(0.5));
    m.colorNode = vec4(mix(vec3(0.33, 0.27, 0.215), vec3(0.98, 0.8, 0.6), lit.clamp(0, 1)).mul(through.mul(0.8).add(0.92)), body.mul(fade).mul(0.5).mul(strength));
    return m;
  },
};
