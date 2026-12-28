// Cast-iron covers and brass let into the stone.
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { TBNViewMatrix, float, fwidth, max, mix, normalize, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { INLAY, LID, inlayAtlas, lidAtlas } from './atlas.js';
import { sheets } from './sheets.js';

/** Texels of a picture per pixel. Measured on the coordinate, which runs smoothly over the screen; the width of a drawn
 *  edge itself jumps from one block of pixels to the next and gives letters stairs. */
const texels = (at, w, h) => fwidth(at.mul(vec2(w, h))).length().mul(0.5);

export function lidMaterial(kit) {
  const map = lidAtlas(), at = uv(), px = 1.4 / LID.pixels, metres = (2 * LID.frame) / LID.pixels;
  const h = texture(map, at).r.toVar(), right = texture(map, at.add(vec2(px / LID.columns, 0))).r, up = texture(map, at.add(vec2(0, px / LID.rows))).r;
  const small = kit.clouds(0.5).toVar(), broad = kit.clouds(3).g, grain = texture(sheets.grain.texture, at.mul(vec2(3, 1.5))).toVar();
  const soft = texels(at, LID.pixels * LID.columns, LID.pixels * LID.rows).mul(0.12).clamp(0.05, 0.3), proud = smoothstep(float(0.68).sub(soft), float(0.68).add(soft), h).toVar(), hole = smoothstep(0.2, 0.02, h);
  // Tyres and soles keep the raised parts bright; dirt and rust sit in the low ones.
  const low = mix(vec3(0.036, 0.037, 0.039), vec3(0.06, 0.047, 0.039), smoothstep(0.35, 0.8, small.g.mul(0.35).add(grain.a.mul(0.65)))).mul(mix(0.55, 1.4, grain.r));
  const high = mix(vec3(0.13, 0.133, 0.14), vec3(0.23, 0.235, 0.245), broad).mul(mix(0.7, 1.2, grain.b));
  const m = new MeshStandardNodeMaterial();
  m.colorNode = mix(mix(low, high, proud), vec3(0.008), hole);
  const slope = vec2(h.sub(right), h.sub(up)).mul(0.0065 / (1.4 * metres)).add(grain.rg.sub(0.6).mul(0.25));
  m.normalNode = TBNViewMatrix.mul(normalize(vec3(slope, 1))).normalize();
  m.metalnessNode = proud.mul(0.55).add(0.1);
  m.roughnessNode = mix(float(0.86), float(0.5), proud).add(small.r.sub(0.5).mul(0.2)).clamp(0.25, 1);
  m.aoNode = mix(0.35, 1, smoothstep(0.1, 0.6, h));
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
  return m;
}

export function inlayMaterial(kit) {
  const v = texture(inlayAtlas(), uv()).r.toVar(), soft = texels(uv(), INLAY.w, INLAY.h).mul(0.1).clamp(0.04, 0.45).toVar();
  const cut = (edge) => smoothstep(float(edge).sub(soft), float(edge).add(soft), v);
  const brass = cut(0.5).toVar(), seam = cut(0.2);
  const small = kit.clouds(0.37).toVar(), medium = kit.clouds(1.7).g, grain = texture(sheets.grain.texture, uv().mul(9)).g;
  // Feet polish the face; the rim, where no sole reaches, stays brown.
  const worn = smoothstep(0.3, 0.7, medium.mul(0.6).add(small.g.mul(0.4))).mul(smoothstep(0.5, 0.95, v).mul(0.6).add(0.4)).mul(0.6).add(0.4).toVar();
  const metal = mix(vec3(0.2, 0.125, 0.05), vec3(0.8, 0.53, 0.2), worn).mul(mix(0.8, 1.1, grain));
  const m = new MeshStandardNodeMaterial();
  m.colorNode = mix(vec3(0.018, 0.016, 0.014), metal, brass);
  m.metalnessNode = brass.mul(mix(0.55, 0.92, worn));
  m.roughnessNode = mix(float(0.9), mix(0.62, 0.36, worn).add(small.r.sub(0.5).mul(0.16)), brass).clamp(0.2, 1);
  m.opacityNode = max(seam.mul(0.92), brass);
  m.transparent = true;
  m.depthWrite = false;
  m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -6;
  return m;
}
