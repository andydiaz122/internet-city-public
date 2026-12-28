// A house of our own streets, built once more for somebody who has to go home: from the south it is brick, stoop and lit windows, from
// the gate one sees that there is nothing behind it but timber.
import surfaces from 'virtual:surfaces';
import { Batch } from '../../geometry/batch.js';
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { box, tube } from '../../geometry/shapes.js';
import { fitText } from '../../materials/signs.js';
import { buildFacade } from '../facades.js';
import { buildGroundFloor } from '../shopfronts.js';
import { faceStreet, lit } from '../shopfronts/room.js';
import { FLOOR, shade } from './kit.js';
import { BATTEN, CONDENSED, PLY, TIMBER, lampStand, sandBag } from './lot.js';

const HOUSE = {
  id: 'rehearsal-front', seed: 'rehearsal-front', width: 6.8, depth: 0.7, style: 'brownstone', corner: null, floors: 2, floorHeight: 3.3, ground: 'stoop', site: null, name: '', sign: '', enter: false, left: 0, right: 0,
  colours: { wall: '#9a6a52', trim: '#8f6450', sash: '#2e2b28', door: '#2f5d62', awning: null, metal: '#1d1e20' },
};
const HIGH = 8, BACK = -0.95; // of the frame, and how far behind the paving line it stands

export function onlyAFront({ batch, block }, { materials, signs }, { x, z }) {
  const at = batch.at({ x, y: FLOOR, z }), w = HOUSE.width, wood = { tint: BATTEN, grime: 0.16 }, ctx = { materials: { ...materials, kit: { surfaces } }, signs };
  // The builders of the street make a whole house. Of it only what is nailed to the front comes along: no rooms, no roof, no neighbours' walls.
  const house = new Batch(), { obstacles } = buildGroundFloor(house, HOUSE, { ...ctx, rng: random(HOUSE.seed) });
  buildFacade(house, HOUSE, { ...ctx, rng: random(`${HOUSE.seed}-upper`) });
  for (const [material, parts] of house.parts) for (const { geometry, ...part } of parts) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox.clone().applyMatrix4(part.matrix).min.z > BACK + 0.02) at.add(material, geometry, part);
  }
  faceStreet(at);
  // An evening for the windows: warm paper with a lamp behind it.
  for (const [px, py, pw, ph] of [[-1.9, 2.2, 1.5, 2.4], [-0.1, 2.2, 1.5, 2.4], [0, 5.8, 6, 2.2]]) lit(at, box(pw, ph, 0.02), { x: px, y: py, z: BACK + 0.12, light: 0.5, glow: 0.3, tint: linear('#d9a860') });
  for (const side of [-1, 1]) at.add('plywood', box(0.03, HIGH - 0.4, -BACK - 0.05, { base: true }), { x: side * (w / 2 - 0.04), z: BACK / 2 - 0.03, tint: shade(PLY, 0.8), grime: 0.16 });

  const back = at.at({ z: BACK, ry: Math.PI }), sheets = 5, step = (w - 0.1) / sheets; // +z of this frame looks toward the gate
  for (let i = 0; i < sheets; i++) for (let k = 0; k < 4; k++) back.add('plywood', box(step - 0.012, HIGH / 4 - 0.012, 0.02, { base: true }), { x: -w / 2 + 0.05 + (i + 0.5) * step, y: (k * HIGH) / 4, z: 0, tint: shade(PLY, [0.66, 0.8, 0.72, 0.9][(i * 3 + k) % 4]), grime: 0.1 + 0.05 * ((i + k) % 3) });
  for (let i = 0; i <= sheets; i++) back.add(TIMBER, box(0.09, HIGH, 0.12, { base: true }), { x: -w / 2 + 0.05 + i * step, z: 0.07, ...wood });
  for (let y = 0.05; y <= HIGH; y += (HIGH - 0.1) / 4) back.add(TIMBER, box(w, 0.09, 0.12), { y, z: 0.1, ...wood });
  for (let i = 0; i < sheets; i++) for (const [y, way] of [[HIGH * 0.13, 1], [HIGH * 0.63, -1]]) if ((i + (way > 0 ? 0 : 1)) % 2 === 0) back.add(TIMBER, box(Math.hypot(step, HIGH / 4), 0.08, 0.06), { x: -w / 2 + 0.05 + (i + 0.5) * step, y, z: 0.06, rz: way * Math.atan2(HIGH / 4, step), ...wood });
  for (const px of [-w / 2 + 0.12, 0.4, w / 2 - 0.12]) { // shores, as long as the wind on this side of the hall asks for
    back.add(TIMBER, tube([[px, HIGH * 0.82, 0.14], [px, 0.08, 3.3]], 0.055, { sides: 7 }), { tint: BATTEN, grime: 0.18 });
    back.add(TIMBER, tube([[px, HIGH * 0.42, 0.14], [px, 0.08, 3.25]], 0.04, { sides: 6 }), { tint: BATTEN, grime: 0.18 });
    back.add(TIMBER, box(0.12, 0.09, 3.4, { base: true }), { x: px, z: 1.7, tint: BATTEN, grime: 0.24 });
    for (const [dz, y] of [[3.15, 0.09], [2.8, 0.09], [2.98, 0.21]]) sandBag(back, { x: px, z: dz, y, ry: 0.1 + dz });
    block(x - px, z + BACK - 1.7, 0.3, 3.4);
  }
  // A platform behind the upper window, a ladder to it and a lamp: from here somebody looks out as if they lived there.
  const deck = 4.55, dx = -1.7;
  back.add(TIMBER, box(2.5, 0.06, 1.3), { x: dx, y: deck, z: 0.78, tint: linear('#c9a878'), grime: 0.2 });
  for (const px of [dx - 1.18, dx + 1.18]) { back.add(TIMBER, box(0.09, deck + 1, 0.09, { base: true }), { x: px, z: 1.36, ...wood }); back.add(TIMBER, box(0.06, 0.06, 1.2), { x: px, y: deck + 0.96, z: 0.78, ...wood }); }
  back.add(TIMBER, box(2.45, 0.06, 0.06), { x: dx, y: deck + 0.96, z: 1.36, ...wood });
  const foot = [dx + 1.75, 0, 1.7], head = [dx + 1.45, deck + 0.7, 0.9];
  for (const s of [-0.21, 0.21]) back.add(TIMBER, tube([[foot[0], 0, foot[2] + s], [head[0], head[1], head[2] + s]], 0.032, { sides: 6 }), wood);
  for (let i = 1; i < 16; i++) { const t = i / 16.6; back.add(TIMBER, tube([[foot[0] + (head[0] - foot[0]) * t, head[1] * t, foot[2] + (head[2] - foot[2]) * t - 0.21], [foot[0] + (head[0] - foot[0]) * t, head[1] * t, foot[2] + (head[2] - foot[2]) * t + 0.21]], 0.018, { sides: 5, caps: false }), wood); }
  lampStand(back.at({ x: dx + 0.5, y: deck + 0.03, z: 0.82, ry: Math.PI }), { high: 1.7, tip: 0.05, on: 3, size: 0.8, bag: false });
  signs.add(back, { width: 1.14, height: 0.62, x: 0, y: HIGH * 0.655, z: 0.012, sharpness: 150 }, (g, a, b) => { g.fillStyle = '#3a2f22'; for (const [words, y] of [['YOUR STREET', 0.29], ['FRONT ONLY', 0.8]]) { fitText(g, words, `700 {}px ${CONDENSED}`, a * 0.98, b * 0.5); g.fillText(words, a / 2, b * y); } });

  block(x, z + BACK / 2, w, -BACK + 0.2, { top: HIGH });
  for (const o of obstacles) block(x + o.x, z + o.z, o.w, o.d);
}
