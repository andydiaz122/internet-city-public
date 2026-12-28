// The visitor's own page: a sheet on a small stand, on the desk in their house. What the parts of the town have to say there stands on it, line by line.
import { Matrix4, Vector3 } from 'three/webgpu';
import { Batch, placement } from '../geometry/batch.js';
import { linear } from '../geometry/colour.js';
import { box } from '../geometry/shapes.js';
import { createSheet } from '../web/sheet.js';

const WIDE = 0.4, HIGH = 0.277, LEAN = 0.62; // metres, metres, radians that the sheet leans back: whoever sits before it looks over it out of the window
const LOOK = 2; // seconds between two looks at whether the page still says what is so

/** The lines of the parts, for the kit of web/sheet.js. One with `draw` draws itself, for example as a field to write in, and stands above all others.
 *  If it cannot, it stands there as a link. */
export function drawLines(k, lines) {
  const link = (line) => k.link(line.text, line.run), plain = lines.filter((line) => !line.draw);
  const own = (line) => { try { return line.draw(k); } catch (error) { console.warn(`A line of the page at home cannot draw itself: ${error.message}`); return k.p(link(line)); } };
  return [lines.filter((line) => line.draw).map(own), plain.length > 0 && k.list(plain.map((line) => [link(line), line.note && k.quiet(`\u00a0 ${line.note}`)]))];
}

/** @param {{desk:{x:number,y:number,z:number,ry:number}, pages, things, materials, name:()=>string, follow:(address:string)=>void, wardrobe:()=>void, forget:()=>void, city:()=>void}} o
 *  desk: the middle of its top, and in which direction somebody sits who works at it; city: goes to the big city */
export function createDesk({ desk, pages, things, materials, name, follow, wardrobe, forget, city }) {
  const lines = [], broken = new Set();
  let drawn = '', since = 0;
  /** What the lines say now. One that breaks is missing, as the whole part would be (app/features.js). */
  const now = () => lines.flatMap((line) => {
    try { return [{ text: line.text, note: line.note || '', run: line.run, draw: line.draw }]; } catch (error) {
      if (!broken.has(line)) console.warn(`A line of the page at home is missing: ${error.message}`);
      broken.add(line);
      return [];
    }
  });
  const words = () => JSON.stringify([name(), now()]);
  const sheet = createSheet({
    title: () => name() || 'Your desk', address: 'internet://town/home', follow,
    draw: (k) => [
      drawLines(k, now()),
      k.p('This is your house. What you write here stays here. ', k.link('Change clothes', wardrobe), '.'),
      k.p('The reading room across the square leads to ', k.link('the big city', city), '.'),
      k.rule(),
      k.small('Kept only on this computer. ', k.link('Forget everything', forget)),
    ],
  });
  function redraw() { drawn = words(); sheet.redraw(); }

  // The stand leans back like a music stand; the sheet lies on it, a hair in front of the board.
  const batch = new Batch(), foot = batch.at({ x: desk.x, y: desk.y, z: desk.z, ry: desk.ry }), wood = linear('#5b4431');
  const tilted = (y, z) => new Matrix4().makeRotationX(-LEAN).setPosition(0, y, z), middle = 0.03 + (HIGH / 2) * Math.cos(LEAN);
  foot.add('wood_varnished', box(WIDE + 0.03, HIGH + 0.03, 0.012, { bevel: 0.003 }), { matrix: tilted(middle, -0.012), tint: wood });
  foot.add('wood_varnished', box(WIDE + 0.03, 0.022, 0.05, { base: true, bevel: 0.004 }), { y: 0, z: (HIGH / 2) * Math.sin(LEAN) + 0.012, tint: wood });
  foot.add('wood_varnished', box(0.06, (HIGH / 2) * Math.cos(LEAN), 0.012, { base: true }), { y: 0, z: -0.04 - (HIGH / 4) * Math.sin(LEAN), tint: wood });
  const pane = pages.addPane({ kind: 'screen', matrix: placement(desk).multiply(tilted(middle, 0)), width: WIDE, height: HIGH, near: 2.2, far: 9 });
  pages.setContent(pane, { ...sheet.content, title: 'Your desk' });
  const at = new Vector3(desk.x, desk.y + middle, desk.z), before = new Vector3(desk.x + Math.sin(desk.ry) * 0.95, 0, desk.z + Math.cos(desk.ry) * 0.95);
  things.add({ kind: 'desk', of: 'home', pane, room: 0.75, at: () => at, stand: () => before.clone(), reach: 1.7, size: 0.4, about: () => ({ verb: 'Read', title: 'Your desk' }) });

  return {
    still: [batch.build(materials, { name: 'stand on the desk' })],
    redraw,
    /** @param {{text:string, note?:string, run:()=>void, order?:number, draw?:(kit:object)=>any}} line  text and note may be getters. A small `order` stands above a large one.
     *    With `draw` the line draws itself, above all others, with the kit of web/sheet.js: "What lies before you?" is a field there and no link */
    add(line) { lines.push(line); lines.sort((a, b) => (a.order ?? 50) - (b.order ?? 50)); redraw(); },
    /** For every picture: draws the page again when it would say something else than before. */
    update(dt) { if ((since += dt) < LOOK) return; since = 0; if (words() !== drawn) redraw(); },
  };
}
