// Shadows of the sun: sharp where a thing touches the ground, softer the farther its shadow falls, because the sun is a
// disc half a degree wide. Three maps: one close to the camera (railings, leaves), one for the block, both moving with the
// camera, and one of every still thing in the scene, drawn again only when something in it has changed.
import {
  Box3, DepthTexture, DoubleSide, LessEqualCompare, LightShadow, LinearFilter, Matrix4, MeshBasicNodeMaterial, OrthographicCamera, RenderTarget, ShadowNode, UnsignedShortType,
  Vector3, Vector4, WebGPUCoordinateSystem,
} from 'three/webgpu';
import {
  Fn, If, Loop, abs, float, int, interleavedGradientNoise, ivec2, max, min, normalWorldGeometry, renderGroup, screenCoordinate, shadowPositionWorld, step, texture,
  uniform, vec2, vec3, vec4, vogelDiskSample,
} from 'three/tsl';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';

const SUN_RADIUS = 0.0052; // half the width of the sun's disc, as a slope (a little generous: thin haze widens it)
const TALLEST = 34; // metres; what stands higher throws no shadow into the two moving maps
const LOOKS = 7, TAPS = 8; // samples per point: to find what is in the way, to soften the edge. Every frame turns them, the upscaler adds the frames up.
const LOOK_AGAIN = 30; // frames between checks whether the still things have changed
const KERB = 0.5; // metres: what is lower throws no shadow anybody sees from afar, and the ground swaps its stones as you walk

// deepest: metres along a ray up to which a soft edge becomes as wide as it really is. What stands farther away gets no wider one,
// because seven looks spread over a larger disc would miss railings and twigs.
const MAPS = [
  { name: 'near', width: 2048, height: 2048, reach: 10, every: 2, turn: 0, deepest: 14 }, // these two take turns; each keeps the
  { name: 'block', width: 4096, height: 4096, reach: 46, every: 2, turn: 1, deepest: 30 }, // matrix it was drawn with, so nothing swims
  { name: 'city', width: 4096, height: 2560, reach: Infinity, every: 0, turn: 0, deepest: 45 },
];

export class CityShadow extends LightShadow {
  /** @param {{coarse:boolean}} press  a chip with little room gets maps of half the size, asked when they are made */
  constructor(press) {
    super(new OrthographicCamera(-5, 5, 5, -5, 0.5, 500));
    this.press = press;
    this.isCityShadow = true;
    this.mapSize.set(MAPS[0].width, MAPS[0].height);
  }

  updateMatrices() {} // every map keeps its own camera, see CityShadowNode
}

export class CitySunNode extends SunLightNode {
  static get type() { return 'CitySunNode'; }

  setupShadowNode() { return new CityShadowNode(this.light); }
}

const corner = new Vector3(), box = new Box3(), all = new Box3(), centre = new Vector3(), forward = new Vector3();

class CityShadowNode extends ShadowNode {
  static get type() { return 'CityShadowNode'; }

  constructor(light) {
    super(light);
    const share = light.shadow.press?.coarse ? 0.5 : 1;
    this.maps = MAPS.map((plan) => ({ plan: { ...plan, width: plan.width * share, height: plan.height * share }, camera: new OrthographicCamera(), matrix: new Matrix4(), measure: new Vector4(1, 1, 1, 1), target: null, drawn: false }));
    this.turn = uniform(0).setGroup(renderGroup).onRenderUpdate(({ frameId }) => (frameId % 64) * 5.588238);
    this.signature = '';
    this.count = 0;
  }

  setupShadow() {
    const toSun = corner.setFromMatrixPosition(this.light.matrixWorld).normalize().clone();
    const look = new Matrix4().lookAt(toSun, new Vector3(), new Vector3(0, 1, 0)), e = look.elements;
    this.toLight = look.clone().transpose();
    this.fromLight = look;
    this.toSun = vec3(toSun.x, toSun.y, toSun.z);
    this.across = vec3(e[0], e[1], e[2]); // the two directions of the maps
    this.down = vec3(-e[4], -e[5], -e[6]);
    for (const map of this.maps) {
      const { name, width, height } = map.plan;
      const depth = new DepthTexture(width, height, UnsignedShortType); // 65,536 steps along the ray are millimetres, and the margin below is a texel and a half
      depth.name = `sun ${name}`;
      depth.compareFunction = LessEqualCompare;
      depth.minFilter = depth.magFilter = LinearFilter;
      map.target = new RenderTarget(width, height, { count: 0, depthTexture: depth }); // no colours, only how far
      map.camera.quaternion.setFromRotationMatrix(look);
      map.camera.coordinateSystem = WebGPUCoordinateSystem;
    }
    this.shadowMap = this.maps[0].target;
    this.shadow.map = this.shadowMap;
    // Built afresh for every shader, so that its variables belong to that shader.
    return Fn((_, { material }) => this.read(material.side === DoubleSide))().toVar();
  }

  /** How much of the sun a point sees, 0..1. Thin things let light through and are looked up from behind as well.
   *  The map is chosen first and the search is written only once: every material carries this code, and compiling it takes time. */
  read(thin) {
    const noise = interleavedGradientNoise(screenCoordinate.xy.add(this.turn)).toVar();
    const spin = noise.mul(Math.PI * 2);
    const seen = float(1).toVar(), spot = vec2(0).toVar(), depth = float(0).toVar(), texel = float(1).toVar(), deep = float(1).toVar(), size = vec2(1).toVar(), search = float(1).toVar();
    const which = int(-1).toVar();
    const towards = normalWorldGeometry.dot(this.toSun).toVar();
    const normal = thin ? normalWorldGeometry.mul(towards.sign()).toVar() : normalWorldGeometry;
    // How much deeper the surface itself lies one step to the side. Without it a slope would stand in its own light.
    const slope = vec2(normal.dot(this.across), normal.dot(this.down)).div((thin ? towards.abs() : towards).max(0.2)).toVar();
    const choose = (index) => {
      const map = this.maps[index], matrix = uniform(map.matrix).setGroup(renderGroup), measure = uniform(map.measure).setGroup(renderGroup); // texels, metres per texel, metres deep
      const at = matrix.mul(vec4(shadowPositionWorld.add(normal.mul(measure.z.mul(1.2))), 1)).toVar();
      const edge = abs(at.xy.sub(0.5)).mul(2);
      return [max(edge.x, edge.y).lessThan(float(0.985).sub(noise.mul(index < 2 ? 0.07 : 0))), () => {
        which.assign(index);
        spot.assign(vec2(at.x, at.y.oneMinus()));
        depth.assign(at.z.sub(measure.z.mul(1.5).div(measure.w)));
        size.assign(measure.xy);
        texel.assign(measure.z);
        deep.assign(measure.w);
        search.assign(min(float(SUN_RADIUS * map.plan.deepest).div(measure.z), 24).add(1));
      }];
    };
    const [near, block, city] = [0, 1, 2].map(choose);
    const inMap = (get) => {
      const found = float(0).toVar(), read = (i) => () => { found.assign(get(this.maps[i].target.depthTexture)); };
      If(which.equal(0), read(0)).ElseIf(which.equal(1), read(1)).Else(read(2));
      return found;
    };
    const lookup = () => {
      If(near[0], near[1]).ElseIf(block[0], block[1]).ElseIf(city[0], city[1]);
      If(which.greaterThan(-1), () => {
        // What stands between here and the sun, and how far away? That decides how wide the soft edge is.
        const gaps = float(0).toVar(), found = float(0).toVar(), middle = spot.mul(size).toVar();
        slope.mulAssign(texel.div(deep));
        Loop({ start: 0, end: LOOKS, type: 'int', condition: '<' }, ({ i }) => {
          const p = ivec2(middle.add(vogelDiskSample(i, LOOKS, spin).mul(search))).clamp(ivec2(0), ivec2(size).sub(1)).toVar();
          const own = depth.add(vec2(p).add(0.5).sub(middle).dot(slope)).toVar();
          const d = inMap((map) => texture(map).load(p).r), blocks = step(d, own.sub(0.00001)).toVar();
          gaps.addAssign(own.sub(d).mul(blocks));
          found.addAssign(blocks);
        });
        // Nothing in the way: full sun. Everything in the way: full shade. Only the edge between them needs a closer look.
        If(found.greaterThan(LOOKS - 0.5), () => { seen.assign(0); }).ElseIf(found.greaterThan(0.5), () => {
          // Never softer than the search is wide, or the soft edge of a high roof would break off in a hard line on either side.
          const wide = gaps.div(found).mul(deep).mul(SUN_RADIUS).div(texel).clamp(0.6, search).toVar(); // texels
          const sum = float(0).toVar();
          Loop({ start: 0, end: TAPS, type: 'int', condition: '<' }, ({ i }) => {
            const aside = vogelDiskSample(i, TAPS, spin.add(1.7)).mul(wide).toVar();
            const uv = spot.add(aside.div(size)).toVar(), own = depth.add(aside.dot(slope)).toVar();
            sum.addAssign(inMap((map) => texture(map, uv).compare(own)));
          });
          seen.assign(sum.div(TAPS));
        });
      });
    };
    if (thin) lookup();
    else If(towards.lessThan(-0.02), () => { seen.assign(0); }).Else(lookup);
    return seen;
  }

  /** Called with the shadow material already in place. */
  renderShadow({ renderer, scene, camera }) {
    const frame = this.count++;
    if (!frame) blockFromBothSides(scene.overrideMaterial);
    for (const map of this.maps) {
      const { every, turn, reach } = map.plan;
      if (every) {
        if (map.drawn && frame % every !== turn) continue;
        this.follow(map, camera, reach);
      } else {
        if (map.drawn && frame % LOOK_AGAIN) continue;
        if (!this.surround(map, scene)) continue;
      }
      map.drawn = true;
      const release = every ? null : holdStill(scene);
      renderer.setRenderTarget(map.target);
      renderer.render(scene, map.camera);
      release?.();
    }
  }

  /** Put a map around everything the camera sees up to `reach` metres. It moves in whole texels, so edges do not crawl. */
  follow(map, view, reach) {
    const half = Math.tan((view.fov * Math.PI) / 360) / view.zoom, k2 = half * half * (1 + view.aspect * view.aspect);
    const radius = Math.min(reach * Math.sqrt(k2), (reach * (1 + k2)) / 2), ahead = Math.min(reach, (reach * (1 + k2)) / 2);
    view.getWorldDirection(forward);
    centre.setFromMatrixPosition(view.matrixWorld).addScaledVector(forward, ahead).applyMatrix4(this.toLight);
    const texel = (2 * radius) / map.plan.width;
    centre.x = Math.round(centre.x / texel) * texel;
    centre.y = Math.round(centre.y / texel) * texel;
    const climb = TALLEST / Math.max(0.2, this.fromLight.elements[9]); // along the sun's rays to the highest roof
    this.fit(map, centre.x - radius, centre.x + radius, centre.y - radius, centre.y + radius, centre.z + radius + climb, centre.z - radius);
  }

  /** Put a map around everything that stands still. False when nothing changed since it was last drawn. */
  surround(map, scene) {
    all.makeEmpty();
    let signature = 0, things = 0;
    const visit = (o) => {
      if (!o.visible || stirs(o)) return;
      if (o.isMesh && (o.castShadow || standsIn(o))) {
        if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); box.copy(o.boundingBox); } else {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          box.copy(o.geometry.boundingBox);
        }
        box.applyMatrix4(o.matrixWorld);
        if (!box.isEmpty() && box.max.y > KERB) { all.union(box); things++; const e = o.matrixWorld.elements; signature += o.id * (1 + e[12] + e[13] * 3 + e[14] * 7 + e[5]) + (o.count || 0); }
      }
      for (const child of o.children) visit(child);
    };
    visit(scene);
    const now = `${things} ${signature.toFixed(3)}`;
    if (!things || (map.drawn && now === this.signature)) return false;
    this.signature = now;
    all.min.max(corner.set(-320, -5, -320));
    all.max.min(corner.set(320, 90, 320));
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? all.max.x : all.min.x, i & 2 ? all.max.y : all.min.y, i & 4 ? all.max.z : all.min.z).applyMatrix4(this.toLight);
      x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y); z0 = Math.min(z0, corner.z); z1 = Math.max(z1, corner.z);
    }
    this.fit(map, x0 - 2, x1 + 2, y0 - 2, y1 + 2, z1 + 1, z0 - 40);
    return true;
  }

  fit(map, x0, x1, y0, y1, zNear, zFar) {
    const { camera, plan } = map, midX = (x0 + x1) / 2, midY = (y0 + y1) / 2;
    camera.position.set(midX, midY, zNear).applyMatrix4(this.fromLight);
    camera.left = x0 - midX; camera.right = x1 - midX; camera.top = y1 - midY; camera.bottom = y0 - midY;
    camera.near = 0; camera.far = zNear - zFar;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    map.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    map.measure.set(plan.width, plan.height, Math.max((x1 - x0) / plan.width, (y1 - y0) / plan.height), camera.far);
  }

  _reset() {
    super._reset();
    if (!this.maps) return;
    for (const map of this.maps) { map.target?.dispose(); map.target = null; map.drawn = false; }
  }
}

/** three draws only the far side of one-sided things into a shadow map, which is right for solid ones. A car body or a sheet of
 *  metal has no far side and would let the sun through, so everything is drawn from both sides and the choice of three is ignored. */
function blockFromBothSides(material) {
  Object.defineProperty(material, 'side', { get: () => DoubleSide, set() {}, enumerable: true, configurable: true });
  material.forceSinglePass = true;
}

/** Things that move are left out of the map of still things: people, and whatever carries userData.bake === false. */
const stirs = (o) => o.isSkinnedMesh || o.userData.bake === false;
/** What is drawn differently from every place, as the trees are, leaves a plain copy of itself in no layer. Nobody sees it, but it
 *  stands still, so the shadows far away are its shadows. */
const standsIn = (o) => o.isMesh && o.layers.mask === 0;
const PLAIN = new MeshBasicNodeMaterial({ side: DoubleSide });

/** Hides what moves and brings in the stand-ins, for one map. Returns the function that puts everything back. */
function holdStill(scene) {
  const undo = [];
  const visit = (o) => {
    if (!o.visible) return;
    if (stirs(o)) { o.visible = false; undo.push(() => { o.visible = true; }); return; }
    if (standsIn(o)) {
      const { material, castShadow } = o;
      o.layers.enable(0);
      Object.assign(o, { castShadow: true, material: PLAIN });
      undo.push(() => { o.layers.disableAll(); Object.assign(o, { castShadow, material }); });
    }
    for (const child of o.children) visit(child);
  };
  visit(scene);
  return () => { for (const back of undo) back(); };
}
