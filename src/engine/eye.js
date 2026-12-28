// The eye: it opens a little in the shade and closes a little in the sun, slowly, as anybody's does. One number for the whole
// picture, kept in a texture of a single pixel, so nothing ever waits for the graphics chip.
import { HalfFloatType, Node, NodeMaterial, NodeUpdateType, QuadMesh, RenderTarget, RendererUtils, Vector3 } from 'three/webgpu';
import { Fn, Loop, exp, float, log, luminance, mix, passTexture, texture, uniform, vec2, vec4 } from 'three/tsl';

const USUAL = 0.1; // brightness of a street half in the sun, before the grade: there the eye stays as it is
const GIVES = 0.4; // how much of a difference it makes up for
const NARROWEST = 0.97, WIDEST = 1.38;
const OPENS = 1.3, CLOSES = 0.6; // seconds
const COLUMNS = 24, ROWS = 14, TOP = 0.22; // it looks at the street: the upper fifth of the picture does not count
const JUMP = 3, TURN = 0.6; // metres, cosine: a camera that is suddenly elsewhere starts with a rested eye

const quad = new QuadMesh(), place = new Vector3(), way = new Vector3();
let state;

class Eye extends Node {
  static get type() { return 'Eye'; }

  constructor(picture, camera) {
    super('vec4');
    this.updateBeforeType = NodeUpdateType.FRAME;
    this.camera = camera;
    [this.now, this.past] = ['now', 'past'].map((name) => {
      const target = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
      target.texture.name = `eye ${name}`;
      return target;
    });
    this.opens = uniform(1);
    this.closes = uniform(1);
    this.place = new Vector3(Infinity);
    this.way = new Vector3();
    this.fresh = 0;
    this.wide = passTexture(this, this.now.texture);
    this.material = new NodeMaterial();
    this.material.name = 'eye';
    this.material.fragmentNode = this.measure(texture(picture));
  }

  measure(picture) {
    return Fn(() => {
      const sum = float(0).toVar();
      Loop({ start: 0, end: COLUMNS, type: 'int', name: 'x' }, { start: 0, end: ROWS, type: 'int', name: 'y' }, ({ x, y }) => {
        const at = vec2(float(x).add(0.5).div(COLUMNS), float(y).add(0.5).div(ROWS).mul(0.97 - TOP).add(TOP));
        sum.addAssign(log(luminance(picture.sample(at).level(0).rgb).clamp(0.01, 1.2)));
      });
      const bright = exp(sum.div(COLUMNS * ROWS)), wanted = float(USUAL).div(bright).pow(GIVES).clamp(NARROWEST, WIDEST).toVar();
      const past = texture(this.past.texture).sample(vec2(0.5)).level(0).r.toVar();
      return vec4(mix(past, wanted, wanted.greaterThan(past).select(this.opens, this.closes)), bright, 0, 1);
    })();
  }

  updateBefore({ renderer, deltaTime }) {
    place.setFromMatrixPosition(this.camera.matrixWorld);
    this.camera.getWorldDirection(way);
    if (!(place.distanceTo(this.place) < JUMP && way.dot(this.way) > TURN)) this.fresh = 4; // so many frames until the picture stands
    this.place.copy(place);
    this.way.copy(way);
    const rested = this.fresh > 0;
    if (rested) this.fresh--;
    this.opens.value = rested ? 1 : 1 - Math.exp(-deltaTime / OPENS);
    this.closes.value = rested ? 1 : 1 - Math.exp(-deltaTime / CLOSES);

    state = RendererUtils.resetRendererState(renderer, state);
    if (this.started) renderer.copyTextureToTexture(this.now.texture, this.past.texture);
    this.started = true;
    quad.material = this.material;
    quad.name = 'eye';
    renderer.setRenderTarget(this.now);
    quad.render(renderer);
    RendererUtils.restoreRendererState(renderer, state);
  }

  setup() { return this.wide; }

  /** How far it is open, 1 = as usual. */
  getValue() { return this.wide.sample(vec2(0.5)).r; }

  dispose() {
    this.now.dispose();
    this.past.dispose();
    this.material.dispose();
  }
}

/** @param {import('three').Texture} picture the lit scene, before the grade */
export const openEye = (picture, camera) => new Eye(picture, camera);
