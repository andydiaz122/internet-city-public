// The gates of one goal: thin frames across the way, one for each step, with the words painted on the ground behind them, where the camera
// above the start can read them and nobody stands in front. A step that nobody has counted has its shutter down.
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import { Batch } from '../../../src/geometry/batch.js';
import { linear } from '../../../src/geometry/colour.js';
import { box } from '../../../src/geometry/shapes.js';
import { fitText } from '../../../src/materials/signs.js';
import { FLOOR } from '../../../src/world/quarters/kit.js';

const FONT = '"DIN Condensed", "Arial Narrow", sans-serif', STEEL = linear('#2c3438'), SHUTTER = linear('#a9aca8'), CHALK = 'rgba(245,242,232,.94)', INK = '#16181a';
const WAY = { x: 9.5, half: 4.95 }, STRIP = { x: 18.3, half: 3.2 }, HIGH = 2.9, THICK = 0.12, SHEET = 2048, ROW = 256;

/** @param {{z:number, words:string[], aside:{words:string, z:number}|null, closed:boolean}[]} gates  words: what is painted, the largest first */
export function buildGates(materials, gates) {
  const group = new Group(), batch = new Batch(), post = box(THICK, HIGH, THICK, { base: true, bevel: 0.01 });
  const canvas = Object.assign(document.createElement('canvas'), { width: SHEET, height: SHEET }), g = canvas.getContext('2d'), painted = [];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  /** Words on a flat piece of the world. flat: on the ground, to be read from the start of the way. */
  function paint({ column, row, lines, colour, width, height, x, y, z, flat }) {
    const px = SHEET / 2, left = column * px, top = row * ROW, tall = Math.min(ROW, px * height / width);
    g.fillStyle = colour;
    lines.forEach(([text, size, at]) => { fitText(g, text, `700 {}px ${FONT}`, px * 0.97, tall * size); g.fillText(text, left + px / 2, top + tall * at); });
    const u0 = left / SHEET, u1 = (left + px) / SHEET, v0 = 1 - (top + tall) / SHEET, v1 = 1 - top / SHEET, a = width / 2, b = height / 2;
    painted.push({ at: flat ? [[x + a, y, z - b], [x - a, y, z - b], [x - a, y, z + b], [x + a, y, z + b]] : [[x + a, y - b, z], [x - a, y - b, z], [x - a, y + b, z], [x + a, y + b, z]], uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], normal: flat ? [0, 1, 0] : [0, 0, -1] });
  }
  gates.forEach(({ z, words, aside, closed }, row) => {
    for (const x of [WAY.x - WAY.half, WAY.x + WAY.half]) batch.add('metal_painted', post, { x, y: FLOOR, z, tint: STEEL, grime: 0.15 });
    batch.add('metal_painted', box(WAY.half * 2 + THICK, THICK, THICK, { bevel: 0.01 }), { x: WAY.x, y: FLOOR + HIGH, z, tint: STEEL, grime: 0.15 });
    if (closed) {
      const slat = box(WAY.half * 2 - THICK, 0.17, 0.05, { bevel: 0.02 });
      for (let y = 0.1; y < HIGH - 0.1; y += 0.18) batch.add('metal_painted', slat, { x: WAY.x, y: FLOOR + y, z, tint: SHUTTER, grime: 0.12 });
      paint({ column: 0, row, colour: INK, lines: [[words[0], 0.6, 0.32], [words[1], 0.42, 0.8]], width: 8.6, height: 1.3, x: WAY.x, y: FLOOR + 2.02, z: z - 0.06, flat: false });
    } else paint({ column: 0, row, colour: CHALK, lines: [[words[0], 0.56, 0.3], [words[1], 0.42, 0.78]], width: 8.4, height: 2.1, x: WAY.x, y: FLOOR + 0.034, z: z + 1.45, flat: true });
    if (aside) paint({ column: 1, row, colour: INK, lines: [[aside.words, 0.94, 0.52]], width: STRIP.half * 2, height: 0.78, x: STRIP.x, y: FLOOR + 0.02, z: aside.z, flat: true });
  });
  const geometry = new BufferGeometry(), all = (key, size, of) => geometry.setAttribute(key, new BufferAttribute(new Float32Array(painted.flatMap(of)), size));
  all('position', 3, (p) => p.at.flat()); all('uv', 2, (p) => p.uv.flat()); all('normal', 3, (p) => [p.normal, p.normal, p.normal, p.normal].flat());
  geometry.setIndex(painted.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 16;
  const paper = new MeshStandardNodeMaterial({ map, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), words = new Mesh(geometry, paper), frames = batch.build(materials, { name: 'gates' });
  words.receiveShadow = true;
  group.add(frames, words);
  return { group, dispose() { frames.traverse((o) => o.geometry?.dispose()); geometry.dispose(); map.dispose(); paper.dispose(); } };
}
