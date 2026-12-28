// Turns linear scene light into the final picture, the way a sheet of film does: every colour is recorded by itself and
// fills up slowly towards white, so shade stays open, highlights roll off, and paint keeps its hue.
import { SRGBColorSpace } from 'three/webgpu';
import { Fn, clamp, dot, exp, float, interleavedGradientNoise, log, max, mix, pow, screenCoordinate, screenUV, smoothstep, sqrt, vec3, vec4, workingToColorSpace } from 'three/tsl';

export const EXPOSURE = 1.72; // white paint in full sun comes out just under white
const HUE = 0.35; // how much of the scene's own hue is kept where single channels fill up at different speeds
const LIFT = 0.84, BLACK = 0.022; // the print: opens the middle tones, and lets the darkest ones sink to black
const SHEEN = 0.006; // takes the faint veil off dark paint
const DEPTH = 0.42; // strong reds and blues print denser than greys and yellows of the same strength
const SATURATION = 1.06;
const LUMA = vec3(0.2126, 0.7152, 0.0722);

const film = (x) => float(1).sub(exp(x.negate())), unfilm = (x) => log(float(1).sub(x.min(0.97))).negate();
/** What the film records: every colour by itself, and a part of the hue as it was. */
function record(light) {
  const bright = dot(light, LUMA).toVar(), layers = vec3(film(light.r), film(light.g), film(light.b));
  const hue = light.mul(film(bright).div(max(bright, 1e-5))).toVar();
  hue.divAssign(max(max(hue.r, max(hue.g, hue.b)), 1));
  return mix(layers, hue, HUE);
}

/** @param colour linear HDR scene colour (vec4 node) @returns display-ready sRGB vec4 node */
export function grade(colour) {
  return Fn(() => {
    const c = record(max(colour.rgb.mul(EXPOSURE), 0).toVar()).toVar();
    // Printed by the strongest colour, not by brightness: a deep red or blue must not turn into a light one.
    const top = max(max(c.r, max(c.g, c.b)), 1e-4).toVar();
    c.mulAssign(pow(top, LIFT).div(top.add(BLACK)).mul(float(1).sub(float(1).sub(dot(c, LUMA).div(top)).mul(DEPTH))));
    c.mulAssign(c.div(c.add(SHEEN)));
    c.assign(clamp(mix(vec3(dot(c, LUMA)), c, SATURATION), 0, 1));
    c.mulAssign(float(1).sub(smoothstep(0.45, 0.95, screenUV.sub(0.5).length()).mul(0.2)));
    const picture = workingToColorSpace(vec4(c, 1), SRGBColorSpace);
    // Half a step of noise, or the smooth sky would show the steps of an 8-bit screen.
    return vec4(picture.rgb.add(interleavedGradientNoise(screenCoordinate.xy).sub(0.5).div(255)), 1);
  })();
}

/** The way back: scene light that the grade turns into this colour again. Pictures of pages hang in the street with it, because the
 *  curve that is kind to sunlit paint would swallow thin grey letters on white paper. Very strong colours stay a little darker.
 *  @param colour linear colour as it is to be seen (vec3 node) @returns linear scene light (vec3 node) */
export function ungrade(colour) {
  return Fn(() => {
    const c = max(mix(vec3(dot(colour, LUMA)), colour, 1 / SATURATION), 0).toVar();
    c.assign(c.add(sqrt(c.mul(c.add(4 * SHEEN)))).mul(0.5));
    const top = max(max(c.r, max(c.g, c.b)), 1e-5).toVar();
    const printed = top.div(float(1).sub(float(1).sub(dot(c, LUMA).div(top)).mul(DEPTH))).min(0.95).toVar();
    let first = printed;
    for (let i = 0; i < 4; i++) first = pow(printed.mul(first.add(BLACK)), 1 / (1 + LIFT)); // comes to rest quickly
    c.mulAssign(first.div(top));
    // The film mixes the hues a little, so what it would record is compared with what it should, and corrected once.
    const light = unfilm(c.mul(c.div(max(record(unfilm(c).toVar()), 1e-5))));
    return light.div(EXPOSURE);
  })();
}
