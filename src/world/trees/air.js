// The air in the street: one wind for every leaf, evaluated for this frame and for the last one, so that
// temporal anti-aliasing knows where each leaf came from.
import { Vector3 } from 'three/webgpu';
import { Fn, renderGroup, sin, uniform, vec3 } from 'three/tsl';

export const air = { now: uniform(0).setGroup(renderGroup), before: uniform(0).setGroup(renderGroup), viewer: uniform(new Vector3(0, 1.7, 0)).setGroup(renderGroup) };

/** Once per frame, before anything is drawn. */
export function breathe(seconds, camera) {
  air.before.value = air.now.value;
  air.now.value = seconds;
  air.viewer.value.setFromMatrixPosition(camera.matrixWorld);
}

/** 0..1: long calm spells, then a breath of wind that travels along the street. */
export const gust = Fn(([at, t]) => {
  const a = sin(t.mul(0.37).sub(at.x.mul(0.07)).sub(at.z.mul(0.055)));
  const b = sin(t.mul(0.83).add(at.x.mul(0.04)).sub(at.z.mul(0.09)).add(1.7));
  return a.mul(0.65).add(b.mul(0.35)).mul(0.5).add(0.5).pow(2.2);
});

/** How far a point of a plant is pushed. limb and twig: 0 where it is held, 1 at the free end. */
export const push = Fn(([at, limb, twig, phase, t]) => {
  const g = gust(at, t).toVar(), p = phase.mul(6.283).toVar();
  const slow = sin(t.mul(1.05).add(p)), across = sin(t.mul(0.83).add(p.mul(2.7)));
  const quick = sin(t.mul(3.3).add(p.mul(5)).add(at.y.mul(2.1)).add(at.x.mul(1.3))), quicker = sin(t.mul(4.7).add(p.mul(3)).add(at.z.mul(2.6)));
  const l = limb.mul(g.mul(0.09).add(0.006)), w = twig.mul(g.mul(0.034).add(0.0012));
  return vec3(l.mul(slow).add(l.mul(g)).add(w.mul(quick)), l.mul(across).mul(0.55).add(w.mul(quicker).mul(0.8)), l.mul(across).add(w.mul(quick).mul(0.7)));
});

export const turnY = Fn(([v, c, s]) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))));
