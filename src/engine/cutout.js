// A cutout is a rectangle in the world that a real web page shows through.
//
// Browsers never let a page be copied into a GPU texture, so the page sits in the DOM *behind* the canvas,
// bent into perspective by one CSS matrix, and the renderer leaves a transparent hole exactly where the
// rectangle is visible. Comparing the rectangle's distance with the depth buffer keeps people, lamp posts
// and door frames in front of the page.
//
// In the street the hole is not clean. The scene draws a blank sheet of paper there (web/litPage.js), lit like everything around it, and the
// canvas keeps as much of itself as that sheet is darker than white, and the glare of the glass on top. So the page lies in the
// same light as its picture did, whatever shade falls on the window.
import { Matrix3, Matrix4, Vector2, Vector3 } from 'three/webgpu';
import { Fn, If, dot, float, max, min, mix, normalize, screenUV, smoothstep, step, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { glassAt } from './glass.js';

const AROUND = [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

const toPixels = new Matrix4();
const pageToLocal = new Matrix4();
const full = new Matrix4();
const homography = new Matrix3();
const centre = new Vector3();
const facing = new Vector3();

export class Cutout {
  /** @param {HTMLElement} layer element behind the canvas that holds the page */
  constructor(layer) {
    this.element = document.createElement('div');
    this.element.className = 'cutout';
    this.element.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;visibility:hidden;overflow:hidden;background:#fff;contain:strict';
    layer.append(this.element);
    this.world = new Matrix4(); // rectangle centre; +x right, +y up, +z toward the viewer
    this.width = 1;
    this.height = 1;
    this.pageWidth = 1280;
    this.pageHeight = 800;
    this.opacity = 0; // how far it is open, from the top down: 0 the world shows its own surface, 1 the whole page is there
    this.through = 0; // 1: nothing in the world may stand in front of the page (while somebody is using it)
    this.clear = 1; // 1: the page is as bright and plain as in any browser, 0: it hangs in the street behind its glass, and needs a sheet of paper in the scene (web/litPage.js)
    this.glass = 1; // 0: a screen, which has none
    this.uniforms = {
      inverse: uniform(new Matrix3()),
      page: uniform(new Vector2(1280, 800)),
      viewport: uniform(new Vector2(1, 1)),
      opacity: uniform(0),
      through: uniform(0),
      clear: uniform(0),
      glass: uniform(1),
      toWorld: uniform(new Matrix4()),
      eye: uniform(new Vector3()),
    };
  }

  /** Put the page on a rectangle of `width` x `height` metres whose centre and orientation is `matrix`. */
  place({ matrix, width, height, pageWidth = 1280 }) {
    this.world.copy(matrix);
    this.width = width;
    this.height = height;
    this.pageWidth = Math.round(pageWidth);
    this.pageHeight = Math.round((pageWidth * height) / width);
    this.element.style.width = `${this.pageWidth}px`;
    this.element.style.height = `${this.pageHeight}px`;
    this.uniforms.page.value.set(this.pageWidth, this.pageHeight);
  }

  /** Call once per frame, after the camera moved. Sizes are CSS pixels. */
  update(camera, viewportWidth, viewportHeight) {
    centre.setFromMatrixPosition(this.world);
    facing.setFromMatrixColumn(this.world, 2);
    const inFront = facing.dot(camera.position.clone().sub(centre)) > 0.02;
    const open = inFront && this.opacity > 0.001;
    this.uniforms.opacity.value = open ? this.opacity : 0;
    this.uniforms.through.value = this.through;
    this.uniforms.clear.value = this.clear;
    this.uniforms.glass.value = this.glass;
    this.uniforms.eye.value.copy(camera.position);
    this.element.style.visibility = open ? 'visible' : 'hidden';
    if (!open) return;
    const w = viewportWidth / 2, h = viewportHeight / 2;
    toPixels.set(w, 0, 0, w, 0, -h, 0, h, 0, 0, 1, 0, 0, 0, 0, 1);
    pageToLocal.set(
      this.width / this.pageWidth, 0, 0, -this.width / 2,
      0, -this.height / this.pageHeight, 0, this.height / 2,
      0, 0, 1, 0, 0, 0, 0, 1,
    );
    // The projection without the temporal jitter, or the page would shiver against its frame.
    const { fov, near, far, aspect } = camera;
    const top = near * Math.tan((fov * Math.PI) / 360);
    full.makePerspective(-top * aspect, top * aspect, top, -top, near, far, camera.coordinateSystem, camera.reversedDepth);
    const toWorld = this.uniforms.toWorld.value.multiplyMatrices(this.world, pageToLocal);
    full.premultiply(toPixels).multiply(camera.matrixWorldInverse).multiply(toWorld);
    const e = full.elements;
    this.element.style.transform = `matrix3d(${e[0]},${e[1]},0,${e[3]},${e[4]},${e[5]},0,${e[7]},0,0,1,0,${e[12]},${e[13]},0,${e[15]})`;
    homography.set(e[0], e[4], e[12], e[1], e[5], e[13], e[3], e[7], e[15]);
    this.uniforms.inverse.value.copy(homography).invert();
    this.uniforms.viewport.value.set(viewportWidth, viewportHeight);
  }

  /** TSL: the picture with this page let in: colours as the browser wants them (premultiplied) and how much of what lies behind they hide.
   *  @param seen the picture so far (vec4) @param paper the finished picture of the scene (vec3)
   *  @param {(x:number, y:number) => Node} distance  how far away the scene is so many pixels from here */
  show(seen, paper, distance) {
    const u = this.uniforms;
    return Fn(() => {
      const p = u.inverse.mul(vec3(screenUV.mul(u.viewport), 1)).toVar();
      const at = p.xy.div(p.z).toVar();
      const inset = min(min(at.x, at.y), min(u.page.x.sub(at.x), u.page.y.mul(u.opacity).sub(at.y)));
      const inside = smoothstep(0, 1.5, inset).mul(step(0, p.z)).toVar();
      const result = seen.toVar();
      If(inside.greaterThan(0), () => {
        const plane = float(1).div(p.z).sub(0.06).toVar(), free = AROUND.map(([x, y]) => max(step(plane, distance(x, y)), u.through).toVar());
        const glass = glassAt({ at: u.toWorld.mul(vec4(at, 0, 1)).xyz, normal: normalize(u.toWorld.mul(vec4(0, 0, 1, 0)).xyz), eye: u.eye });
        const glare = glass.rgb.mul(u.glass).mul(u.clear.oneMinus()).toVar();
        const clear = mix(dot(paper.sub(glare), vec3(1 / 3)).clamp(0, 1), 1, u.clear);
        // The outline of somebody in front is soft, and half of it is the blank sheet: a white line around him if the page is dark.
        // So all the white there is in such a pixel counts as sheet, and the page takes its place.
        const white = min(paper.r, paper.g, paper.b).toVar(), share = glare.mul(white.div(0.7).min(1)).toVar();
        const outline = vec4(paper.sub(white).add(share), white.sub(dot(share, vec3(1 / 3))).clamp(0, 1).oneMinus());
        const page = mix(outline, vec4(glare, clear.oneMinus()), min(...free));
        result.assign(mix(seen, page, inside.mul(max(...free))));
      });
      return result;
    })();
  }
}
