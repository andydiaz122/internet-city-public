// Lamplight in closed rooms. The light of the street (volume.js) is measured a metre apart and comes from sky and sun alone, so a
// room would get a share of the pavement's daylight and nothing from its lamps. Inside the box of a room every pixel adds up a few
// soft sources instead: lamps, the window, the sun on the floor. A face then gets its shape from where the lamp hangs.
//   const rooms = openRooms(engine);                    once, before the first material is compiled
//   const room = rooms.add({ box, above, below, lamps, shades });
//   room.set({ lamps });                                any time, also in every picture: nothing is compiled anew
import { NodeUpdateType, Vector4 } from 'three/webgpu';
import {
  If, Loop, cameraPosition, exp, float, int, max, mix, normalWorld, normalWorldGeometry, positionWorld, reflect, roughness, sharedUniformGroup, smoothstep, uniformArray, vec3,
} from 'three/tsl';

export const ROOMS = 3, LAMPS = 14, SHADES = 6; // at the same time in one scene; per room; per room
const HEAD = 4, LAMP = 3, STRIDE = HEAD + LAMPS * LAMP + SHADES; // vec4s
const BEFORE = 0.15; // metres before a surface where its light is looked up: so the two sides of a door or a window frame belong to two places
const FAINT = 0.012; // of what a lamp gives: a tenth of the even light of a dim room
const DULL = [0.62, 0.8]; // from this roughness to that, what a surface mirrors turns into an even sheen
const EVERYWHERE = [-3, -2]; // the edge of the beam of something that shines to all sides
/** The numbers lie by themselves. Among those all materials share (renderGroup) three sends a list like this to the chip once for every mixture of numbers
 *  that some material reads there, and a picture of the square takes three milliseconds longer. WebGPU allows a material four such groups; this is its third. */
const OWN = sharedUniformGroup('rooms', 0.5, NodeUpdateType.RENDER);

/** @typedef {{at:number[], colour:number[], size?:number, along?:number[], edge?:number[]}} Lamp
 *    colour: what a surface one metre away and facing the lamp receives (the sun gives 4.7); size: metres, its radius: large ones are soft;
 *    along, edge: a beam in this direction, dark at the first cosine and whole at the second
 *  @typedef {{at:number[], r:number}} Shade  a flat round thing that keeps the lamps off what lies under it: a table */

export class RoomLight {
  constructor() {
    this.values = Array.from({ length: ROOMS * STRIDE }, () => new Vector4());
    this.numbers = uniformArray(this.values, 'vec4').setGroup(OWN);
    this.used = 0;
  }

  /** @param {{box:{x0,y0,z0,x1,y1,z1}, above:number[], below:number[], lamps:Lamp[], shades?:Shade[]}} o
   *    above, below: the even light that has bounced about, on what faces up and on what faces down */
  add({ box, ...light }) {
    if (this.used === ROOMS) throw new RangeError(`There is light for ${ROOMS} rooms.`);
    const first = this.used++ * STRIDE, { values } = this;
    values[first].set(box.x0, box.y0, box.z0, 0);
    values[first + 1].set(box.x1, box.y1, box.z1, 0);
    values[first + 2].w = -1e3;
    const set = ({ above, below, lamps, shades }) => {
      if (above) { [values[first + 2].x, values[first + 2].y, values[first + 2].z] = above; }
      if (below) values[first + 3].set(...below, 0);
      if (lamps) {
        if (lamps.length > LAMPS) throw new RangeError(`A room has at most ${LAMPS} lamps.`);
        values[first].w = lamps.length;
        lamps.forEach(({ at, colour, size = 0.05, along = [0, -1, 0], edge = EVERYWHERE }, i) => {
          const o = first + HEAD + i * LAMP;
          values[o].set(...at, size);
          values[o + 1].set(...colour, edge[0]);
          values[o + 2].set(...along, edge[1]);
        });
      }
      if (shades) {
        if (shades.length > SHADES) throw new RangeError(`A room has at most ${SHADES} shades.`);
        values[first + 1].w = shades.length;
        values[first + 2].w = Math.max(-1e3, ...shades.map(({ at }) => at[1])); // nothing higher up lies under any of them
        shades.forEach(({ at, r }, i) => values[first + HEAD + LAMPS * LAMP + i].set(...at, r));
      }
    };
    set(light);
    return { set };
  }

  /** What arrives at a pixel: in a room the light of its lamps, anywhere else that of the street.
   *  @param {() => Node} street  works that out, and writes what the pixel mirrors there into `radiance` */
  instead(street, radiance) {
    const { numbers } = this, at = positionWorld, before = at.add(normalWorldGeometry.mul(BEFORE)).toVar(), room = int(-1).toVar(), here = vec3(0).toVar();
    for (let i = 0; i < ROOMS; i++) {
      const low = numbers.element(i * STRIDE).xyz, high = numbers.element(i * STRIDE + 1).xyz;
      If(before.greaterThan(low).all().and(before.lessThan(high).all()), () => { room.assign(i * STRIDE); });
    }
    If(room.greaterThanEqual(0), () => {
      const normal = normalWorld.normalize().toVar(), above = numbers.element(room.add(2)).toVar(), below = numbers.element(room.add(3)).rgb;
      const back = reflect(at.sub(cameraPosition).normalize(), normal).toVar(), glossy = roughness.lessThan(DULL[1]).toVar(), under = at.y.lessThan(above.w).toVar();
      const spread = roughness.pow(4).mul(0.5).max(0.0004).toVar(); // of what a pixel mirrors, as the width of a bell squared
      const falls = mix(below, above.rgb, normal.y.mul(0.5).add(0.5)).toVar(), shines = mix(below, above.rgb, back.y.mul(0.5).add(0.5)).div(Math.PI).toVar();
      Loop({ start: int(0), end: int(numbers.element(room).w), type: 'int', condition: '<' }, ({ i }) => {
        const o = room.add(HEAD).add(i.mul(LAMP)).toVar(), lamp = numbers.element(o).toVar(), light = numbers.element(o.add(1)).toVar();
        const way = lamp.xyz.sub(at).toVar(), square = way.dot(way).max(0.0004).toVar();
        // It fades to nothing where it is too faint to be seen, and is not worked out beyond.
        const faint = square.mul(FAINT).div(max(max(light.r, light.g), light.b).max(1e-4)), near = faint.mul(faint).oneMinus().toVar();
        If(near.greaterThan(0), () => {
          const beam = numbers.element(o.add(2)).toVar(), far = square.sqrt().toVar(), to = way.div(far).toVar();
          const share = smoothstep(light.w, beam.w, to.dot(beam.xyz).negate()).mul(near.mul(near)).toVar();
          If(share.greaterThan(0), () => {
            const wide = lamp.w.div(far).min(1).toVar(); // how large the lamp looks from here
            If(under, () => { share.mulAssign(this.open(room, at, way, wide)); });
            const comes = light.rgb.mul(share.div(square.add(lamp.w.mul(lamp.w)))).toVar();
            const round = wide.mul(0.5).add(0.06); // a large lamp reaches round an edge
            falls.addAssign(comes.mul(max(normal.dot(to).add(round), 0).div(round.add(1))));
            If(glossy, () => {
              const bell = spread.add(wide.mul(wide).mul(0.5)).toVar();
              shines.addAssign(comes.mul(exp(back.dot(to).sub(1).div(bell))).div(bell.mul(2 * Math.PI)));
            });
          });
        });
      });
      here.assign(falls);
      radiance.assign(mix(shines, falls.div(Math.PI), smoothstep(...DULL, roughness)));
    }).Else(() => { here.assign(street()); });
    return here;
  }

  /** Share of a lamp that no table hides. */
  open(room, at, way, wide) {
    const free = float(1).toVar();
    Loop({ start: int(0), end: int(this.numbers.element(room.add(1)).w), type: 'int', condition: '<', name: 'k' }, ({ k }) => {
      const shade = this.numbers.element(room.add(HEAD + LAMPS * LAMP).add(k)).toVar(), up = shade.y.sub(at.y).toVar();
      If(up.greaterThan(0.012).and(way.y.greaterThan(up)), () => {
        const share = up.div(way.y), off = at.xz.add(way.xz.mul(share)).sub(shade.xz).length();
        const soft = wide.mul(share.oneMinus()).mul(up).add(0.015); // the penumbra grows with the distance to the edge
        free.mulAssign(smoothstep(shade.w.sub(soft), shade.w.add(soft), off));
      });
    });
    return free;
  }
}

/** Gives a scene the light of rooms. Its materials have to be compiled after this, or they go without. */
export function openRooms(engine) {
  const { bounce } = engine.sky;
  bounce.rooms ??= new RoomLight();
  return bounce.rooms;
}
