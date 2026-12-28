// What has happened to the asphalt: tar-filled cracks, cut and refilled trenches, oil, zones of crazed surface.
// Painted once into one picture that covers all four streets (32 pixels per metre). Edges are stored as distances,
// so the shader can draw them razor sharp although the picture is coarse.
//   r  tar seams      0.5 = edge, one step of 1/255 = REACH / 127 metres
//   g  refilled cuts  the same
//   b  tone           0.5 = as laid, darker below
//   a  how crazed the surface is
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import { ARMS } from '../plan.js';
import { ARM_IDS, CROSSING, ROAD, covers, on, seeded } from './layout.js';

const WIDTH = 4096, STRIP = 512, METRES = 144;
export const ROAD_MAP = { metres: METRES, reach: 0.13, apart: 200 };
/** The Timeline's road is as old as its years: up to `laid` metres from the square this year's asphalt, from `torn` on so thin that
 *  the setts below look through. The other streets are as old as it is at `usual`. */
export const AGES = { laid: 33.4, usual: 50, torn: 84, gone: 118 };
const REACH = ROAD_MAP.reach, perS = WIDTH / METRES, perT = STRIP / (2 * ROAD);

function brush(data, strip) {
  const top = strip * STRIP;
  /** Visit every pixel of a rectangle in street metres. */
  const visit = (t0, t1, s0, s1, fn) => {
    const y0 = Math.max(0, Math.floor((t0 + ROAD) * perT)), y1 = Math.min(STRIP - 1, Math.ceil((t1 + ROAD) * perT));
    const x0 = Math.max(0, Math.floor(s0 * perS)), x1 = Math.min(WIDTH - 1, Math.ceil(s1 * perS));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn((y + 0.5) / perT - ROAD, (x + 0.5) / perS, ((top + y) * WIDTH + x) * 4);
  };
  const raise = (k, value) => { if (value > data[k]) data[k] = value; };
  const encode = (d) => Math.max(0, Math.min(255, Math.round(127.5 + (d / REACH) * 127.5)));

  /** A line of tar through [t, s] points, `half` metres to each side. */
  function seam(points, half) {
    for (let i = 0; i < points.length - 1; i++) {
      const [t0, s0] = points[i], [t1, s1] = points[i + 1], dt = t1 - t0, ds = s1 - s0, l2 = dt * dt + ds * ds || 1e-9, r = REACH + half;
      visit(Math.min(t0, t1) - r, Math.max(t0, t1) + r, Math.min(s0, s1) - r, Math.max(s0, s1) + r, (t, s, k) => {
        const u = Math.max(0, Math.min(1, ((t - t0) * dt + (s - s0) * ds) / l2));
        raise(k, encode(half - Math.hypot(t - t0 - dt * u, s - s0 - ds * u)));
      });
    }
  }

  /** A refilled cut: a rectangle, or a round one when `round` is set. */
  function patch({ t, s, w, l, turn = 0, tone = -30, round = false }) {
    const c = Math.cos(turn), k = Math.sin(turn), r = Math.hypot(w, l) / 2 + REACH;
    visit(t - r, t + r, s - r, s + r, (pt, ps, at) => {
      const x = (pt - t) * c + (ps - s) * k, y = (ps - s) * c - (pt - t) * k;
      const d = round ? w / 2 - Math.hypot(x, y) : Math.min(w / 2 - Math.abs(x), l / 2 - Math.abs(y));
      raise(at + 1, encode(d));
      if (d > 0) data[at + 2] = Math.max(0, Math.min(255, 128 + tone));
    });
  }

  /** Soft change of tone with the outline of a spill rather than a disc. Wide ones are so smooth that they are worked
   *  out on every sixth pixel only and filled in between, which keeps the painting of a street under 30 ms. */
  function blot({ t, s, r, stretch = 1, amount, rng, channel = 2 }) {
    const phase = [rng() * 6.3, rng() * 6.3, rng() * 6.3], step = r > 0.35 ? 6 : 1;
    const strength = (px, py) => {
      const x = ((py + 0.5) / perT - ROAD - t) / r, y = ((px + 0.5) / perS - s) / (r * stretch), d2 = x * x + y * y;
      if (d2 > 1.94) return 0;
      const angle = Math.atan2(y, x), edge = 1 + 0.2 * Math.sin(angle * 2 + phase[0]) + 0.12 * Math.sin(angle * 5 + phase[1]) + 0.07 * Math.sin(angle * 9 + phase[2]);
      const f = Math.max(0, 1 - Math.sqrt(d2) / edge);
      return amount * f * f * (3 - 2 * f);
    };
    const y0 = Math.max(0, Math.floor((t - r * 1.4 + ROAD) * perT)), y1 = Math.min(STRIP - 1, Math.ceil((t + r * 1.4 + ROAD) * perT));
    const x0 = Math.max(0, Math.floor((s - r * 1.4 * stretch) * perS)), x1 = Math.min(WIDTH - 1, Math.ceil((s + r * 1.4 * stretch) * perS));
    const wide = Math.ceil((x1 - x0) / step) + 2, line = (y) => Float32Array.from({ length: wide }, (_, i) => strength(x0 + i * step, y));
    for (let y = y0, lower = line(y0); y <= y1; y += step) {
      const upper = step > 1 ? line(y + step) : lower;
      for (let j = 0; j < step && y + j <= y1; j++) for (let x = x0; x <= x1; x++) {
        const i = ((x - x0) / step) | 0, u = (x - x0) / step - i, v = j / step, at = ((top + y + j) * WIDTH + x) * 4 + channel;
        const a = lower[i] + (lower[i + 1] - lower[i]) * u, value = step > 1 ? a + (upper[i] + (upper[i + 1] - upper[i]) * u - a) * v : a;
        if (value) data[at] = Math.max(0, Math.min(255, data[at] + value));
      }
      lower = step > 1 ? upper : line(y + 1);
    }
  }
  return { seam, patch, blot };
}

/** A line that wanders like a crack: slow drift plus a jitter at every step. */
function wander(rng, from, to, { step = 0.22, drift = 0.35, jitter = 0.035 } = {}) {
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.max(3, Math.round(l / step)), across = [-(to[1] - from[1]) / l, (to[0] - from[0]) / l];
  const a = rng.range(0, 6.3), b = rng.range(0, 6.3), k = rng.range(0.6, 1.5);
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, off = drift * (Math.sin(a + u * l * 0.5 * k) - Math.sin(a) * (1 - u)) * 0.5 + 0.3 * drift * Math.sin(b + u * l * 1.9) + rng.range(-jitter, jitter);
    return [from[0] + (to[0] - from[0]) * u + across[0] * off, from[1] + (to[1] - from[1]) * u + across[1] * off];
  });
}

function wearStreet(id, draw) {
  const r = seeded('asphalt-' + id), length = ARMS[id].length, ages = id === 'timeline';
  /** Whether something that happens to a road in its time has happened at this place. */
  const happened = (s) => !ages || r.chance(Math.min(1, Math.max(0, (s - AGES.laid) / 16)));
  // Seams between the lanes of the paving machine, then cracks across the road that somebody filled with tar.
  for (const lane of [-1.75, 1.9]) for (let s = r.range(4, 9); s < length - 6; s += r.range(9, 22)) {
    const e = Math.min(length, s + r.range(5, 14));
    if (!happened(s)) continue;
    draw.seam(wander(r, [lane + r.range(-0.1, 0.1), s], [lane + r.range(-0.1, 0.1), e], { drift: 0.14, jitter: 0.02 }), r.range(0.009, 0.019));
  }
  for (let s = r.range(8, 12); s < length; s += r.range(6, 13)) {
    if (!happened(s)) continue;
    const whole = r.chance(0.4), a = whole ? -ROAD : r.range(-4.6, 0.6), b = whole ? ROAD : a + r.range(2, 5);
    const main = wander(r, [a, s], [b, s + r.range(-1.2, 1.2)], { drift: 0.5, jitter: 0.045 });
    draw.seam(main, r.range(0.009, 0.02));
    for (let i = r.int(0, 3); i--;) { const at = main[r.int(2, main.length - 2)] || main[1]; draw.seam(wander(r, at, [at[0] + r.range(-1.4, 1.4), at[1] + r.pick([-1, 1]) * r.range(0.7, 2.8)], { drift: 0.3, step: 0.15 }), r.range(0.005, 0.013)); }
  }
  // Trenches cut for a cable or a pipe and refilled, each in the asphalt of its own year.
  for (let s = r.range(9, 13); s < length - 5; s += r.range(9, 19)) {
    if (!happened(s - 2)) continue;
    const kind = r();
    if (kind < 0.3) draw.patch({ t: r.pick([-1, 1]) * 2.7, s, w: 5.4, l: r.range(0.7, 1.1), turn: r.range(-0.03, 0.03), tone: r.range(-46, -14) });
    else if (kind < 0.8) draw.patch({ t: r.range(-2.6, 2.4), s, w: r.range(0.9, 2.1), l: r.range(0.9, 2.6), turn: r.range(-0.05, 0.05), tone: r.range(-52, -10) });
    else draw.patch({ t: r.range(-1.6, 1.6), s: s + 3, w: r.range(0.6, 0.8), l: r.range(4, 7.5), turn: r.range(-0.02, 0.02), tone: r.range(-44, -18) });
  }
  if (ages) {
    draw.seam([[-ROAD, AGES.laid], [ROAD, AGES.laid]], 0.012); // where this year's asphalt was cut against the old one
    // By 2015 the road is more patch than road, and every patch has cracked again.
    for (let s = 56; s < length - 3; s += r.range(1.8, 4.2)) draw.patch({ t: r.range(-4, 4), s, w: r.range(0.7, 2.4), l: r.range(0.6, 3), turn: r.range(-0.08, 0.08), tone: r.range(-46, 16) });
    for (let s = 58; s < length; s += r.range(2.5, 5)) draw.blot({ t: r.range(-4.4, 4.4), s, r: r.range(1, 2.6), stretch: r.range(0.8, 2), amount: r.range(200, 360), rng: r, channel: 3 });
  }
  // Every cover was dug out once, and the hole around it was filled again.
  for (const c of covers(id)) draw.patch({ t: c.a, s: c.b, w: 1.24, l: 1.24, turn: r.range(-0.2, 0.2), tone: r.range(-46, -24), round: r.chance(0.5) });
  // Oil under the engines, now and where other cars stood before.
  const cars = on(id, 'vehicle').map((c) => [c.t, c.s]);
  for (let s = r.range(8, 14); s < length - 4; s += r.range(6, 11)) cars.push([r.pick([-1, 1]) * r.range(4, 4.7), s]);
  for (const [t, s] of cars) {
    const front = s + r.range(-1.7, 1.7);
    draw.blot({ t: t + r.range(-0.3, 0.3), s: front, r: r.range(0.28, 0.6), stretch: r.range(1, 1.7), amount: r.range(-100, -48), rng: r });
    for (let i = r.int(3, 9); i--;) draw.blot({ t: t + r.range(-0.7, 0.7), s: front + r.range(-1.1, 1.1), r: r.range(0.04, 0.14), amount: r.range(-110, -50), rng: r });
  }
  for (let i = Math.round(length / 5); i--;) draw.blot({ t: r.range(-4, 3), s: r.range(5, length), r: r.range(0.5, 1.9), stretch: r.range(0.8, 2.8), amount: r.range(-40, 26), rng: r });
  // Drips in the middle of the lane, a skid or two.
  for (let i = Math.round(length / 3); i--;) draw.blot({ t: r.range(-0.35, 0.35), s: r.range(5, length), r: r.range(0.03, 0.16), stretch: r.range(1, 1.8), amount: r.range(-80, -30), rng: r });
  for (let i = 4; i--;) { const t = r.pick([-1, 1]) * r.range(0.7, 0.9), s = r.range(10, length - 8), l = r.range(2, 4.5); for (const k of [0, r.pick([-1, 1]) * 1.55]) for (let d = 0; d < l; d += 0.3) draw.blot({ t: t + k * Math.sign(t) * -1, s: s + d, r: 0.1, stretch: 2.6, amount: -26 * Math.min(1, d + 0.3), rng: r }); }
  // The surface breaks up where cars stand and turn.
  for (let s = r.range(4, 9); s < length; s += r.range(4.5, 10)) if (happened(s)) draw.blot({ t: r.pick([-1, 1, 1]) * r.range(0.6, 4.4), s, r: r.range(0.9, 2.5), stretch: r.range(1, 2.6), amount: r.range(170, 330), rng: r, channel: 3 });
  if (!ages) draw.blot({ t: 0, s: (CROSSING.from + CROSSING.to) / 2, r: 4.5, stretch: 0.5, amount: 80, rng: r, channel: 3 });
}

let map = null;
export function roadMap() {
  if (map) return map;
  const data = new Uint8Array(WIDTH * STRIP * ARM_IDS.length * 4);
  for (let k = 2; k < data.length; k += 4) data[k] = 128;
  ARM_IDS.forEach((id, i) => wearStreet(id, brush(data, i)));
  map = new DataTexture(data, WIDTH, STRIP * ARM_IDS.length, RGBAFormat, UnsignedByteType);
  map.name = 'road-map';
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 16;
  map.needsUpdate = true;
  return map;
}
