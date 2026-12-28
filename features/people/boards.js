// Two boards of painted wood that hang from somebody's shoulders, one in front and one behind, with what an organisation wrote last. Black on white, and so large
// that it can be read from four metres.
import { CanvasTexture, Euler, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshStandardNodeMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { Mesher } from '../../src/geometry/shapes.js';
import { mergeParts } from '../../src/geometry/batch.js';
import { present } from '../../src/people/crowd/aside.js';
import { layout } from './boardText.js';

export const BOARD = { w: 0.60, h: 0.90, d: 0.016 };
const PIXELS = 1000; // per metre of the board
const TOP = 1.43, OUT = { front: 0.20, back: 0.185 }, LEAN = { front: 0.21, back: 0.12 }, SWING = 0.03; // metres above the ground on somebody of usual height, before the chest and behind the back; radians
const EDGE = 0.02; // the lowest part of the picture is bare wood on the left, for the edges and the side towards the body, and leather on the right, for the straps
const WHITE = '#f1efe8', WOOD = '#a98d66', LEATHER = '#3b2c20', INK = '#121212';

function boardShape() {
  const m = new Mesher(), x = BOARD.w / 2, y = BOARD.h, z = BOARD.d / 2, up = (v) => EDGE + (1 - EDGE) * v, wood = Array(4).fill([0.25, EDGE / 2]);
  m.quad([-x, -y, z], [x, -y, z], [x, 0, z], [-x, 0, z], [0, 0, 1], [0, up(0)], [1, up(0)], [1, up(1)], [0, up(1)]);
  m.quad([x, -y, -z], [-x, -y, -z], [-x, 0, -z], [x, 0, -z], [0, 0, -1], ...wood);
  m.quad([x, -y, z], [x, -y, -z], [x, 0, -z], [x, 0, z], [1, 0, 0], ...wood);
  m.quad([-x, -y, -z], [-x, -y, z], [-x, 0, z], [-x, 0, -z], [-1, 0, 0], ...wood);
  m.quad([-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [0, 1, 0], ...wood);
  m.quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0], ...wood);
  return m.build();
}
/** From the edge of one board over the shoulder to the edge of the other: two flat bands. */
function strapShape() {
  // Flat webbing: each band is a row of short pieces, as wide as three fingers.
  const line = [[-0.06, OUT.front + 0.011], [0.004, OUT.front - 0.004], [0.034, 0.115], [0.046, 0.045], [0.044, -0.03], [0.026, -0.10], [0.004, -OUT.back + 0.004], [-0.06, -OUT.back - 0.011]], WIDE = 0.045, THICK = 0.005, leather = Array(4).fill([0.8, EDGE / 2]);
  const one = (x) => {
    const m = new Mesher();
    for (let i = 0; i < line.length - 1; i++) {
      const [y0, z0] = line[i], [y1, z1] = line[i + 1], l = Math.hypot(y1 - y0, z1 - z0), ny = -(z1 - z0) / l, nz = (y1 - y0) / l, a = x - WIDE / 2, b = x + WIDE / 2, t = THICK;
      m.quad([a, y0 + ny * t, z0 + nz * t], [b, y0 + ny * t, z0 + nz * t], [b, y1 + ny * t, z1 + nz * t], [a, y1 + ny * t, z1 + nz * t], [0, ny, nz], ...leather);
      for (const [s, u] of [[1, b], [-1, a]]) { const p = [u, y0, z0], q = [u, y1, z1], r = [u, y1 + ny * t, z1 + nz * t], o = [u, y0 + ny * t, z0 + nz * t], n = [s, 0, 0]; if (s > 0) m.quad(p, q, r, o, n, ...leather); else m.quad(q, p, o, r, n, ...leather); }
    }
    return m.build();
  };
  return [one(0.135), one(-0.135)];
}
/** Everything in one piece: a figure costs one mesh, and both boards swing together, as they do on their straps. */
function outfit() {
  const board = boardShape(), placed = (z, lean, turn) => new Matrix4().compose(new Vector3(0, 0, z), new Quaternion().setFromEuler(new Euler(-lean, turn, 0, 'YXZ')), new Vector3(1, 1, 1)), part = (geometry, matrix = new Matrix4()) => ({ geometry, matrix, tint: [1, 1, 1], grime: 0 });
  return mergeParts([part(board, placed(OUT.front, LEAN.front, 0)), part(board, placed(-OUT.back, LEAN.back, Math.PI)), ...strapShape().map((s) => part(s))]);
}

/** @param {{calm?:()=>boolean}} o */
export function createBoards({ calm = () => false } = {}) {
  const shape = outfit();

  function paint(pen, words) {
    const w = BOARD.w * PIXELS, h = BOARD.h * PIXELS / (1 - EDGE), face = BOARD.h * PIXELS;
    pen.fillStyle = WHITE; pen.fillRect(0, 0, w, h);
    // The brush went up and down, and not everywhere twice.
    for (let i = 0; i < 90; i++) { const x = (i * 0.61803 % 1) * w; pen.fillStyle = i % 3 ? 'rgba(120,108,86,.035)' : 'rgba(255,255,255,.35)'; pen.fillRect(x, 0, 2 + (i * 7 % 9), face); }
    pen.fillStyle = WOOD; pen.fillRect(0, face, w / 2, h - face); pen.fillStyle = LEATHER; pen.fillRect(w / 2, face, w / 2, h - face);
    pen.strokeStyle = INK; pen.lineWidth = 5; pen.strokeRect(20, 20, w - 40, face - 40);
    for (const x of [w * 0.24, w * 0.76]) { pen.fillStyle = '#6f675a'; pen.beginPath(); pen.arc(x, 44, 7, 0, 7); pen.fill(); }
    pen.fillStyle = INK; pen.textAlign = 'left'; pen.textBaseline = 'alphabetic';
    const measure = (text, size, bold) => { pen.font = `${bold ? 'bold ' : ''}${size}px "Times New Roman", Times, serif`; return pen.measureText(text).width; };
    for (const line of layout(words, { width: w - 96, height: face - 116, measure })) {
      measure('', line.size, line.bold);
      pen.fillText(line.text, 48, 62 + line.y);
      pen.lineWidth = line.size * 0.025; pen.strokeText(line.text, 48, 62 + line.y); // a brush is thicker than print, and thin strokes turn grey from afar
    }
  }

  return {
    /** @returns {{group:Mesh, write(words:{name:string, from:string, text:string}), hang(p, height:number, gait:{phase:number, moving:number}), close()}} */
    pair() {
      const canvas = document.createElement('canvas');
      canvas.width = BOARD.w * PIXELS; canvas.height = Math.round(BOARD.h * PIXELS / (1 - EDGE));
      const map = new CanvasTexture(canvas), material = new MeshStandardNodeMaterial({ map, roughness: 0.62, metalness: 0 }), group = new Mesh(shape, material), gone = uniform(0);
      material.maskNode = present(gone); // boards leave the picture with whoever carries them
      Object.assign(map, { colorSpace: SRGBColorSpace, anisotropy: 8, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true });
      Object.assign(group, { name: 'sandwich boards', visible: false, castShadow: true, receiveShadow: true });
      group.rotation.order = 'YXZ';
      let written = '';
      return {
        group,
        write(words) { const all = JSON.stringify(words); if (all === written) return; written = all; paint(canvas.getContext('2d'), words); map.needsUpdate = true; },
        hang(p, height, gait) {
          gone.value = p.gone || 0;
          const beat = calm() ? 0 : gait.moving, a = gait.phase * Math.PI * 2;
          group.visible = p.state !== 'away' && gone.value < 1;
          group.position.set(p.x, p.y + TOP * height + 0.008 * beat * Math.cos(a * 2), p.z);
          group.rotation.set(SWING * beat * Math.sin(a * 2), p.heading, SWING * 0.5 * beat * Math.sin(a));
        },
        close() { group.removeFromParent(); map.dispose(); material.dispose(); },
      };
    },
  };
}
