// Asphalt with a history. The grain comes from a photograph; everything that happened to it later comes from the road
// map (see ../roadMap.js); the paint is drawn from its measurements, so it stays sharp at any distance.
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { TBNViewMatrix, abs, exp, float, floor, fract, fwidth, max, min, mix, normalize, pow, select, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { CROSSING, GUTTER, LINE, ROAD } from '../layout.js';
import { AGES, ROAD_MAP, roadMap } from '../roadMap.js';
import { CRACKS, SETTS, sheets } from './sheets.js';

const TILE = 2.6; // metres the photograph covers
const CLEAN = [0.172, 0.31]; // the part of its width that has no crack of its own: start and width
const BASE = 2.5; // how much lighter dry, bleached asphalt is than the wet one in the photograph
const MEAN = 0.113, BLUR = 7; // its average brightness, and the mip level at which only its large blotches are left
const TAR = vec3(0.017, 0.017, 0.0185), PAINT = vec3(0.6, 0.625, 0.64), DUST = vec3(0.15, 0.135, 0.115);

/** Position in the photograph for a point in metres, folding back and forth across its clean part. */
function photo(p) {
  const x = p.x.div(CLEAN[1] * TILE), odd = floor(x).mod(2), f = fract(x);
  return { at: vec2(mix(f, f.oneMinus(), odd).mul(CLEAN[1]).add(CLEAN[0]), p.y.div(TILE)), hand: float(1).sub(odd.mul(2)) };
}

/** 1 inside, 0 outside, with an edge as soft as the pixel is wide. */
const inside = (d, soft = 0.002) => { const w = max(fwidth(d), soft); return smoothstep(w.negate(), w, d); };

/** What the asphalt is like at one place, for the road itself and for the paint on it (paint.js): its stones, what has been cut
 *  and sealed, where it has cracked and where the tyres run. `at` = [right of the middle, metres from the square + 200 per street]. */
export function asphalt(kit, at) {
  const albedo = kit.load('/assets/surfaces/asphalt/albedo.jpg', { srgb: true }), street = floor(at.y.div(ROAD_MAP.apart)).toVar();
  const t = at.x, s = at.y.sub(street.mul(ROAD_MAP.apart)).toVar();
  const broad = kit.clouds(23).r.toVar(), medium = kit.clouds(3.3).g.add(kit.clouds(8.9).b).mul(0.7).sub(0.2).clamp(0, 1).toVar(), small = kit.clouds(0.62).toVar();

  // Two copies of the photograph lying crosswise, patched together, so no pattern repeats.
  const A = photo(vec2(t, s)), B = photo(vec2(s.mul(1.07).add(3.1), t.mul(0.94).add(1.7)));
  const which = smoothstep(0.4, 0.6, kit.clouds(2.1).g).toVar();
  // Divided by its own blur: the photograph gives the grain only, or its blotches would tile the street like a carpet.
  const blotches = mix(texture(albedo, A.at).level(BLUR).g, texture(albedo, B.at).level(BLUR).g, which);
  const stones = mix(texture(albedo, A.at).rgb, texture(albedo, B.at).rgb, which).mul(float(MEAN).div(blotches).clamp(0.6, 1.6)).toVar();
  const light = stones.g; // 0.05 to 0.35: binder between the stones, bright chips on top

  const ragged = small.rg.sub(0.5).mul(vec2(0.022 / ROAD_MAP.metres, 0.022 / (8 * ROAD)));
  const here = vec2(s.div(ROAD_MAP.metres), t.div(2 * ROAD).add(0.5).add(street).div(4)).add(ragged).toVar();
  const map = texture(roadMap(), here).toVar();
  const seam = map.r.mul(2).sub(1).mul(ROAD_MAP.reach).add(small.g.sub(0.5).mul(0.008)).toVar();
  const cut = map.g.mul(2).sub(1).mul(ROAD_MAP.reach).toVar();
  const refilled = inside(cut).toVar();
  const sealed = smoothstep(0.024, 0.008, abs(cut)).mul(smoothstep(0.32, 0.5, medium)).mul(0.8);
  const tar = max(inside(seam).mul(mix(0.75, 1, small.r)), sealed).toVar();

  // Rubber polishes two tracks.
  const lane = abs(t.add(medium.sub(0.5).mul(0.22))), track = exp(lane.sub(0.8).div(0.24).pow(2).negate()).mul(mix(0.55, 1, broad)).toVar();

  const crazed = map.a.mul(smoothstep(0.2, 0.5, medium)).toVar(), net = texture(sheets.cracks.texture, at.div(CRACKS)).toVar();
  const wide = net.r.mul(0.05).sub(crazed.mul(0.0095).sub(0.0014)), fine = net.g.mul(0.03).sub(crazed.mul(0.0066).sub(0.0022));
  const crack = max(inside(wide.negate(), 0.0016), inside(fine.negate(), 0.0014).mul(0.75)).mul(smoothstep(0.08, 0.25, crazed)).toVar();

  // Where the road is old enough the asphalt has worn through to the setts it was poured over, first where the wheels run.
  const age = select(street.lessThan(0.5), s, AGES.usual).toVar(), thin = medium.mul(0.62).add(broad.mul(0.2)).add(small.g.mul(0.24)).add(track.mul(0.06));
  const torn = thin.sub(mix(0.95, 0.5, smoothstep(AGES.torn, AGES.gone, age))).toVar(), hole = inside(torn, 0.004).mul(smoothstep(AGES.torn - 4, AGES.torn, age)).toVar();
  const setts = texture(sheets.settsRelief.texture, vec2(t, s).div(SETTS.size)).toVar();
  return { t, s, street, broad, medium, small, A, B, which, stones, light, here, map, seam, cut, refilled, tar, lane, track, crazed, net, crack, age, torn, hole, setts };
}

export function roadMaterial(kit) {
  const at = uv().toVar(), relief = kit.load('/assets/surfaces/asphalt/normal.jpg');
  const { t, s, broad, medium, small, A, B, which, stones, light, here, map, seam, cut, refilled, tar, lane, track, crazed, net, crack, age, torn, hole, setts } = asphalt(kit, at);
  const nA = texture(relief, A.at).xy.mul(2).sub(1), nB = texture(relief, B.at).xy.mul(2).sub(1);
  const bumps = mix(vec2(nA.x.mul(A.hand), nA.y), vec2(nB.y, nB.x.mul(B.hand)), which);
  const step = 0.014, alongT = texture(roadMap(), here.add(vec2(0, step / (8 * ROAD)))), alongS = texture(roadMap(), here.add(vec2(step / ROAD_MAP.metres, 0)));

  // Engines drip between the tracks, sweepings lie along the gutter.
  const drip = exp(t.div(0.3).pow(2).negate()).mul(0.5);
  const edge = smoothstep(ROAD - GUTTER - 1.1, ROAD - GUTTER + 0.1, abs(t)).mul(mix(0.35, 1, medium));
  const tone = map.b.mul(2).mul(mix(0.88, 1.13, broad)).mul(mix(0.91, 1.09, medium)).mul(mix(0.94, 1.06, small.g))
    .mul(float(1).sub(track.mul(0.27))).mul(float(1).sub(drip.mul(0.12))).toVar();
  // The low sun is orange, so the stone has to be a cool grey for the street to look grey at all.
  const grey = mix(vec3(light), stones, 0.3).mul(vec3(0.97, 1.03, 1.13));
  const chips = pow(light.div(0.11), 1.15).mul(0.11).div(light.max(0.02)); // a little crisper contrast between binder and stone
  const young = smoothstep(0.02, -0.02, age.sub(AGES.laid)).toVar(); // laid this year: still black with oil, every stone in its skin of tar
  const old = mix(grey.mul(chips).mul(BASE).mul(tone), grey.mul(1.26).mul(mix(0.94, 1.06, broad)).mul(mix(0.96, 1.05, map.b.mul(2))), young);
  const fresh = grey.mul(1.55).mul(tone); // newer asphalt: finer, blacker, less stone showing

  const broken = mix(old, fresh, refilled)
    .mul(mix(1, mix(0.74, 1.12, net.b), crazed)) // pieces between the cracks have shifted and weathered apart
    .mul(mix(vec3(1), vec3(0.2, 0.18, 0.16), crack));
  const dusty = mix(broken, DUST.mul(mix(0.55, 1, light.mul(3))), edge.mul(0.42));
  const covered = mix(dusty, TAR.mul(mix(0.8, 1.5, small.g)), tar);
  // The setts lie a finger's width lower: dark along the broken edge, dirt in their joints.
  const below = texture(sheets.setts.texture, vec2(t, s).div(SETTS.size)), sunk = below.rgb.mul(below.rgb).mul(mix(0.5, 1.12, smoothstep(0.004, 0.05, torn))).mul(mix(0.86, 1.1, small.g));
  const bare = mix(covered.mul(mix(1, 0.72, smoothstep(-0.035, 0, torn).mul(smoothstep(AGES.torn - 4, AGES.torn, age)))), sunk, hole);

  // Paint survives between the stones; chips go first where the tyres run.
  const line = min(float(0.06).sub(abs(t.sub(LINE).add(small.r.sub(0.5).mul(0.012)))), s.sub(CROSSING.to + 0.6));
  const bar = min(
    min(float(0.235).sub(abs(fract(t.div(1.02).add(0.5)).sub(0.5)).mul(1.02)), float(ROAD - GUTTER - 0.32).sub(abs(t))),
    min(s.sub(CROSSING.from), float(CROSSING.to).sub(s)),
  );
  // Tyres scrub paint off the tops of the stones first; where it has once broken it flakes away in patches.
  const flake = kit.clouds(0.23).g, tyre = track.mul(0.3).add(smoothstep(0.9, 0, abs(lane.sub(3.05))).mul(0.12));
  const worn = light.sub(0.11).mul(1.9).add(flake.sub(0.5).mul(0.75)).add(medium.sub(0.5).mul(0.8)).add(small.g.sub(0.5).mul(0.5)).add(tyre).add(crack.mul(0.9)).add(hole.mul(2)).toVar();
  const kept = (from, to) => smoothstep(to, from, worn), paint = max(inside(line, 0.003).mul(kept(0.2, 0.42)).mul(0.9), inside(bar, 0.004).mul(kept(0.12, 0.32)).mul(0.92)).mul(tar.oneMinus()).toVar();

  const rise = (d, k, amount) => k.mul((2 * ROAD_MAP.reach) / step).clamp(-1, 1).mul(smoothstep(0.03, 0.004, abs(d))).mul(amount);
  const slope = rise(seam, vec2(alongT.r.sub(map.r), alongS.r.sub(map.r)), -0.34).add(rise(cut, vec2(alongT.g.sub(map.g), alongS.g.sub(map.g)), 0.24));
  const smoothness = max(tar.mul(0.65), paint.mul(0.35)).oneMinus();

  const m = new MeshStandardNodeMaterial();
  m.colorNode = mix(bare, PAINT.mul(mix(0.74, 1.04, flake)).mul(mix(0.82, 1, broad)).mul(mix(0.8, 1.05, light.mul(4))), paint);
  m.normalNode = TBNViewMatrix.mul(normalize(vec3(mix(bumps.mul(mix(0.7, 0.45, max(refilled, young))).mul(smoothness).add(slope), setts.rg.mul(2).sub(1), hole), 1))).normalize();
  m.roughnessNode = mix(float(0.9).sub(track.mul(0.13)).sub(float(0.5).sub(map.b).max(0).mul(0.45)), 0.6, tar).sub(paint.mul(0.12)).clamp(0.2, 1);
  m.metalnessNode = float(0);
  return m;
}
