// An advertising column as many cities have them: a stone foot, a drum full of old paste, a band with the city's own words, a small roof.
import { CanvasTexture, LinearMipmapLinearFilter, Mesh, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import { Mesher, turned } from '../../src/geometry/shapes.js';
import { linear } from '../../src/geometry/colour.js';
import { random } from '../../src/geometry/random.js';
import { BOTTLE, CREAM, weathered } from '../../src/world/furniture/lettering.js';
import { COLUMN } from './places.js';

const R = COLUMN.radius, GREEN = linear('#22302b'), BRASS = [1.25, 0.86, 0.42], PASTE = linear('#b7aa8c'), STONE = linear('#a7a198');
const BAND = { low: 2.72, high: 2.94, radius: R + 0.045 }, WORDS = 'Chosen on your own computer';
const ring = (r, y, thick) => turned(Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [r + Math.cos(a) * thick, y + Math.sin(a) * thick]; }), 56);
const PARTS = [
  ['granite', turned([[0.78, 0], [0.78, 0.11], [0.765, 0.125], [0.715, 0.14], [0.715, 0.3], [0.7, 0.32]], 40), { tint: STONE, grime: 0.35 }],
  ['metal_painted', turned([[0.7, 0.32], [0.705, 0.36], [0.69, 0.4], [0.655, 0.43], [0.645, 0.49], [R + 0.004, 0.515]], 56), { tint: GREEN, grime: 0.3 }],
  ['stucco', turned([[R - 0.004, 0.5], [R - 0.004, 2.73]], 56), { tint: PASTE, grime: 0.42 }],
  ['brass', ring(R + 0.012, 0.532, 0.013), { tint: BRASS, grime: 0.3 }],
  ['metal_painted', turned([[R, 2.675], [R + 0.03, 2.69], [R + 0.04, 2.71], [BAND.radius - 0.003, BAND.low], [BAND.radius - 0.003, BAND.high], [R + 0.075, 2.96], [R + 0.15, 2.995], [R + 0.19, 3.01], [R + 0.19, 3.05], [R + 0.165, 3.065]], 56), { tint: GREEN, grime: 0.18 }],
  ['brass', ring(R + 0.032, 2.678, 0.012), { tint: BRASS, grime: 0.25 }],
  ['copper_patina', turned([[R + 0.17, 3.06], [R + 0.1, 3.095], [R - 0.02, 3.18], [R - 0.2, 3.265], [0.2, 3.325], [0.09, 3.355], [0.07, 3.38]], 56), { grime: 0.2 }],
  ['brass', turned([[0.07, 3.37], [0.045, 3.39], [0.03, 3.41], [0.055, 3.44], [0.066, 3.475], [0.055, 3.51], [0.02, 3.54], [0, 3.56]], 20), { tint: BRASS, grime: 0.2 }],
];
/** Puts the part of a column that never changes into a batch, seen from the frame of that column. */
export function buildColumn(batch) {
  for (const [material, geometry, look] of PARTS) batch.add(material, geometry, look);
  for (let i = 0; i < 12; i++) batch.add('metal_painted', turned([[0.017, 0], [0.017, 0.012], [0, 0.016]], 8), { x: Math.sin((i * Math.PI) / 6) * (R + 0.18), y: 3.03, z: Math.cos((i * Math.PI) / 6) * (R + 0.18), rx: Math.PI / 2, ry: (i * Math.PI) / 6, tint: BRASS });
}

/** A piece of a cylinder that looks outwards, u from left to right for somebody who stands before it. */
export function shell({ radius, width, low, high, turn = 0, steps = 28, u = [0, 1] }) {
  const m = new Mesher(), half = width / 2 / radius;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps, a = turn - half + 2 * half * k, n = [Math.sin(a), 0, Math.cos(a)];
    for (const [y, v] of [[low, 0], [high, 1]]) m.vertex([n[0] * radius, y, n[2] * radius], n, [u[0] + (u[1] - u[0]) * k, v]);
    if (i) { const at = 2 * i; m.index.push(at - 2, at, at + 1, at - 2, at + 1, at - 1); }
  }
  return m.build();
}

/** The band below the roof says in the city's own lettering what is true of every poster here. One drawing serves all columns. */
export function createBand(matrices) {
  const round = 2 * Math.PI * BAND.radius, canvas = Object.assign(document.createElement('canvas'), { width: 2048, height: 104 }), g = canvas.getContext('2d'), w = 2048, h = 104;
  g.fillStyle = BOTTLE; g.fillRect(0, 0, w, h);
  g.fillStyle = CREAM; g.font = '600 50px "Gill Sans", "Gill Sans MT", Optima, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const k of [0, 1, 2]) { g.fillText(WORDS, ((k + 0.5) * w) / 3, h / 2 + 3, w / 3 - 50); g.fillRect((k * w) / 3 - 4, h / 2 - 4, 8, 8); }
  weathered(g, w, h, random('band'), { strength: 0.6 });
  const map = Object.assign(new CanvasTexture(canvas), { colorSpace: SRGBColorSpace, anisotropy: 16, minFilter: LinearMipmapLinearFilter });
  const material = Object.assign(new MeshStandardNodeMaterial({ roughness: 0.45, map }), { name: 'column band' }), geometry = shell({ radius: BAND.radius, width: round, low: BAND.low + 0.012, high: BAND.high - 0.006, steps: 64 });
  return matrices.map((matrix) => { const mesh = Object.assign(new Mesh(geometry, material), { name: 'column band', receiveShadow: true, matrixAutoUpdate: false }); mesh.matrix.copy(matrix); return mesh; });
}
