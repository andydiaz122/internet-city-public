// The glow around lamps and around the sun on chrome. three's bloom gives nearly the same picture in twelve passes, and a pass has
// its price however small it is. These are four: what is bright, the same four times smaller, that one blurred far out, and both together.
import { HalfFloatType, Node, NodeMaterial, NodeUpdateType, QuadMesh, RenderTarget, RendererUtils, Vector2 } from 'three/webgpu';
import { Fn, Loop, exp, float, luminance, passTexture, smoothstep, texture, textureSize, uv, vec2, vec3, vec4 } from 'three/tsl';

const FROM = 1.9, WHOLE = 3.1; // brightness: white paint in full sun reaches 1.3 and must not glow
const STEPS = [['bright', 4], ['small', 16], ['wide', 16], ['both', 4]]; // and how many times smaller than the picture they are drawn
const CLOSE = 0.077, NEAR = 0.074; // the shares of the light that land within a few pixels and within a dozen
const FAR = [[2.5, 0.072], [6.5, 0.07]]; // two wider rings: how far, in pixels of the small picture, and their shares
const READS = 8; // to each side in the wide blur; each takes in two by two pixels, so no lamp slips through
/** Where to read along a row and a column, and with what weight. A picture is made smaller with pieces that overlap: a lamp that moves
 *  on by one pixel must not jump by four. */
const OVERLAPPING = [[-2.75, 0.125], [-0.917, 0.375], [0.917, 0.375], [2.75, 0.125]], SOFT = [[-0.5, 0.5], [0.5, 0.5]];

const quad = new QuadMesh(), full = new Vector2();
let state;

class Glow extends Node {
  static get type() { return 'Glow'; }

  constructor(picture) {
    super('vec4');
    this.updateBeforeType = NodeUpdateType.FRAME;
    this.steps = STEPS.map(([name, smaller]) => {
      const target = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }), material = new NodeMaterial();
      target.texture.name = material.name = `glow ${name}`;
      return { target, material, smaller };
    });
    const [bright, small, wide] = this.steps.map(({ target }) => texture(target.texture));
    const draw = [
      around(texture(picture), OVERLAPPING, (c) => c.rgb.mul(smoothstep(FROM, WHOLE, luminance(c.rgb)))),
      around(bright, OVERLAPPING, (c) => c.rgb),
      spread(small),
      around(bright, SOFT, (c) => c.rgb).mul(CLOSE).add(rounded(wide)),
    ];
    this.steps.forEach(({ material }, i) => { material.fragmentNode = vec4(draw[i], 1); });
    this.result = passTexture(this, this.steps.at(-1).target.texture);
  }

  updateBefore({ renderer }) {
    renderer.getDrawingBufferSize(full);
    state = RendererUtils.resetRendererState(renderer, state);
    for (const { target, material, smaller } of this.steps) {
      target.setSize(Math.ceil(full.x / smaller), Math.ceil(full.y / smaller));
      quad.material = material;
      quad.name = material.name;
      renderer.setRenderTarget(target);
      quad.render(renderer);
    }
    RendererUtils.restoreRendererState(renderer, state);
  }

  setup() { return this.result; }

  dispose() {
    for (const { target, material } of this.steps) { target.dispose(); material.dispose(); }
  }
}

const around = (map, reads, use) => Fn(() => {
  const step = vec2(1).div(vec2(textureSize(map, 0))).toVar(), sum = vec3(0).toVar();
  for (const [x, a] of reads) for (const [y, b] of reads) sum.addAssign(use(map.sample(uv().add(step.mul(vec2(x, y)))).toVar()).mul(a * b));
  return sum;
})();

/** A small picture drawn larger without showing its pixels: a cubic B-spline in four reads. */
const rounded = (map) => Fn(() => {
  const size = vec2(textureSize(map, 0)).toVar(), at = uv().mul(size).sub(0.5).toVar(), f = at.fract().toVar(), rest = f.oneMinus().toVar();
  const w0 = rest.pow(3).div(6).toVar(), w1 = f.pow(3).mul(3).sub(f.pow(2).mul(6)).add(4).div(6).toVar(), w3 = f.pow(3).div(6).toVar();
  const left = w0.add(w1).toVar(), right = left.oneMinus().toVar(), corner = at.floor().add(0.5).toVar();
  const a = corner.add(w1.div(left)).sub(1).div(size).toVar(), b = corner.add(w3.div(right)).add(1).div(size).toVar();
  const row = (y) => map.sample(vec2(a.x, y)).rgb.mul(left.x).add(map.sample(vec2(b.x, y)).rgb.mul(right.x));
  return row(a.y).mul(left.y).add(row(b.y).mul(right.y));
})();

/** The two wide rings, and the small picture itself, softened. */
const spread = (map) => Fn(() => {
  const step = vec2(1).div(vec2(textureSize(map, 0))).toVar(), sum = vec3(0).toVar();
  const rings = FAR.map(([reach, share]) => {
    let whole = 0;
    for (let i = -READS; i < READS; i++) whole += Math.exp(-((2 * i + 0.5) ** 2) / (2 * reach * reach));
    return { fall: -1 / (2 * reach * reach), share: share / (whole * whole) };
  });
  Loop({ start: -READS, end: READS, type: 'int', name: 'x', condition: '<' }, { start: -READS, end: READS, type: 'int', name: 'y', condition: '<' }, ({ x, y }) => {
    const away = vec2(float(x), float(y)).mul(2).add(0.5).toVar(), square = away.dot(away).toVar();
    const share = rings.map((r) => exp(square.mul(r.fall)).mul(r.share)).reduce((a, b) => a.add(b));
    sum.addAssign(map.sample(uv().add(away.mul(step))).rgb.mul(share));
  });
  return sum.add(around(map, SOFT, (c) => c.rgb).mul(NEAR));
})();

/** @param {import('three').Texture} picture the lit scene, before the grade */
export const createGlow = (picture) => new Glow(picture);
