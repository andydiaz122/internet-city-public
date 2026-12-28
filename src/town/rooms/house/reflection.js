// The visitor in the glass on the wall. The room that stands in it is a photograph (../sets/light.js); only the figure is drawn, into a small picture of its own
// that lies over the photograph, and only while somebody is near enough to see themselves.
//   const reflection = createReflection({ renderer, scene, glass: home.mirror, photo: light.photo });
//   await reflection.prepare(hero.group);          once, before anybody comes near: the chip learns to draw them there
//   reflection.update(eyes, hero.group);            every picture, after the figure has moved
import { HalfFloatType, PerspectiveCamera, RenderTarget, Scene, Vector3 } from 'three/webgpu';
import { context } from 'three/tsl';

const SIZE = [272, 704]; // pixels, for a glass of 0.62 by 1.62 m that nobody looks into from nearer than half a metre
const NEAR = 2.6, BESIDE = 1.1; // metres before the glass, and beside its middle for every metre before it, from which one sees oneself
const DEEP = 6; // metres that the picture reaches into the room

export function createReflection({ renderer, scene, glass: { matrix, w, h }, photo }) {
  const at = new Vector3().setFromMatrixPosition(matrix), face = new Vector3(0, 0, 1).transformDirection(matrix), right = new Vector3(-face.z, 0, face.x), off = new Vector3(), view = new Vector3();
  const target = new RenderTarget(...SIZE, { type: HalfFloatType, samples: 4 }), stage = new Scene(), camera = new PerspectiveCamera();
  // People take their light from the city's bounce light, which the room has written itself into. What the big picture knows about dark corners is not true in this one.
  const { bounce } = scene.userData, light = bounce && Object.assign(Object.create(bounce), { corners: null, lean: null }), glow = light && new bounce.glow.constructor(light);
  const lit = context(glow ? { getGI: () => glow } : {});
  photo.figure.value = target.texture;
  photo.high.value.set(w, h);
  let drawn = 0;

  /** The eye behind the glass, and the part of its picture that the glass lets through. */
  function aim(eye) {
    off.subVectors(eye, at);
    const far = off.dot(face), x = -off.dot(right), y = -off.y, a = Math.abs(x) + w / 2, b = Math.abs(y) + h / 2;
    camera.position.copy(eye).addScaledVector(face, -2 * far);
    camera.fov = (Math.atan2(b, far) * 360) / Math.PI; camera.aspect = a / b; camera.near = far + 0.012; camera.far = far + DEEP;
    camera.setViewOffset(2 * a, 2 * b, a + x - w / 2, b - y - h / 2, w, h);
    camera.lookAt(view.copy(camera.position).add(face));
    camera.updateMatrixWorld();
  }
  /** Does something with the figure alone on the stage, and leaves everything as it was. */
  function alone(figure, work) {
    const before = { target: renderer.getRenderTarget(), mrt: renderer.getMRT(), context: renderer.contextNode, clear: renderer.getClearAlpha(), auto: renderer.autoClear }, { visible } = figure;
    stage.environment = scene.environment;
    stage.environmentIntensity = scene.environmentIntensity;
    stage.children[0] = figure; // it stays where it hangs: the stage only shows it
    figure.visible = true;
    renderer.setMRT(null); renderer.contextNode = lit; renderer.setClearAlpha(0); renderer.autoClear = true; renderer.setRenderTarget(target);
    try { return work(); } finally {
      stage.children.length = 0;
      figure.visible = visible;
      renderer.setRenderTarget(before.target); renderer.setMRT(before.mrt); renderer.contextNode = before.context; renderer.setClearAlpha(before.clear); renderer.autoClear = before.auto;
    }
  }

  return {
    target,
    get drawn() { return drawn; },
    prepare(figure) { aim(view.copy(at).addScaledVector(face, 1.2).clone()); return alone(figure, () => renderer.compileAsync(stage, camera)); },
    /** @param {Vector3} eye where the visitor looks from  @param {object} figure  @param {boolean} [there] is the visitor in this room? */
    update(eye, figure, there = true) {
      off.subVectors(eye, at);
      const far = off.dot(face), near = there && far > 0.12 && far < NEAR && Math.abs(off.dot(right)) < w / 2 + far * BESIDE;
      photo.shows.value = near ? 1 : 0;
      if (!near) return;
      aim(eye);
      alone(figure, () => renderer.render(stage, camera));
      drawn++;
    },
    close() { target.dispose(); },
  };
}
