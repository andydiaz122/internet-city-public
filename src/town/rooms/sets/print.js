// Everything written, printed or drawn in a room, on one sheet that is wiped and drawn anew for the next room; and the picture of what lies
// outside its windows. Two textures and two materials for all rooms, so a change of rooms compiles nothing.
//   const print = createPrint({ size: 2048 });
//   const flat = print.piece({ width: .21, height: .3 }, (g, w, h) => { … });      canvas in centimetres, y down; flat = geometry facing +z
//   print.outside((g, w, h) => { … }, { wide: 14, high: 10 });                      canvas in centimetres as well
//   print.piece({ …, name: 'sheet' }, (g, w, h, words) => { … }); print.write('sheet', words);      a piece with a name can be written anew
//   print.send(); print.wipe(); print.dispose();
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three/webgpu';
import { Mesher } from '../../../geometry/shapes.js';
import { createPacking } from '../../../materials/packing.js';
import { sheet as bent } from '../props/parts.js';

const GAP = 4;
/** What the rooms are written in. The first line in a font takes long on some computers, so one of each is written before anybody waits for a room. */
const FONTS = ['"Helvetica Neue", Arial, sans-serif', '"Bradley Hand", "Segoe Print", cursive', '"Marker Felt", "Segoe Print", cursive', 'Didot, "Bodoni MT", serif', 'Menlo, Consolas, monospace', '"American Typewriter", "Courier New", monospace'];
const LIGHT = 0.05; // how strongly a piece shines is written into the whole part of its u, in steps of this size

function sheet(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const map = new CanvasTexture(canvas);
  Object.assign(map, { colorSpace: SRGBColorSpace, anisotropy: 8, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  return { canvas, map, g: canvas.getContext('2d'), dirty: true };
}

export function createPrint({ size = 2048, view = [1536, 1056] } = {}) {
  const papers = sheet(size, size), window = sheet(...view);
  let room = createPacking(size, GAP);
  const named = new Map();
  for (const font of FONTS) for (const weight of [400, 700]) { papers.g.font = `${weight} 12px ${font}`; papers.g.fillText('Aa 1', 0, 20); }
  papers.g.clearRect(0, 0, size, size);

  /** @param o width, height in metres; sharpness = pixels per metre; lit = how strongly it shines by itself;
   *  over = (u, v) => [x, y, z], u to the right and v up, 0..1: the piece lies on a shape instead of being flat; steps = into how many parts it is cut for that */
  function piece({ width, height, sharpness = 900, lit = 0, over = null, steps = [16, 12], name = null }, draw) {
    let k = Math.min(sharpness, (size - 2 * GAP) / Math.max(width, height)), at = null, pw = 0, ph = 0;
    for (; !at && k > 20; k *= 0.8) { pw = Math.max(4, Math.round(width * k)); ph = Math.max(4, Math.round(height * k)); at = room.place(pw, ph); if (at) break; }
    if (!at) throw new Error('The sheet of the room is full.');
    const { g } = papers, { x, y } = at;
    const paint = (words) => {
      g.save();
      g.beginPath(); g.rect(x, y, pw, ph); g.clip();
      g.translate(x, y);
      g.scale(pw / (width * 100), ph / (height * 100));
      g.textAlign = 'center'; g.textBaseline = 'middle';
      draw(g, width * 100, height * 100, words);
      g.restore();
      papers.dirty = true;
    };
    paint();
    if (name) named.set(name, paint);
    if (over) {
      const [nu, nv] = steps, u = (i) => i / nu, v = (j) => j / nv, glow = Math.round(lit / LIGHT);
      return bent(Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) => over(u(i), v(j)))), { back: false, uv: (j, i) => [glow + (x + u(i) * pw) / size, 1 - (y + (1 - v(j)) * ph) / size] });
    }
    const m = new Mesher(), a = width / 2, b = height / 2, glow = Math.round(lit / LIGHT), u0 = glow + x / size, u1 = glow + (x + pw) / size, v0 = 1 - (y + ph) / size, v1 = 1 - y / size;
    m.quad([-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0], [0, 0, 1], [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
    return m.build();
  }

  const send = () => { for (const s of [papers, window]) if (s.dirty) { s.map.needsUpdate = true; s.dirty = false; } };

  return {
    piece, papers: papers.map, window: window.map, LIGHT,
    /** wide, high: how much of the world outside the picture shows, in metres */
    outside(draw, { wide, high }) {
      const { g, canvas } = window;
      g.save();
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.scale(canvas.width / (wide * 100), canvas.height / (high * 100));
      draw(g, wide * 100, high * 100);
      g.restore();
      window.dirty = true;
    },
    wipe() { room = createPacking(size, GAP); named.clear(); papers.g.clearRect(0, 0, size, size); },
    send,
    write(name, words) { const paint = named.get(name); if (!paint) throw new RangeError(`Nothing here can be written on by the name of "${name}".`); paint(words); send(); },
    dispose() { papers.map.dispose(); window.map.dispose(); },
  };
}
