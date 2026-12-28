// The painted sky, read back so that the light of the streets can be worked out from the same picture.
import { CubeCamera, CubeRenderTarget, DataUtils, HalfFloatType } from 'three/webgpu';

/** Direction of a texel as the cube camera of three lays it out; u to the right, v downwards, both -1..1. Straight down is left out. */
const FACES = [[0, (u, v) => [-1, -v, -u]], [1, (u, v) => [1, -v, u]], [2, (u, v) => [-u, 1, v]], [4, (u, v) => [-u, -v, 1]], [5, (u, v) => [u, -v, -1]]];

/** @returns {Promise<{onRoof:number, look:(x:number,y:number,z:number)=>number[]}>} brightness on a flat roof (1 = a uniform sky of 1), light from any direction */
export async function readSky(renderer, studio, n = 32) {
  const target = new CubeRenderTarget(n, { type: HalfFloatType });
  new CubeCamera(1, 2000, target).update(renderer, studio);
  const texels = [];
  let sum = 0, weight = 0;
  for (const [face, toward] of FACES) {
    const data = await renderer.readRenderTargetPixelsAsync(target, 0, 0, n, n, 0, face), row = data.length / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1, v = ((j + 0.5) / n) * 2 - 1, long = Math.sqrt(1 + u * u + v * v);
      const [x, y, z] = toward(u, v).map((c) => c / long);
      if (y <= 0) continue;
      const k = j * row + i * 4, size = 1 / long ** 3;
      const [r, g, b] = [0, 1, 2].map((c) => DataUtils.fromHalfFloat(data[k + c]));
      texels.push({ x, y, z, size, r, g, b });
      sum += y * size * (0.2126 * r + 0.7152 * g + 0.0722 * b);
      weight += y * size;
    }
  }
  target.dispose();
  const look = (x, y, z) => {
    const near = 0.97 * Math.hypot(x, y, z); // 14 degrees around the direction asked for, however long it is
    let r = 0, g = 0, b = 0, w = 0;
    for (const t of texels) {
      if (t.x * x + t.y * y + t.z * z < near) continue;
      r += t.r * t.size; g += t.g * t.size; b += t.b * t.size; w += t.size;
    }
    return w ? [r / w, g / w, b / w] : [0, 0, 0];
  };
  return { onRoof: sum / weight, look };
}
