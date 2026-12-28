// Painted things: shop names, posters, labels, street signs. Anything a 2D canvas can draw becomes a flat
// piece of the world. All drawings share a few big sheets, so hundreds of signs cost a handful of draws.
//
//   signs.add(batch, { width: 2.4, height: .5, x, y, z, ry }, (g, w, h) => { g.fillText('Hello', w / 2, h / 2); });
//
// width/height are metres; g is a canvas context already scaled so that w x h units = the whole sign, with 1 unit = 1 cm.
// Transparent parts stay transparent, so lettering can sit directly on a wall. Call signs.finish() once at the end.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu';
import { attribute, texture, uv, vec2 } from 'three/tsl';
import { Mesher } from '../geometry/shapes.js';
import { createPacking } from './packing.js';

const GAP = 6;
const LIGHT = 0.05; // how strongly a sign glows is written into the whole part of its u, in steps of this size
let count = 0;

/** @param {{size?:number}} o side of a sheet in pixels: big for the whole city, small for a single house added later */
export function createSigns(materials, { size: SHEET = 4096 } = {}) {
  const sheets = [];

  function newSheet() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SHEET;
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 16;
    map.minFilter = LinearMipmapLinearFilter;
    map.magFilter = LinearFilter;
    const m = new MeshStandardNodeMaterial();
    const at = uv(), light = at.x.floor().mul(LIGHT), ink = texture(map, vec2(at.x.fract(), at.y));
    const tint = attribute('color', 'vec4'), colour = ink.rgb.mul(tint.rgb.mul(tint.rgb).mul(2));
    m.colorNode = colour.mul(tint.a.mul(-0.5).add(1));
    m.opacityNode = ink.a;
    m.alphaTest = 0.5;
    m.emissiveNode = colour.mul(light);
    m.roughnessNode = light.greaterThan(0).select(0.3, 0.55);
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; // lettering painted on a wall never flickers
    m.userData.castShadow = false;
    const sheet = { canvas, g: canvas.getContext('2d'), map, room: createPacking(SHEET, GAP), name: `sign-sheet-${count++}`, dirty: true };
    m.name = sheet.name;
    materials.define(sheet.name, m);
    sheets.push(sheet);
    return sheet;
  }

  function place(w, h) {
    for (const sheet of sheets) {
      const at = sheet.room.place(w, h);
      if (at) { sheet.dirty = true; return { sheet, ...at }; }
    }
    const sheet = newSheet();
    return { sheet, ...sheet.room.place(w, h) };
  }

  /** @param o width, height (m); sharpness = pixels per metre (default 170, lower it for big signs seen from afar);
   *           lit = 0 painted, 1.. = glowing from inside at that strength; plus the usual x,y,z,rx,ry,rz,s,matrix,tint,grime
   *  @param draw (g, w, h) => void   w and h in centimetres, y down, text baseline 'middle' and centred by default */
  function add(batch, o, draw) {
    const { width, height, sharpness = 170, lit = 0 } = o;
    const k = Math.min(sharpness, (SHEET - 2 * GAP) / Math.max(width, height));
    const pw = Math.max(4, Math.round(width * k)), ph = Math.max(4, Math.round(height * k));
    const { sheet, x, y } = place(pw, ph);
    const g = sheet.g;
    g.save();
    g.beginPath(); g.rect(x, y, pw, ph); g.clip();
    g.translate(x, y);
    g.scale(pw / (width * 100), ph / (height * 100));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    draw(g, width * 100, height * 100);
    g.restore();
    const m = new Mesher(), a = width / 2, b = height / 2;
    const glow = Math.round(lit / LIGHT), u0 = glow + x / SHEET, u1 = glow + (x + pw) / SHEET, v0 = 1 - (y + ph) / SHEET, v1 = 1 - y / SHEET;
    m.quad([-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0], [0, 0, 1], [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
    batch.add(sheet.name, m.build(), o);
  }

  function finish() { for (const s of sheets) if (s.dirty) { s.map.needsUpdate = true; s.dirty = false; } }
  return { add, finish, sheets };
}

/** Largest size (cm) at which `text` in `font` (e.g. 'bold {}px Futura') fits in w x h, set on g. Letter spacing in em. */
export function fitText(g, text, font, w, h, spacing = 0) {
  g.font = font.replace('{}', '100');
  g.letterSpacing = `${spacing * 100}px`;
  const size = Math.min((100 * w) / Math.max(1, g.measureText(text).width), h);
  g.font = font.replace('{}', size.toFixed(2));
  g.letterSpacing = `${(spacing * size).toFixed(2)}px`;
  return size;
}
