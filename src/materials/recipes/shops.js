// Glass and lit rooms of the ground floors.
//   page_glass  the opaque dark pane a website shows on. With extra {room: [u, v of a back wall's lower left corner on the sheet, metres
//               from the middle of the pane down to the floor, light 0..1]} there is a dim shop behind it; uv = metres from its middle
//   shop_glass  see-through panes. tint + grime = stained or frosted glass: grime 0 is clear, 1 is opaque milk glass in that colour
//   shop_lit    everything behind glass, lamps included. The 4th vertex colour (grime) is how much lamplight falls there, and
//               every part must carry extra {shop: [daylight 0..1, roughness, glow (or minus metalness), heading of the shop front]}
//   bulb        a lamp that is on, or a burnt out one: the tint is how much of it still shines
// src/world/shopfronts/room.js puts both kinds of numbers in place.
import {
  CanvasTexture,
  CustomBlending,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  SRGBColorSpace,
} from 'three/webgpu';
import {
  Fn,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  cos,
  distance,
  dot,
  float,
  floor,
  fract,
  fwidth,
  log2,
  max,
  min,
  mix,
  normalView,
  positionViewDirection,
  normalWorldGeometry,
  normalize,
  positionWorld,
  pow,
  select,
  reflect,
  sin,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { paintSheet } from '../../world/shopfronts/atlasPaint.js';
import { SHEET, WALL } from '../../world/shopfronts/atlas.js';

const SUN = vec3(-0.4222, 0.5327, 0.7337); // the sky's sun; only used to know which side of a street is lit in reflections
const SUNLIGHT = vec3(1.59, 1.14, 0.71), SKYLIGHT = vec3(0.2, 0.23, 0.28), LAMPLIGHT = vec3(1, 0.76, 0.48);

const scatter = (x) => fract(sin(x.mul(12.9898)).mul(43758.5453));

/** Directions at a pane: its normal with the slight waves of real glass, the way you look, and what bounces off.
 *  mirror: how much a pane reflects straight on, and how fast that grows toward its edge-on view. */
function pane(noise, [least, power]) {
  const flat = normalWorldGeometry.normalize();
  const side = vec3(flat.z, 0, flat.x.negate()).toVar(); // to the right for somebody in the street
  const wave = texture(noise, vec2(dot(positionWorld, side), positionWorld.y).div(13)).rg.sub(0.5).mul(0.011);
  const n = flat.add(side.mul(wave.x)).add(vec3(0, wave.y, 0)).normalize().toVar();
  const look = positionWorld.sub(cameraPosition).normalize().toVar();
  const facing = dot(look, n).negate().clamp(0, 1).toVar();
  const bounce = look.add(n.mul(facing.mul(2))).toVar();
  return { flat, side, n, look, bounce, shine: float(least).add(pow(float(1).sub(facing), power).mul(1 - least)).toVar() };
}

/** The other side of the street as the glass sees it: rgb = brick, windows and autumn leaves, a = how much of the sky they hide. */
const acrossTheStreet = (noise, { flat, side, bounce }) =>
  Fn(() => {
    const away = max(dot(bounce, flat), 0.03);
    const width = dot(positionWorld, flat).mul(-2).clamp(14, 60); // fronts stand as far from the middle as the ones opposite
    const at = (distance) => {
      const p = positionWorld.add(bounce.mul(distance.div(away)));
      return vec2(dot(p, side), p.y);
    };
    const sun = max(dot(flat.negate(), SUN), 0);
    const light = SUNLIGHT.mul(sun).mul(0.8).add(SKYLIGHT);

    const p = at(width).toVar(), soft = width.div(away).mul(0.006).add(0.02).toVar();
    const house = floor(p.x.div(7.3)), kind = scatter(house), other = scatter(house.add(17.3));
    const roof = other.mul(5.5).add(12.5);
    const bay = fract(p.x.div(2.43)).sub(0.5).abs().mul(2.43), floorAt = fract(p.y.sub(4.2).div(3.4)).sub(0.52).abs().mul(3.4);
    const glass = smoothstep(soft.add(0.56), float(0.56).sub(soft), bay).mul(smoothstep(soft.add(0.95), float(0.95).sub(soft), floorAt))
      .mul(smoothstep(4.2, 4.4, p.y));
    const shop = smoothstep(3.3, 3.1, p.y).mul(smoothstep(0.4, 0.6, p.y)).mul(smoothstep(0.42, 0.36, fract(p.x.div(3.65)).sub(0.5).abs()));
    const brick = mix(mix(vec3(0.3, 0.12, 0.07), vec3(0.42, 0.32, 0.22), kind), vec3(0.5, 0.45, 0.37), smoothstep(0.72, 0.76, other));
    const front = mix(brick.mul(light), vec3(0.05, 0.065, 0.085), glass.mul(0.85)).toVar();
    front.assign(mix(front, LAMPLIGHT.mul(0.16), shop.mul(0.8)));
    const colour = front.toVar(), cover = smoothstep(roof.add(soft.mul(2)), roof.sub(soft.mul(2)), p.y).toVar();

    // Street trees stand every 8 metres, 3.25 m in front of either row of buildings.
    for (const distance of [width.sub(3.25), float(3.25)]) {
      const q = at(distance).toVar(), from = fract(q.x.div(8).add(0.5)).sub(0.5).mul(8).toVar();
      const clump = texture(noise, q.div(4.1)).g, leaf = texture(noise, q.div(1.15)).g;
      const crown = from.div(2.5).pow2().add(q.y.sub(5.9).div(2.7).pow2());
      const leaves = smoothstep(0.34, 0.74, float(1.12).sub(crown).mul(0.6).add(clump.sub(0.5).mul(0.7)).add(leaf.sub(0.5).mul(0.4))).mul(0.8);
      const gold = mix(vec3(0.2, 0.1, 0.018), vec3(0.62, 0.36, 0.045), leaf).mul(SUNLIGHT.mul(0.42).add(SKYLIGHT));
      colour.assign(mix(colour, gold, leaves));
      cover.assign(max(cover, leaves));
    }
    return vec4(colour, cover);
  })();

/** Reflections shared by both kinds of glass: sky through the environment map, everything built or grown through the emission. */
function glaze(m, noise, mirror) {
  const p = pane(noise, mirror), street = acrossTheStreet(noise, p).toVar();
  m.normalNode = p.n.transformDirection(cameraViewMatrix);
  m.roughnessNode = float(0.05);
  m.metalnessNode = float(0);
  m.aoNode = float(1).sub(street.a);
  return { ...p, reflection: street.rgb.mul(street.a).mul(p.shine) };
}

let sheet = null;
function pictures() {
  if (sheet) return sheet;
  sheet = new CanvasTexture(paintSheet());
  sheet.colorSpace = SRGBColorSpace;
  sheet.anisotropy = 8;
  sheet.minFilter = LinearMipmapLinearFilter;
  sheet.magFilter = LinearFilter;
  return sheet;
}

/** The shop behind an opaque pane, found by following the line of sight into a box: back wall and side walls from the picture sheet,
 *  a floor, a ceiling and three lamps. The room is wider than any pane, so its corners only show from the side. */
function shopBehind(room, flat, side, look) {
  const half = 3.2, high = 3.4, deep = 3.3, at = uv(), low = room.z.negate();
  const into = max(dot(look, flat).negate(), 0.05), x = dot(look, side).toVar(), y = look.y.toVar();
  const right = x.greaterThan(0), over = y.greaterThan(0);
  const toBack = float(deep).div(into).toVar(), toSide = select(right, float(half).sub(at.x), at.x.add(half)).div(x.abs().max(0.001)).toVar();
  const toFlat = select(over, low.add(high).sub(at.y), at.y.sub(low)).div(y.abs().max(0.001)).toVar();
  const t = min(toBack, min(toSide, toFlat)).toVar(), hit = vec3(at.x.add(x.mul(t)), at.y.add(y.mul(t)).sub(low), into.mul(t)).toVar();
  const onWall = toFlat.greaterThan(min(toBack, toSide)), onBack = toBack.lessThan(toSide);
  const along = select(onBack, hit.x.add(half), select(right, hit.z, hit.z.oneMinus().add(5.4))).div(2 * half);
  const spot = room.xy.add(vec2(along.clamp(0.004, 0.996).mul(WALL.w / SHEET.w), hit.y.div(high).clamp(0.004, 0.996).mul(WALL.h / SHEET.h)));
  // Size of a pixel where the line of sight ends, for the right mip level: the picture jumps at the corners of the room.
  const blur = log2(fwidth(at).length().mul(t.div(distance(cameraPosition, positionWorld)).add(1)).mul(WALL.w / (2 * half)).max(1));
  const plank = fract(hit.x.div(0.16)).sub(0.5).abs(),
    boards = vec3(0.1, 0.062, 0.036).mul(mix(1, 0.45, smoothstep(0.46, 0.49, plank))).mul(scatter(floor(hit.x.div(0.16))).mul(0.5).add(0.75));
  const surface = select(onWall, texture(pictures(), spot).level(blur).rgb.mul(select(onBack, 1, 0.55)), select(over, vec3(0.34, 0.31, 0.26), boards));
  const pool = fract(hit.x.div(2.1).add(0.5)).sub(0.5).mul(2.1),
    glow = float(1).div(pool.mul(pool).add(hit.z.sub(2).pow2()).add(hit.y.sub(2.3).pow2().mul(0.5)).mul(0.55).add(1));
  // The lamps themselves hang in one plane, two metres in.
  const p = at.add(vec2(x, y).mul(float(2).div(into))),
    lamp = vec2(fract(p.x.div(2.1).add(0.5)).sub(0.5).mul(2.1), p.y.sub(low).sub(2.62)),
    inside = p.x.abs().lessThan(half);
  const bulb = smoothstep(0.09, 0.05, lamp.length()), halo = float(0.004).div(dot(lamp, lamp).add(0.012)).min(0.3);
  return { behind: surface.mul(glow).mul(room.w).mul(1.25), lamps: select(inside, bulb.mul(1.5).add(halo), 0).mul(smoothstep(0, 0.2, room.w)) };
}

/** The renderer's contact shadows only dim light from the sky. Indoors all light is emission, so it has to ask for them itself. */
const nearness = Fn((_, builder) => (builder.context.getAO ? builder.context.getAO(null, builder) : float(1)));

/** What polished metal in a shop window sees: lit ceiling above, dark floor below, the bright street in front, and the lamps. */
function metalLight(n, look, front) {
  const bounce = reflect(look, n), up = bounce.y, out = dot(bounce, front);
  const inside = mix(vec3(0.05, 0.035, 0.02), vec3(0.72, 0.52, 0.32), smoothstep(-0.12, 0.45, up));
  const street = vec3(0.62, 0.64, 0.66).mul(smoothstep(0.15, 0.7, out)).mul(smoothstep(-0.1, 0.05, up));
  return inside.add(street).add(LAMPLIGHT.mul(smoothstep(0.86, 0.97, dot(bounce, normalize(front.mul(0.55).add(vec3(0, 0.85, 0)))))).mul(1.6));
}

/** Panes in street furniture have no shop behind them. */
const roomOfPane = Fn((_, builder) => (builder.hasGeometryAttribute('room') ? attribute('room', 'vec4') : vec4(0)));

export default {
  bulb({ paint }) {
    const m = new MeshStandardNodeMaterial({ roughness: 0.14 });
    // The wire burns in the middle; toward its rim one looks through more and more warm glass, and the rim itself takes the sky.
    const middle = smoothstep(0.35, 0.95, normalView.dot(positionViewDirection).abs()), on = paint.r;
    m.colorNode = mix(vec3(0.2, 0.17, 0.14), vec3(0.02, 0.012, 0.006), on);
    m.emissiveNode = mix(vec3(0.62, 0.26, 0.07), vec3(2.6, 2.05, 1.35), middle).mul(on);
    return m;
  },

  page_glass({ noise }) {
    const m = new MeshStandardNodeMaterial();
    const { flat, side, look, shine, reflection } = glaze(m, noise, [0.055, 5]), { behind, lamps } = shopBehind(roomOfPane().toVar(), flat, side, look);
    m.colorNode = vec3(0.006, 0.007, 0.008);
    m.emissiveNode = behind.add(lamps).mul(LAMPLIGHT).mul(float(1).sub(shine)).add(reflection);
    return m;
  },

  shop_glass({ noise, paint, grime }) {
    const m = new MeshStandardNodeMaterial();
    const { shine, reflection } = glaze(m, noise, [0.1, 3.2]); // two panes with air between them, and a street full of sun
    const dust = smoothstep(0.45, 0.95, texture(noise, uv().div(2.3)).g).mul(0.05).add(0.012);
    const milk = grime.mul(0.92);
    m.colorNode = mix(vec3(0.5, 0.47, 0.42).mul(dust), paint.mul(0.55), milk);
    m.emissiveNode = reflection.add(paint.mul(LAMPLIGHT).mul(milk).mul(0.3));
    m.opacityNode = max(shine.add(dust), milk).clamp(0, 1);
    m.transparent = true;
    m.depthWrite = false;
    m.blending = CustomBlending; // light off the glass is added, light through it is dimmed
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    m.userData.castShadow = false;
    return m;
  },

  shop_lit({ paint, grime, noise }) {
    const m = new MeshStandardNodeMaterial();
    const how = attribute('shop', 'vec4'), rough = how.y, glow = how.z.max(0), metal = how.z.negate().max(0);
    const base = texture(pictures(), uv()).rgb.mul(paint);
    // Window lamps sit above the glass and shine in and down, so whatever faces the street or the ceiling is bright and flanks fall off.
    const front = vec3(sin(how.w), 0, cos(how.w)), lamp = front.mul(0.62).add(vec3(0, 0.785, 0)), n = normalWorldGeometry.normalize();
    const look = positionWorld.sub(cameraPosition).normalize(), shade = pow(nearness(), 1.6);
    const fall = pow(dot(n, lamp).mul(0.5).add(0.5), 1.6).mul(0.95).add(0.14);
    const half = normalize(lamp.sub(look));
    const dents = texture(noise, positionWorld.xy.add(positionWorld.zz).div(0.7)).rgb.sub(0.5).mul(0.2); // nothing hammered or cast is quite flat
    const gleam = pow(dot(n, half).max(0), mix(float(160), float(8), rough)).mul(rough.oneMinus().pow2()).mul(1.1);
    m.colorNode = base;
    m.roughnessNode = rough;
    m.metalnessNode = metal;
    m.aoNode = how.x;
    const dull = base.mul(LAMPLIGHT).mul(fall).mul(1.12).add(LAMPLIGHT.mul(gleam).mul(0.5));
    const polished = base.mul(1.7).mul(metalLight(n.add(dents).normalize(), look, front));
    m.emissiveNode = mix(dull, polished, metal).mul(grime).mul(shade).add(base.mul(LAMPLIGHT).mul(glow));
    return m;
  },
};
