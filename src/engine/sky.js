// Sun, sky, ambient light. The sky is painted once from the sun's position, so the light on the
// buildings, the reflections in the glass and the picture overhead always agree.
import {
  BackSide, CircleGeometry, Color, CubeCamera, CubeRenderTarget, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicNodeMaterial, Scene,
  SphereGeometry, Vector3,
} from 'three/webgpu';
import { Fn, exp, luminance, mix, normalize, positionWorld, uniform, vec3, vec4 } from 'three/tsl';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { openLight } from './light/gather.js';
import { StreetLight } from './light/volume.js';
import { createHaze } from './haze.js';
import { CityShadow, CitySunNode } from './shadow.js';
import { asSeen, clearSky } from './sky/air.js';
import { createClouds } from './sky/clouds.js';
import { readSky } from './sky/readback.js';

/** Afternoon sun in the south-west, 40 degrees up. It stands between the streets, so each of the four has a side in the sun. */
export const SUN_DIRECTION = new Vector3(-0.542, 0.643, 0.542).normalize();
export const SUN_COLOUR = 0xffdfb8;
export const SUN_STRENGTH = 4.7;
/** Light from the open sky on a flat roof, as a share of the sun's. Real clear afternoons sit between 0.15 and 0.3. */
const SKY_SHARE = 0.3;
const GROUND = new Color(0x8d8378); // average street colour, bounces the sun back up
const SHADE_COLOUR = 0.42; // share of the sky's blue that is left in the light it throws into the shade
const SHINE = 1.18; // the picture of the sky is a little brighter than the light it throws, as on film exposed for the street
const FACE = 1536; // pixels along one face of the painted sky

export async function createSky({ renderer, scene, press }) {
  SunLight.registerNode(CitySunNode);
  const sun = new SunLight(SUN_COLOUR, SUN_STRENGTH);
  sun.position.copy(SUN_DIRECTION);
  sun.shadow = new CityShadow(press);
  sun.castShadow = true;
  scene.add(sun);

  const sunlight = new Color(SUN_COLOUR).multiplyScalar(SUN_STRENGTH / Math.PI);
  const strength = uniform(1), clouded = uniform(0);
  const dome = new Mesh(new SphereGeometry(1000, 32, 16), new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false }));
  const clouds = createClouds(SUN_DIRECTION, {
    sunLight: sunlight.toArray().map((c) => (c * 0.4 + sunlight.g * 0.6) * 1.15), // up there the sun is whiter than down here
    skyLight: [0.2, 0.27, 0.37],
    groundLight: [0.15, 0.16, 0.18],
  });
  const toSun = vec3(...SUN_DIRECTION.toArray());
  dome.material.colorNode = Fn(() => {
    const direction = normalize(positionWorld).toVar();
    const air = asSeen(clearSky(direction, toSun), 1.04).toVar();
    // Autumn haze: the lowest degrees lose their colour, warm below the sun, a breath of violet opposite to it. Less green in
    // both, because half way from cream to blue lies a green that no sky has.
    const low = direction.y.max(0).toVar(), sunward = normalize(direction.xz).dot(toSun.xz.normalize()).mul(0.5).add(0.5);
    const hue = mix(vec3(1, 0.985, 1.04), vec3(1.09, 0.985, 0.9), sunward.pow(1.5));
    air.mulAssign(mix(vec3(1), vec3(1.035, 0.975, 1.02), exp(low.mul(-5))));
    const mist = exp(low.mul(-13)).mul(0.82);
    const clear = mix(air, hue.mul(luminance(air)).mul(0.88), mist).mul(strength).toVar();
    return vec4(clouded.greaterThan(0.5).select(clouds(direction, clear), clear), 1);
  })();
  const studio = new Scene();
  studio.add(dome);

  // Give the clear sky its share of the sun, then put the clouds in.
  const clear = await readSky(renderer, studio);
  strength.value = (SKY_SHARE * SUN_STRENGTH * SUN_DIRECTION.y) / Math.PI / clear.onRoof;
  clouded.value = 1;
  const horizon = (side) => clear.look(SUN_DIRECTION.x * side, 0.1, SUN_DIRECTION.z * side).map((c) => c * strength.value);
  const haze = createHaze({ away: horizon(-1), toward: horizon(1), sun: SUN_DIRECTION });
  scene.fogNode = haze.node;
  const cube = new CubeRenderTarget(FACE, { type: HalfFloatType, generateMipmaps: false, minFilter: LinearFilter, depthBuffer: false });
  new CubeCamera(1, 2000, cube).update(renderer, studio);
  press.light(cube.texture);
  const painted = await readSky(renderer, studio);
  /** Light from a direction of the sky for the street, with less of its blue: eyes and cameras adapt to the shade they look at. */
  const look = (x, y, z) => { const c = painted.look(x, y, z), grey = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return c.map((v) => grey + (v - grey) * SHADE_COLOUR); };

  // The ambient light gets a sunlit street underneath instead of a glowing horizon.
  const onStreet = (SUN_STRENGTH * SUN_DIRECTION.y * (1 + SKY_SHARE)) / Math.PI;
  const street = new Mesh(new CircleGeometry(900, 48), new MeshBasicNodeMaterial({ color: GROUND.clone().multiply(new Color(SUN_COLOUR)).multiplyScalar(onStreet * 0.6) }));
  street.rotation.x = -Math.PI / 2;
  street.position.y = -12;
  studio.add(street);
  const ambient = new CubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, depthBuffer: false });
  new CubeCamera(1, 2000, ambient).update(renderer, studio);
  scene.background = cube.texture;
  scene.environment = ambient.texture;
  scene.backgroundIntensity = SHINE;
  scene.environmentIntensity = 1;
  const bounce = new StreetLight();
  bounce.even(openLight({ sky: look, sun: new Color(SUN_COLOUR).multiplyScalar(SUN_STRENGTH).toArray(), toSun: SUN_DIRECTION }));
  scene.userData.bounce = bounce; // the pipeline hands it to every material
  return { sun, dome, cube, ambient, strength: 1, look, bounce, haze, update() {} };
}
