// Fallen leaves and the shadows under them. Shadow maps cannot see something two centimetres high, so each leaf is
// drawn a second time, pressed flat along the sun's direction, and multiplied onto the paving.
import { CustomBlending, DoubleSide, MeshStandardNodeMaterial, SrcColorFactor, ZeroFactor, AddEquation, OneFactor } from 'three/webgpu';
import {
  Fn, atan, attribute, cameraPosition, cameraViewMatrix, cos, faceDirection, float, floor, fract, fwidth, luminance, max, mix, normalGeometry, output, positionGeometry, positionPrevious,
  positionWorld, renderGroup, sin, smoothstep, texture, uniform, uv, varying, vec3, vec4,
} from 'three/tsl';
import { SUN_DIRECTION } from '../../../engine/sky.js';
import { linear } from '../../../geometry/colour.js';
import { LEAF } from '../leaves/shape.js';
import { litterTexture } from '../litter.js';

const FULL = 8, THIN = 0.07, FADE = 0.15;
/** Share of the leaves still drawn at a distance; the shader below has the same formula. */
export const share = (metres) => Math.max(THIN, Math.min(1, FULL / Math.max(metres, 0.01))) * (1 + FADE);
export const breeze = { now: uniform(0).setGroup(renderGroup), before: uniform(0).setGroup(renderGroup) };

const place = attribute('leafAt', 'vec4'), pose = attribute('leafPose', 'vec4'), look = attribute('leafLook', 'vec4');
const SUN = vec3(...SUN_DIRECTION.toArray()), BROWN = vec3(...linear('#7a4a1e')), STEM = vec3(...linear('#b98d2c'));

/** Roll, then pitch, then yaw. */
function turned(v, pitch, roll, yaw) {
  const a = vec3(v.x.mul(cos(roll)).sub(v.y.mul(sin(roll))), v.x.mul(sin(roll)).add(v.y.mul(cos(roll))), v.z).toVar();
  const b = vec3(a.x, a.y.mul(cos(pitch)).sub(a.z.mul(sin(pitch))), a.y.mul(sin(pitch)).add(a.z.mul(cos(pitch)))).toVar();
  return vec3(b.x.mul(cos(yaw)).add(b.z.mul(sin(yaw))), b.y, b.z.mul(cos(yaw)).sub(b.x.mul(sin(yaw))));
}

/** Where a point of a leaf is at a time. A few are carried along the street in fits and starts, then settle and begin again. */
function lying(t, normal = null) {
  const loose = look.zw.length().toVar(), phase = fract(place.w.mul(3.7).add(look.x.mul(11))).toVar();
  const cycle = fract(t.div(46).add(phase)).mul(9).toVar(), hop = floor(cycle).add(smoothstep(0.55, 0.95, fract(cycle))).mul(0.42).toVar();
  const moving = smoothstep(0.55, 0.65, fract(cycle)).mul(smoothstep(0.98, 0.85, fract(cycle))).mul(loose).toVar();
  const shown = mix(1, smoothstep(0, 0.25, cycle).mul(smoothstep(9, 8.75, cycle)), loose);
  const keep = float(FULL).div(cameraPosition.xz.sub(place.xz).length().max(0.01)).clamp(THIN, 1).toVar();
  const present = keep.mul(1 + FADE).sub(look.y).div(FADE).clamp(0, 1);
  const size = look.x.mul(present).mul(keep.pow(-0.42)).mul(shown).toVar();
  const stir = sin(t.mul(6.1).add(phase.mul(40))).mul(sin(t.mul(0.31).add(place.x.mul(0.09)).add(place.z.mul(0.07))).max(0).pow(3)).mul(0.13);
  const pitch = pose.x.add(stir.mul(phase.greaterThan(0.6).select(1, 0))).add(moving.mul(sin(hop.mul(21))).mul(0.8)), roll = pose.y.add(moving.mul(cos(hop.mul(17))).mul(0.6)), yaw = place.w.add(hop.mul(loose).mul(5));
  if (normal) return turned(vec3(normal.x.mul(pose.z), normal.y, normal.z.mul(pose.z)).normalize(), pitch, roll, yaw);
  const p = vec3(positionGeometry.x, positionGeometry.y.mul(pose.z), positionGeometry.z).mul(size);
  const path = look.zw.mul(hop).mul(1.4);
  return turned(p, pitch, roll, yaw).add(vec3(place.x.add(path.x), place.y.add(pose.w.mul(size.min(1.3))).add(moving.mul(0.05)), place.z.add(path.y)));
}

/** Where a pixel is on the fan: across it (-1..1), and out from its foot (1 = the edge of the leaf). Two lobes, a notch
 *  between them and a wavy rim, all a little different on every leaf. */
function onLeaf() {
  const kind = varying(fract(place.w.mul(vec3(5.31, 9.77, 17.3))), 'v_leafKind');
  const across = atan(positionGeometry.x, positionGeometry.z).div(LEAF.half).toVar();
  const flank = across.abs().min(0.999).pow(7).oneMinus().pow(0.3);
  const notch = across.add(kind.x.sub(0.5).mul(0.2)).abs().div(mix(0.12, 0.3, kind.y)).oneMinus().max(0).pow(1.5).mul(mix(-0.15, 0.68, kind.z).max(0.04));
  const waves = sin(across.mul(7).add(kind.x.mul(40))).mul(0.045).add(sin(across.mul(21).add(kind.y.mul(60))).mul(0.018));
  return { across, kind, out: positionGeometry.xz.length().div(LEAF.radius).div(flank.mul(notch.oneMinus()).mul(waves.add(0.985)).max(0.02)).toVar() };
}

export function leafMaterial() {
  const m = new MeshStandardNodeMaterial(), up = varying(vec3(), 'v_leafUp'), tint = varying(attribute('leafTint', 'vec4'), 'v_leafTint');
  m.side = DoubleSide;
  m.positionNode = Fn((_, builder) => {
    up.assign(lying(breeze.now, normalGeometry));
    if (builder.needsPreviousData()) positionPrevious.assign(lying(breeze.before));
    return lying(breeze.now);
  })();
  const { across, kind, out } = onLeaf(), stem = uv().y.lessThan(-0.05), pixel = fwidth(across);
  const folds = (n, shift) => sin(across.mul(n).add(shift)).mul(smoothstep(1.4, 0.4, pixel.mul(n))); // only as fine as the pixels allow
  const pleats = folds(95, 0).mul(0.13).add(folds(15, kind.y.mul(6.28)).mul(0.1)).add(folds(34, kind.z.mul(6.28)).mul(0.06)).add(0.97);
  const body = tint.rgb.mul(tint.rgb).mul(pleats).mul(mix(0.78, 1.04, smoothstep(0, 0.6, out))).mul(mix(1, 0.8, smoothstep(0.9, 1, out)));
  const ragged = sin(across.mul(11).add(tint.a.mul(31))).mul(0.07).add(sin(across.mul(30).add(tint.r.mul(50))).mul(0.04));
  const scorched = smoothstep(float(1.02).sub(tint.a.mul(0.36)), float(1.1).sub(tint.a.mul(0.32)), out.add(ragged));
  m.maskNode = stem.or(out.lessThan(1));
  m.colorNode = stem.select(STEM, mix(body, BROWN, scorched.mul(0.85))).mul(mix(0.72, 1, smoothstep(-0.2, 0.2, faceDirection)));
  m.normalNode = cameraViewMatrix.transformDirection(up.normalize().mul(faceDirection));
  m.roughnessNode = float(0.58);
  m.metalnessNode = float(0);
  m.receivedShadowPositionNode = positionWorld.add(SUN.mul(0.05));
  return m;
}

export function leafShadowMaterial() {
  const m = new MeshStandardNodeMaterial();
  m.side = DoubleSide;
  m.positionNode = Fn((_, builder) => {
    const pressed = (t) => { const p = lying(t).toVar(); return vec3(p.xyz.sub(SUN.mul(p.y.sub(place.y).max(0).div(SUN.y)))).add(vec3(0, 0.0015, 0)); };
    if (builder.needsPreviousData()) positionPrevious.assign(pressed(breeze.before));
    return pressed(breeze.now);
  })();
  m.maskNode = onLeaf().out.lessThan(1);
  // A white floor would look like `output` here; from its brightness we know whether the sun reaches this spot.
  m.colorNode = vec3(1);
  m.normalNode = cameraViewMatrix.transformDirection(vec3(0, 1, 0));
  m.roughnessNode = float(1);
  m.metalnessNode = float(0);
  m.receivedShadowPositionNode = positionWorld.add(SUN.mul(0.05));
  m.outputNode = vec4(mix(vec3(0.78, 0.79, 0.81), vec3(0.24, 0.27, 0.33), smoothstep(0.24, 0.5, luminance(output.rgb))), 1);
  m.transparent = true;
  m.depthWrite = false;
  m.blending = CustomBlending;
  m.blendEquation = AddEquation;
  m.blendSrc = ZeroFactor; m.blendDst = SrcColorFactor;
  m.blendSrcAlpha = ZeroFactor; m.blendDstAlpha = OneFactor;
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
  return m;
}

/** The matted layer below the loose leaves (see ../litter.js). */
export function litterMaterial() {
  const t = texture(litterTexture(), uv()).toVar(), thick = attribute('color', 'vec4').a, soft = fwidth(t.a).clamp(0.03, 0.5);
  const there = smoothstep(soft.negate(), soft, t.a.sub(float(1.02).sub(thick.mul(1.02)))).mul(smoothstep(0.02, 0.1, t.a));
  const m = new MeshStandardNodeMaterial();
  m.colorNode = t.rgb.pow(2.2).mul(0.9);
  m.roughnessNode = float(0.8);
  m.metalnessNode = float(0);
  m.opacityNode = there.mul(0.96);
  m.transparent = true;
  m.depthWrite = false;
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
  return m;
}
