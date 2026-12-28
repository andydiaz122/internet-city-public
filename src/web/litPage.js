// The sheet of paper in every window onto the web. It carries the still picture of a page, and where the page itself runs it is
// blank: cutout.js then lays the page on what the finished picture shows of it, with the shadows, the glass and the frame.
import { DataTexture, LightingModel, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SRGBColorSpace, Vector2, Vector3 } from 'three/webgpu';
import {
  Fn, cameraPosition, exp, float, interleavedGradientNoise, materialReference, max, min, mix, normalWorldGeometry, positionWorld, sRGBTransferEOTF,
  sRGBTransferOETF, screenCoordinate, smoothstep, step, uniform, uv, vec3, vec4,
} from 'three/tsl';
import { glassAt, paperBehind } from '../engine/glass.js';
import { ungrade } from '../engine/grade.js';
import { SUN_STRENGTH } from '../engine/sky.js';

const PAPER = 0.74; // how bright a white page is in the sun: next to limestone it is paper and not a lamp
const SHADE = 0.72; // and what is left of that where the sun does not reach. Less would be truer, but then black letters behind glass are hard to read
const SOFT = 0.3; // how much of the sheet's height is on its way in at once while it fades in from the top

/** Light that shows a page's own colours in the street. @param colour linear colour (vec3 node) */
export const pageLight = (colour) => ungrade(colour.mul(PAPER));

/** What the panes of a kind are like. glass: 0 for a screen, which has none; rubber: metres of the dark bead that holds the glass; lintel: how
 *  much of the light the frame above keeps from the paper, just under it. */
export const KINDS = {
  shop: { glass: 1, rubber: 0.015, lintel: 0.42 },
  post: { glass: 1, rubber: 0, lintel: 0.24 },
  screen: { glass: 0, rubber: 0, lintel: 0.24 },
};

const own = (name, type) => materialReference(`userData.${name}`, type);
const flicker = uniform(0).onFrameUpdate(({ frameId }) => (frameId % 32) * 5.588238);

/** Metres from the four sides of the sheet: x from the nearer side, y from the top, z from the bottom. */
const inset = () => {
  const size = own('size', 'vec2'), at = uv();
  return vec3(min(at.x, at.x.oneMinus()).mul(size.x), at.y.oneMinus().mul(size.y), at.y.mul(size.y)).max(0);
};

/** @param sun how much of the sun falls on the pane here, 0..1 */
const lookOfPaper = (sun) => Fn(() => {
  const from = inset().toVar(), frame = own('frame', 'vec3'); // glass, rubber, lintel
  const clear = own('clear', 'float'); // for somebody inside there is neither street nor glass
  const shadow = exp(from.y.div(-0.075)).mul(frame.z).oneMinus().mul(exp(from.x.div(-0.045)).mul(frame.z).mul(0.6).oneMinus()).mul(exp(from.z.div(-0.03)).mul(0.12).oneMinus());
  const light = mix(mix(SHADE, 1, sun).mul(PAPER).mul(shadow), 1, clear);
  const glass = glassAt({ at: positionWorld, normal: normalWorldGeometry, eye: cameraPosition }).toVar();
  glass.assign(mix(vec4(0, 0, 0, 1), glass, frame.x.mul(clear.oneMinus())));
  // Down to here the page itself runs, and the paper stays blank for it.
  const page = mix(sRGBTransferOETF(materialReference('map', 'texture').rgb), vec3(1), step(uv().y.oneMinus(), own('open', 'float')));
  const seen = sRGBTransferEOTF(page.mul(paperBehind(light, glass)).add(glass.rgb)).toVar();
  // The bead before the glass: a dull black round, a little lighter where it looks up, with a thin line of light along it.
  const edge = min(from.x, min(from.y, from.z)).toVar(), round = edge.div(frame.y.max(0.001)).toVar();
  const up = step(from.z, edge).sub(step(from.y, edge).mul(0.6));
  const bead = float(0.02).add(up.mul(round).mul(0.03)).add(smoothstep(0.5, 0.68, round).mul(smoothstep(0.92, 0.74, round)).mul(0.07)).mul(mix(0.6, 1.3, sun)).max(0.006);
  // The eye opens in the shade. White paper would then be white again, as if somebody had lit it, so it takes no part in that.
  return ungrade(mix(vec3(bead), seen, step(frame.y, edge))).div(own('eye', 'texture').r.max(0.5)); // a texture of one pixel
})();

/** The sun is the only lamp out here. Its light tells how much of it reaches the pane; everything else about a page behind glass is worked out above. */
class PaperLight extends LightingModel {
  direct({ lightColor }) { this.sun = max(lightColor.r.div(SUN_STRENGTH), 0).min(1); }

  finish({ context }) { context.outgoingLight.rgb.assign(lookOfPaper(this.sun ?? float(1))); }
}

const DOWN = uv().y.oneMinus();
/** A picture fades in over whatever is there, from the top as pages do: pixel by pixel, which many frames together turn into a smooth change. */
const THERE = own('fade', 'float').mul(1.001 + SOFT).greaterThan(DOWN.mul(SOFT).add(interleavedGradientNoise(screenCoordinate.xy.add(flicker)))).or(DOWN.lessThan(own('open', 'float')));

class PaperMaterial extends MeshBasicNodeMaterial {
  static get type() { return 'PaperMaterial'; }

  constructor() {
    super({ fog: false });
    this.maskNode = THERE; // the same node for all of them, so that they share one shader
  }

  setupLightingModel() { return new PaperLight(); }
}

const BLANK = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
BLANK.colorSpace = SRGBColorSpace;
BLANK.needsUpdate = true;
const centre = new Vector3(), out = new Vector3();

/** @param {{kind:string, matrix:Matrix4, width:number, height:number}} pane @param eye  texture that says how far the eye is open (engine/eye.js), if there is one
 *  @returns a mesh whose material.userData tells what is there of it, from the top down, 0..1: `fade` of its picture, `open` of the page itself; `clear`: 1 for somebody inside, as in cutout.js */
export function createPaper({ kind, matrix, width, height }, eye = BLANK) {
  const material = new PaperMaterial(), { glass, rubber, lintel } = KINDS[kind];
  material.map = BLANK;
  material.userData = { fade: 0, open: 0, clear: 0, eye, size: new Vector2(width, height), frame: new Vector3(glass, rubber, lintel) };
  const mesh = new Mesh(new PlaneGeometry(width, height), material);
  mesh.name = 'page';
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(matrix);
  mesh.matrix.setPosition(centre.setFromMatrixPosition(matrix).addScaledVector(out.setFromMatrixColumn(matrix, 2), 0.006));
  return mesh;
}

/** Puts a picture (a Texture, null: none) on the sheet. One that comes to an empty sheet fades in. */
export function showOn({ material }, picture) {
  material.map = picture || BLANK;
  if (!picture) material.userData.fade = 0;
}
