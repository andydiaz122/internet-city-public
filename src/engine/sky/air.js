// The clear sky: sunlight scattered on its way through 100 km of air. Blue overhead, pale at the horizon, warm around the sun.
import { Fn, Loop, dot, exp, float, max, mix, vec3 } from 'three/tsl';

const EARTH = 6360e3, TOP = 6440e3, EYE = EARTH + 300;
const RAYLEIGH = [5.802e-6, 13.558e-6, 33.1e-6], OZONE = [0.65e-6, 1.881e-6, 0.085e-6];
const DUST = 7e-6; // scattering by dust and mist near the ground; a clean day has 4e-6
const STEPS = 28, SUN_STEPS = 7;

/** Metres to the edge of a sphere of radius `r`, from height `from` (distance to the earth's centre) at slope `up`. */
const toEdge = (from, up, r) => {
  const b = from.mul(up);
  return b.negate().add(b.mul(b).sub(from.mul(from)).add(r * r).max(0).sqrt());
};

/** How much air of each kind lies in a point `high` metres up: (molecules, dust, ozone). */
const amount = (high) => vec3(exp(high.div(-8000)), exp(high.div(-1200)), max(0, float(1).sub(high.sub(25000).abs().div(15000))));
const dimming = (depth) => exp(vec3(...RAYLEIGH).mul(depth.x).add(depth.y.mul(DUST * 1.1)).add(vec3(...OZONE).mul(depth.z)).negate());

/** Share of sunlight left at a point on its way down. */
const sunlight = Fn(([from, up]) => {
  const length = toEdge(from, up, TOP).div(SUN_STEPS).toVar(), depth = vec3(0).toVar();
  Loop({ start: 0, end: SUN_STEPS, type: 'int', condition: '<' }, ({ i }) => {
    const t = length.mul(float(i).add(0.5));
    depth.addAssign(amount(from.mul(from).add(t.mul(t)).add(from.mul(up).mul(t).mul(2)).sqrt().sub(EARTH)).mul(length));
  });
  return dimming(depth);
});

/** @returns light from a direction above the horizon for a sun of strength 1 */
export const clearSky = Fn(([direction, sun]) => {
  const up = direction.y.max(0.004).toVar(), angle = dot(direction, sun).toVar();
  const reach = toEdge(float(EYE), up, TOP).toVar(), depth = vec3(0).toVar(), sum = vec3(0).toVar(), last = float(0).toVar();
  const g = 0.78;
  const molecules = angle.mul(angle).add(1).mul(3 / (16 * Math.PI));
  const dust = float((1 - g * g) * 3 / (8 * Math.PI * (2 + g * g))).mul(angle.mul(angle).add(1)).div(float(1 + g * g).sub(angle.mul(2 * g)).pow(1.5));
  Loop({ start: 0, end: STEPS, type: 'int', condition: '<' }, ({ i }) => {
    const t = float(i).add(1).div(STEPS).pow(2.4).mul(reach).toVar(), step = t.sub(last).toVar(), mid = t.add(last).mul(0.5).toVar();
    last.assign(t);
    const r = mid.mul(mid).add(mid.mul(up).mul(2 * EYE)).add(EYE * EYE).sqrt().toVar();
    const here = amount(r.sub(EARTH)).toVar();
    const sunUp = sun.y.mul(EYE).add(mid.mul(angle)).div(r);
    const through = dimming(depth.add(here.mul(step.mul(0.5)))).mul(sunlight(r, sunUp)).toVar();
    const blue = vec3(...RAYLEIGH).mul(here.x), grey = here.y.mul(DUST);
    // Light that has been scattered before arrives from everywhere: an even glow on top of the direct part.
    sum.addAssign(through.mul(blue.mul(molecules.add(0.035)).add(grey.mul(dust.add(0.045)))).mul(step));
    depth.addAssign(here.mul(step));
  });
  return sum;
});

/** Less blue than the model: a camera's film and the eye both take part of it for white. */
export const asSeen = (colour, keep) => mix(vec3(dot(colour, vec3(0.2126, 0.7152, 0.0722))), colour, keep);
