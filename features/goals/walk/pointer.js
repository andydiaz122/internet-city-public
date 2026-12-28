// Painted on the ground before whoever comes in: where the desk is. It hangs to the left, outside the first view of the yard.
import { CanvasTexture, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu';
import { fitText } from '../../../src/materials/signs.js';
import { FLOOR } from '../../../src/world/quarters/kit.js';

const WIDE = 1024, HIGH = 256, INK = '#e2ae2c', AT = { x: 3.5, z: 126.3, width: 4.6 }; // the yellow of the line it stands beside
const ARROW = [[0.02, 0.5], [0.13, 0.2], [0.13, 0.41], [0.27, 0.41], [0.27, 0.59], [0.13, 0.59], [0.13, 0.8]]; // to the left, as parts of the canvas

/** @returns a flat group for `still`: it never moves */
export function buildPointer(words) {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH }), g = canvas.getContext('2d'), group = new Group();
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.beginPath();
  ARROW.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * WIDE, y * HIGH));
  g.fill();
  fitText(g, words, '700 {}px "DIN Condensed", "Arial Narrow", sans-serif', WIDE * 0.68, HIGH * 0.95);
  g.fillText(words, WIDE * 0.65, HIGH * 0.55);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 16;
  const mesh = new Mesh(new PlaneGeometry(AT.width, AT.width * HIGH / WIDE), new MeshStandardNodeMaterial({ map, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.position.set(AT.x, FLOOR + 0.02, AT.z);
  mesh.rotation.set(-Math.PI / 2, 0, Math.PI);
  mesh.receiveShadow = true;
  group.name = 'the way to the goal desk';
  group.add(mesh);
  return group;
}
