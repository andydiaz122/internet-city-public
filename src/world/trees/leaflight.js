// How thin leaves take light: a material that also glows from behind, cutting out leaves at any distance, and
// normals for flat cards that have a picture of a curved leaf on them.
import { Color, DoubleSide, MeshStandardNodeMaterial, PhysicalLightingModel } from 'three/webgpu';
import { cross, dFdx, dFdy, diffuseColor, dot, float, max, mix, normalView, normalWorld, positionViewDirection, positionWorld, select, texture, vec3 } from 'three/tsl';
import { SUN_COLOUR, SUN_STRENGTH } from '../../engine/sky.js';
import { air } from './air.js';

/** What the sun throws on a surface that faces it. */
export const SUNLIGHT = vec3(...new Color(SUN_COLOUR).multiplyScalar(SUN_STRENGTH).toArray());
const THIN = 0.5; // share of the light on one side of a leaf that comes out on the other, before it is coloured

class LeafLight extends PhysicalLightingModel {
  // A leaf has light on both of its sides, and the one that is turned away from us shines through: open sky above a branch, the
  // sunlit houses across the street behind one in the shade.
  indirectDiffuse(builder) {
    super.indirectDiffuse(builder);
    const { bounce } = builder.scene.userData;
    if (!bounce) return;
    const behind = bounce.at(positionWorld, normalWorld.negate()).rgb.mul(bounce.amount);
    builder.context.reflectedLight.indirectDiffuse.addAssign(behind.mul(builder.material.throughNode).mul(THIN / Math.PI));
  }

  // The sky's reflection knows no shadow: without this, leaves deep in a bush shine white at a low angle.
  indirectSpecular(builder) {
    super.indirectSpecular(builder);
    builder.context.reflectedLight.indirectSpecular.mulAssign(0.6);
  }

  ambientOcclusion(builder) {
    const { reflectedLight, ambientOcclusion } = builder.context, light = reflectedLight.indirectDiffuse.toVar();
    super.ambientOcclusion(builder);
    reflectedLight.indirectDiffuse.assign(light.mul(amongLeaves(ambientOcclusion, builder.material.aroundNode)));
  }

  direct(data, builder) {
    const { lightDirection, reflectedLight } = data, { throughNode, glossNode, sunNode, amongNode } = builder.material, lightColor = data.lightColor.mul(sunNode);
    const gloss = reflectedLight.directSpecular.toVar();
    super.direct({ ...data, lightColor }, builder);
    reflectedLight.directSpecular.assign(mix(gloss, reflectedLight.directSpecular, glossNode));
    const behind = normalView.dot(lightDirection).negate().clamp().mul(THIN).add(0.03);
    const towardSun = positionViewDirection.dot(lightDirection).negate().clamp().pow(4).toVar();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(throughNode).mul(behind.add(towardSun.mul(0.95))).mul(1 / Math.PI));
    if (!amongNode) return;
    // For the shadow map a leaf in the shade of another one is as dark as one behind a house. But the other one is thin, and
    // what it lets through falls on this one from all sides, golden, most of it still on its way down from the sun.
    const missing = data.lightColor.g.div(SUNLIGHT.g).clamp().oneMinus();
    reflectedLight.directDiffuse.addAssign(amongNode.mul(diffuseColor.rgb.add(throughNode.mul(towardSun.mul(1.6)))).mul(missing.div(Math.PI)));
  }
}

/** throughNode: colour of the light that comes out on the other side; glossNode: 0..1 of the usual highlight;
 *  aroundNode: colour of the leaves around it; sunNode: share of the sun they let through, on top of the shadow map;
 *  amongNode: sunlight (rgb) that has come through other leaves of the same crown and falls on those in their shade. */
export class LeafMaterial extends MeshStandardNodeMaterial {
  static get type() { return 'LeafMaterial'; }
  constructor() { super(); this.throughNode = vec3(0); this.glossNode = float(0.6); this.aroundNode = vec3(0.5); this.sunNode = float(1); this.amongNode = null; this.side = DoubleSide; }
  setupLightingModel() { return new LeafLight(); }
}

/** Light from the sky on a leaf that sees only the share `open` of it. What the others keep from it comes back from them in
 *  their colour, so shade in a yellow crown is amber, neither olive nor black. The curve is the one fitted by Jimenez et al.
 *  (2016), "Practical Realtime Strategies for Accurate Indirect Occlusion". */
function amongLeaves(open, around) {
  const a = around.mul(2.0404).sub(0.3324), b = around.mul(-4.7951).add(0.6417), c = around.mul(2.7552).add(0.6903);
  return max(vec3(open), a.mul(open).add(b).mul(open).add(c).mul(open));
}

/** The colour itself, whatever the light: its strongest part becomes 1. */
export const hue = (colour) => colour.div(max(colour.r, max(colour.g, colour.b)).max(1e-4));

/** Texture level a point needs, and the alpha to cut at there. The threshold per level was measured when the atlas was
 *  painted (`cuts`), so that leaves keep covering the same area as they get smaller. `finer`: how many levels more detail than
 *  the pixels can show; the upscaler makes use of a little of it as long as nothing moves. */
export function cutout(map, at, atlas, finer = float(0.4)) {
  const texels = atlas.columns * atlas.size, dx = dFdx(at).mul(texels), dy = dFdy(at).mul(texels);
  const level = max(dot(dx, dx), dot(dy, dy)).max(1e-6).log2().mul(0.5).sub(finer).max(0).toVar();
  const last = atlas.cuts.length - 1, from = 4, slope = (atlas.cuts[last] - atlas.cuts[from]) / (last - from);
  const cut = float(atlas.cuts[from]).add(level.sub(from).max(0).mul(slope)).max(0.25).toVar();
  return { level, cut, sample: texture(map, at).level(level).toVar() };
}

/** How squarely a flat card faces the viewer, 0..1. */
export const facingViewer = () => cross(dFdx(positionWorld), dFdy(positionWorld)).normalize().dot(air.viewer.sub(positionWorld).normalize()).abs();

/** World-space normal of a leaf painted on a card, for either side of it. n: normal in the plane of the card, 0..1. */
export function cardNormal(n, at) {
  const px = dFdx(positionWorld), py = dFdy(positionWorld), ux = dFdx(at), uy = dFdy(at);
  const turn = ux.x.mul(uy.y).sub(ux.y.mul(uy.x)).sign();
  const right = px.mul(uy.y).sub(py.mul(ux.y)).mul(turn).normalize(), up = py.mul(ux.x).sub(px.mul(uy.x)).mul(turn).normalize();
  const front = cross(right, up).normalize().toVar(), side = select(front.dot(air.viewer.sub(positionWorld)).greaterThan(0), 1, -1);
  const x = n.x.mul(2).sub(1), y = n.y.mul(2).sub(1), z = float(1).sub(x.mul(x)).sub(y.mul(y)).max(0.05).sqrt();
  return right.mul(x).add(up.mul(y)).add(front.mul(z)).mul(side).normalize();
}
