// The visitor's own bicycle: the city bicycle of world/furniture, painted in the blue of a link, with everything on it that turns.
import { Group, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { box, tube } from '../geometry/shapes.js';
import { linear } from '../geometry/colour.js';
import { AXLE, BRIGHT, CRANK, RADIUS, buildFrame, buildSeat, buildSteering, steered } from '../world/furniture/bicycle.js';
import { buildSpokedWheel } from '../world/furniture/wheels.js';

const PAINT = '#1414d8';
/** How far the saddle is pulled out, metres, for a rider that tall. */
const raisedFor = (height) => 0.07 + (height < 1.8 ? Math.max(-0.19, (height - 1.8) * 0.6) : Math.min(0.05, Math.max(0, height - 1.85) * 0.25));
const ARM = 0.168, PEDAL = 0.139;
const GRIPS = [[0.298, 1.03, 0.075], [-0.298, 1.03, 0.075]], BARS = [[-0.06, -0.035, 1], [0.06, -0.035, 1]].map((v) => new Vector3(...v).normalize()), STAND = [0.03, 0.28, -0.13];
const DARK = linear('#1a1918');

/** @returns {{group:Group, fit(height:number):void, show(bike:object):{saddle:number[], pedals:number[][], grips:number[][], bars:number[][]}}}
 *  fit() sets the saddle for somebody of that height. show() puts everything where the state of riding.js says and tells where a rider finds seat, pedals and grips, in the space of the bicycle. */
export function createBicycle({ materials }) {
  const group = new Group(), part = (parent, name, make) => {
    const batch = new Batch(), holder = new Group();
    make(paint(batch));
    holder.name = name;
    holder.add(batch.build(materials, { name }));
    parent.add(holder);
    return holder;
  };
  group.name = 'bicycle';
  group.visible = false;
  group.rotation.order = 'YXZ';
  part(group, 'frame', (b) => buildFrame(b, { wheel: false, crank: false, stand: false, seat: false }));
  const seat = part(group, 'saddle', (b) => buildSeat(b, 0, 0.2));
  const rear = part(group, 'rear wheel', (b) => buildSpokedWheel(b, { radius: RADIUS })), steering = new Group();
  steering.matrixAutoUpdate = false;
  group.add(steering);
  part(steering, 'steering', (b) => buildSteering(b, { wheel: false }));
  const front = part(steering, 'front wheel', (b) => buildSpokedWheel(b, { radius: RADIUS }));
  const cranks = part(group, 'cranks', (b) => {
    b.add('chrome', tube([[-0.075, 0, 0], [0.075, 0, 0]], 0.017, { sides: 7 }), BRIGHT);
    for (const s of [1, -1]) b.add('chrome', tube([[s * 0.078, 0, 0], [s * 0.084, 0, s * ARM]], [0.012, 0.009], { sides: 5 }), BRIGHT);
  });
  const pedals = [1, -1].map((s) => part(group, 'pedal', (b) => b.add('rubber', box(0.09, 0.022, 0.062), { x: s * PEDAL, tint: DARK, grime: 0.15 })));
  const stand = part(group, 'stand', (b) => b.add('chrome', tube([[0, 0, 0], [0.045, -0.11, -0.03], [0.12, -0.272, -0.07]], 0.008, { sides: 5 }), BRIGHT));
  stand.position.set(...STAND);
  rear.position.set(0, RADIUS, AXLE.rear);
  front.position.set(0, RADIUS, AXLE.front);
  cranks.position.set(...CRANK);

  const contacts = { saddle: [0, 0, 0], pedals: [[0, 0, 0], [0, 0, 0]], grips: [[0, 0, 0], [0, 0, 0]], bars: [[0, 0, 1], [0, 0, 1]] }, point = new Vector3();
  const fit = (height) => { const y = raisedFor(height), z = -y * 0.34; seat.position.set(0, y, z); contacts.saddle = [0, 0.965 + y, z - 0.3212]; };
  fit(1.8);
  return {
    group, fit,
    show(bike) {
      group.visible = bike.here;
      if (!bike.here) return contacts;
      const back = bike.coming ** 1.6 * 3.6; // a called one rolls up from behind
      group.position.set(bike.x - Math.sin(bike.heading) * back, bike.y, bike.z - Math.cos(bike.heading) * back);
      group.rotation.set(-bike.tilt, bike.heading, bike.lean);
      steering.matrix.copy(steered(bike.steer));
      steering.matrixWorldNeedsUpdate = true;
      rear.rotation.x = front.rotation.x = ((bike.rolled - back) / RADIUS) % (2 * Math.PI);
      cranks.rotation.x = bike.crank % (2 * Math.PI);
      stand.rotation.x = 1.45 * Math.min(1, Math.max(bike.seat * 2.5, bike.coming * 4)); // kicked up as soon as somebody gets on
      pedals.forEach((pedal, i) => {
        const s = i ? -1 : 1, y = CRANK[1] - s * Math.sin(bike.crank) * ARM, z = CRANK[2] + s * Math.cos(bike.crank) * ARM;
        pedal.position.set(0, y, z);
        pedal.rotation.x = 0.2 - 0.12 * Math.cos(bike.crank) * s;
        contacts.pedals[i] = [s * PEDAL, y + 0.011, z];
        contacts.grips[i] = point.set(...GRIPS[i]).applyMatrix4(steering.matrix).toArray();
        contacts.bars[i] = point.copy(BARS[i]).transformDirection(steering.matrix).toArray();
      });
      return contacts;
    },
  };
}

/** A batch that knows the colour of everything that wants the paint of the body. */
function paint(batch) {
  return {
    add(material, geometry, { slot, ...o } = {}) { batch.add(material, geometry, slot ? { ...o, tint: linear(PAINT) } : o); return this; },
    at: (place) => paint(batch.at(place)),
  };
}
