// Surfaces of street furniture and vehicles that a plain texture cannot give: lacquer over dust, glass you look
// through into a dark car, rubber, bright metal, and glass with a lamp behind it.
import {
  CanvasTexture, CustomBlending, DoubleSide, LinearMipmapLinearFilter, MeshBasicNodeMaterial, MeshStandardNodeMaterial, OneFactor, OneMinusSrcAlphaFactor,
  SRGBColorSpace, Vector2, Vector4,
} from 'three/webgpu';
import {
  Fn, attribute, cameraPosition, cameraProjectionMatrix, cos, cross, cubeTexture, dot, exp, float, fract, fwidth, instanceIndex, int, max, min, mix, modelViewMatrix, normalGeometry, normalLocal, normalize,
  normalView, normalWorldGeometry, positionGeometry, positionPrevious, positionViewDirection, positionWorld, screenSize, sin, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { SUN_DIRECTION } from '../../engine/sky.js';
import { SLATES, slateSheet } from '../../world/boards/slate.js';
import { BIRDS, JOINT } from '../../world/pigeons/shape.js';
import { SHEETS, paintCasePosters } from '../../world/furniture/caseposters.js';
import { StreetMirror } from '../../world/furniture/streetmirror.js';

const ROAD_DUST = vec3(0.12, 0.105, 0.088);
const CABLE = 0.016; // metres from the middle of a wire to its skin
const TO_SUN = vec3(...SUN_DIRECTION.toArray());
const fresnel = (power) => float(1).sub(dot(normalView, positionViewDirection).abs()).clamp(0, 1).pow(power);

export default {
  /** Vehicle lacquer. tint = paint, grime = dirt. Spray from the road climbs up the body on its own (higher where grime is
   *  above 0): thick at the sill, then only specks. Dust settles on top. */
  car_paint({ paint, grime, clouds, noise }) {
    const m = new StreetMirror(noise, {}, 0.72);
    // The noise picture repeats after the length given to clouds(), so that length stays above what one panel shows.
    const cloud = clouds(3.7).g.toVar(), fine = clouds(1.9).g.toVar(), grain = clouds(1.43).a.toVar();
    const height = positionWorld.y.sub(grime.mul(2.2)).add(cloud.sub(0.5).mul(0.2)).add(fine.sub(0.5).mul(0.1)).toVar();
    const film = smoothstep(0.62, 0.14, height).pow(1.5).mul(0.7),
      drops = smoothstep(0.7, 1, grain.add(fine.sub(0.5).mul(0.5))).mul(smoothstep(0.8, 0.3, height)).mul(0.26);
    const settled = smoothstep(0.6, 1, normalWorldGeometry.y).mul(cloud.mul(0.1).add(0.02));
    const dirt = max(film.add(drops), smoothstep(0.1, 0.95, grime.mul(mix(0.75, 1.25, fine)))).add(settled).clamp(0, 1).toVar();
    m.colorNode = mix(paint.mul(mix(0.96, 1.03, cloud)), ROAD_DUST, dirt.mul(0.74));
    m.roughnessNode = mix(float(0.38), float(0.95), dirt);
    m.metalnessNode = float(0);
    m.clearcoatNode = float(1).sub(dirt.mul(0.96));
    m.clearcoatRoughnessNode = mix(float(0.04), float(0.5), dirt);
    return m;
  },

  /** See-through glass. tint = colour, grime = how much it hides (0 clear, 1 solid). Its reflections are added in full. */
  car_glass({ paint, grime, clouds, noise }) {
    const m = new StreetMirror(noise, { ior: 1.8 }, 0.55);
    const smear = smoothstep(0.5, 1, clouds(0.8).g).mul(0.022);
    const hides = max(grime, fresnel(4).mul(0.9)).add(smear).clamp(0, 1).toVar();
    m.colorNode = paint.mul(grime).add(ROAD_DUST.mul(smear));
    m.opacityNode = hides;
    m.roughnessNode = float(0.04).add(smear.mul(2));
    m.metalnessNode = float(0);
    m.transparent = true;
    m.depthWrite = false;
    m.blending = CustomBlending;
    m.blendSrc = OneFactor;
    m.blendDst = OneMinusSrcAlphaFactor;
    m.userData.castShadow = false;
    return m;
  },

  /** Tyres, seals, black plastic, seat covers. Drawn a hair in front, so a panel gap painted on a door never flickers. */
  rubber({ standard }) {
    const m = standard({ colour: [1, 1, 1], roughness: 0.8, weather: 0.8 });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -1;
    return m;
  },

  /** Gap between two panels, laid over the lacquer as a shadow. Geometry from shutLine() in sheet.js, grime = how faint it is.
   *  Across the street a gap is finer than a pixel. A plain dark band would be missed by most frames, and the picture that is
   *  built up from many frames forgets it. So it is drawn a pixel wider, and each pixel gets as dark as the gap covers it. */
  seam({ grime }) {
    const m = new MeshBasicNodeMaterial();
    const at = modelViewMatrix.mul(vec4(positionGeometry, 1)).xyz, across = modelViewMatrix.mul(vec4(normalGeometry, 0)).xyz;
    const depth = at.z.negate().max(0.05), zoom = cameraProjectionMatrix.element(1).element(1).mul(screenSize.y).div(2);
    const pixel = depth.div(zoom).div(across.xy.add(at.xy.div(depth).mul(across.z)).length().max(0.05)).min(0.04);
    const half = uv().x.abs(), reach = half.add(pixel.div(2));
    m.positionNode = positionGeometry.add(normalGeometry.mul(reach));
    const from = varying(uv().x.sign().mul(reach)).abs(), size = varying(pixel), share = varying(half.mul(2).div(pixel)).min(1);
    m.colorNode = vec3(0);
    m.opacityNode = varying(reach).sub(from).div(size).clamp(0, share).mul(grime.oneMinus()).mul(0.88);
    m.transparent = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -1;
    m.userData.castShadow = false;
    return m;
  },

  /** The cables of world/wires.js: one ribbon that turns its flat side to the eye. position = its middle line, way = its direction and which
   *  edge this is (-1 or 1), run = metres from its beginning, and its number. Farther away than a cable covers a pixel the ribbon stays a
   *  pixel wide and takes on the colour behind it instead: paler, never dashed. It is solid even there, because only what is solid tells the
   *  picture how it moves, and a see-through one falls to dots as soon as somebody walks. */
  wire() {
    const m = new MeshBasicNodeMaterial({ side: DoubleSide }), packets = Array.from({ length: 4 }, () => uniform(new Vector2(-1, 0)));
    const way = attribute('way', 'vec4'), run = attribute('run', 'vec2'), eye = cameraPosition.sub(positionGeometry).toVar();
    const pixel = eye.length().div(cameraProjectionMatrix.element(1).element(1).mul(screenSize.y).div(2));
    // A packet: bright in front, with a tail, and thicker than the wire it runs through. Corners lie metres apart, so the wire swells early.
    const passing = (at, before, behind) => packets.map((p) => { const ahead = at.x.sub(p.y); return exp(ahead.mul(ahead.lessThan(0).select(behind, before.negate()))).mul(at.y.sub(p.x).abs().lessThan(0.5).select(1, 0)); }).reduce((a, b) => max(a, b));
    const half = float(CABLE).add(passing(run, float(0.4), float(0.4)).mul(0.022)), drawn = max(half, pixel.mul(0.56));
    const edge = positionGeometry.add(normalize(cross(way.xyz, eye)).mul(way.w).mul(drawn)), share = varying(half.div(drawn));
    m.positionNode = Fn((builder) => {
      if (builder.needsPreviousData()) positionPrevious.assign(edge); // that an edge turns with the eye is no movement
      return edge;
    })();
    m.colorNode = Fn((_, builder) => {
      // Behind it is the sky, or low down very likely a house: a grey between the two, so that a wire is never a white thread before a wall.
      const seen = normalize(positionWorld.sub(cameraPosition)).toVar(), behind = mix(vec3(0.21, 0.21, 0.215), cubeTexture(builder.scene.background, seen).rgb.mul(1.18), smoothstep(0.14, 0.5, seen.y));
      // The sun runs along a round cable as a fine line, where it is mirrored to the eye.
      const along = dot(normalize(varying(way.xyz)), normalize(TO_SUN.sub(seen)));
      const cable = vec3(0.012, 0.0115, 0.012).add(vec3(1, 0.84, 0.62).mul(along.mul(along).oneMinus().max(0).pow(160).mul(0.16)));
      return mix(behind, cable, share).add(vec3(1, 0.62, 0.2).mul(passing(varying(run), float(8), float(1.4)).mul(5)));
    })();
    m.userData.packets = packets;
    m.userData.castShadow = false;
    return m;
  },

  /** The slates of the boards before open pages (world/boards.js): every two leaves show one of the slates that lie side by side on the canvas. */
  slate() {
    const m = new MeshStandardNodeMaterial(), map = Object.assign(new CanvasTexture(slateSheet()), { colorSpace: SRGBColorSpace, anisotropy: 8, minFilter: LinearMipmapLinearFilter });
    m.colorNode = texture(map, vec2(uv().x.add(varying(float(instanceIndex.div(2)))).div(SLATES), uv().y)).rgb;
    m.roughnessNode = float(0.88);
    m.userData.map = map;
    return m;
  },

  /** Pigeons, all of them in one draw. poses holds four rows for every bird in this picture and then the same for the last one: place and
   *  yaw | pitch, roll, how far the wings are open, how high they are | bend of the outer wing, peck, thrust of the head, look | step, legs
   *  drawn up. Geometry and joints: world/pigeons/shape.js. */
  pigeon({ paint, clouds }) {
    const m = new MeshStandardNodeMaterial({ side: DoubleSide }), vectors = (n) => Array.from({ length: n }, () => new Vector4());
    const poses = vectors(BIRDS * 8), coats = vectors(BIRDS), pose = uniformArray(poses, 'vec4'), coat = uniformArray(coats, 'vec4');
    const spread = attribute('spread', 'vec3'), part = attribute('part', 'vec4'), wing = part.x.abs(), leg = part.y.abs(), tail = part.z, neck = part.w;
    const tip = (v, a, y0, z0) => { const c = cos(a), s = sin(a), y = v.y.sub(y0), z = v.z.sub(z0); return vec3(v.x, y.mul(c).sub(z.mul(s)).add(y0), z.mul(c).add(y.mul(s)).add(z0)); }; // about an axis from left to right
    const lean = (v, a, y0) => { const c = cos(a), s = sin(a), y = v.y.sub(y0); return vec3(v.x.mul(c).sub(y.mul(s)), y.mul(c).add(v.x.mul(s)).add(y0), v.z); }; // about its length
    const swing = (v, a, z0) => { const c = cos(a), s = sin(a), z = v.z.sub(z0); return vec3(v.x.mul(c).add(z.mul(s)), v.y, z.mul(c).sub(v.x.mul(s)).add(z0)); }; // about the vertical
    const posed = (offset) => {
      const row = (k) => pose.element(int(instanceIndex).mul(4).add(offset * BIRDS * 4 + k)).toVar(), [place, body, head, feet] = [0, 1, 2, 3].map(row);
      const side = part.x.sign(), out = spread.x.abs().sub(JOINT.shoulder), inner = out.min(JOINT.elbow), outer = out.sub(JOINT.elbow).max(0), up = body.w, far = body.w.add(head.x);
      const open = vec3(side.mul(cos(up).mul(inner).add(cos(far).mul(outer)).add(JOINT.shoulder)), sin(up).mul(inner).add(sin(far).mul(outer)).add(JOINT.back), spread.z);
      const [ny, nz] = JOINT.neck, bow = neck.mul(head.y);
      const bent = (v, at) => {
        let p = tip(v, bow.mul(-1.35), at ? ny : 0, at ? nz : 0);
        p = swing(p, head.w.mul(smoothstep(0.45, 1, neck)), at ? 0.08 : 0);
        p = mix(p, tip(p, feet.x.mul(part.y).mul(0.55).sub(feet.y.mul(1.5)), at ? JOINT.hip : 0, 0), leg);
        p = tip(p, body.x.sub(head.y.mul(0.5)), at ? JOINT.hip : 0, 0); // it bows with its whole body
        return swing(lean(p, body.y, at ? JOINT.back : 0), place.w, 0);
      };
      const lying = mix(positionGeometry.mul(vec3(tail.mul(body.z).mul(1.5).add(1), 1, 1)), open, wing.mul(body.z)).add(vec3(0, 0, neck.mul(head.z)));
      const facing = mix(normalGeometry, vec3(side.mul(sin(far)).negate(), cos(far), 0), wing.mul(body.z));
      return { at: bent(lying, true).add(place.xyz), facing: bent(facing, false) };
    };
    m.positionNode = Fn((builder) => {
      const now = posed(0);
      normalLocal.assign(now.facing.normalize());
      if (builder.needsPreviousData()) positionPrevious.assign(posed(1).at);
      return now.at;
    })();
    const own = varying(coat.element(int(instanceIndex))), at = uv(), feather = clouds(0.23).a.mul(0.3).add(0.85);
    // Two dark bars slant across the folded wing, a throat that is green from one side and purple from the other, an orange eye.
    const slant = at.x.sub(at.y.mul(0.13)), bar = (a, b) => smoothstep(a, a + 0.02, slant).mul(smoothstep(b, b - 0.02, slant)), bars = bar(0.4, 0.47).add(bar(0.56, 0.65)).mul(smoothstep(0.12, 0.25, at.y)).mul(own.a.oneMinus());
    const spot = varying(positionGeometry), eye = vec3(spot.x.abs(), spot.y, spot.z).distance(vec3(0.0195, 0.2115, 0.092));
    const throat = mix(vec3(0.05, 0.2, 0.12), vec3(0.24, 0.08, 0.25), smoothstep(0.25, 0.8, dot(normalView, positionViewDirection).abs()));
    const grey = mix(paint.mul(own.rgb), throat, attribute('color', 'vec4').a.mul(own.a.oneMinus()).mul(0.7)).mul(bars.mul(0.78).oneMinus());
    const coloured = varying(leg.max(smoothstep(0.98, 1, neck).mul(0.6))); // feet, capsule and beak are the same on all of them
    const worn = mix(mix(grey, vec3(0.6, 0.59, 0.57), own.a), paint, coloured).mul(feather);
    m.colorNode = mix(mix(worn, vec3(0.62, 0.16, 0.02), smoothstep(0.0062, 0.0052, eye)), vec3(0.01), smoothstep(0.0036, 0.0028, eye));
    m.roughnessNode = float(0.72);
    Object.assign(m.userData, { poses, coats });
    return m;
  },

  /** Tyre. uv.x = metres round the wheel, uv.y = metres from the middle of the tread, or 1 + distance from the rim on the
   *  side walls. Grooves fade out where they become finer than a pixel. */
  tyre({ paint, grime, clouds }) {
    const m = new MeshStandardNodeMaterial(), at = uv(), across = at.y.abs().toVar(), wall = across.sub(1).toVar(), isWall = step(0.5, across);
    const line = (x, w) => smoothstep(w, w * 0.45, x.abs()), every = (x, gap) => fract(x.div(gap)).sub(0.5).mul(gap);
    const near = smoothstep(0.009, 0.002, fwidth(at.x).max(fwidth(at.y)));
    const rings = max(line(across.sub(0.011), 0.0036), line(across.sub(0.036), 0.0036));
    const sipes = line(every(at.x.add(across.mul(0.45)), 0.027), 0.0034).mul(smoothstep(0.04, 0.043, across)),
      blocks = line(every(at.x.add(at.y.mul(0.6)), 0.036), 0.0024).mul(smoothstep(0.034, 0.031, across)).mul(smoothstep(0.012, 0.015, across));
    const ribs = max(line(wall.sub(0.012), 0.002), max(line(wall.sub(0.019), 0.0016), line(wall.sub(0.088), 0.0022)));
    const cut = mix(max(rings, max(sipes, blocks)), ribs.mul(0.5), isWall).mul(near);
    // Road grey on the running surface, a brown bloom on the walls.
    const dust = clouds(1.1).g.mul(0.5).add(0.25).mul(mix(float(1.5), float(0.8), isWall)).add(grime).mul(0.5).clamp(0, 1);
    m.colorNode = mix(paint, ROAD_DUST.mul(0.62), dust.mul(0.62)).mul(cut.mul(0.72).oneMinus());
    m.roughnessNode = mix(float(0.72), float(0.95), dust);
    return m;
  },

  /** Short fur. tint = coat; the pile is streaky and catches light along the outline. */
  fur({ paint, clouds }) {
    const m = new MeshStandardNodeMaterial(), streak = clouds(0.31).a.mul(0.6).add(clouds(0.12).b.mul(0.4));
    m.colorNode = paint.mul(mix(0.62, 1.32, streak)).add(paint.add(0.03).mul(fresnel(2.5)).mul(0.55));
    m.roughnessNode = float(1);
    return m;
  },

  /** Bright metal. tint = its colour (brass, zinc, chrome), grime = how dull it has become. */
  chrome({ paint, grime, clouds }) {
    const m = new MeshStandardNodeMaterial();
    const worn = grime.add(clouds(0.6).g.mul(0.12)).clamp(0, 1);
    m.colorNode = paint.mul(mix(1, 0.62, worn));
    m.metalnessNode = float(1).sub(worn.mul(0.25));
    m.roughnessNode = mix(float(0.1), float(0.62), worn);
    return m;
  },

  /** Opal glass with a lamp behind it. uv in metres from the middle of the pane, tint = colour of the light. */
  lamp_glass({ paint, clouds }) {
    const m = new MeshStandardNodeMaterial();
    const near = uv().mul(vec3(6.5, 4.2, 0).xy).length();
    const glow = smoothstep(1.15, 0, near);
    m.colorNode = vec3(0.62, 0.56, 0.46).mul(mix(0.82, 1.04, clouds(0.5).g));
    m.emissiveNode = paint.mul(glow.mul(1.5).add(0.22));
    m.roughnessNode = float(0.16);
    return m;
  },

  /** A printed sheet behind glass, lit from its edges. uv = place on the atlas of caseposters.js. It has no polygon offset,
   *  so the picture of a post that hangs a few millimetres in front always covers it. */
  case_poster({ paint }) {
    const map = new CanvasTexture(paintCasePosters());
    map.colorSpace = SRGBColorSpace;
    map.minFilter = LinearMipmapLinearFilter;
    map.anisotropy = 16;
    const m = new MeshStandardNodeMaterial(), ink = texture(map, uv()).rgb.mul(paint).toVar(); // the tint is that of the paper
    const at = fract(uv().mul(vec2(SHEETS.columns, SHEETS.rows))), side = min(at, at.oneMinus()).mul(vec2(1.18, 2.1));
    const lamps = exp(side.x.div(-0.16)).add(exp(side.y.div(-0.22))).mul(0.3).add(0.3);
    m.colorNode = ink.mul(0.72);
    m.emissiveNode = ink.mul(vec3(1.0, 0.88, 0.7)).mul(lamps);
    m.roughnessNode = float(0.06);
    m.userData.castShadow = false;
    return m;
  },

  /** The lit margin round a poster. tint = colour, grime 0..1 = how far it has faded toward the frame. */
  panel_light({ paint, grime }) {
    const m = new MeshStandardNodeMaterial();
    const level = float(1).sub(grime);
    m.colorNode = paint.div(max(paint.r, max(paint.g, paint.b))).mul(0.62);
    m.emissiveNode = paint.mul(level.mul(level));
    m.roughnessNode = float(0.25);
    m.userData.castShadow = false;
    return m;
  },
};
