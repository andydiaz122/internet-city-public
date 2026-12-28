// Shaders for everything underfoot. The work is done next to the ground itself, in src/world/ground/shaders.
import { leafMaterial, leafShadowMaterial, litterMaterial } from '../../world/ground/shaders/leaf.js';
import { inlayMaterial, lidMaterial } from '../../world/ground/shaders/metal.js';
import { roadMaterial } from '../../world/ground/shaders/road.js';
import { arcMaterial, earthMaterial, settMaterial, slabMaterial } from '../../world/ground/shaders/stones.js';

/** With the average colour of the finished surface before its tint: the light bake cannot see what a shader paints. */
const reflecting = (make, colour) => (kit) => { const m = make(kit); m.userData.bounce = colour; return m; };

export default {
  ground_road: reflecting(roadMaterial, [0.158, 0.17, 0.186]),
  ground_slab: reflecting(slabMaterial, [0.96, 0.96, 0.96]),
  ground_setts: reflecting(settMaterial, [0.18, 0.19, 0.2]),
  ground_arcs: reflecting(arcMaterial, [0.18, 0.19, 0.2]),
  ground_earth: reflecting(earthMaterial, [0.94, 0.94, 0.9]),
  ground_leaf: leafMaterial,
  ground_leaf_shadow: leafShadowMaterial,
  ground_litter: litterMaterial,
  ground_lid: lidMaterial,
  ground_inlay: inlayMaterial,
};
