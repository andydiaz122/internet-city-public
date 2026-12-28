// The light of a closed room. The city has one sun and one sky, and a lamp in the scene would make every material compile anew. So a room
// has its own light: every surface of it reckons, for each point of the picture, what its windows and lamps throw there. air.js has worked out
// beforehand which of them can be seen from where, and what comes back from the walls. Corners get dark by the occlusion the city uses as well,
// and whatever shines mirrors the room: its walls, its window, its lamps.
//   const light = createRoomLight({ materials, name: 'set', lo, hi });
//   batch.add(light.of('stucco'), geometry, …)         any surface of the city, lit by this room
//   await light.shine({ parts, lights, room, pause })  after the things of a room are known
//   light.air(engine)                                  hands the same light to people, who are lit by the city's own bounce light
import {
  Color, CustomBlending, Data3DTexture, DataTexture, HalfFloatType, LinearFilter, MeshBasicNodeMaterial, NodeMaterial, NormalRGPacking, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, QuadMesh, RGBAFormat,
  RGBFormat, RenderTarget, Scene, UnsignedByteType, UnsignedInt5999Type, Vector2, Vector3, Vector4,
} from 'three/webgpu';
import {
  Fn, cameraPosition, cameraWorldMatrix, float, max, min, mix, normalWorldGeometry, positionWorld, pow, reflect, renderGroup, select, smoothstep, texture, texture3D, uniform, uniformArray, uv, vec2, vec3,
} from 'three/tsl';
import { packed } from '../../../engine/light/volume.js';
import { KNEE, LOWEST, WIDE } from '../../../engine/light/gather.js';
import { LAMPS, RECTS, createAir } from './air.js';

const E = 0.57735;
const LEGS = 0.5; // the lowest layer of the light on people: legs are mostly under a table, which a grid of a metre cannot know
const BODY = 0.8; // the size of a body, squared, in metres: a lamp lights all of it and not one point of it
const DARKEST = 0.45; // share of a lamp's own light that corners cannot take away: it comes from one place, not from everywhere
const CORNERS = 0.7; // how much of the darkness that the city sees in a corner is there in a room, whose walls throw light at one another

const volume = (data, [x, y, z], format, type) => { const t = new Data3DTexture(data, x, y, z); Object.assign(t, { format, type, minFilter: LinearFilter, magFilter: LinearFilter, unpackAlignment: 1, needsUpdate: true }); return t; };
/** What the corners of the picture leave open, as for the city's own materials. */
const nearness = Fn((_, builder) => (builder.context.getAO ? builder.context.getAO(null, builder) : float(1)));

const CALM = 0.42; // how much of its colour the light loses on its way from wall to wall: eyes get used to it, cameras are set to it
const WEAR = 0.35; // share of the weather of a street that a surface shows indoors
const SMOOTH = { stucco: 0.3, metal_painted: 0.5, wood_painted: 0.7 }; // plaster has been filled and painted many times: share of its relief that is left

export function createRoomLight({ materials, name, lo, hi, print = null }) {
  const air = createAir({ lo, hi }), { fine, coarse } = air;
  const seen = air.seen.map((data) => texture3D(volume(data, fine.n, RGBAFormat, UnsignedByteType)));
  const packedLight = new Uint32Array(coarse.all * 6), back = texture3D(volume(packedLight, [coarse.n[0], coarse.n[1] * 6, coarse.n[2]], RGBFormat, UnsignedInt5999Type));
  const four = (n) => Array.from({ length: n }, () => new Vector4()), numbers = (n) => uniformArray(four(n), 'vec4').setGroup(renderGroup);
  const rects = numbers(RECTS * 5), lamps = numbers(LAMPS * 3), sides = numbers(6);
  const one = (value) => uniform(value).setGroup(renderGroup), roomLo = one(new Vector3(...lo)), roomHi = one(new Vector3(...hi)), power = one(1), view = one(new Vector4(14, 10, 0.5, 0.5));
  const photo = { map: texture(new DataTexture(new Uint8Array([90, 88, 84, 255]), 1, 1)), from: one(new Vector3(0, 0, -1)), at: one(new Vector3()), face: one(new Vector3(0, 0, 1)), right: one(new Vector3(1, 0, 0)), view: one(new Vector4(1, 1, 0, 0)),
    // Whoever stands before the mirror, drawn by themselves: a picture as large as the glass (high), its colours already weighed by how much of the room they cover.
    figure: texture(new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)), high: one(new Vector2(1, 1)), shows: one(0) };
  const corner = vec3(...lo), size = vec3(...hi.map((v, k) => v - lo[k]));
  const made = new Map();

  // ---- the same for every material: what falls on a point
  /** Reflected light at a point of air on something that faces n. */
  const around = (p, n) => {
    const at = p.sub(corner).div(size).toVar(), rows = coarse.n[1], y = at.y.mul(rows).clamp(0.5, rows - 0.5).toVar();
    const side = (positive, first) => back.sample(vec3(at.x, y.add(select(positive, float(first * rows), float((first + 1) * rows))).div(rows * 6), at.z)).level(0).rgb;
    const share = n.mul(n);
    return side(n.x.greaterThan(0), 0).mul(share.x).add(side(n.y.greaterThan(0), 2).mul(share.y)).add(side(n.z.greaterThan(0), 4).mul(share.z));
  };
  const open = (p) => { const at = p.sub(corner).div(size), [a, b] = seen.map((map) => map.sample(at).level(0).toVar()); return (i) => (i < 4 ? a : b)['xyzw'[i & 3]]; };
  /** What windows and lamps send straight to a point. `soft`: the point lies on cloth, skin or paper, where the edge of the shade is not sharp */
  const straight = (p, n, sees) => {
    const sum = vec3(0).toVar();
    for (let i = 0; i < RECTS; i++) {
      const at = (k) => rects.element(i * 5 + k), c = at(0).xyz, u = at(1).xyz, v = at(2).xyz, colour = at(3).rgb, face = at(4).xyz, part = float(0).toVar();
      for (const [a, b] of [[-E, -E], [E, -E], [E, E], [-E, E]]) {
        const way = c.add(u.mul(a)).add(v.mul(b)).sub(p).toVar(), d2 = way.dot(way).toVar(), d = d2.sqrt();
        part.addAssign(way.dot(n).max(0).mul(way.dot(face).negate().max(0)).div(d.mul(d).mul(d2.add(at(0).w))));
      }
      sum.addAssign(colour.mul(part).mul(sees(i)).mul(0.25));
    }
    for (let i = 0; i < LAMPS; i++) {
      const at = (k) => lamps.element(i * 3 + k), way = at(0).xyz.sub(p).toVar(), d2 = way.dot(way).toVar(), l = way.div(d2.sqrt()).toVar();
      const cone = smoothstep(at(1).w.fract().mul(4).sub(2), at(1).w.floor().div(100).sub(2), l.dot(at(1).xyz).negate()); // two cosines in one number, see `lay`
      const falls = l.dot(n).add(at(0).w.mul(0.6)).div(at(0).w.mul(0.6).add(1)).max(0); // a shade is as wide as a hat: its light reaches a little round an edge
      sum.addAssign(at(2).rgb.mul(mix(at(2).w, 1, cone)).mul(falls).mul(sees(RECTS + i)).div(d2.add(at(0).w.mul(at(0).w))));
    }
    return sum;
  };
  /** What something that shines sees in the direction r: the walls of the room, and in front of them its windows and lamps. blur 0..1 */
  const mirror = (p, r, rough, sees) => {
    const sign = select(r.greaterThanEqual(0), vec3(1), vec3(-1)), safe = sign.mul(r.abs().max(1e-4)), t3 = select(r.greaterThanEqual(0), roomHi.sub(p), roomLo.sub(p)).div(safe).max(0).toVar();
    const t = min(t3.x, min(t3.y, t3.z)).toVar(), hit = p.add(r.mul(t.mul(0.94)));
    const onX = t3.x.lessThanEqual(t), onY = t3.y.lessThanEqual(t);
    const wall = (axis, k) => select(sign[axis].greaterThan(0), sides.element(k * 2).rgb, sides.element(k * 2 + 1).rgb);
    const colour = select(onX, wall('x', 0), select(onY, wall('y', 1), wall('z', 2))), n = select(onX, vec3(sign.x.negate(), 0, 0), select(onY, vec3(0, sign.y.negate(), 0), vec3(0, 0, sign.z.negate())));
    const sum = around(hit, n).mul(colour).mul(1.5 / Math.PI).toVar(), blur = rough.mul(rough).toVar();
    for (let i = 0; i < RECTS; i++) {
      const at = (k) => rects.element(i * 5 + k), way = at(0).xyz.sub(p).toVar(), face = at(4).xyz, toward = r.dot(face).toVar();
      const far = way.dot(face).div(select(toward.abs().lessThan(1e-3), float(-1e-3), toward)).toVar(), off = r.mul(far).sub(way).toVar();
      const w = at(1).xyz.length().max(1e-4).toVar(), h = at(2).xyz.length().max(1e-4).toVar();
      const out = vec2(off.dot(at(1).xyz).div(w).abs().sub(w), off.dot(at(2).xyz).div(h).abs().sub(h)).max(0).length(), soft = blur.mul(far.abs()).mul(1.3).add(0.012).toVar();
      const shows = smoothstep(soft, 0, out).mul(w.mul(h).div(w.add(soft.mul(0.6)).mul(h.add(soft.mul(0.6))))).mul(far.greaterThan(0).and(toward.lessThan(0)).select(1, 0));
      sum.addAssign(at(3).rgb.mul(at(4).w).mul(shows).mul(sees(i).mul(0.85).add(0.15)));
    }
    for (let i = 0; i < LAMPS; i++) {
      const at = (k) => lamps.element(i * 3 + k), way = at(0).xyz.sub(p).toVar(), far = way.dot(r).toVar(), radius = at(0).w, off = way.sub(r.mul(far)).length(), soft = blur.mul(far.max(0)).mul(1.3).add(0.01);
      const shows = smoothstep(radius.add(soft), radius.mul(0.55), off).mul(radius.div(radius.add(soft.mul(0.8))).pow2()).mul(far.greaterThan(0).select(1, 0));
      sum.addAssign(at(2).rgb.mul(shows).mul(sees(RECTS + i)).div(radius.mul(radius).mul(5).add(0.02)));
    }
    return sum;
  };
  /** albedo, roughness, metalness and the normal in the world → what the eye gets */
  const shade = ({ colour, rough, metal, normal, gloss = float(1) }) => Fn(() => {
    const flat = normalWorldGeometry.toVar(), n = normal.toVar(), p = positionWorld, sees = open(p.add(flat.mul(0.15))), near = mix(float(1), nearness(), CORNERS).toVar(), look = p.sub(cameraPosition).normalize().toVar();
    const fromLamps = straight(p, n, sees).toVar(), fromWalls = around(p.add(flat.mul(0.3)), n).toVar();
    const dull = colour.mul(metal.oneMinus()).mul(fromWalls.mul(near).add(fromLamps.mul(near.mul(1 - DARKEST).add(DARKEST)))).div(Math.PI);
    const facing = n.dot(look).negate().clamp(0, 1), least = mix(vec3(0.04), colour, metal), bent = reflect(look, n).normalize().toVar();
    const share = least.add(max(vec3(rough.oneMinus()), least).sub(least).mul(pow(facing.oneMinus(), 5))).mul(gloss);
    return dull.add(mirror(p.add(flat.mul(0.02)), bent, rough, sees).mul(share).mul(near.mul(0.7).add(0.3))).mul(power);
  })();

  /** `lights` off: three.js would multiply what is reckoned here by the whole darkness of the corners once more. */
  const plain = () => { const m = new MeshBasicNodeMaterial(); m.lights = false; m.fog = false; m.userData.castShadow = false; return m; };
  const own = (key, m) => { const full = `${name}:${key}`; m.name = full; materials.define(full, m); made.set(key, full); return full; };
  const { paint, grime, clouds, load, standard, surfaces } = materials.kit;

  /** A surface of the city as it looks indoors: the same pictures, less weather. */
  function indoors(surface) {
    const s = surfaces[surface];
    if (!s) return materials.get(surface);
    const map = (file, srgb) => (file ? load(`/assets/surfaces/${surface}/${file}`, { srgb }) : null);
    const m = standard({ ...s, albedo: map(s.albedo, true), normal: map(s.normal), orm: map(s.orm), roughnessMap: map(s.roughnessMap), weather: WEAR, normalScale: (s.normalScale ?? 1) * (SMOOTH[surface] ?? 1) });
    if (m.normalNode && 'unpackNormalMode' in m.normalNode) m.normalNode.unpackNormalMode = NormalRGPacking;
    return m;
  }

  /** The name under which a surface of the city is lit by this room. */
  function of(surface) {
    if (made.has(surface)) return made.get(surface);
    const from = indoors(surface), m = plain();
    m.colorNode = shade({
      colour: vec3(from.colorNode).toVar(), rough: float(from.roughnessNode ?? 0.6).toVar(), metal: float(from.metalnessNode ?? 0),
      normal: from.normalNode ? from.normalNode.transformDirection(cameraWorldMatrix) : normalWorldGeometry,
    });
    return own(surface, m);
  }

  /** Special ones: `glow` shines by itself (tint = colour, grime = how strongly), `glaze` is smooth and even (china, plastic, paint: tint; grime = how dull),
   *  `clear` is glass one sees through (grime = how milky), `polish` is bare smooth metal. */
  const special = {
    glow() { const m = plain(); m.colorNode = paint.mul(grime.mul(grime).mul(14)); return m; },
    glaze() { const m = plain(); m.colorNode = shade({ colour: paint, rough: grime.mul(0.85).add(0.12), metal: float(0), normal: normalWorldGeometry }); return m; },
    /** Linoleum: marbled, and dull where people walk. */
    lino() {
      const m = plain(), fleck = clouds(0.23).r.toVar(), vein = clouds(0.047).g.toVar(), worn = clouds(1.7).r.toVar();
      m.colorNode = shade({ colour: paint.mul(fleck.sub(0.5).mul(0.16).add(1)).mul(smoothstep(0.6, 0.85, vein).mul(0.12).add(1)).mul(worn.sub(0.5).mul(0.12).add(1)).mul(grime.mul(-0.6).add(1)), rough: worn.mul(0.16).add(0.3).add(grime.mul(0.3)), metal: float(0), normal: normalWorldGeometry });
      return m;
    },
    /** What is written, printed or drawn, see print.js. */
    print() {
      const m = plain(), at = uv(), shines = at.x.floor().mul(print.LIGHT).toVar(), ink = texture(print.papers, vec2(at.x.fract(), at.y)).toVar(), colour = ink.rgb.mul(paint).mul(grime.mul(-0.5).add(1)).toVar();
      m.colorNode = mix(shade({ colour, rough: float(0.62), metal: float(0), normal: normalWorldGeometry }), colour.mul(shines), shines.greaterThan(0).select(1, 0));
      m.opacityNode = ink.a;
      Object.assign(m, { alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      return m;
    },
    /** What lies outside a window: a picture that hangs some way behind the pane, so that it moves as one walks past. uv = metres from the middle of the window;
     *  tint = brightness, grime = how far behind it hangs in units of 20 m. The first numbers of the room say how large the picture is. */
    outside() {
      const m = plain(), look = positionWorld.sub(cameraPosition).toVar(), flat = normalWorldGeometry, up = vec3(0, 1, 0), right = up.cross(flat).toVar();
      const far = grime.mul(20), into = look.dot(flat).negate().max(0.02), at = uv().add(vec2(look.dot(right), look.y).div(into).mul(far)).div(view.xy).add(view.zw).toVar();
      m.colorNode = texture(print.window, at.clamp(0.002, 0.998)).rgb.mul(paint).mul(power);
      return m;
    },
    polish() { const m = plain(); m.colorNode = shade({ colour: paint, rough: grime.mul(0.8).add(0.08), metal: float(0.74), normal: normalWorldGeometry }); return m; },
    /** A mirror on the wall that shows the room as it is, see `photograph`. Where the photograph ends, it mirrors as everything else does. */
    looking_glass() {
      const m = plain(), n = normalWorldGeometry;
      m.colorNode = Fn(() => {
        const p = positionWorld, r = reflect(p.sub(cameraPosition).normalize(), n).normalize().toVar(), ahead = r.greaterThanEqual(0), safe = select(ahead, vec3(1), vec3(-1)).mul(r.abs().max(1e-4));
        const t3 = select(ahead, roomHi.sub(p), roomLo.sub(p)).div(safe).max(0).toVar(), hit = p.add(r.mul(min(t3.x, min(t3.y, t3.z)))); // what one sees there lies on a wall, or on the way to it
        const way = hit.sub(photo.from).toVar(), on = photo.from.add(way.mul(photo.at.sub(photo.from).dot(photo.face).div(way.dot(photo.face).max(0.05)))).sub(photo.at).toVar();
        const at = vec2(on.dot(photo.right), on.y).sub(photo.view.zw).div(photo.view.xy).add(0.5).toVar(), known = smoothstep(0, 0.05, min(min(at.x, at.y), min(at.x.oneMinus(), at.y.oneMinus())));
        const here = p.sub(photo.at), who = photo.figure.sample(vec2(here.dot(photo.right).div(photo.high.x).add(0.5), here.y.div(photo.high.y).negate().add(0.5))).mul(photo.shows).toVar();
        return mix(mirror(p, r, float(0.12), open(p.add(n.mul(0.15)))), photo.map.sample(vec2(at.x, at.y.oneMinus())).rgb, known).mul(who.a.oneMinus()).add(who.rgb).mul(paint);
      })();
      return m;
    },
    clear() {
      const m = plain(), n = normalWorldGeometry, look = positionWorld.sub(cameraPosition).normalize(), facing = n.dot(look).negate().clamp(0, 1);
      const share = pow(facing.oneMinus(), 4).mul(0.6).add(0.045), edge = pow(facing.oneMinus(), 2.2).mul(0.5), milk = grime; // toward its edge glass gets darker, for there one looks through more of it
      m.colorNode = Fn(() => {
        const sees = open(positionWorld.add(n.mul(0.1)));
        return mirror(positionWorld.add(n.mul(0.02)), reflect(look, n).normalize(), float(0.06), sees).mul(share).mul(paint).add(paint.mul(around(positionWorld, n).add(straight(positionWorld, n, sees)).div(Math.PI)).mul(milk)).mul(power);
      })();
      m.opacityNode = edge.add(milk.mul(0.85)).clamp(0, 1);
      Object.assign(m, { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
      return m;
    },
  };
  const get = (key) => made.get(key) ?? (special[key] ? own(key, special[key]()) : of(key));

  /** Writes the lights into the numbers that all materials of the room read. */
  function lay(lights, room) {
    for (const list of [rects.array, lamps.array]) for (const v of list) v.set(0, 0, 0, 0);
    for (let i = 0; i < RECTS; i++) rects.array[i * 5 + 4].set(0, 1, 0, 0);
    for (let i = 0; i < LAMPS; i++) lamps.array[i * 3].set(0, -50, 0, 0.1);
    for (const [slot, l] of lights) {
      if (l.u) { const at = (k) => rects.array[slot * 5 + k]; at(0).set(...l.at, l.soft); at(1).set(...l.u, 0); at(2).set(...l.v, 0); at(3).set(...l.colour, 0); at(4).set(...l.n, l.shows); }
      else { const at = (k) => lamps.array[(slot - RECTS) * 3 + k], near = (l.outer + 2) / 4; at(0).set(...l.at, l.size); at(1).set(...l.axis, Math.round((l.inner + 2) * 100) + Math.min(0.999, near)); at(2).set(...l.colour, l.leak); }
    }
    roomLo.value.set(...room.lo); roomHi.value.set(...room.hi);
    room.sides.forEach((c, i) => sides.array[i].set(...c, 0));
  }

  return {
    get, name, power, view, photo,
    /** @param {{parts:object[], lights:object[], room:{lo,hi,sides,inner}}} o  inner: the space between the walls, where the light is known;  sides: the colour of the six walls (+x -x +y -y +z -z) for whatever mirrors them */
    async shine({ parts, lights, room, pause }) {
      const windows = lights.filter((l) => l.u).slice(0, RECTS), round = lights.filter((l) => !l.u).slice(0, LAMPS);
      const placed = [...windows.map((l, i) => [i, l]), ...round.map((l, i) => [RECTS + i, l])];
      await air.work({ parts, lights: placed, inner: room.inner, pause });
      const [nx, ny, nz] = coarse.n;
      for (let i = 0; i < air.light.length; i += 3) { const grey = (air.light[i] * 0.3 + air.light[i + 1] * 0.55 + air.light[i + 2] * 0.15) * CALM; for (let c = i; c < i + 3; c++) air.light[c] = air.light[c] * (1 - CALM) + grey; }
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let side = 0; side < 6; side++) {
        const from = (i + nx * (j + ny * k)) * 18 + side * 3;
        packedLight[i + nx * (side * ny + j + ny * 6 * k)] = packed(air.light[from], air.light[from + 1], air.light[from + 2]);
      }
      lay(placed, room);
      for (const map of [...seen, back]) map.value.needsUpdate = true;
    },
    /** People take their light from the city's own bounce light, one number per metre. Inside this room that light is replaced by the room's.
     *  @param {{lo:number[], hi:number[]}} where the walls of the house  @param {{lo, hi}} room where people are: whoever sits at the wall is lit from inside */
    air(engine, where, room) { layAir(engine.sky.bounce, where, room, air.at); },
    /** Takes the photograph that `looking_glass` shows: what stands in the room, seen from the place that an eye has behind the glass. It is right for that eye
     *  and nearly right for one a step beside it; whoever moves about in the room is not on it. Once, while the room is built.
     *  @param {{group, matrix, w, h, eye:number[], sky:number[]}} o  matrix: the middle of the glass, its +z into the room; eye in the world; sky: what shines through holes in the walls */
    photograph(renderer, { group, matrix, w, h, eye, sky, side = 0.75, over = 0.2, size = [1344, 896] }) {
      const at = new Vector3().setFromMatrixPosition(matrix), face = new Vector3(0, 0, 1).transformDirection(matrix), right = new Vector3(-face.z, 0, face.x), far = new Vector3(...eye).sub(at).dot(face);
      const from = new Vector3(...eye).addScaledVector(face, -2 * far), off = from.clone().sub(at), x = -off.dot(right), y = -off.y, wide = w + 2 * side, high = h + 2 * over; // x, y: the middle of the glass from the eye behind it
      const a = Math.abs(x) + wide / 2, b = Math.abs(y) + high / 2, camera = new PerspectiveCamera((Math.atan2(b, far) * 360) / Math.PI, a / b, far + 0.012, 30);
      camera.setViewOffset(2 * a, 2 * b, a + x - wide / 2, b - y - high / 2, wide, high); // the part of the picture that lies behind the glass, and a little around it
      camera.position.copy(from); camera.lookAt(from.clone().add(face)); camera.updateMatrixWorld();
      const target = new RenderTarget(...size, { type: HalfFloatType, samples: 4 }), scene = new Scene(), home = group.parent, before = [renderer.getRenderTarget(), renderer.getMRT()];
      scene.background = new Color(...sky); scene.add(group);
      renderer.setMRT(null); renderer.setRenderTarget(target); renderer.render(scene, camera);
      // Only the finished picture is kept: what its smooth edges needed takes eight times as much memory.
      const kept = new RenderTarget(...size, { type: HalfFloatType, depthBuffer: false }), copy = new QuadMesh(new NodeMaterial());
      copy.material.fragmentNode = texture(target.texture); renderer.setRenderTarget(kept); copy.render(renderer); copy.material.dispose();
      renderer.setRenderTarget(before[0]); renderer.setMRT(before[1]);
      scene.remove(group); home?.add(group); target.dispose();
      photo.map.value = kept.texture; photo.from.value.copy(from); photo.at.value.copy(at); photo.face.value.copy(face); photo.right.value.copy(right); photo.view.value.set(wide, high, 0, 0);
      photo.kept = kept;
    },
    dispose() { for (const map of [...seen, back]) map.value.dispose(); photo.kept?.dispose(); },
  };
}

/** The city's light holds one point per metre and six sides, see engine/light/volume.js. A scene that has not been baked gets a small one of its own. */
function layAir(bounce, { lo, hi }, room, at) {
  let nx = bounce.extent.value.x, layers = bounce.extent.value.y, nz = bounce.extent.value.z, x0 = bounce.corner.value.x, z0 = bounce.corner.value.z;
  const own = nx < 2;
  if (own) {
    [x0, z0] = [Math.floor(lo[0]), Math.floor(lo[2])]; nx = Math.ceil(hi[0]) - x0; nz = Math.ceil(hi[2]) - z0; layers = 5;
    bounce.fill(new Uint32Array(nx * layers * 6 * nz), nx, layers, nz);
    bounce.pave(new Uint8Array([255]), 1, 1);
    bounce.corner.value.set(x0, z0);
  }
  const { data } = bounce.map.value.image, height = (k) => LOWEST + (k <= KNEE ? k : KNEE + (k - KNEE) * WIDE), into = (v, k) => Math.max(room.lo[k] + 0.3, Math.min(room.hi[k] - 0.3, v));
  for (let j = Math.max(0, Math.floor(lo[2] - z0)); j < Math.min(nz, hi[2] - z0); j++) for (let i = Math.max(0, Math.floor(lo[0] - x0)); i < Math.min(nx, hi[0] - x0); i++) for (let k = 0; k < layers; k++) {
    if (height(k) > hi[1] + 1) break;
    const p = [into(x0 + i + 0.5, 0), into(height(k), 1), into(z0 + j + 0.5, 2)];
    const shade = k === 0 ? LEGS : 1;
    for (let side = 0; side < 6; side++) data[i + nx * (side * layers + k + layers * 6 * j)] = packed(...at(p, side, BODY).map((v) => v * shade));
  }
  bounce.map.value.needsUpdate = true;
}

/** A light as air.js and the materials want it, from what a thing of the room says about it and where the thing stands. */
export function placeLight(matrix, { at = [0, 0, 0], w = 0, h = 0, colour, strength = 1, axis = [0, -1, 0], inner = 0.6, outer = 0.2, leak = 0.12, size = 0.1, shows }) {
  const p = new Vector3(...at).applyMatrix4(matrix).toArray(), turn = (v) => new Vector3(...v).transformDirection(matrix).toArray();
  if (!w) return { at: p, axis: turn(axis), inner, outer, leak, size, soft: size * size, colour: colour.map((c) => c * strength) };
  const u = turn([1, 0, 0]).map((v) => (v * w) / 2), v = turn([0, 1, 0]).map((x) => (x * h) / 2); // it stands upright and shines to its own +z
  return { at: p, u, v, n: turn([0, 0, 1]), soft: 0.02, colour: colour.map((c) => c * strength * w * h), shows: shows ?? 1 / (w * h) };
}
