// Leaves, bark and everything green. `ginkgo_leaves`, `ginkgo_bark` and `ginkgo_falling` are drawn many trees at a time:
// `place` (x, y, z, size), `turn` (cosine, sine, phase, how far its leaves have turned) and `dress` (how much they differ, how high above
// its foot the sun comes over the roofs, and how much higher a metre further toward the street) belong to a tree, the rest to its geometry.
// `foliage` and `leaf_litter` go through Batch. See src/world/trees/.
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  Fn, attribute, cameraViewMatrix, cross, dot, faceDirection, float, floor, fract, mix, normalGeometry, normalLocal, normalMap, normalWorldGeometry,
  positionGeometry, positionPrevious, positionWorld, sin, cos, exp, smoothstep, texture, uv, varying, vec2, vec3, vec4, select,
} from 'three/tsl';
import ginkgo from '../../../assets/foliage/ginkgo.json';
import plants from '../../../assets/foliage/plants.json';
import { SUN_DIRECTION } from '../../engine/sky.js';
import { linear } from '../../geometry/colour.js';
import { air, gust, push, turnY } from '../../world/trees/air.js';
import { TURNING } from '../../world/trees/dress.js';
import { LeafMaterial, SUNLIGHT, cardNormal, cutout, facingViewer, hue } from '../../world/trees/leaflight.js';
import { FADE, FULL, THIN } from '../../world/trees/thinning.js';

const FOLDER = '/assets/foliage/';
const toSun = (metres) => positionWorld.add(vec3(...SUN_DIRECTION.toArray()).mul(metres));
const inView = (world) => cameraViewMatrix.transformDirection(world);
const c3 = (hex) => vec3(...linear(hex));

/** The colour of a leaf that has turned so far: green, lemon, gold, amber, scarlet, dark red. */
const ripened = (t) => TURNING.slice(1).reduce((c, [to, hex], i) => mix(c, c3(hex), t.sub(TURNING[i][0]).div(to - TURNING[i][0]).clamp()), c3(TURNING[0][1]));

/** Leaves turn from the margin inwards, each at its own moment. `edge`, `own`, `shade`: see leafpainter.py; `card` differs per spray;
 *  `ripe`: how far the tree has turned, `spread`: how much its leaves differ, `dry`: how long this one has lain on the ground, all 0..1. */
const leafColour = Fn(([edge, own, shade, ripe, spread, card, dry]) => {
  const turned = ripe.add(own.sub(0.5).mul(0.9).add(card.sub(0.5).mul(1.1)).mul(spread)).add(edge.sub(0.6).mul(0.14)), luck = fract(own.mul(7.3).add(card.mul(3.1)));
  // Every few leaves one is duller: without them a crown in the sun looks like popcorn.
  const c = ripened(turned).mul(mix(0.6, 1.06, smoothstep(0, 0.55, luck))).toVar();
  c.assign(mix(c, c3('#8a5a26').mul(mix(0.6, 1.25, card)), dry.mul(0.9)));
  const scorched = smoothstep(0.92, 1, edge.add(own.sub(0.8).mul(0.35)).add(dry.mul(0.12)));
  c.assign(mix(c, c3('#7a4a1e'), scorched.mul(0.8)));
  c.mulAssign(shade.pow(1.3).mul(1.08));
  return mix(c3('#6b5746'), c, smoothstep(0.2, 0.4, shade));
});
const THROUGH = vec3(1.12, 1, 0.5); // what a leaf does to the light it lets pass: warmer and stronger than what it throws back
const AMONG = SUNLIGHT.mul(vec3(0.54, 0.45, 0.24)); // sunlight after it has come through other leaves

function ginkgoLeaves(kit) {
  const leafMap = kit.load(`${FOLDER}ginkgo_leaf.png`, { repeat: false }), normals = kit.load(`${FOLDER}ginkgo_normal.png`, { repeat: false });
  const place = attribute('place', 'vec4'), turn = attribute('turn', 'vec4'), dress = attribute('dress', 'vec4'), foot = attribute('foot', 'vec4'), sway = attribute('sway', 'vec4'), crown = attribute('crown', 'vec4');
  const right = varying(vec3(), 'v_right'), up = varying(vec3(), 'v_up'), out = varying(vec4(), 'v_out'), mood = varying(vec4(), 'v_mood'), bough = varying(vec3(), 'v_bough');
  const m = new LeafMaterial();
  m.positionNode = Fn((_, builder) => {
    // Far trees have fewer, bigger sprays: those at the end of the queue shrink away, the others grow to make up for it.
    const distance = air.viewer.xz.sub(place.xz).length();
    const keep = float(FULL).div(distance.max(0.01)).clamp(THIN, 1).toVar();
    const present = keep.mul(1 + FADE).sub(foot.w).div(FADE).clamp(0, 1);
    const size = present.mul(keep.inverseSqrt()).mul(place.w);
    const c = turn.x, s = turn.y, phase = fract(sway.z.add(turn.z)).toVar();
    const root = turnY(foot.xyz, c, s).mul(place.w).add(place.xyz).toVar();
    const card = turnY(positionGeometry, c, s).mul(size).toVar();

    const q = attribute('frame', 'vec4').normalize().toVar();
    const x = vec3(float(1).sub(q.y.mul(q.y).add(q.z.mul(q.z)).mul(2)), q.x.mul(q.y).add(q.w.mul(q.z)).mul(2), q.x.mul(q.z).sub(q.w.mul(q.y)).mul(2));
    const y = vec3(q.x.mul(q.y).sub(q.w.mul(q.z)).mul(2), float(1).sub(q.x.mul(q.x).add(q.z.mul(q.z)).mul(2)), q.y.mul(q.z).add(q.w.mul(q.x)).mul(2));
    const r = turnY(x, c, s).toVar(), u = turnY(y, c, s).toVar();
    right.assign(r); up.assign(u);
    out.assign(vec4(turnY(crown.xyz, c, s), fract(turn.z.mul(9.7))));
    mood.assign(vec4(crown.w, sway.w, turn.w, distance));
    const at = foot.xyz.mul(vec3(3.1, 3.7, 3.3)).add(turn.z.mul(20)); // boughs about a metre wide, some in front and some behind
    const clump = smoothstep(-0.55, 0.45, sin(at.x.add(sin(at.y))).add(sin(at.y.add(at.z.mul(0.6)))).add(sin(at.z.sub(at.x.mul(0.5)))).div(2));
    const above = root.y.sub(place.y).sub(dress.y).sub(dress.z.mul(foot.z.mul(place.w))); // the line up to which the houses keep the sun away
    bough.assign(vec3(clump, smoothstep(-0.9, 0.9, above), dress.x));

    const posed = (t) => {
      const strength = gust(root, t).mul(0.94).add(0.06);
      const a = sin(t.mul(5.2).add(sway.w.mul(40)).add(phase.mul(17))).mul(strength).mul(0.2), b = sin(t.mul(3.9).add(sway.w.mul(71))).mul(strength).mul(0.16);
      return root.add(card).add(cross(u, card).mul(a)).add(cross(r, card).mul(b)).add(push(root, sway.x, sway.y, phase, t));
    };
    if (builder.needsPreviousData()) positionPrevious.assign(posed(air.before));
    return posed(air.now);
  })();

  // Far away a leaf is smaller than a pixel and would blink while one walks. There sprays are cut out as a whole, and what is light
  // or dark is a bough and not each spray for itself.
  const far = smoothstep(10, 30, mood.w).toVar();
  const { level, sample, cut } = cutout(leafMap, uv(), ginkgo, mix(0.4, -1, far));
  const flat = cross(right, up).normalize();
  const eye = air.viewer.sub(positionWorld).normalize();
  m.maskNode = sample.a.greaterThan(cut.add(smoothstep(0.22, 0.04, dot(flat, eye).abs()).mul(0.5))); // cards seen edge-on are not lines
  m.maskShadowNode = sample.a.greaterThan(cut);

  const n = texture(normals, uv()).level(level).toVar(), nx = n.x.mul(2).sub(1), ny = n.y.mul(2).sub(1);
  const blade = right.mul(nx).add(up.mul(ny)).add(flat.mul(float(1).sub(nx.mul(nx)).sub(ny.mul(ny)).max(0.05).sqrt())).normalize().mul(faceDirection);
  m.normalNode = inView(blade.add(out.xyz.normalize().mul(smoothstep(6, 40, mood.w).mul(0.6).add(0.2))).normalize()); // far leaves are smaller than a pixel: there the crown as a whole turns to the light

  const clump = bough.x, open = mood.x, chance = fract(mood.y.mul(5.3)); // some sprays hang in the shade of others
  const ripe = mood.z.add(out.w.sub(0.5).mul(0.06)).add(open.sub(0.7).mul(bough.z).mul(0.9)); // the outside turns first, and keeps yellow within
  const colour = leafColour(sample.r, sample.g, sample.b, ripe, bough.z, mood.y, float(0)).toVar();
  m.colorNode = colour;
  m.throughNode = colour.mul(THROUGH).mul(n.z);
  m.roughnessNode = float(0.5);
  m.glossNode = mix(0.6, 0.2, far); // the glint of a leaf is even smaller than the leaf
  // Even the deepest leaf sees some sky between the others. Boughs in front are lighter than the hollows between them.
  const pocket = mix(mix(0.3, 1.14, smoothstep(0.05, 0.75, chance)), 0.86, far.mul(0.75)).mul(mix(clump.mul(0.5).add(0.58), clump.mul(0.8).add(0.4), far));
  m.aoNode = mix(0.16, 0.84, open.mul(open)).mul(pocket);
  m.aroundNode = hue(colour).mul(vec3(0.94, 0.88, 0.7)); // light that has been from leaf to leaf takes on their colour, and none of them is brown
  // Seen with the sun in one's back a far crown is lit all over and looks flat: its hollows get less sun, what sticks out more.
  const turned = dot(out.xyz.normalize(), vec3(...SUN_DIRECTION.toArray())).mul(0.5).add(0.5).toVar();
  const reached = open.mul(0.34).add(turned.mul(0.22)).add(mix(clump.mul(0.24).add(chance.mul(0.2)), clump.mul(0.38).add(chance.mul(0.06)), far)); // 0..1
  m.sunNode = mix(float(1), smoothstep(0.42, 0.74, reached).mul(1.2).add(0.16), smoothstep(3, 20, mood.w).mul(0.95));
  // The way of the light through the crown: short where a spray looks at the sun from the outside, long on the far side of the crown.
  const way = turned.oneMinus().mul(1.9).add(open.oneMinus().mul(1.5));
  m.amongNode = AMONG.mul(exp(way.negate())).mul(pocket).mul(bough.y);
  m.receivedShadowPositionNode = toSun(0.05);
  m.userData.bounce = [0.42, 0.28, 0.035]; // for the light bake
  return m;
}

const PIXEL = 0.0007; // half a pixel at a distance of a metre

function ginkgoBark(kit) {
  const albedo = kit.load(`${FOLDER}bark_albedo.jpg`, { srgb: true }), relief = kit.load(`${FOLDER}bark_normal.jpg`), orm = kit.load(`${FOLDER}bark_orm.jpg`);
  const place = attribute('place', 'vec4'), turn = attribute('turn', 'vec4'), dress = attribute('dress', 'vec4'), wood = attribute('wood', 'vec4'), sway = attribute('sway', 'vec4');
  const m = new MeshStandardNodeMaterial();
  const kind = varying(vec4(), 'v_kind'), lit = varying(float(), 'v_lit'), around = varying(vec4(), 'v_around');
  m.positionNode = Fn((_, builder) => {
    const c = turn.x, s = turn.y, distance = air.viewer.xz.sub(place.xz).length();
    // Fine twigs never get much thinner than a pixel, until they vanish where the next simpler geometry takes over.
    const radius = wood.x.max(distance.mul(0.0004).min(wood.x.mul(2.4))).mul(smoothstep(wood.y, wood.y.mul(0.8), distance));
    const p = positionGeometry.add(normalGeometry.mul(radius.sub(wood.x)));
    const at = turnY(p, c, s).mul(place.w).add(place.xyz).toVar(), phase = fract(sway.z.add(turn.z)).toVar();
    normalLocal.assign(turnY(normalGeometry, c, s));
    kind.assign(vec4(wood.z, wood.w, turn.z, sway.w.mul(12)));
    around.assign(vec4(ripened(turn.w).mul(0.45), wood.x.div(distance.mul(PIXEL)).clamp()));
    const high = at.y.sub(place.y);
    lit.assign(smoothstep(2.6, 5.5, high).mul(smoothstep(-0.9, 0.9, high.sub(dress.y).sub(dress.z.mul(p.z).mul(place.w)))));
    if (builder.needsPreviousData()) positionPrevious.assign(at.add(push(at, sway.x, sway.y, phase, air.before)));
    return at.add(push(at, sway.x, sway.y, phase, air.now));
  })();
  const at = uv(), o = texture(orm, at);
  const young = smoothstep(0.5, 2.2, kind.x); // twigs are smooth and tan, the trunk is furrowed and grey
  const scan = texture(albedo, at).rgb, grey = mix(scan, vec3(scan.g).mul(vec3(1.02, 1, 0.97)), 0.4), own = mix(vec3(0.17, 0.152, 0.132), grey, 0.75).mul(0.7); // the depth map darkens the furrows already
  const grown = mix(own.mul(mix(vec3(0.92, 0.9, 0.86), vec3(1.08, 1.06, 1.04), kind.z)), c3('#6f5c49').mul(own.r.mul(1.4).add(0.45)), young.mul(0.8));
  // What the rain splashes up and the soil keeps damp ends in a ragged line above the ground.
  const blotch = texture(kit.noise, at.mul(vec2(0.5, 0.65)).add(kind.z)).r.mul(0.62).add(texture(kit.noise, at.mul(vec2(2, 1.8)).add(kind.z.mul(3))).g.mul(0.38));
  const damp = smoothstep(0.42, 0.12, kind.w.add(blotch.sub(0.5).mul(0.5))).mul(smoothstep(0.9, 0.1, kind.x)).mul(0.6);
  // Lichen: pale blotches on the ridges of the north side, where the bark dries last, more on some trees than on others.
  const north = normalWorldGeometry.z.negate(), patch = smoothstep(0.55, 0.62, blotch.add(north.mul(0.08)).sub(0.02)).mul(smoothstep(0.35, 0.75, o.r)).mul(young.oneMinus()).mul(mix(0.35, 0.8, fract(kind.z.mul(7))));
  const bark = mix(grown, c3('#8f967e').mul(o.r.mul(0.6).add(0.4)), patch).mul(mix(vec3(1), vec3(0.4, 0.37, 0.33), damp));
  // A twig that fills a fifth of a pixel may only give it a fifth of its colour, the rest is leaves: else it blinks while one walks.
  m.colorNode = mix(around.rgb, bark, around.w);
  m.emissiveNode = m.colorNode.mul(AMONG).mul(lit).mul(mix(0.16, 0.4, young)).div(Math.PI); // boughs stand in the golden light of the leaves around them, the stem less so
  m.roughnessNode = o.g.sub(damp.mul(0.25));
  m.aoNode = o.r;
  m.normalNode = normalMap(texture(relief, at), vec2(mix(1, 0.4, young)));
  m.userData.bounce = [0.13, 0.11, 0.09];
  return m;
}

/** Cards from the plant atlas. Batch tint colours petals and red ivy; the 4th vertex colour is 0 at the root, 1 at the tips. */
function foliage(kit) {
  const colour = kit.load(`${FOLDER}plants_colour.png`, { srgb: true, repeat: false }), normals = kit.load(`${FOLDER}plants_normal.png`, { repeat: false });
  const free = attribute('color', 'vec4').a;
  const m = new LeafMaterial();
  m.positionNode = Fn((_, builder) => {
    const at = positionGeometry, phase = fract(at.x.mul(0.37).add(at.z.mul(0.61)).add(at.y.mul(0.2)));
    const bent = (t) => at.add(push(at, float(0), free.mul(free).mul(0.5), phase, t));
    if (builder.needsPreviousData()) positionPrevious.assign(bent(air.before));
    return bent(air.now);
  })();
  const { level, sample, cut } = cutout(colour, uv(), plants);
  m.maskNode = sample.a.greaterThan(cut.add(smoothstep(0.32, 0.1, facingViewer()).mul(0.8))); // seen edge-on a card would be a smear
  m.maskShadowNode = sample.a.greaterThan(cut);
  const n = texture(normals, uv()).level(level).toVar(), petal = n.a.sub(0.25).div(0.75).clamp();
  m.normalNode = inView(cardNormal(n, uv()).add(normalWorldGeometry.mul(0.55)).normalize());
  const clump = kit.clouds(0.9).g, leaf = mix(vec3(dot(sample.rgb, vec3(0.3, 0.6, 0.1))), sample.rgb, 0.92).mul(mix(vec3(0.62, 0.66, 0.58), vec3(1.02, 0.98, 0.78), clump));
  // Between petals light is thrown back and forth and takes on their colour: richer in the depth, paler at the tips.
  const deep = sample.rgb.dot(vec3(0.3, 0.6, 0.1)).oneMinus(), flower = kit.paint.max(1e-4).pow(vec3(deep.sub(0.5).mul(1.1).add(1))).mul(sample.rgb);
  const c = mix(leaf, flower, petal).mul(smoothstep(-0.25, 0.55, free).mul(0.75).add(0.25)).toVar();
  m.colorNode = c;
  m.throughNode = mix(c.mul(vec3(1.25, 1.35, 0.4)), c.mul(0.6), petal).mul(n.b);
  m.roughnessNode = mix(0.55, 0.7, petal);
  m.glossNode = mix(0.2, 0.12, petal);
  m.aoNode = smoothstep(-0.2, 0.8, free).mul(0.85).add(0.1);
  m.aroundNode = hue(c).mul(0.6);
  m.receivedShadowPositionNode = toSun(0.025);
  m.userData.bounce = [0.1, 0.14, 0.04];
  return m;
}

/** Leaves on the ground. Batch tint: how dry (r), which one of its kind (g), how far it had turned (b), all 0..1. */
function leafLitter(kit) {
  const leafMap = kit.load(`${FOLDER}ginkgo_leaf.png`, { repeat: false }), normals = kit.load(`${FOLDER}ginkgo_normal.png`, { repeat: false });
  const m = new LeafMaterial();
  const { level, sample, cut } = cutout(leafMap, uv(), ginkgo);
  m.maskNode = sample.a.greaterThan(cut);
  const n = texture(normals, uv()).level(level).toVar();
  m.normalNode = inView(cardNormal(n, uv()));
  const c = leafColour(sample.r, kit.paint.g, sample.b, kit.paint.b, float(0.2), fract(kit.paint.g.mul(5.7)), kit.paint.r).toVar();
  m.colorNode = c;
  m.throughNode = c.mul(THROUGH).mul(n.z).mul(0.5);
  m.roughnessNode = mix(0.5, 0.8, kit.paint.r);
  m.receivedShadowPositionNode = toSun(0.03);
  m.userData.castShadow = false;
  return m;
}

/** Leaves on their way down. Each of a tree's leaves lets go, flutters to the ground, lies there for a while and starts again. */
function ginkgoFalling(kit) {
  const leafMap = kit.load(`${FOLDER}ginkgo_leaf.png`, { repeat: false }), normals = kit.load(`${FOLDER}ginkgo_normal.png`, { repeat: false });
  const place = attribute('place', 'vec4'), turn = attribute('turn', 'vec4');
  const m = new LeafMaterial(), own = varying(vec4(), 'v_own');
  // Not the usual sine hash: it blows up rounding differences between passes until they disagree about where a leaf is.
  const chance = (n, step, k) => fract(n.mul(step).add(turn.z.mul(k)));
  const posed = (t) => {
    const clock = t.div(mix(13, 24, fract(turn.z.mul(17.3)))).add(turn.z.mul(91.7)), count = floor(clock).toVar(), c = fract(clock).toVar();
    const a = chance(count, 0.75487767, 7.13).toVar(), b = chance(count, 0.56984029, 13.77).toVar(), d = chance(count, 0.61803399, 29.31).toVar();
    const fall = c.div(0.55).clamp(0, 1).toVar(), loose = smoothstep(1, 0.9, fall).toVar();
    const angle = a.mul(6.283), reach = b.sqrt().mul(3.1);
    const swing = vec3(sin(fall.mul(19).add(a.mul(6))), 0, cos(fall.mul(15).add(b.mul(6)))).mul(0.24);
    const flat = vec2(sin(angle).mul(reach).add(fall.mul(d).mul(1.6)), cos(angle).mul(reach.mul(0.75)).add(0.8).add(fall.mul(0.5))).toVar();
    const floorHeight = select(flat.y.greaterThan(1.05), -0.14, 0.012); // beyond the kerb lies the roadway
    const at = vec3(flat.x, mix(d.mul(4.2).add(4), floorHeight, fall), flat.y).add(swing.mul(loose));
    const spin = fall.mul(b.sub(0.5).mul(44)).add(a.mul(6.283)), tilt = sin(fall.mul(31).add(d.mul(9))).mul(1.25).mul(loose);
    const p = positionGeometry.mul(smoothstep(0, 0.015, c).mul(smoothstep(1, 0.97, c))).toVar();
    const tipped = vec3(p.x, p.y.mul(cos(tilt)).sub(p.z.mul(sin(tilt))), p.y.mul(sin(tilt)).add(p.z.mul(cos(tilt))));
    return turnY(turnY(tipped, cos(spin), sin(spin)).add(at), turn.x, turn.y).add(place.xyz);
  };
  m.positionNode = Fn((_, builder) => {
    own.assign(vec4(fract(turn.z.mul(31.7)), turn.w, fract(turn.z.mul(57.1)), 0));
    if (builder.needsPreviousData()) positionPrevious.assign(posed(air.before));
    return posed(air.now);
  })();
  const { level, sample, cut } = cutout(leafMap, uv(), ginkgo);
  m.maskNode = sample.a.greaterThan(cut);
  const n = texture(normals, uv()).level(level).toVar();
  m.normalNode = inView(cardNormal(n, uv()));
  const c = leafColour(sample.r, own.x, sample.b, own.y, float(0.2), own.z, float(0)).toVar();
  m.colorNode = c;
  m.throughNode = c.mul(THROUGH).mul(n.z);
  m.roughnessNode = float(0.5);
  m.receivedShadowPositionNode = toSun(0.04);
  return m;
}

/** Thin wrought iron. A shadow map cannot see bars of a centimetre, so in there they are a little fatter. */
function railing(kit) {
  const s = kit.surfaces.iron, map = (file, srgb) => (file ? kit.load(`/assets/surfaces/iron/${file}`, { srgb }) : null);
  const m = kit.standard({ ...s, albedo: map(s.albedo, true), normal: map(s.normal), orm: map(s.orm), roughnessMap: map(s.roughnessMap) });
  m.castShadowPositionNode = positionGeometry.add(normalGeometry.mul(0.008));
  return m;
}

export default { railing, ginkgo_leaves: ginkgoLeaves, ginkgo_bark: ginkgoBark, ginkgo_falling: ginkgoFalling, foliage, leaf_litter: leafLitter };
