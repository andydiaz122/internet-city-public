// three's temporal upscaler with a sharper memory. Every frame is added to the picture of the frames before it, and while the
// camera moves that picture is read between its pixels. A plain read blurs it a little each time, twenty times over, and a walk
// looks out of focus. Here it is read with a Catmull-Rom filter, which keeps edges where they are.
// The memory also knows how old it is at every spot (in alpha). A spot that has just come into view averages its first frames
// evenly, otherwise the noise of the very first one would stay there for a second. Those first frames are blurred as well: one
// frame alone sees single leaves and single shadow samples, black beside white.
import { RedFormat, UnsignedByteType } from 'three/webgpu';
import TAAUNode from 'three/addons/tsl/display/TAAUNode.js';
import { clipAABB, flickerReduction, sampleCurrentDepth } from 'three/addons/tsl/utils/TAAUtils.js';
import { Fn, exp, float, getViewPosition, ivec2, luminance, max, min, mix, screenUV, texture, uv, vec2, vec3, vec4, viewZToPerspectiveDepth } from 'three/tsl';

const OLDEST = 64, YOUNG = 6, PASSING = 1; // frames
const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]], BESIDE = [[0, -1], [-1, 0], [1, 0], [0, 1]];
const ACROSS = [[1, 0], [0, 1], [1, 1], [1, -1]]; // with the opposite neighbour, the four lines through a pixel

class SharpUpscaler extends TAAUNode {
  static get type() { return 'SharpUpscaler'; }

  constructor(...inputs) {
    super(...inputs);
    Object.assign(this._historyRenderTarget.textures[1], { format: RedFormat, type: UnsignedByteType }); // three's own note about thin lines, which nothing here reads
  }

  setup(builder) {
    const picture = super.setup(builder); // jitter, sizes and the very first frame stay three's
    const material = this._resolveMaterial;
    material.colorNode = material.outputNode = null;
    material.fragmentNode = this.resolve();
    return picture;
  }

  /** A depth of the last frame as it would be measured from where the camera is now. */
  fromHere(place, depth) {
    const world = this._previousCameraWorldMatrix.mul(vec4(getViewPosition(place, depth, this._previousCameraProjectionMatrixInverse), 1));
    return viewZToPerspectiveDepth(this._cameraWorldMatrixInverse.mul(world).z, this._cameraNearFar.x, this._cameraNearFar.y).toVar();
  }

  resolve() {
    const past = texture(this._historyRenderTarget.texture);
    return Fn(() => {
      const here = uv(), size = vec2(this.beautyNode.size()).toVar();
      const place = here.mul(size).toVar(); // this pixel of the screen, counted in pixels of the drawn frame
      const nearest = place.sub(0.5).sub(this._jitterOffset).round().toVar();

      const around = sampleCurrentDepth(this.depthNode, nearest, this._cameraNearFar);
      const front = around.get('closestDepth');
      const way = (texel) => this.velocityNode.load(texel).xy.mul(vec2(0.5, -0.5)).toVar();
      const moved = way(around.get('closestPositionTexel')), then = here.sub(moved).toVar();
      const onScreen = then.greaterThanEqual(0).all().and(then.lessThanEqual(1).all());

      // What stood here in the last frame? Only if everything around was nearer than what is seen now has something moved away.
      // One spot alone says nothing: among leaves and wires it jumps back and forth from frame to frame.
      const spot = ivec2(then.mul(size)), own = this._previousDepthNode.load(spot).r.toVar();
      const beside = BESIDE.map(([x, y]) => this._previousDepthNode.load(spot.add(ivec2(x, y))).r);
      const before = this.fromHere(then, own), known = onScreen.and(front.sub(this.fromHere(then, max(own, ...beside))).lessThanEqual(this.depthThreshold));

      const sum = vec4(0).toVar(), weights = float(0).toVar(), first = vec4(0).toVar(), second = vec4(0).toVar();
      for (const [x, y] of AROUND) {
        const texel = ivec2(nearest).add(ivec2(x, y));
        const away = place.sub(vec2(texel).add(0.5).add(this._jitterOffset));
        const weight = exp(away.dot(away).mul(-2.29)).toVar();
        const colour = this.beautyNode.load(texel).max(0).toVar();
        sum.addAssign(colour.mul(weight));
        weights.addAssign(weight);
        first.addAssign(colour);
        second.addAssign(colour.mul(colour));
      }
      const now = sum.div(weights.max(1e-5)).toVar();
      const mean = first.div(9).toVar();
      const speed = here.sub(then).mul(size).length().div(this.maxVelocityLength).saturate().toVar();
      const spread = second.div(9).sub(mean.mul(mean)).max(0).sqrt().mul(mix(0.5, 1, speed.oneMinus().pow2())).toVar();

      // What was remembered must fit what is seen around it, except on wires and railings that some frames miss altogether.
      const old = sharpRead(past, then).toVar();
      const fitting = clipAABB(mean, old, mean.sub(spread), mean.add(spread));
      const thin = luminance(now.rgb).sub(luminance(mean.rgb)).abs().div(luminance(mean.rgb).max(1e-4)).smoothstep(0, 0.2);
      const still = onScreen.and(front.sub(before).abs().lessThanEqual(this.depthThreshold));
      // A wire stands free in front of something, the grain of a flat surface does not: depth is even across any plane, however flat the view along it.
      const deep = (x, y) => this.depthNode.load(ivec2(nearest).add(ivec2(x, y))).r, middle = deep(0, 0).toVar();
      const bend = ACROSS.map(([x, y]) => deep(x, y).add(deep(-x, -y)).sub(middle.mul(2)).abs());
      const free = max(...bend).greaterThan(middle.oneMinus().mul(0.002));
      const memory = mix(fitting, old, still.and(free).select(thin, 0));
      const age = known.select(old.a, 0).toVar(), share = max(age.add(1).reciprocal(), this.currentFrameWeight).add(speed).saturate();
      const calm = mix(mean, now, age.div(YOUNG).saturate());
      // Just outside the outline of something that passes by, the memory is carried along with it and takes on some of its colour.
      // What appears there next must be able to forget that quickly.
      const passing = moved.sub(way(ivec2(nearest))).mul(size).length().smoothstep(0.5, 2);
      return vec4(flickerReduction(calm, memory, share).rgb, min(age.add(1), mix(OLDEST, PASSING, passing)));
    })();
  }
}

/** Catmull-Rom in five reads instead of sixteen: neighbours that share a sign are read together, the faint corners are left out.
 *  The age comes from the middle read alone, because sharpening makes no sense of it. */
const sharpRead = (map, at) => {
  const size = vec2(map.size()).toVar();
  const place = at.mul(size).toVar(), base = place.sub(0.5).floor().add(0.5).toVar(), f = place.sub(base).toVar();
  const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)).toVar();
  const w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1);
  const w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)).toVar();
  const w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toVar();
  const w12 = w1.add(w2).toVar();
  const a = base.sub(1).div(size).toVar(), b = base.add(w2.div(w12)).div(size).toVar(), c = base.add(2).div(size).toVar();
  const reads = [
    [b, w12.x.mul(w12.y)], [vec2(b.x, a.y), w12.x.mul(w0.y)], [vec2(a.x, b.y), w0.x.mul(w12.y)],
    [vec2(c.x, b.y), w3.x.mul(w12.y)], [vec2(b.x, c.y), w12.x.mul(w3.y)],
  ];
  const sum = vec3(0).toVar(), weights = float(0).toVar(), age = float(0).toVar();
  reads.forEach(([where, weight], i) => {
    const read = map.sample(where).toVar();
    if (i === 0) age.assign(read.a);
    sum.addAssign(read.rgb.mul(weight));
    weights.addAssign(weight);
  });
  return vec4(sum.div(weights).max(0), age);
};

export const upscale = (picture, depth, velocity, camera) => new SharpUpscaler(picture, depth, velocity, camera);

/** Gives edges back the bite that averaging takes away, never beyond what the neighbours leave room for (after AMD's RCAS), and
 *  only where there has been something to average. */
export const crisp = (map, amount) => Fn(() => {
  const step = vec2(1).div(vec2(map.size())).toVar();
  const read = (x, y) => { const c = map.sample(screenUV.add(step.mul(vec2(x, y)))).toVar(); return vec4(c.rgb.div(max(c.r, c.g, c.b).add(1)), c.a).toVar(); };
  const own = read(0, 0), middle = own.rgb, sides = [read(0, -1), read(-1, 0), read(1, 0), read(0, 1)].map((c) => c.rgb);
  const low = min(min(sides[0], sides[1]), min(sides[2], sides[3]), middle).toVar(), high = max(max(sides[0], sides[1]), max(sides[2], sides[3]), middle).toVar();
  const room = min(low.div(high.mul(4).add(1e-5)), high.oneMinus().div(low.oneMinus().mul(4).add(1e-5)));
  const lobe = min(min(room.r, room.g, room.b), 0.1875).max(0).mul(own.a.div(YOUNG).saturate().mul(amount)).negate().toVar();
  const c = sides[0].add(sides[1]).add(sides[2]).add(sides[3]).mul(lobe).add(middle).div(lobe.mul(4).add(1)).max(0).toVar();
  return c.div(max(c.r, c.g, c.b).oneMinus().max(1e-3));
})();
