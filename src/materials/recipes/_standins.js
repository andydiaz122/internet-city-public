// Plain versions of the special shaders, so scenes work before the real ones exist. A recipe file with the
// same name later in the alphabet replaces these.
import { MeshStandardNodeMaterial } from 'three/webgpu';
export default {
  window_glass: () => new MeshStandardNodeMaterial({ color: 0x1b2226, roughness: 0.08, metalness: 0.2 }),
};
