// What is said at the table, on slips of paper over the heads. They are the slips of src/people/visitors/paper.js, so words look the same everywhere.
import { Color, Group, Vector3 } from 'three/webgpu';
import { createPaper } from '../../people/visitors/paper.js';
import { arrange, faceAt, tailOf, wishFor } from './arrange.js';

const WARM = 30; // pictures: the first slip ever drawn makes the graphics chip prepare, and that has to happen before anybody speaks
const APPEAR = 0.16, VANISH = 0.12; // seconds
const FOLLOWS = 0.9, SETTLES = 0.12; // seconds: how lazily paper goes along with a head that moves, and how quickly it makes room
const READS = 4.5, ASKED = 15; // seconds a slip stays after its last word when nobody says anything more, and when it is a question
const LARGE = [900, 1.3]; // pixels: from this height of the picture on the letters grow with it, up to so much
const TAIL = 16; // pixels: how broad the tail is where it leaves the slip
const TINT = { strong: [0.32, 0.6], light: [0.36, 0.46], more: 1.2 }; // the colour of a sweater in the light of the bar, not in the drawer: a little lighter, and never grey
const NEAR = 0.6; // metres: nothing is held closer before the eyes
const BAR = { half: 240, high: 66 }, CORNER = { wide: 540, high: 130 }; // pixels: the address line at the top, and the corner with the line one writes on

/** The colour at the edge of a slip, from that of the clothes. */
export function tabOf(cloth) {
  const { h, s, l } = new Color(cloth).getHSL({}, 'srgb'), within = (v, [low, high]) => Math.min(high, Math.max(low, v * TINT.more));
  return `#${new Color().setHSL(h, within(s, TINT.strong), within(l, TINT.light), 'srgb').getHexString()}`;
}

/** @param {{scene:object, camera:PerspectiveCamera, size:()=>{width:number, height:number}}} o size: of the picture, in CSS pixels; calm: nothing glides; paper: where the slips come from */
export function createSlips({ scene, camera, size, pixelRatio = Math.min(globalThis.devicePixelRatio || 1, 2), calm = () => false, paper = createPaper({ pixelRatio }) }) {
  const group = new Group(), at = new Vector3(), seen = new Vector3(), fine = (v) => Math.round(v * pixelRatio) / pixelRatio;
  let slips = [], warm = WARM, now = 0;
  group.name = 'what is said at the table';
  group.userData.bake = false;
  scene.add(group);
  const first = paper.slip('table', '…');
  first.frustumCulled = false;
  group.add(first);

  /** Where a point of the world is in the picture. */
  function project(point, picture) {
    seen.copy(point).applyMatrix4(camera.matrixWorldInverse);
    const depth = -seen.z, metre = picture.height / (2 * picture.tan * Math.max(depth, NEAR));
    return { x: depth < NEAR ? seen.x : picture.width / 2 + seen.x * metre, y: picture.height / 2 - seen.y * metre, depth, metre };
  }
  /** Everything in CSS pixels, except the depth in metres. */
  function put(mesh, left, top, width, height, depth, picture, order) {
    const metre = (2 * picture.tan * depth) / picture.height;
    at.set((left + width / 2 - picture.width / 2) * metre, (picture.height / 2 - top - height / 2) * metre, -depth);
    mesh.position.copy(at.applyMatrix4(camera.matrixWorld));
    mesh.quaternion.setFromRotationMatrix(camera.matrixWorld);
    mesh.scale.set(width * metre, height * metre, 1);
    mesh.renderOrder = order;
  }
  /** The tail, from the slip to its tip. */
  function draw(mesh, from, to, depth, picture, order) {
    const long = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    put(mesh, (from.x + to.x - TAIL) / 2, (from.y + to.y - long) / 2, TAIL, long, depth, picture, order);
    mesh.rotateZ(Math.atan2(to.x - from.x, to.y - from.y));
  }
  function fade(thing, on, dt) {
    const was = thing.fade, { userData: paint } = thing.mesh.material;
    thing.fade = on ? Math.min(1, was + dt / APPEAR) : Math.max(0, was - dt / VANISH);
    thing.mesh.visible = thing.fade > 0;
    // Complete: nothing of what was there before may shine through any more, see paper.js.
    Object.assign(paint, { fade: thing.fade, anew: (was < 1 && thing.fade === 1) || (paint.anew && !paint.drawn) ? 1 : 0, drawn: false });
    return thing.mesh.visible;
  }
  const discard = ({ mesh, tail }) => { paper.discard(mesh); paper.discard(tail.mesh); };

  return {
    group,
    /** What can be read just now: { who, text }, the oldest first. */
    get shown() { return slips.filter((slip) => !slip.gone).map(({ who, text }) => ({ who, text })); },
    /** Somebody says something. The words before stay, and those before them go: so one can still read what is being answered.
     *  @param {{who:string, text:string, seconds:number, asks?:boolean, name?:string, cloth?:string}} line name: of whoever says it; cloth: the colour of what they wear */
    say({ who, text, seconds, asks = false, name = '', cloth }) {
      for (const old of slips.slice(0, -1)) old.gone = true;
      const mesh = paper.slip('table', text, { name, colour: cloth && tabOf(cloth) }), tail = { mesh: paper.tail(), fade: 0 };
      group.add(mesh, tail.mesh);
      slips.push({ who, text, mesh, fade: 0, gone: false, until: now + seconds + (asks ? ASKED : READS), anchor: null, was: null, tail });
    },
    clear() { for (const slip of slips) slip.gone = true; },
    /** Once for every picture, after the camera has moved. @param {Map<string, {head:()=>Vector3}>} people @param {boolean} open false: nobody is in the room to read it
     *  @param {boolean} held somebody writes an answer: what they answer to does not go meanwhile */
    update(dt, people, open, held = false) {
      now += dt;
      paper.update();
      if (warm) first.visible = --warm > 0;
      if (!slips.length) return;
      camera.updateMatrixWorld();
      const { width, height } = size(), picture = { width, height, tan: Math.tan((camera.fov * Math.PI) / 360) }, large = Math.min(LARGE[1], Math.max(1, height / LARGE[0]));
      const heads = new Map([...people].map(([id, person]) => [id, person.head()])), seenHeads = [...heads].map(([who, head]) => ({ who, ...project(head, picture) })).filter(({ depth }) => depth > NEAR / 2), faces = seenHeads.map(faceAt);
      const blocked = [...faces, { left: width / 2 - BAR.half, right: width / 2 + BAR.half, top: 0, bottom: BAR.high }, { left: 0, right: CORNER.wide, top: height - CORNER.high, bottom: height }];
      const wishes = new Map();
      for (const slip of slips) {
        if (held) slip.until += dt;
        if (now > slip.until) slip.gone = true;
        const head = heads.get(slip.who);
        if (!head) { slip.gone = true; if (!slip.anchor) continue; }
        if (!slip.anchor) slip.anchor = head.clone(); else if (head) slip.anchor.lerp(head, 1 - Math.exp(-dt / FOLLOWS));
        const place = project(slip.anchor, picture);
        wishes.set(slip, { key: slip, who: slip.who, head: place, ...wishFor(place, picture), depth: Math.max(NEAR, place.depth), metre: place.metre, width: slip.mesh.userData.width * large, height: slip.mesh.userData.height * large, was: slip.was });
      }
      const places = arrange(slips.filter((slip) => wishes.has(slip) && !slip.gone).reverse().map((slip) => wishes.get(slip)), blocked, picture, seenHeads);
      const papers = new Map();
      for (const slip of slips) {
        const wish = wishes.get(slip), place = places.get(slip);
        if (!wish) continue;
        if (place) {
          const dx = place.left + wish.width / 2 - wish.x, dy = place.top + wish.height - wish.y, k = slip.was && !calm() ? 1 - Math.exp(-dt / SETTLES) : 1;
          slip.was = slip.was ? { dx: slip.was.dx + (dx - slip.was.dx) * k, dy: slip.was.dy + (dy - slip.was.dy) * k } : { dx, dy };
        }
        if (!fade(slip, Boolean(open && place && !slip.gone), dt) || !slip.was) { slip.tail.mesh.visible = false; continue; }
        const left = fine(wish.x + slip.was.dx - wish.width / 2), top = fine(wish.y + slip.was.dy - wish.height), low = top + wish.height;
        put(slip.mesh, left, top, wish.width, wish.height, wish.depth, picture, 10_000 - wish.depth);
        papers.set(slip, { left, right: left + wish.width, top, bottom: low });
      }
      for (const [slip, own] of papers) {
        const { head, depth, x } = wishes.get(slip), left = x < width / 2, middle = (own.top + own.bottom) / 2, side = left ? own.left : own.right;
        // Whoever is not in the picture speaks from its edge: there the tail points.
        const tail = head.depth > NEAR && head.x > 0 && head.x < width ? tailOf(own, head) : { from: { x: side, y: middle }, to: { x: left ? Math.min(0, side - TAIL) : Math.max(width, side + TAIL), y: middle } };
        fade(slip.tail, Boolean(open && places.get(slip) && !slip.gone && tail), dt);
        if (tail) draw(slip.tail.mesh, tail.from, tail.to, depth, picture, 9000);
      }
      for (const slip of slips) if (slip.gone && !slip.fade) discard(slip);
      slips = slips.filter((slip) => !slip.gone || slip.fade);
    },
    close() { slips.forEach(discard); slips = []; paper.discard(first); paper.dispose(); group.removeFromParent(); },
  };
}
