// One small tiling noise image shared by every shader. r: broad clouds, g: medium clouds, b: cells, a: grain.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import { random } from '../geometry/random.js';

export function createNoise(size = 256) {
  const r = random('city-noise');
  const lattice = (cells) => { const v = Float32Array.from({ length: cells * cells }, () => r()); return (x, y) => v[(((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells)]; };
  const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const layer = (cells) => {
    const at = lattice(cells);
    return (u, v) => {
      const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), a = smooth(x - i), b = smooth(y - j);
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const fractal = (first, octaves) => {
    const layers = Array.from({ length: octaves }, (_, o) => layer(first * 2 ** o));
    return (u, v) => { let sum = 0, weight = 0; layers.forEach((l, o) => { const w = 0.55 ** o; sum += l(u, v) * w; weight += w; }); return sum / weight; };
  };
  const broad = fractal(4, 5), medium = fractal(9, 5);
  const cells = 14, points = Array.from({ length: cells * cells }, () => [r(), r()]);
  const cell = (u, v) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y);
    let best = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const p = points[(((j + b) % cells + cells) % cells) * cells + (((i + a) % cells + cells) % cells)];
      best = Math.min(best, Math.hypot(i + a + p[0] - x, j + b + p[1] - y));
    }
    return Math.min(1, best);
  };
  const data = new Uint8Array(size * size * 4);
  const stretch = (x) => Math.max(0, Math.min(255, Math.round((x - 0.5) * 1.9 * 255 + 127.5)));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, k = (y * size + x) * 4;
    data[k] = stretch(broad(u, v)); data[k + 1] = stretch(medium(u, v)); data[k + 2] = Math.round(cell(u, v) * 255); data[k + 3] = Math.floor(r() * 256);
  }
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
