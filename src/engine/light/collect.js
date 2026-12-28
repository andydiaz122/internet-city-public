// Walks the scene and pours every still, opaque mesh into the voxels, each with the average colour of its material.
import { Matrix4, SRGBColorSpace } from 'three/webgpu';
import surfaces from 'virtual:surfaces';

const GREY = [0.3, 0.3, 0.3];

/** Skipped: anything with userData.bake === false (and what hangs under it), people and other skinned meshes, see-through materials. */
export function collect(scene, voxels) {
  scene.updateMatrixWorld(true);
  const known = new Map();
  const place = new Matrix4();
  const visit = (o) => {
    if (!o.visible || o.userData.bake === false) return;
    if (o.isMesh && !o.isSkinnedMesh && o.geometry.attributes.position) {
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      const m = materials[0];
      if (!known.has(m)) known.set(m, describe(m));
      const look = known.get(m);
      if (look) {
        const P = flat(o.geometry.attributes.position), I = o.geometry.index ? o.geometry.index.array : null;
        const colour = o.geometry.attributes.color, tints = colour && colour.array instanceof Uint8Array && colour.itemSize === 4 ? colour.array : null;
        const copies = o.isInstancedMesh ? o.count : 1;
        const world = o.matrixWorld.elements.every((v, i) => v === (i % 5 ? 0 : 1)) ? null : o.matrixWorld;
        for (let i = 0; i < copies; i++) {
          let matrix = world && world.elements;
          if (o.isInstancedMesh) { o.getMatrixAt(i, place); matrix = place.premultiply(o.matrixWorld).elements; }
          voxels.add(P, I, matrix, look.colour, tints, look.leafy);
        }
      }
    }
    for (const child of o.children) visit(child);
  };
  visit(scene);
  return known;
}

/** Average colour (linear) and how leafy a material is, or null when light passes through it. */
function describe(material) {
  const leafy = material.alphaTest > 0 || material.maskNode || material.alphaTestNode ? 0.6 : 0;
  if (material.transparent && !leafy) return null;
  if (material.userData.bounce) return { colour: material.userData.bounce, leafy };
  const map = material.map || pictureIn(material.colorNode);
  if (map && map.image) return { colour: average(map), leafy };
  if (surfaces[material.name]?.colour) return { colour: surfaces[material.name].colour, leafy };
  if (!material.colorNode && material.color) return { colour: material.color.toArray(), leafy };
  return { colour: GREY, leafy };
}

/** The first colour picture used in a node graph. */
function pictureIn(node) {
  const seen = new Set(), queue = node ? [node] : [];
  while (queue.length && seen.size < 3000) {
    const n = queue.shift();
    if (seen.has(n)) continue;
    seen.add(n);
    if (n.isTextureNode && n.value && n.value.colorSpace === SRGBColorSpace) return n.value;
    for (const child of n.getChildren()) queue.push(child);
  }
  return null;
}

const averages = new WeakMap();
function average(map) {
  if (averages.has(map)) return averages.get(map);
  const size = 16, context = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(map.image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  const sum = [0, 0, 0];
  let weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    for (let c = 0; c < 3; c++) sum[c] += (data[i + c] / 255) ** 2.2 * a;
    weight += a;
  }
  const colour = sum.map((s) => s / Math.max(weight, 1e-3));
  averages.set(map, colour);
  return colour;
}

function flat(attribute) {
  if (!attribute.isInterleavedBufferAttribute && attribute.itemSize === 3) return attribute.array;
  const out = new Float32Array(attribute.count * 3);
  for (let i = 0; i < attribute.count; i++) { out[i * 3] = attribute.getX(i); out[i * 3 + 1] = attribute.getY(i); out[i * 3 + 2] = attribute.getZ(i); }
  return out;
}
