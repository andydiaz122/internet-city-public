// The few surfaces that only a room like this has. Made at run time, so the city outside knows nothing of them.
//   worn_wood    varnished wood with the rings of thirty years; extra {worn: [per metre east, per metre south, and where that starts]} finds the place on the sheet
//   drink_glass  see-through: tint, and in the grime how thick it is
//   drink        what is in the glass; grime = how cloudy, 0 light goes through, 1 foam
//   bottle       dark glass with light behind it; grime = how much of it comes through, v = 1 is how far it is filled
//   bottle_label paper with something printed on it; uv = where on the sheet of labels
//   china        glazed: cups, a bowl, the keys of a piano
//   lamp_glow    shines by itself: tint, grime = how strongly
//   old_mirror   shows the room as it would be seen in it, with its window and its lamps
import {
  CanvasTexture, CustomBlending, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, NoColorSpace, NormalRGPacking, OneFactor, OneMinusSrcAlphaFactor, SRGBColorSpace,
} from 'three/webgpu';
import {
  Fn, If, abs, attribute, cameraPosition, cameraViewMatrix, exp, float, max, min, mix, normalView, normalWorldGeometry, normalize, positionViewDirection, positionWorld, pow, reflect, select, smoothstep, texture, uv, vec2, vec3,
} from 'three/tsl';
import { random } from '../../../geometry/random.js';
import { COUNTER, FLOOR, ROOM, ROUND, TWO, WINDOW } from './plan.js';

const SHEET = 1024;
/** Where each top lies on the sheet, in pixels, and how many metres it covers. */
const TOPS = {
  round: { at: [8, 8], size: [660, 660], metres: [ROUND.r * 2 + 0.02, ROUND.r * 2 + 0.02], middle: [ROUND.x, ROUND.z] },
  two: { at: [684, 8], size: [330, 330], metres: [TWO.w + 0.02, TWO.d + 0.02], middle: [TWO.x, TWO.z] },
  counter: { at: [8, 690], size: [1008, 150], metres: [COUNTER.w + 0.2, COUNTER.d + 0.2], middle: [COUNTER.x, COUNTER.z] },
};
export const wornAt = (name) => {
  const { at, size, metres, middle } = TOPS[name], k = [0, 1].map((i) => size[i] / metres[i] / SHEET);
  return { worn: [k[0], k[1], (at[0] + size[0] / 2) / SHEET - middle[0] * k[0], (at[1] + size[1] / 2) / SHEET - middle[1] * k[1]] };
};

/** Red: dark marks. Green: where the varnish has gone dull. Blue: pale marks, from something hot. */
function paintWear() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET;
  const g = canvas.getContext('2d'), r = random('thirty years of glasses');
  g.fillStyle = '#000'; g.fillRect(0, 0, SHEET, SHEET);
  g.globalCompositeOperation = 'lighter';
  for (const [name, count] of [['round', 46], ['two', 13], ['counter', 70]]) {
    const { at, size, metres } = TOPS[name], k = size[0] / metres[0], ky = size[1] / metres[1];
    g.save();
    g.beginPath(); g.rect(at[0], at[1], ...size); g.clip();
    g.translate(at[0], at[1]);
    for (let i = 0; i < count * 0.5; i++) { // what was spilt
      const x = r() * size[0], y = r() * size[1], q = (0.03 + r() * 0.11) * k, f = g.createRadialGradient(x, y, 0, x, y, q), a = 0.05 + r() * 0.12;
      f.addColorStop(0, `rgba(255,120,0,${a})`); f.addColorStop(0.75, `rgba(255,120,0,${a * 0.8})`); f.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = f; g.fillRect(0, 0, ...size);
    }
    for (let i = 0; i < count; i++) {
      const pale = r() < 0.24, x = r() * size[0], y = r() * size[1], rad = (0.029 + r() * 0.013) * k, strong = 0.22 + r() ** 2 * 0.6, turns = 1 + (r() < 0.35 ? 1 : 0);
      for (let q = 0; q < turns; q++) {
        g.save();
        g.translate(x + q * (r() - 0.5) * 0.03 * k, y + q * (r() - 0.5) * 0.03 * ky); g.scale(1, ky / k);
        for (let part = 0; part < 5; part++) { // a ring is never whole and never even
          const from = r() * 6.3, long = 0.6 + r() * 2.6;
          g.strokeStyle = pale ? `rgba(0,90,255,${strong * 0.42})` : `rgba(255,70,0,${strong * (0.35 + r() * 0.5)})`;
          g.lineWidth = Math.max(0.8, (0.0012 + r() * 0.0026) * k);
          g.beginPath(); g.arc(0, 0, rad + (r() - 0.5) * 0.0012 * k, from, from + long); g.stroke();
        }
        g.restore();
      }
    }
    for (let i = 0; i < count * 2.4; i++) { // scratches
      const x = r() * size[0], y = r() * size[1], a = r() * 6.3, l = (0.015 + r() * r() * 0.16) * k;
      g.strokeStyle = r() < 0.6 ? `rgba(0,150,70,${0.12 + r() * 0.3})` : `rgba(150,110,0,${0.12 + r() * 0.3})`; g.lineWidth = 0.5 + r() * 0.6;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < count / 9; i++) { g.fillStyle = `rgba(255,160,0,${0.6 + r() * 0.35})`; g.beginPath(); g.ellipse(r() * size[0], r() * size[1], 0.0035 * k, 0.0085 * k, r() * 3, 0, 7); g.fill(); } // somebody smoked
    g.restore();
  }
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace; t.flipY = false; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  return t;
}

/** Name, what it is, paper, ink, and the little picture above. Nobody ever sold any of these. */
const LABELS = [
  ['Wexcombe', 'dry gin', '#e9e2cd', '#22314a', 'star'], ['Tarn', 'rye', '#1d1b19', '#c9a55a', 'waves'], ['Two Herons', 'dark rum', '#7a2a22', '#eadfc2', 'moon'], ['Ossel & Son', 'plum', '#efe9da', '#5a2c4a', 'leaf'],
  ['Number Nine', 'caraway', '#d8c794', '#2d4433', 'nine'], ['Mill Lane', 'apple brandy', '#e6dcc0', '#7a3a1e', 'leaf'], ['Lamplighter', 'malt', '#23302a', '#dccb98', 'star'], ['Quince', 'liqueur', '#cfa23f', '#3b2413', 'leaf'],
  ['Sloe', 'and nothing else', '#f0ebe0', '#2a2f55', 'waves'], ['Walnut', 'bitter', '#caa978', '#2b1d12', 'nine'], ['Low Moon', 'anise', '#dfe5e2', '#1f4a55', 'moon'], ['Vermouth', 'red', '#ece0c4', '#8a2420', 'star'],
  ['Pear', 'in the bottle', '#e8e7cf', '#4c5a24', 'leaf'], ['Dunning', 'grain', '#2a2320', '#cdbb92', 'nine'], ['Bitter Orange', 'aperitif', '#d9743a', '#2a1410', 'moon'], ['Old Canal', 'the strong one', '#e3d6b4', '#6b1f1a', 'waves'],
];
const PICTURES = {
  star: (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? 9 : 21; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); },
  waves: (g) => { for (const y of [-10, 0, 10]) { g.beginPath(); g.moveTo(-26, y); for (let i = 0; i < 4; i++) g.quadraticCurveTo(-19.5 + i * 13, y + (i % 2 ? 8 : -8), -13 + i * 13, y); g.stroke(); } },
  moon: (g) => { g.beginPath(); g.arc(0, 0, 20, 0.6, 5.1); g.arc(9, -5, 15, 4.75, 0.95, true); g.fill(); },
  leaf: (g) => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 18); g.quadraticCurveTo(s * 30, 8, s * 17, -20); g.quadraticCurveTo(s * 2, -8, 0, 18); g.fill(); } },
  nine: (g) => { g.beginPath(); g.arc(0, 0, 21, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -14); g.lineTo(12, 8); g.lineTo(-12, 8); g.fill(); },
};
function paintLabels() {
  const canvas = document.createElement('canvas'), cell = 256, r = random('printed in town');
  canvas.width = canvas.height = cell * 4;
  const g = canvas.getContext('2d');
  LABELS.forEach(([name, what, paper, ink, sign], i) => {
    g.save();
    g.translate((i % 4) * cell, Math.floor(i / 4) * cell);
    g.fillStyle = paper; g.fillRect(0, 0, cell, cell);
    for (let k = 0; k < 5; k++) { const x = r() * cell, y = r() * cell, q = 30 + r() * 90, f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, `rgba(90,60,20,${0.05 + r() * 0.1})`); f.addColorStop(1, 'rgba(90,60,20,0)'); g.fillStyle = f; g.fillRect(0, 0, cell, cell); }
    g.strokeStyle = g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 5; g.strokeRect(14, 14, cell - 28, cell - 28); g.lineWidth = 1.6; g.strokeRect(22, 22, cell - 44, cell - 44);
    g.save(); g.translate(cell / 2, 66); g.lineWidth = 4; PICTURES[sign](g); g.restore();
    let size = 60;
    do { g.font = `700 ${size -= 2}px "Times New Roman", Times, serif`; } while (g.measureText(name).width > cell - 58);
    g.fillText(name, cell / 2, 132);
    g.fillRect(cell * 0.3, 164, cell * 0.4, 2.5);
    g.font = 'italic 28px "Times New Roman", Times, serif'; g.fillText(what, cell / 2, 187);
    g.font = '17px "Times New Roman", Times, serif'; g.fillText(`${36 + ((i * 7) % 11)} %      70 cl`, cell / 2, 218);
    g.restore();
  });
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  return t;
}

function seeThrough(m) {
  Object.assign(m, { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); // light off the glass is added, light through it is dimmed
  m.userData.castShadow = false;
  return m;
}
const facing = () => normalView.dot(positionViewDirection).abs().clamp(0, 1);

export function barMaterials(materials) {
  const { kit } = materials, { paint, grime } = kit;

  const s = kit.surfaces.wood_varnished, from = '/assets/surfaces/wood_varnished/';
  const wood = kit.standard({ ...s, albedo: kit.load(from + s.albedo, { srgb: true }), normal: kit.load(from + s.normal), orm: kit.load(from + s.orm), normalScale: 0.4 });
  wood.normalNode.unpackNormalMode = NormalRGPacking; // as materials.get() does it: x and y are all that is kept of a normal map
  const worn = attribute('worn', 'vec4'), marks = texture(paintWear(), positionWorld.xz.mul(worn.xy).add(worn.zw)).rgb.mul(smoothstep(0.6, 0.95, normalWorldGeometry.y)).toVar();
  wood.colorNode = wood.colorNode.mul(mix(vec3(1), vec3(0.2, 0.15, 0.12), marks.r.min(0.95))).add(vec3(0.34, 0.27, 0.2).mul(marks.b).mul(0.42));
  wood.roughnessNode = kit.clouds(0.9).r.mul(0.1).add(0.24).add(marks.g.mul(0.5)).add(marks.r.mul(0.12)).add(marks.b.mul(0.2)).add(smoothstep(0.99, 0.8, normalWorldGeometry.y).mul(0.45)).clamp(0.1, 0.9); // edges are worn dull
  materials.define('worn_wood', wood);

  const glass = seeThrough(new MeshStandardNodeMaterial({ roughness: 0.05 })), rim = facing().oneMinus().pow(3);
  glass.colorNode = paint.mul(grime);
  glass.opacityNode = max(grime, rim.mul(0.55).add(0.05)).clamp(0, 1);
  materials.define('drink_glass', glass);

  // Round glass gathers the light behind it into two upright bands. side: -1 to 1 across it, wherever one looks from
  const away = positionViewDirection, side = normalView.dot(vec3(away.z, 0, away.x.negate())), band = (at, narrow) => side.sub(at).mul(narrow).pow(2).negate().exp();

  // Not see-through, so that it hides the far side of its glass and nothing depends on what is drawn first. Light wanders about in it all the same.
  const drink = new MeshStandardNodeMaterial();
  drink.colorNode = paint.mul(mix(0.14, 1, grime));
  drink.roughnessNode = mix(float(0.07), float(0.85), grime);
  drink.normalNode = cameraViewMatrix.transformDirection(mix(normalWorldGeometry, vec3(0, 1, 0), smoothstep(0.6, 1, grime).mul(0.55)).normalize()); // what falls on foam from above comes out at its sides
  drink.emissiveNode = pow(paint, vec3(facing().mul(0.55).add(0.75))).mul(facing().pow(1.3).mul(0.2).add(0.03).add(band(0.5, 4).mul(0.34)).add(band(-0.66, 7).mul(0.16))).mul(smoothstep(0.02, 0.4, facing())).mul(grime.oneMinus());
  materials.define('drink', drink);

  // Light does not lie on a bottle, it goes through: its colour is deeper where the way through the spirit is long. Above the spirit there is only glass.
  const bottle = new MeshStandardNodeMaterial({ roughness: 0.07 }), full = smoothstep(1.02, 0.99, uv().y), brim = uv().y.sub(1).mul(26).pow(2).negate().exp();
  bottle.colorNode = paint.mul(0.03);
  bottle.emissiveNode = pow(paint, vec3(facing().mul(0.95).add(0.5).mul(mix(0.45, 1, full)))).mul(vec3(1, 0.8, 0.54)).mul(band(0.48, 4.6).add(band(-0.64, 7.5).mul(0.5)).add(0.17)).mul(smoothstep(0.1, 0.5, facing())).mul(mix(0.36, 1, full)).mul(brim.mul(0.55).oneMinus()).mul(grime).mul(0.62);
  materials.define('bottle', bottle);

  const paper = new MeshStandardNodeMaterial({ roughness: 0.75 });
  paper.colorNode = texture(paintLabels(), uv()).rgb.mul(paint);
  materials.define('bottle_label', paper);

  const china = new MeshStandardNodeMaterial();
  china.colorNode = paint.mul(mix(vec3(1), vec3(0.5, 0.4, 0.28), smoothstep(0.3, 0.8, kit.clouds(0.31).g).mul(grime)));
  china.roughnessNode = float(0.16).add(grime.mul(0.4));
  materials.define('china', china);

  const glow = new MeshStandardNodeMaterial({ roughness: 0.3 });
  glow.colorNode = paint.mul(0.4);
  glow.emissiveNode = paint.mul(grime.mul(8));
  glow.userData.castShadow = false;
  materials.define('lamp_glow', glow);

  return { mirror: (lamps) => materials.define('old_mirror', oldMirror(kit, lamps)) };
}

/** What hangs opposite is drawn from the plan of the room: where a mirrored look ends on its walls. Nobody is seen in it; it is old and hangs high. */
function oldMirror(kit, lamps) {
  const m = new MeshStandardNodeMaterial({ color: 0x000000, roughness: 1 }); // it draws its lamps itself
  m.emissiveNode = Fn(() => {
    const from = positionWorld.toVar(), wave = vec2(from.y.mul(5).add(from.x.mul(2)).sin(), from.x.mul(4).sub(from.y.mul(3)).sin()).mul(0.003); // old glass is never quite flat
    const to = reflect(from.sub(cameraPosition).normalize(), normalize(normalWorldGeometry.add(vec3(wave, 0)))).toVar();
    const low = vec3(ROOM.x0, ROOM.y0, ROOM.z0), high = vec3(ROOM.x1, ROOM.y1, ROOM.z1);
    const safe = select(to.abs().greaterThan(1e-4), to, vec3(1e-4)), reach = max(low.sub(from).div(safe), high.sub(from).div(safe)), t = min(min(reach.x, reach.y), reach.z), at = from.add(to.mul(t)).toVar();
    const y = at.y.sub(FLOOR), wall = mix(vec3(0.028, 0.013, 0.007), vec3(0.1, 0.066, 0.03), smoothstep(1.07, 1.15, y)).toVar();
    wall.assign(select(y.lessThan(0.02), vec3(0.036, 0.022, 0.012), select(y.greaterThan(ROOM.y1 - ROOM.y0 - 0.02), vec3(0.05, 0.036, 0.02), wall)));
    If(at.z.greaterThan(ROOM.z1 - 0.02), () => {
      const x = at.x.sub(WINDOW.x).abs(), h = y.sub(WINDOW.sill), inside = smoothstep(WINDOW.w / 2 + 0.03, WINDOW.w / 2 - 0.03, x).mul(smoothstep(-0.03, 0.03, h)).mul(smoothstep(WINDOW.h + 0.03, WINDOW.h - 0.03, h));
      const bars = smoothstep(0.03, 0.055, abs(x.sub(WINDOW.w / 6))).mul(smoothstep(0.025, 0.05, abs(h.sub(WINDOW.h * 0.72))));
      const roofs = x.mul(1.9).add(0.4).sin().mul(0.1).add(h.sub(x.mul(0.09))); // houses in the shade, the sky above them, and before both the yellow tree
      const leaf = texture(kit.noise, at.xy.div(3.1)).g.mul(0.8).add(texture(kit.noise, at.yx.div(0.7)).g.mul(0.2)), crown = smoothstep(0.36, 0.62, leaf.add(h.sub(1.05).mul(0.22)).sub(at.x.sub(WINDOW.x - 0.5).abs().mul(0.06)));
      const outside = mix(vec3(0.17, 0.095, 0.06), vec3(0.36, 0.385, 0.4), smoothstep(0.9, 1.04, roofs)).toVar();
      outside.assign(mix(outside, vec3(0.46, 0.3, 0.075).mul(leaf.mul(0.8).add(0.5)), crown.mul(smoothstep(0.5, 1, h)).mul(0.85)));
      wall.assign(mix(wall, outside.mul(bars.mul(0.94).add(0.06)), inside));
    });
    for (const { at: [lx, ly, lz], colour, near } of lamps) { // open below, so they look flat
      const way = vec3(lx, ly, lz).sub(from), along = way.dot(to), beside = way.sub(to.mul(along)), off = beside.mul(vec3(1, 2.6, 1)).length();
      wall.addAssign(vec3(...colour).mul(smoothstep(near, near * 0.75, off).mul(1.3).add(exp(beside.dot(beside).mul(-9)).mul(0.07))).mul(smoothstep(0, 0.2, along)));
    }
    const edge = uv().sub(vec2(0.5)).abs(), spots = kit.clouds(0.7).b, blind = smoothstep(0.43, 0.52, max(edge.x, edge.y).add(spots.mul(0.05))).max(smoothstep(0.78, 0.95, spots).mul(0.4)); // the silver goes from the edge inward
    return mix(wall.mul(vec3(0.62, 0.61, 0.56)), vec3(0.03, 0.022, 0.014), blind);
  })();
  return m;
}
