// Darkness in corners, under things and around feet: how much of the light around a point the things near it keep away, and
// from which side. It is measured on the depth of the picture, at half size, as in "Practical Realtime Strategies for Accurate
// Indirect Occlusion" (Jimenez and others, 2016). three's own node does the same, but its nearest sample lies a hand away and
// misses the line under a shoe.
import { DoubleSide, Node, NodeMaterial, NodeUpdateType, QuadMesh, RenderTarget, RendererUtils, Vector2 } from 'three/webgpu';
import {
  Discard, Fn, If, acos, cameraWorldMatrix, cos, float, int, ivec2, max, mix, passTexture, screenCoordinate, screenUV, sin, texture,
  textureSize, uniform, unpackRGBToNormal, uv, vec2, vec3, vec4,
} from 'three/tsl';

const SIZE = 0.5; // of the picture
const REACH = 1; // metres; what blocks the light from farther away is in the baked light
const STEPS = 6, CLOSE = 2.7; // samples to each side, and how tightly they stand around the point: the first few within centimetres
const FADE = 0.6; // a sample loses its say over this outer share of the reach
const THIN = 0.3; // rails and signs are not as deep as they look from the front
const DARKNESS = 1.7, AMONG_LEAVES = 0.5; // exponents: leaves are thin and light passes between them, the picture's depth takes them for blocks
const SAME_SURFACE = 0.025; // a neighbour may miss the surface by this share of its distance
const LEAN = 1.5; // the open half of the sky, weighted, points along the normal with a length of 2/3
const MOST = 1.6, WIDEST = 1.4; // a single cut can count for more than one; these bring it into 0 to 1 for the texture
const TURNS = [1 / 6, 5 / 6, 1 / 2, 2 / 3, 1 / 3, 0], STARTS = [0, 0.5, 0.25, 0.75]; // from frame to frame

const quad = new QuadMesh(), size = new Vector2();
let state;

class Corners extends Node {
  static get type() { return 'Corners'; }

  constructor(depth, normals, camera) {
    super('vec4');
    this.updateBeforeType = NodeUpdateType.FRAME;
    Object.assign(this, { depth, normals });
    this.lens = uniform(camera.projectionMatrix);
    this.turn = uniform(0);
    this.start = uniform(0);
    const draw = (name) => {
      const target = new RenderTarget(1, 1, { depthBuffer: false }), material = new NodeMaterial();
      target.texture.name = material.name = `corners ${name}`;
      return { target, material };
    };
    this.cuts = draw('cuts');
    this.smooth = draw('smooth');
    this.result = passTexture(this, this.smooth.target.texture);
    this.cuts.material.fragmentNode = this.measure();
    this.smooth.material.fragmentNode = this.soften(texture(this.cuts.target.texture));
  }

  getTextureNode() { return this.result; }

  setup() { return this.result; }

  updateBefore({ renderer, frameId }) {
    renderer.getDrawingBufferSize(size).multiplyScalar(SIZE).round();
    this.turn.value = TURNS[frameId % TURNS.length];
    this.start.value = STARTS[frameId % STARTS.length];
    state = RendererUtils.resetRendererState(renderer, state);
    renderer.setClearColor(0x808080, 1 / MOST); // the sky: open, leaning nowhere
    for (const { target, material } of [this.cuts, this.smooth]) {
      target.setSize(size.x, size.y);
      quad.material = material;
      quad.name = material.name;
      renderer.setRenderTarget(target);
      quad.render(renderer);
    }
    RendererUtils.restoreRendererState(renderer, state);
  }

  /** What is drawn at a pixel, seen from the camera. Always whole pixels: anything between two makes flat ground bumpy. */
  look(pixel, pixels) {
    const entry = (column, row) => this.lens.element(column).element(row);
    const ray = vec3(pixel.add(0.5).div(pixels).mul(vec2(2, -2)).add(vec2(-1, 1)).add(vec2(entry(2, 0), entry(2, 1))).div(vec2(entry(0, 0), entry(1, 1))), -1).toVar();
    const nearness = this.depth.load(ivec2(pixel)).r.add(entry(2, 2)).div(entry(3, 2)).toVar(); // 1 / distance
    return { ray, nearness, place: ray.div(nearness), isSky: nearness.lessThan(entry(2, 2).add(1).div(entry(3, 2)).mul(1.1)) };
  }

  normal(pixel) { return unpackRGBToNormal(this.normals.load(ivec2(pixel)).rgb).normalize(); }

  measure() {
    return Fn(() => {
      const pixels = vec2(textureSize(this.depth, 0)).toConst(), pixel = uv().mul(pixels).floor().toConst();
      const { place, isSky } = this.look(pixel, pixels), here = place.toConst();
      If(isSky, () => { Discard(); });

      const toEye = here.normalize().negate().toConst(), normal = this.normal(pixel).toConst();
      // One cut through the surroundings per pixel. The sixteen pixels of a block of four by four cut in sixteen directions.
      const x = int(screenCoordinate.x), y = int(screenCoordinate.y);
      const angle = float(x.add(y).bitAnd(3).mul(4).add(x.bitAnd(3))).div(16).add(this.turn).fract().mul(Math.PI).toConst();
      const start = float(y.sub(x).bitAnd(3)).div(4).add(this.start).add(0.125).fract().toConst();
      const along = vec2(cos(angle), sin(angle)).toConst(), across = vec3(along, 0).sub(toEye.mul(along.dot(toEye.xy))).normalize().toConst();
      const axis = across.cross(toEye).normalize().toConst(), cut = normal.sub(axis.mul(normal.dot(axis))).toConst(), long = cut.length().max(1e-4).toConst();
      const tilt = cut.dot(across).sign().mul(acos(cut.dot(toEye).div(long).clamp(0, 1))).toConst(); // of the surface, against the line of sight

      const reach = this.lens.element(1).element(1).mul(pixels.y).mul(0.5 * REACH).div(here.z.negate()).toConst(); // in pixels
      const level = [sin(tilt).negate().toConst(), sin(tilt).toConst()], horizon = level.map((l) => l.toVar());
      for (let i = 0; i < STEPS; i++) {
        const offset = along.mul(vec2(1, -1)).mul(start.add(i).div(STEPS).pow(CLOSE).mul(reach).add(1)).toConst();
        [1, -1].forEach((side, k) => {
          const there = this.look(pixel.add(offset.mul(side)).round().clamp(vec2(0), pixels.sub(1)), pixels).place.sub(here).toConst();
          const counts = vec3(there.xy, there.z.mul(1 + THIN)).length().div(REACH).oneMinus().div(FADE).clamp(0, 1);
          horizon[k].assign(max(horizon[k], mix(level[k], there.dot(toEye).div(there.length().max(1e-4)), counts)));
        });
      }

      // What is left open between the two horizons, weighted as a matt surface does, and its middle direction.
      const h1 = acos(horizon[0].clamp(-1, 1)).toConst(), h0 = acos(horizon[1].clamp(-1, 1)).negate().toConst();
      const arc = (h) => cos(tilt).add(h.mul(2).mul(sin(tilt))).sub(cos(h.mul(2).sub(tilt)));
      const open = long.mul(arc(h0).add(arc(h1))).div(4);
      const sideways = sin(h0.sub(tilt)).add(sin(h1.sub(tilt))).mul(6).sub(sin(h0.mul(3).sub(tilt))).sub(sin(h1.mul(3).sub(tilt)))
        .add(sin(tilt).mul(16)).sub(sin(h0.add(tilt)).add(sin(h1.add(tilt))).mul(3)).div(12);
      const forward = cos(tilt).mul(8).sub(cos(h0.mul(3).sub(tilt))).sub(cos(h1.mul(3).sub(tilt))).sub(cos(h0.add(tilt)).add(cos(h1.add(tilt))).mul(3)).div(12);
      const lean = across.mul(sideways.sub(sin(tilt).mul(4 / 3))).add(toEye.mul(forward.sub(cos(tilt).mul(2 / 3)))).mul(long); // nothing in the way: none
      return vec4(lean.div(2 * WIDEST).add(0.5), open.div(MOST));
    })();
  }

  /** One cut is grainy. Four reads between the pixels take in the whole block of sixteen; those on another surface do not count. */
  soften(cuts) {
    return Fn(() => {
      const pixels = vec2(textureSize(this.depth, 0)).toConst(), blocks = vec2(textureSize(cuts, 0)).toConst();
      const own = uv().mul(blocks).floor().toConst(), pixel = uv().mul(pixels).floor().toConst();
      const { place, nearness, isSky } = this.look(pixel, pixels), normal = this.normal(pixel).toConst(), plane = normal.dot(place).toConst();
      If(isSky, () => { Discard(); });
      const sum = vec4(0).toVar(), weights = float(0).toVar();
      for (const [x, y] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
        const at = own.add(vec2(x, y)).div(blocks).toConst(), other = this.look(at.mul(pixels).floor().min(pixels.sub(1)), pixels);
        const expected = normal.dot(other.ray).div(plane); // where the surface would be there, as 1 / distance
        const weight = other.nearness.sub(expected).div(nearness).abs().div(SAME_SURFACE).saturate().oneMinus().add(0.001).toConst();
        sum.addAssign(cuts.sample(at).mul(weight));
        weights.addAssign(weight);
      }
      return sum.div(weights);
    })();
  }

  dispose() {
    for (const { target, material } of [this.cuts, this.smooth]) { target.dispose(); material.dispose(); }
  }
}

/** @returns {{ occlusion, open, lean }} the node that draws it; open(material): how open a point of the scene is, 0 to 1; and what has
 *  to be added to its normal (in the world) to look where most of its light still comes from */
export function createOcclusion(depth, packedNormals, camera) {
  const occlusion = new Corners(depth, packedNormals, camera), around = occlusion.getTextureNode().sample(screenUV).toVar();
  const share = around.a.mul(MOST).min(1), open = share.pow(DARKNESS), among = share.pow(AMONG_LEAVES);
  const lean = cameraWorldMatrix.mul(vec4(around.rgb.sub(0.5).mul(2 * WIDEST * LEAN), 0)).xyz;
  return { occlusion, open: (material) => (material.side === DoubleSide ? among : open), lean };
}
