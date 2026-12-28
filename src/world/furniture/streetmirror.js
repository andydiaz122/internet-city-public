// What lacquer and car glass mirror: the houses and golden trees of the street they stand in, and sky only above the roofs.
// The ready-made environment is one sky with bare ground under it; on a parked car that shows as a hard white horizon.
// Every street is a straight canyon of known width, so the ray that leaves the paint can be followed by plain arithmetic.
import { Color, LightingNode, MeshPhysicalNodeMaterial } from 'three/webgpu';
import {
  Fn, abs, cameraPosition, clearcoatRoughness, float, floor, fract, fwidth, hash, length, materialEnvIntensity, max, min, mix, normalWorld,
  pmremTexture, positionWorld, reflect, roughness, round, select, smoothstep, step, texture, vec2, vec3,
} from 'three/tsl';
import { SUN_COLOUR, SUN_DIRECTION, SUN_STRENGTH } from '../../engine/sky.js';
import { SQUARE, STREET } from '../plan.js';

const SUN = new Color(SUN_COLOUR).multiplyScalar(SUN_STRENGTH);
const sunLight = vec3(SUN.r, SUN.g, SUN.b), SKYLIGHT = vec3(0.5, 0.62, 0.8), LAMPLIGHT = vec3(1.0, 0.62, 0.3);
const WALLS = [[0.3, 0.11, 0.065], [0.2, 0.1, 0.065], [0.5, 0.43, 0.32], [0.33, 0.14, 0.08], [0.42, 0.36, 0.28], [0.35, 0.19, 0.11]];
const LOT = 7.3, BAY = 2.43, FLOOR = 3.4, CROWN = 5.9; // metres: a house, a window axis, a storey, the middle of a tree's crown
const pick = (key, list) => list.slice(1).reduce((c, next, i) => mix(c, vec3(...next), step((i + 1) / list.length, key)), vec3(...list[0]));

/** Light that comes back along a mirrored ray. sky = what the environment has in that direction; detail 0..1 = how sharply
 *  the houses are drawn. Behind window glass one sees a dark interior through them, and crisp windows would look like a print. */
const seenFrom = (noise, detail) => Fn(([ray, sky]) => {
  const p = positionWorld, square = step(max(abs(p.x), abs(p.z)), SQUARE.half), runsEast = step(abs(p.z), abs(p.x));
  // x = along the street, z = across it.
  const from = mix(p.zyx, p, runsEast).toVar(), go = mix(ray.zyx, ray, runsEast).toVar();
  const side = select(go.z.greaterThan(0), 1, -1).toVar(), out = max(abs(go.z), 0.02).toVar();
  const reach = (z) => max(float(z).sub(side.mul(from.z)), 0.4).div(out);
  const hit = from.xy.add(go.xy.mul(reach(mix(STREET.half, SQUARE.half + 1.5, square)))).toVar();
  const blur = max(fwidth(hit.x), fwidth(hit.y)).mul(0.8).add(0.32 - 0.24 * detail).clamp(0.08, 5).toVar();

  // Along the street the tall houses hide the gaps between them, so far away the roofs close up to one line.
  const lot = hit.x.div(LOT).add(400).add(side.mul(57)), id = floor(lot).toVar(),
    roof = mix(hash(id).mul(6.5).add(12.6), 18, smoothstep(1.2, 4, abs(go.x).div(out)));
  const lit = max(side.negate().mul(mix(SUN_DIRECTION.x, SUN_DIRECTION.z, runsEast)), 0),
    light = sunLight.mul(lit).add(SKYLIGHT).div(Math.PI).toVar();
  const bay = abs(fract(hit.x.div(BAY)).sub(0.5)).mul(BAY), storey = abs(fract(hit.y.sub(4.2).div(FLOOR)).sub(0.48)).mul(FLOOR);
  const pane = smoothstep(blur.add(0.52), float(0.52).sub(blur), bay).mul(smoothstep(blur.add(0.95), float(0.95).sub(blur), storey));
  const front = mix(pick(hash(id.add(911)), WALLS).mul(light), vec3(0.05, 0.06, 0.075), pane.mul(0.15 + 0.4 * detail)).mul(0.6 + 0.4 * detail);
  // Ground floors are dark fronts; behind some of them the lamps are on. Parked cars and passers-by blur the picture down there.
  const door = hit.x.div(LOT / 2).add(side.mul(31)),
    lamps = step(0.45, hash(floor(door).add(700))).mul(smoothstep(0.5, 0.2, abs(fract(door).sub(0.5)))).mul(smoothstep(3.6, 2.2, hit.y));
  const house = mix(front, mix(vec3(0.05, 0.047, 0.043), LAMPLIGHT.mul(0.2), lamps), smoothstep(4.9, 3.7, hit.y).mul(0.85));
  const world = mix(sky, house, smoothstep(roof.add(blur), roof.sub(blur), hit.y).mul(smoothstep(-0.2, 0.2, hit.y))).toVar();

  // Trees stand every eight metres. Shallow rays meet them as a row, steep ones from below as a roof of leaves.
  const row = from.xy.add(go.xy.mul(reach(STREET.trees))), up = float(CROWN - 0.5).sub(from.y).div(max(go.y, 0.08));
  const roofOf = from.xz.add(go.xz.mul(up));
  const middle = (x) => x.sub(round(x.div(8)).mul(8));
  const crown = max(
    length(vec2(middle(row.x).div(2.4), row.y.sub(CROWN).div(2.7))).oneMinus(),
    length(vec2(middle(roofOf.x), abs(roofOf.y).sub(STREET.trees)).div(2.7)).oneMinus().sub(step(go.y, 0.08).mul(9)),
  );
  const at = mix(row, roofOf, smoothstep(0.35, 0.65, go.y)), clump = texture(noise, at.div(5.3)).g, leaf = texture(noise, at.div(1.1).add(0.4)).g;
  const leaves = smoothstep(-0.12, 0.2, crown.add(clump.sub(0.5).mul(0.9)).add(leaf.sub(0.5).mul(0.9)).sub(0.1)).mul(square.oneMinus()).mul(0.88);
  world.assign(mix(world, mix(vec3(0.15, 0.08, 0.015), vec3(0.62, 0.38, 0.06), leaf).mul(light.mul(0.5).add(0.22)),
    leaves.mul(smoothstep(-0.02, 0.06, go.y))));
  return world;
});

/** Takes the place of the ready-made environment: soft light as before, but the polished layer mirrors the street. */
class StreetLight extends LightingNode {
  constructor(environment, seen) { super(); this.environment = environment; this.seen = seen; }

  setup(builder) {
    const { iblIrradiance, radiance, lightingModel } = builder.context, coat = lightingModel.clearcoatRadiance;
    const sky = (direction, rough) => pmremTexture(this.environment.value, direction, rough).mul(materialEnvIntensity);
    const away = reflect(positionWorld.sub(cameraPosition).normalize(), normalWorld).toVar();
    iblIrradiance.addAssign(sky(normalWorld, float(1)).mul(Math.PI));
    if (coat) radiance.addAssign(sky(mix(away, normalWorld, roughness.mul(roughness)).normalize(), roughness));
    // Just below the horizon that sky still glares white. A ray that points down meets the road well before that.
    const open = vec3(away.x, select(away.y.lessThan(0), min(away.y, -0.3), away.y), away.z).normalize();
    (coat || radiance).addAssign(this.seen(away, sky(open, coat ? clearcoatRoughness : roughness)));
  }
}

export class StreetMirror extends MeshPhysicalNodeMaterial {
  constructor(noise, options, detail = 1) { super(options); this.seen = seenFrom(noise, detail); }

  setupEnvironment(builder) {
    const ready = super.setupEnvironment(builder);
    return ready && ready.envNode.isTextureNode ? new StreetLight(ready.envNode, this.seen) : ready;
  }
}
