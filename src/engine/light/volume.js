// The baked light on the graphics chip: one 3D texture with six layers of storeys on top of each other, one per side
// (see gather.js), and the node through which every lit surface reads it.
import { Data3DTexture, DataTexture, LinearFilter, Node, RGBFormat, RedFormat, UnsignedByteType, UnsignedInt5999Type, Vector2, Vector3 } from 'three/webgpu';
import {
  Fn, If, cameraPosition, faceDirection, float, max, min, mix, normalWorld, normalWorldGeometry, positionWorld, reflect, roughness, select, smoothstep,
  texture, texture3D, uniform, vec3,
} from 'three/tsl';
import { KNEE, LOWEST, WIDE } from './gather.js';

/** The eye opens up in the shade. A street in the sun's shadow gets an eighth of the light beside it; this makes it a fifth,
 *  and gives the darkest corners the most, without changing which of two places is the brighter one. */
const OPENING = 2.45, EVENNESS = 0.72;
const DEEPEST = 0.1; // under a parked car a tenth of the light is left: dark, not a hole
const STREET = 0.55; // light in the shade of a street, as a share of that in an open field
const opened = (r, g, b) => OPENING * Math.max(0.2126 * r + 0.7152 * g + 0.0722 * b, 1e-4) ** (EVENNESS - 1);

/** Three amounts of light in 32 bits: nine for each and one exponent for all of them. Half floats would take twice the room. */
export function packed(r, g, b) {
  const most = Math.min(Math.max(r, g, b, 2 ** -16), 65408), step = 2 ** (Math.floor(Math.log2(most)) - 8), wide = Math.round(most / step) > 511 ? step * 2 : step;
  const part = (v) => Math.round(Math.min(Math.max(v, 0), 65408) / wide);
  return (part(r) | (part(g) << 9) | (part(b) << 18) | ((Math.log2(wide) + 24) << 27)) >>> 0;
}

function volumeTexture(data, width, height, depth) {
  const t = new Data3DTexture(data, width, height, depth);
  t.format = RGBFormat;
  t.type = UnsignedInt5999Type;
  t.minFilter = t.magFilter = LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

function groundTexture(data, width, height) {
  const t = new DataTexture(data, width, height, RedFormat, UnsignedByteType);
  t.minFilter = t.magFilter = LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export class StreetLight {
  constructor() {
    this.amount = uniform(0); // 0 = three's own even light from scene.environment
    this.corner = uniform(new Vector2());
    this.extent = uniform(new Vector3(1, 1, 1)); // columns, storeys, rows
    this.map = texture3D(volumeTexture(new Uint32Array(6), 1, 6, 1));
    this.paving = texture(groundTexture(new Uint8Array([255]), 1, 1));
    this.corners = null; // (material) => node: what the pipeline's ambient occlusion leaves at this pixel, 0..1
    this.lean = null; // node: to be added to the normal, points to where the pixel is still open
    this.rooms = null; // RoomLight (rooms.js), for a scene with rooms one can walk into: lamplight takes the place of the street's in them
    this.glow = new StreetGlow(this);
  }

  /** One light for everywhere, about what a street gets: what a scene has until its own light is baked.
   *  @param {number[][]} open see openLight in gather.js */
  even(open) {
    this.fill(Uint32Array.from(open, (c) => packed(...c.map((v) => v * opened(...c) * STREET))), 1, 1, 1);
    this.pave(new Uint8Array([255]), 1, 1);
  }

  fill(data, nx, layers, nz) {
    this.map.value.dispose();
    this.map.value = volumeTexture(data, nx, layers * 6, nz);
    this.extent.value.set(nx, layers, nz);
    this.amount.value = 1;
  }

  pave(data, width, height) {
    this.paving.value.dispose();
    this.paving.value = groundTexture(data, width, height);
  }

  /** @param {ReturnType<import('./gather.js').gatherLight>} baked
   *  @param {ReturnType<import('./ground.js').shadeGround>} ground */
  load({ nx, nz, layers, x0, z0, light, index, open }, ground) {
    const height = layers * 6, data = new Uint32Array(nx * height * nz), plain = open.map((c) => packed(...c.map((v) => v * opened(...c))));
    for (let j = 0; j < nz; j++) {
      for (let side = 0; side < 6; side++) {
        for (let k = 0; k < layers; k++) {
          let to = nx * (side * layers + k + height * j);
          for (let i = 0, from = nx * (j + nz * k); i < nx; i++, from++, to++) {
            const p = index[from];
            if (p < 0) { data[to] = plain[side]; continue; }
            const s = p * 18 + side * 3, more = opened(light[s], light[s + 1], light[s + 2]);
            data[to] = packed(light[s] * more, light[s + 1] * more, light[s + 2] * more);
          }
        }
      }
    }
    this.fill(data, nx, layers, nz);
    this.pave(ground.data, ground.width, ground.height);
    this.corner.value.set(x0, z0);
  }

  /** Light arriving at a point of air on a surface that faces `direction`. */
  at(position, direction) {
    const h = position.y.sub(LOWEST);
    const storey = min(h, KNEE).add(max(h.sub(KNEE), 0).div(WIDE)).clamp(0, this.extent.y.sub(1)).add(0.5);
    const across = position.xz.sub(this.corner).div(this.extent.xz).toVar(), tall = this.extent.y.mul(6);
    const side = (positive, first) => this.map.sample(vec3(across.x, storey.add(select(positive, float(first), float(first + 1)).mul(this.extent.y)).div(tall), across.y)).level(0);
    const share = direction.mul(direction);
    return side(direction.x.greaterThan(0), 0).mul(share.x).add(side(direction.y.greaterThan(0), 2).mul(share.y)).add(side(direction.z.greaterThan(0), 4).mul(share.z));
  }
}

/** Share of that light which reaches the paving between the things that stand on it. The pipeline darkens corners as well;
 *  the two together leave at least DEEPEST. */
const onPaving = (light, corners) => {
  const low = smoothstep(0.45, 0.25, positionWorld.y).mul(normalWorldGeometry.y.max(0));
  const share = light.paving.sample(positionWorld.xz.sub(light.corner).div(light.extent.xz)).level(0).r;
  return mix(1, corners ? share.max(float(DEEPEST).div(corners.max(DEEPEST))) : share, low);
};

/** Takes the place of the even light of the sky. three adds what this returns to the light a surface receives, right after
 *  it has summed up the sky in `iblIrradiance`, so the difference between the two turns the sum into a replacement. */
class StreetGlow extends Node {
  static get type() { return 'StreetGlow'; }

  constructor(light) { super('vec3'); this.light = light; }

  setup(builder) {
    const { light } = this, { iblIrradiance, radiance } = builder.context;
    const solid = !builder.material.transparent, corners = solid && light.corners ? light.corners(builder.material) : null;
    const facing = solid && light.lean ? normalWorld.add(light.lean).normalize() : normalWorld;
    const street = () => {
      // Look a metre away from the surface: closer by, the texture blends with the dark inside of the wall.
      const air = positionWorld.add(normalWorldGeometry.mul(faceDirection)).toVar();
      const free = onPaving(light, corners).toVar(), here = light.at(air, facing).rgb.mul(free).toVar();
      // Rough surfaces mirror a blur of what they face; the sky's own picture would shine on them through the houses.
      const mirrored = here.div(Math.PI).toVar();
      If(roughness.lessThan(0.65), () => {
        const back = mix(reflect(positionWorld.sub(cameraPosition).normalize(), normalWorld), normalWorld, roughness.pow2()).normalize();
        mirrored.assign(light.at(air, back).rgb.mul(free).div(Math.PI));
      });
      radiance.assign(mix(radiance, mirrored, smoothstep(0.15, 0.5, roughness).mul(light.amount)));
      return here;
    };
    return Fn(() => (light.rooms ? light.rooms.instead(street, radiance) : street()).sub(iblIrradiance).mul(light.amount))();
  }
}
