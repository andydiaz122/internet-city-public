// The air in the streets: far things pale into the colour of the sky above the horizon, warmer towards the sun.
import { AdditiveBlending, CustomBlending, MultiplyBlending } from 'three/webgpu';
import { Fn, cameraPosition, dot, exp, mix, normalize, output, positionWorld, uniform, vec3, vec4 } from 'three/tsl';

const DENSITY = 0.00045; // a clear autumn day: a twentieth of a house's light is lost at the far end of the Timeline, 128 m away
const IN_STREET = 0.6; // the air between houses sees only part of the sky that lights it
const WARMTH = [1.1, 1, 0.84]; // what low sun does to dust; full towards the sun, a third of it on the other side

const grey = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** Half the sky's own colour is lost in the dust, the rest is warmed. */
const dusty = (sky, warm) => sky.map((c, i) => (c + grey(sky)) * 0.5 * IN_STREET * (1 + (WARMTH[i] - 1) * warm));

/** @param {{away:number[], toward:number[], sun:import('three').Vector3}} o horizon colours opposite to the sun and below it */
export function createHaze({ away, toward, sun }) {
  const density = uniform(DENSITY), sunward = vec3(sun.x, 0, sun.z).normalize();
  const node = Fn((_, builder) => {
    const { blending } = builder.material;
    if (blending === MultiplyBlending || blending === CustomBlending) return output; // shadows drawn onto the ground
    const way = positionWorld.sub(cameraPosition).toVar();
    const kept = exp(way.length().mul(density).negate()).toVar();
    if (blending === AdditiveBlending) return vec4(output.rgb.mul(kept), output.a);
    const colour = mix(vec3(...dusty(away, 0.35)), vec3(...dusty(toward, 1)), dot(normalize(way), sunward).mul(0.5).add(0.5).pow(3));
    return vec4(mix(colour, output.rgb, kept), output.a);
  })();
  return { node, density };
}
