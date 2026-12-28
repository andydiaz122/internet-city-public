// Paints a repeating texture once on the graphics chip, so a surface can be as intricate as it likes and still cost
// one lookup, with proper mipmaps for the far end of the street.
import { LinearFilter, LinearMipmapLinearFilter, NoBlending, NoColorSpace, NodeMaterial, QuadMesh, RenderTarget, RepeatWrapping, UnsignedByteType } from 'three/webgpu';

export function sheet(size, name, height = size) {
  const target = new RenderTarget(size, height, { type: UnsignedByteType, colorSpace: NoColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 16 });
  target.texture.name = name;
  return target;
}

/** @param node vec4 made from uv() in 0..1 */
export function paint(renderer, target, node) {
  const material = new NodeMaterial();
  material.fragmentNode = node;
  material.blending = NoBlending;
  material.depthTest = material.depthWrite = false;
  const quad = new QuadMesh(material), before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(before);
  material.dispose();
}
