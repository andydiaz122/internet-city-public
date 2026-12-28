// One frame: normals + motion -> ambient occlusion -> lit scene -> temporal upscale -> glow -> eye -> grade -> page holes.
import { RGFormat, RenderPipeline, UnsignedByteType, Vector2 } from 'three/webgpu';
import {
  Fn, context, mrt, normalView, packNormalToRGB, pass, perspectiveDepthToViewZ, screenUV, uniform, vec2, vec4, velocity,
} from 'three/tsl';
import { openEye } from './eye.js';
import { createGlow } from './glow.js';
import { grade } from './grade.js';
import { createOcclusion } from './occlusion.js';
import { crisp, upscale } from './upscale.js';

export function createPipeline({ renderer, scene, camera, cutouts, press, scale = 1 }) {
  const before = pass(scene, camera, { samples: 0 });
  before.transparent = false; // glass must not write normals or depth over what is behind it
  before.contextNode = context({ invariant: true }); // both passes must find a surface at the very same depth
  before.setMRT(mrt({ output: packNormalToRGB(normalView), velocity }));
  before.getTexture('velocity').format = RGFormat; // two directions; three keeps room for four
  before.getTexture('output').type = UnsignedByteType; // normals, for the corners alone
  const depth = before.getTextureNode('depth');
  const { occlusion, open, lean } = createOcclusion(depth, before.getTextureNode(), camera);

  // By now it is known what stands in front, and only that is shaded, once, however many leaves lie behind it. The depth is
  // handed over as a copy, because glass may write into it and the page holes are cut with the original.
  const lit = pass(scene, camera, { samples: 0, autoClearDepth: false }), size = new Vector2(), shade = lit.updateBefore;
  lit.updateBefore = (frame) => {
    frame.updateBeforeNode(before); // does nothing if it has drawn this frame already
    renderer.getDrawingBufferSize(size);
    lit.setSize(size.x, size.y);
    renderer.copyTextureToTexture(before.renderTarget.depthTexture, lit.renderTarget.depthTexture);
    return shade.call(lit, frame);
  };
  const { bounce } = scene.userData;
  if (bounce) Object.assign(bounce, { corners: open, lean });
  lit.contextNode = context({
    invariant: true,
    getAO: (own, { material }) => (material.transparent ? own : own ? own.mul(open(material)) : open(material)),
    ...(bounce && { getGI: () => bounce.glow }),
  });

  const smooth = upscale(lit.getTextureNode(), depth, before.getTextureNode('velocity'), camera);
  const drawn = smooth.getTextureNode().value, glow = createGlow(drawn), exposure = uniform(1), eye = openEye(drawn, camera);

  const pipeline = new RenderPipeline(renderer);
  pipeline.outputColorTransform = false; // grade() already returns display colour
  pipeline.outputNode = Fn(() => {
    const picture = grade(vec4(crisp(smooth.getTextureNode(), 0.5).add(glow.result.rgb).mul(exposure).mul(eye.getValue()), 1)).toVar();
    const near = uniform(camera.near), far = uniform(camera.far), pixel = vec2(1).div(vec2(depth.size())).toVar();
    const distance = (x, y) => perspectiveDepthToViewZ(depth.sample(screenUV.add(pixel.mul(vec2(x, y)))).r, near, far).negate();
    const seen = vec4(picture.rgb, 1).toVar();
    for (const cutout of cutouts) seen.assign(cutout.show(seen, picture.rgb, distance));
    return seen;
  })();

  function setScale(value) {
    before.setResolutionScale(value);
    lit.setResolutionScale(value);
  }
  setScale(scale);

  /** Compiles the shaders of everything in the scene, several at a time. Without it the first frame does that one by one.
   *  Call it once the scene is complete and its light is baked, before the first frame. */
  async function prepare() {
    press?.settle();
    const seen = [], drawers = [before, occlusion];
    scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; seen.push(o); } }); // what is behind the camera as well
    // These two draw as soon as a material asks for the occlusion. Here nothing is drawn yet, and they would compile everything a second time.
    for (const node of drawers) node.updateBefore = () => {};
    try {
      await before.compileAsync(renderer);
      await lit.compileAsync(renderer);
    } finally {
      for (const node of drawers) delete node.updateBefore;
      for (const o of seen) o.frustumCulled = true;
    }
  }

  return { render: () => pipeline.render(), prepare, setScale, exposure, eye, occlusion, glow, passes: { before, lit } };
}
