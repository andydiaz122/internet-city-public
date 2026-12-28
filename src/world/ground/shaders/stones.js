// Stones underfoot: sawn and split slabs, kerbs, laid setts, and the sand and earth between them.
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { TBNViewMatrix, abs, attribute, float, fract, fwidth, max, mix, normalize, positionView, positionWorld, select, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { ARCS, CRACKS, GRAIN, GRAVEL, SETTS, sheets } from './sheets.js';

const DIRT = vec3(0.42, 0.38, 0.33), MOSS = vec3(0.06, 0.066, 0.034);

/** Flags, slabs and kerbs of every stone, told apart by the `stone` attribute (see ../paver.js). */
export function slabMaterial(kit) {
  const stone = attribute('stone', 'vec4'), kind = stone.x, seed = stone.y, polish = stone.z;
  const is = (k) => abs(kind.sub(k)).lessThan(0.5);
  const blue = is(1), granite = is(2), lime = is(3), domed = is(4);
  const at = uv().add(vec2(seed.mul(17.3), seed.mul(29.7))).toVar();
  const grain = texture(sheets.grain.texture, at.div(GRAIN)).toVar(), relief = texture(sheets.relief.texture, at.div(GRAIN)).mul(2).sub(1).toVar();
  const broad = kit.clouds(17).r.toVar(), medium = kit.clouds(2.7).g.toVar(), small = kit.clouds(0.8).g.toVar();
  const ground = positionWorld.xz, own = kit.noise ? texture(kit.noise, at.div(1.9)).g : medium; // clouds that belong to this stone alone

  // The same grain once more, coarser: what a slab shows from a few steps away, where the crystals have merged.
  const coarse = texture(sheets.grain.texture, at.yx.div(select(granite, GRAIN * 2.3, GRAIN * 4.3))).toVar();
  const mottle = select(granite, mix(0.72, 1.24, coarse.r).mul(mix(0.94, 1.06, grain.a)), mix(0.82, 1.17, select(blue, coarse.b, coarse.g)));
  const concrete = mix(0.55, 1.28, grain.g).mul(mix(0.86, 1.1, own));
  const speckled = mix(0.42, 1.42, grain.r).mul(mix(0.88, 1.12, own));
  const limestone = mix(0.72, 1.2, grain.g).mul(mix(0.88, 1.1, grain.b));
  const split = mix(0.3, 1.66, grain.b).mul(mix(0.9, 1.1, own));
  // Warning plates: domes on a 6 cm grid, polished where soles touch them. They dissolve into a tone before they can shimmer.
  const cell = fract(uv().div(0.0604)).sub(0.5), off = cell.length().mul(0.0604), calm = smoothstep(0.75, 0.3, fwidth(uv().x).add(fwidth(uv().y)).div(0.0604));
  const dome = smoothstep(0.0165, 0.0115, off), flank = smoothstep(0.0175, 0.0145, off).mul(smoothstep(0.0095, 0.0115, off)).mul(calm);
  const plate = mix(0.62, 1.25, mix(0.3, dome, calm)).mul(mix(0.7, 1.15, grain.r));
  const texel = select(domed, plate, select(blue, split, select(granite, speckled, select(lime, limestone, concrete))));
  // Iron in the bluestone rusts out in clouds.
  const rusty = smoothstep(0.55, 0.95, fract(seed.mul(7.31))); // only some stones have it
  const rust = select(blue, smoothstep(0.42, 0.82, own.mul(0.55).add(grain.a.mul(0.45))).mul(rusty).mul(0.5), 0);
  const body = mix(kit.paint, vec3(0.16, 0.125, 0.1), rust).mul(texel).mul(mottle).mul(mix(0.93, 1.07, broad)).mul(mix(0.94, 1.06, medium));

  const dirt = smoothstep(0.05, 1, kit.grime.mul(1.15).add(small.sub(0.5).mul(kit.grime.mul(0.8).min(0.4)))).toVar();
  // Spills and damp: blots with an edge, not clouds.
  const spill = kit.clouds(2.3).r.mul(0.62).add(small.mul(0.22)).add(own.mul(0.16)).toVar(), stain = smoothstep(0.595, 0.655, spill).mul(0.48).add(smoothstep(0.48, 0.74, spill).mul(0.52)).mul(select(granite, 0.1, select(lime, 0.14, select(blue, 0.2, 0.15))));
  // Along the houses where it drips, and on kerbs where tyres have rubbed.
  const soiled = smoothstep(0.42, 1.02, stone.w.add(small.sub(0.5).mul(0.55)).add(medium.sub(0.5).mul(0.35))).mul(select(granite, 0.66, 0.46)).toVar();
  const gum = smoothstep(0.55, 0.42, texture(sheets.cracks.texture, ground.div(CRACKS)).a).mul(select(granite, 0, 0.58));
  const mossy = smoothstep(0.36, 0.66, kit.grime).mul(smoothstep(0.5, 0.7, medium)).mul(0.6);
  const m = new MeshStandardNodeMaterial();
  m.colorNode = mix(body.mul(mix(vec3(1), DIRT, dirt)).mul(float(1).sub(stain)).mul(float(1).sub(soiled)), MOSS, mossy).mul(float(1).sub(gum));
  const bump = cell.div(cell.length().max(1e-3)).mul(flank).mul(0.95);
  const slope = select(blue, relief.zw, relief.xy.mul(select(granite, 0.75, 0.6))).mul(float(1).sub(polish.mul(0.6))).add(select(domed, bump, vec2(0)));
  m.normalNode = TBNViewMatrix.mul(normalize(vec3(slope, 1))).normalize();
  const rough = select(blue, 0.7, select(granite, 0.74, 0.88));
  m.roughnessNode = mix(float(rough).sub(polish.mul(0.32)).add(own.sub(0.5).mul(0.14)), 0.95, max(dirt, gum).mul(0.6)).clamp(0.2, 1);
  m.metalnessNode = float(0);
  return m;
}

/** For what lies a few millimetres under something else: it must never win from far away. */
function below(m, factor) {
  m.polygonOffset = true; m.polygonOffsetFactor = factor; m.polygonOffsetUnits = 4;
  return m;
}

function laid(kit, colours, reliefs, metres) {
  const at = uv().div(metres), c = texture(colours.texture, at).toVar(), r = texture(reliefs.texture, at).toVar();
  const broad = kit.clouds(15).r, medium = kit.clouds(2.3).g.toVar(), joint = r.b.oneMinus();
  const dirt = smoothstep(0.1, 0.9, kit.grime.mul(1.2).add(medium.sub(0.5).mul(kit.grime))).toVar();
  const moss = joint.mul(smoothstep(0.62, 0.84, medium)).mul(0.4);
  const m = new MeshStandardNodeMaterial();
  m.colorNode = mix(c.rgb.mul(c.rgb).mul(kit.paint).mul(mix(0.84, 1.16, broad)).mul(mix(0.88, 1.12, medium)).mul(mix(vec3(1), DIRT, dirt)), MOSS, moss);
  m.normalNode = TBNViewMatrix.mul(normalize(vec3(r.rg.mul(2).sub(1), 1))).normalize();
  m.roughnessNode = mix(float(0.95), mix(0.52, 0.72, r.a), r.b).add(dirt.mul(0.25)).clamp(0.2, 1);
  m.aoNode = mix(0.5, 1, r.b);
  m.metalnessNode = float(0);
  return m;
}
/** Setts in straight courses; uv.x runs across the courses. */
export const settMaterial = (kit) => below(laid(kit, sheets.setts, sheets.settsRelief, SETTS.size), 1); // the asphalt laps over them
/** Setts in segmental arcs, the paving of European market squares. */
export const arcMaterial = (kit) => below(laid(kit, sheets.arcs, sheets.arcsRelief, ARCS.size), 1.5); // the bed under the cut stones of the square

/** Sand in the joints, earth on the empty lots. */
export function earthMaterial(kit) {
  // From far away only the average is left, or the repeating pictures would draw stripes to the horizon.
  const close = smoothstep(55, 12, positionView.z.negate()).toVar(), at = uv().div(GRAVEL);
  const broad = mix(0.5, kit.clouds(7.3).r, close), medium = mix(0.5, kit.clouds(2.9).g, close).toVar(), small = kit.clouds(0.9).g;
  // Two layers of the same sheet, one larger and turned, so its seams and favourite stones do not line up.
  const which = smoothstep(0.42, 0.58, small).toVar(), one = texture(sheets.gravel.texture, at), two = texture(sheets.gravel.texture, at.yx.mul(vec2(-0.71, 0.71)).add(0.37));
  const g = mix(one, two, which).toVar(), slopes = mix(one.xy.mul(2).sub(1), two.yx.mul(2).sub(1).mul(vec2(1, -1)), which);
  const light = mix(0.4, g.b, close).toVar(), stone = g.a.mul(close).mul(0.6);
  const open = smoothstep(0.01, 0.05, kit.paint.g).toVar(), green = smoothstep(0.54, 0.74, medium).mul(g.a.oneMinus()).mul(0.7).mul(open); // nothing grows in joints and pits
  const m = new MeshStandardNodeMaterial();
  const earth = mix(kit.paint.mul(2.6), kit.paint.g.mul(vec3(2.35, 2.45, 2.6)), stone).mul(light).mul(mix(0.66, 1.28, broad)).mul(mix(0.8, 1.16, medium));
  m.colorNode = mix(earth, MOSS.mul(light.mul(3)), green).mul(mix(vec3(1), DIRT, kit.grime));
  m.normalNode = TBNViewMatrix.mul(normalize(vec3(slopes.mul(close), 1))).normalize();
  m.roughnessNode = float(0.97);
  m.metalnessNode = float(0);
  return below(m, 2); // the stones lie on it
}
