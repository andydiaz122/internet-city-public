// The glass a page hangs behind. What it adds and what it swallows is worked out here once: for the picture of a page in the
// scene (web/litPage.js) and for the page itself, which the browser lays behind the canvas (cutout.js). So nobody sees when one
// takes the place of the other.
//
// A browser mixes colours the way a screen stores them (sRGB), therefore the sum is written with those here as well:
//   what you see = page * paper + glare,   paper = white paper as you would see it, without the glare
import { Fn, abs, dot, float, floor, fract, max, mix, pow, sRGBTransferEOTF, sRGBTransferOETF, sin, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import { SUN_DIRECTION } from './sky.js';

const LUMA = vec3(0.2126, 0.7152, 0.0722);
const ONCE = 0.032; // what one side of a pane throws back seen straight on; it has two sides
const both = (one) => one.mul(2).div(one.add(1));
const STRAIGHT = (2 * ONCE) / (1 + ONCE);
const GREY = 0.45; // a tint that is hardly seen on dark letters would colour the whole white sheet

// The street as it stands in the finished picture (linear): sky above the roofs and at the zenith, walls in the sun and in the shade, leaves, road.
const HAZE = vec3(0.42, 0.5, 0.58), BLUE = vec3(0.15, 0.3, 0.53);
const BRICK = vec3(0.4, 0.17, 0.095), OCHRE = vec3(0.52, 0.37, 0.22), STONE = vec3(0.62, 0.53, 0.4);
const LEAVES = vec3(0.5, 0.29, 0.06), ROAD = vec3(0.2, 0.18, 0.16), PANES = vec3(0.11, 0.125, 0.15);
const HOUSE = 7.3, BAY = 2.43, FLOOR = 3.4; // metres: how wide the houses opposite are, how far apart their windows
const scatter = (x) => fract(sin(x.mul(12.9898)).mul(43758.5453));

/** The other side of the street, met by a line of sight that leaves the pane at `at` and goes `out`. */
const opposite = (at, out, normal, side) => {
  const away = max(dot(out, normal), 0.03).toVar(), wide = dot(at, normal).mul(-2).clamp(14, 60).toVar();
  const lit = dot(normal, vec3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z)).lessThan(0).select(1, 0.26).toVar(); // the sun shines on one side of a street
  const met = (far) => { const p = at.add(out.mul(far.div(away))); return vec2(dot(p, side), p.y).toVar(); };
  const p = met(wide), soft = wide.div(away).mul(0.004).add(0.03).toVar();
  const kind = scatter(floor(p.x.div(HOUSE))).toVar(), roof = fract(kind.mul(7.7)).mul(5.5).add(11.5);
  const wall = mix(mix(BRICK, OCHRE, fract(kind.mul(3.1))), STONE, smoothstep(0.7, 0.74, kind)).mul(lit).toVar();
  const inBay = abs(fract(p.x.div(BAY)).sub(0.5)).mul(BAY), onFloor = abs(fract(p.y.sub(4.2).div(FLOOR)).sub(0.52)).mul(FLOOR);
  const pane = smoothstep(soft.add(0.55), float(0.55).sub(soft), inBay).mul(smoothstep(soft.add(0.95), float(0.95).sub(soft), onFloor)).mul(smoothstep(4.1, 4.4, p.y));
  const shops = smoothstep(3.4, 3.1, p.y).mul(0.75);
  const seen = mix(HAZE, BLUE, smoothstep(0.05, 0.75, out.y)).toVar();
  seen.assign(mix(seen, mix(wall, PANES.mul(lit.mul(0.5).add(0.5)), max(pane.mul(0.7), shops)), smoothstep(roof.add(soft.mul(2)), roof.sub(soft.mul(2)), p.y)));
  // Street trees stand every eight metres before the houses.
  const q = met(wide.sub(3.25)), from = fract(q.x.div(8).add(0.5)).sub(0.5).mul(8).toVar();
  const ragged = sin(q.x.mul(3.7).add(sin(q.y.mul(2.9)).mul(1.7))).mul(sin(q.y.mul(4.3).add(q.x.mul(1.3)))).mul(0.22);
  const crown = from.div(2.6).pow2().add(q.y.sub(6).div(2.8).pow2()).add(ragged);
  seen.assign(mix(seen, LEAVES.mul(lit.mul(0.6).add(0.3)), smoothstep(1.15, 0.75, crown).mul(0.85)));
  return mix(ROAD.mul(lit.mul(0.6).add(0.4)), seen, smoothstep(soft.negate(), soft, p.y));
};

/** @param {{at, normal, eye}} o  where on the pane, which way it faces, where you stand (vec3 nodes, world)
 *  @returns vec4: rgb the glare as it is added on the screen (sRGB), a = share of the light from behind that comes through, 1 straight on */
export const glassAt = Fn(({ at, normal, eye }) => {
  const side = vec3(normal.z, 0, normal.x.negate()).toVar(), along = dot(at, side).toVar();
  // No pane is quite flat: the roofs opposite bend a little in it.
  const bend = vec2(sin(along.mul(2.3).add(at.y.mul(1.1))), sin(at.y.mul(3.1).sub(along.mul(0.7)))).mul(0.003);
  const facet = normal.add(side.mul(bend.x)).add(vec3(0, bend.y, 0)).normalize().toVar();
  const look = at.sub(eye).normalize().toVar(), facing = dot(look, facet).negate().clamp(0, 1).toVar();
  const shine = both(pow(facing.oneMinus(), 5).mul(1 - ONCE).add(ONCE)).toVar();
  const light = opposite(at, look.add(facet.mul(facing.mul(2))).toVar(), normal, side).mul(shine).toVar();
  return vec4(sRGBTransferOETF(mix(light, vec3(dot(light, LUMA)), GREY)), shine.oneMinus().div(1 - STRAIGHT));
});

/** White paper on the screen, less the glare it is seen through. @param light linear, as it would be seen without the glass @param glass from glassAt() */
export const paperBehind = (light, glass) => {
  const glare = vec3(dot(glass.rgb, LUMA)).toVar();
  return sRGBTransferOETF(light.mul(glass.a).add(sRGBTransferEOTF(glare))).sub(glare).x.max(0);
};
