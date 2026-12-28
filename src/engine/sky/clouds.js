// Fair-weather cumulus. The big shapes are soft balls written into a coarse 3D grid, so that a cloud stands where the
// streets look at the sky; tiling cell noise turns their skin into billows. Marched once, when the sky is painted.
import { ClampToEdgeWrapping, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, RedFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import { Break, Fn, If, Loop, dot, exp, float, mix, sin, smoothstep, texture3D, vec2, vec3 } from 'three/tsl';
import { random } from '../../geometry/random.js';

const HALF = 12000, BASE = 1050, CEILING = 3300; // metres
const NX = 200, NY = 30;
const INSIDE_STEP = 30; // metres between looks inside a cloud
const THICK = 0.034; // share of light lost per metre inside a cloud

/** Where the clouds stand: compass bearing in degrees (0 = up the Timeline, 90 = right), distance, width and height in metres. */
const CLOUDS = [
  [9, 5200, 1900, 1250], [-13, 7800, 2500, 1300], [31, 7600, 2300, 1000], [-38, 5200, 1500, 700], [2, 10300, 3000, 1500],
  [62, 6000, 1900, 1000], [84, 7600, 2600, 1500], [101, 5000, 1300, 750], [118, 8200, 2200, 900], [96, 10500, 2600, 1300],
  [142, 5600, 1700, 800], [170, 8800, 2600, 1100], [186, 5600, 1300, 600], [192, 10000, 2600, 1300],
  [-66, 7000, 2400, 1200], [-88, 9400, 2800, 1500], [-97, 5400, 1500, 850], [-112, 7600, 1900, 800],
];

function balls() {
  const rng = random('clouds'), found = [];
  for (const [bearing, distance, width, height] of CLOUDS) {
    const a = (bearing * Math.PI) / 180, cx = Math.sin(a) * distance, cz = -Math.cos(a) * distance;
    const across = [Math.cos(a), Math.sin(a)], along = [Math.sin(a), -Math.cos(a)];
    const put = (u, v, y, r) => found.push([cx + across[0] * u + along[0] * v, BASE + y, cz + across[1] * u + along[1] * v, r]);
    for (let i = 0; i < 15; i++) { // the wide foot
      const u = (rng() - 0.5) * width * 0.86, edge = 1 - Math.abs(u) / (width * 0.5), r = width * (0.09 + 0.1 * rng()) * (0.55 + 0.6 * edge);
      put(u, (rng() - 0.5) * width * 0.5, r * 0.35, r);
    }
    for (let k = 0; k < 3; k++) { // towers that lean with the wind
      const u0 = (rng() - 0.5) * width * 0.5, v0 = (rng() - 0.5) * width * 0.3, tall = height * (k ? 0.45 + 0.4 * rng() : 1), foot = width * (0.17 + 0.05 * rng());
      for (let y = foot * 0.5; y < tall; y += foot * 0.42) {
        const t = y / tall;
        put(u0 + t * width * 0.1 + (rng() - 0.5) * foot * 0.9, v0 + (rng() - 0.5) * foot * 0.9, y - foot * 0.3, foot * (1 - 0.62 * t) * (0.8 + 0.4 * rng()));
      }
    }
  }
  for (let i = 0; i < 46; i++) { // small ones, everywhere but in front of the sun
    const bearing = rng() * 360 - 180;
    if (bearing > -175 && bearing < -125) continue;
    const a = (bearing * Math.PI) / 180, d = 3600 + rng() * 7600, size = 130 + 230 * rng() * rng();
    for (let k = 0; k < 6; k++) found.push([Math.sin(a) * d + (rng() - 0.5) * size * 3.4, BASE + size * (0.25 + 0.5 * rng()), -Math.cos(a) * d + (rng() - 0.5) * size * 2, size * (0.5 + 0.6 * rng())]);
  }
  return found;
}

/** Metres to the skin of the nearest ball, positive inside. */
function shapes() {
  const field = new Float32Array(NX * NX * NY).fill(-400), dx = (2 * HALF) / NX, dy = (CEILING - BASE + 200) / NY;
  for (const [x, y, z, r] of balls()) {
    const reach = r + 400, i0 = Math.max(0, Math.floor((x - reach + HALF) / dx)), i1 = Math.min(NX - 1, Math.ceil((x + reach + HALF) / dx));
    const k0 = Math.max(0, Math.floor((z - reach + HALF) / dx)), k1 = Math.min(NX - 1, Math.ceil((z + reach + HALF) / dx));
    const j0 = Math.max(0, Math.floor((y - reach - BASE + 200) / dy)), j1 = Math.min(NY - 1, Math.ceil((y + reach - BASE + 200) / dy));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const at = (k * NY + j) * NX + i;
      const inside = r - Math.hypot((i + 0.5) * dx - HALF - x, (j + 0.5) * dy + BASE - 200 - y, (k + 0.5) * dx - HALF - z);
      const h = Math.max(0, 1 - Math.abs(inside - field[at]) / 160); // melt neighbours together
      field[at] = Math.max(inside, field[at]) + h * h * 40;
    }
  }
  const data = new Uint16Array(field.length);
  for (let i = 0; i < data.length; i++) data[i] = DataUtils.toHalfFloat(field[i]);
  const map = new Data3DTexture(data, NX, NY, NX);
  map.format = RedFormat;
  map.type = HalfFloatType;
  map.minFilter = map.magFilter = LinearFilter;
  map.wrapS = map.wrapT = map.wrapR = ClampToEdgeWrapping;
  map.needsUpdate = true;
  return map;
}

/** Round cells of three sizes in one tiling block: 1 in the middle of a cell, 0 between cells. */
function cells(n = 64) {
  const data = new Uint8Array(n * n * n * 4), rng = random('cloud cells');
  [4, 8, 16].forEach((count, channel) => {
    const seeds = Float32Array.from({ length: count ** 3 * 3 }, () => rng()), size = n / count;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = (x + 0.5) / size, py = (y + 0.5) / size, pz = (z + 0.5) / size, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
      let near = 9;
      for (let k = cz - 1; k <= cz + 1; k++) for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
        const s = ((((k + count) % count) * count + ((j + count) % count)) * count + ((i + count) % count)) * 3;
        const a = i + seeds[s] - px, b = j + seeds[s + 1] - py, c = k + seeds[s + 2] - pz, d = a * a + b * b + c * c;
        if (d < near) near = d;
      }
      data[((z * n + y) * n + x) * 4 + channel] = Math.max(0, 1 - Math.sqrt(near)) * 255;
    }
  });
  const map = new Data3DTexture(data, n, n, n);
  map.format = RGBAFormat;
  map.type = UnsignedByteType;
  map.minFilter = map.magFilter = LinearFilter;
  map.wrapS = map.wrapT = map.wrapR = RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

/**
 * @param {{sunLight:number[], skyLight:number[], groundLight:number[]}} light on the clouds, in scene units
 * @returns fn(direction, behind) giving the sky with clouds in front of it
 */
export function createClouds(sun, light) {
  const field = shapes(), noise = cells(), toSun = vec3(sun.x, sun.y, sun.z);
  const billows = (p) => dot(texture3D(noise, p).level(0).rgb, vec3(0.6, 0.27, 0.13));

  const depthInside = (p) => texture3D(field, vec3(p.x.add(HALF).div(2 * HALF), p.y.sub(BASE - 200).div(CEILING - BASE + 200), p.z.add(HALF).div(2 * HALF))).level(0).r;

  /** 0..1 at a point that lies `inside` metres under the skin of the big shape. */
  const thickness = Fn(([p, inside, fine]) => {
    const above = p.y.sub(BASE).toVar(), d = float(0).toVar();
    If(inside.greaterThan(-290).and(above.greaterThan(-40)), () => {
      const loose = smoothstep(0, 260, above); // the foot is flat, the rest boils up
      const big = billows(p.div(2300)), small = billows(p.add(vec3(310, 0, 120)).div(640)).toVar();
      const skin = inside.add(big.sub(0.36).mul(620).mul(loose.mul(0.75).add(0.25))).add(small.sub(0.4).mul(210)).toVar();
      skin.assign(skin.min(above.add(small.sub(0.4).mul(90)).mul(2.2)));
      If(fine.greaterThan(0.5).and(skin.lessThan(150)), () => { skin.subAssign(float(0.62).sub(billows(p.div(170))).mul(85)); });
      d.assign(smoothstep(0, 130, skin));
    });
    return d;
  });

  /** Light that reaches a point: straight through the cloud above it, and softened by being scattered again and again. */
  const lit = Fn(([p, angle]) => {
    const depth = float(0).toVar(), at = float(0).toVar(), step = float(28).toVar();
    Loop({ start: 0, end: 7, type: 'int', condition: '<' }, () => {
      const q = p.add(toSun.mul(at.add(step.mul(0.5)))).toVar();
      depth.addAssign(thickness(q, depthInside(q), 0).mul(step));
      at.addAssign(step);
      step.mulAssign(1.75);
    });
    depth.mulAssign(THICK);
    const lobe = (g) => float(1 - g * g).div(float(1 + g * g).sub(angle.mul(2 * g)).pow(1.5));
    const once = mix(lobe(0.72), lobe(-0.25), 0.55);
    return exp(depth.negate()).mul(once).mul(0.5).add(exp(depth.mul(-0.32)).mul(0.36)).add(exp(depth.mul(-0.09)).mul(0.2));
  });

  /** Thin ice clouds: a few combed strokes high up, most of the sky stays clear. The bright lines are the seams between
   *  long stretched cells, which split and join the way fibres of falling ice do. */
  const drift = Fn(([p]) => {
    const slice = (x, y, z) => texture3D(noise, vec3(x, y, z)).level(0).rgb;
    const q = vec2(p.x.mul(0.86).add(p.y.mul(0.5)), p.y.mul(0.86).sub(p.x.mul(0.5))).toVar();
    q.y.addAssign(sin(q.x.div(17000)).mul(2600).add(sin(q.x.div(7300).add(q.y.div(15000))).mul(900)));
    q.y.addAssign(sin(q.x.div(3700).add(q.y.div(4300))).mul(230).add(sin(q.x.div(1900).sub(q.y.div(2700))).mul(70)));
    const place = smoothstep(0.4, 0.8, slice(q.x.div(74000), q.y.div(41000), 0.42).r).toVar();
    const wide = slice(q.x.div(31000), q.y.div(7100), 0.61).r;
    const seams = slice(q.x.div(19000), q.y.div(3300), 0.27).toVar(), fine = slice(q.x.div(11000), q.y.div(1500), 0.83).toVar();
    const fibres = seams.g.oneMinus().pow(2).mul(0.5).add(fine.g.oneMinus().pow(2).mul(0.35)).add(fine.b.oneMinus().mul(0.15));
    return smoothstep(0.1, 0.7, wide.mul(place)).mul(smoothstep(0.05, 0.62, fibres).mul(0.85).add(0.15));
  });

  return Fn(([direction, behind]) => {
    const colour = vec3(behind).toVar(), up = direction.y.toVar();
    If(up.greaterThan(0.012), () => {
      const angle = dot(direction, toSun).toVar();
      const high = direction.xz.div(up).mul(8200).toVar();
      const veil = drift(high).mul(smoothstep(0.1, 0.4, up)).mul(0.62);
      colour.assign(mix(colour, vec3(...light.sunLight).mul(angle.max(0).pow(6).mul(0.5).add(0.62)), veil));

      const t = float(BASE - 40).div(up).toVar(), end = float(CEILING).div(up).min(HALF * 1.32).toVar();
      const left = float(1).toVar(), glow = vec3(0).toVar(), far = float(0).toVar();
      If(end.greaterThan(t), () => {
        Loop({ start: 0, end: 170, type: 'int', condition: '<' }, () => {
          const p = direction.mul(t).toVar(), inside = depthInside(p).toVar(), step = float(INSIDE_STEP).toVar();
          If(inside.lessThan(-300), () => { step.assign(inside.negate().mul(0.5)); }).Else(() => { // long strides through empty air
            const d = thickness(p, inside, 1).toVar();
            If(d.greaterThan(0.002), () => {
              const share = smoothstep(BASE, BASE + 1100, p.y);
              const here = vec3(...light.sunLight).mul(lit(p, angle)).add(mix(vec3(...light.groundLight), vec3(...light.skyLight), share.mul(0.75).add(0.25)));
              const kept = exp(d.mul(step).mul(-THICK)).toVar(), gain = left.mul(kept.oneMinus()).toVar();
              glow.addAssign(here.mul(gain));
              far.addAssign(t.mul(gain));
              left.mulAssign(kept);
            });
          });
          t.addAssign(step);
          If(left.lessThan(0.01).or(t.greaterThan(end)), () => { Break(); });
        });
        const cover = left.oneMinus().toVar();
        // Distance pales them into the sky behind.
        const pale = exp(far.div(cover.max(0.001)).div(-19000));
        colour.assign(mix(colour, glow.div(cover.max(0.001)).mul(pale).add(colour.mul(pale.oneMinus())), cover));
      });
    });
    return colour;
  });
}
