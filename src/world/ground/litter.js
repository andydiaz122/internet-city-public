// The matted layer under the loose leaves: older, brown, flat. One painted strip that repeats along the gutters; each
// painted leaf has a rank, so a thin drift shows fewer leaves instead of paler ones.
import { ARMS } from '../plan.js';
import { linear } from '../../geometry/colour.js';
import { CORNER, ROAD, drains, roadAt, seeded } from './layout.js';
import { drift } from './leaves/scatter.js';
import { RGBA, canvasOf, finish } from './shaders/atlas.js';

const LITTER = { length: 2.4, width: 0.8 };
const W = 1536, H = 512, PX = W / LITTER.length;
const COLOURS = ['#8a5a24', '#70451f', '#a8741f', '#5a3a1f', '#c08a1c', '#94601f', '#7d4e22', '#d29c1a', '#4c321e'];

function fan(g, r) {
  const reach = 0.05 * PX * r.range(0.8, 1.2);
  g.beginPath(); g.moveTo(0, 0);
  for (let i = 0; i <= 14; i++) { const a = -1.15 + (2.3 * i) / 14, notch = 1 - 0.36 * Math.exp(-((a / 0.13) ** 2)), l = reach * notch * (1 + 0.05 * Math.sin(i * 2.3)); g.lineTo(Math.sin(a) * l, -Math.cos(a) * l); }
  g.closePath();
  return reach;
}

let picture = null;
/** rgb = leaves, a = rank of the leaf at this point, 0 where the ground shows */
export function litterTexture() {
  if (picture) return picture;
  const r = seeded('litter'), paint = canvasOf(W, H), rank = canvasOf(W, H), base = linear('#6b4522').map((v) => Math.round(255 * Math.sqrt(v)));
  paint.fillStyle = `rgb(${base})`; paint.fillRect(0, 0, W, H);
  rank.fillStyle = '#000'; rank.fillRect(0, 0, W, H);
  const leaves = Array.from({ length: 1500 }, () => ({ x: r() * W, d: r.chance(0.72) ? Math.abs(r() + r() - 1) * 0.34 : r() ** 1.6 * 0.74, rank: r.range(0.12, 1), turn: r.range(0, 6.3) })).sort((a, b) => a.rank - b.rank);
  for (const leaf of leaves) {
    const colour = r.pick(COLOURS), size = r.range(0.78, 1.15), seed = r.range(0, 1e6);
    for (const shift of [-W, 0, W]) for (const g of [paint, rank]) {
      if (leaf.x + shift < -60 || leaf.x + shift > W + 60) continue;
      g.save(); g.translate(leaf.x + shift, leaf.d * PX); g.rotate(leaf.turn); g.scale(size, size * 0.92);
      const own = { range: (a, b) => a + ((seed % 97) / 97) * (b - a) }, reach = fan(g, own);
      if (g === paint) {
        g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
        g.fillStyle = colour; g.fill(); g.shadowColor = 'transparent';
        g.strokeStyle = 'rgba(30,14,4,.28)'; g.lineWidth = 1;
        for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(i * 0.2) * reach * 0.94, -Math.cos(i * 0.2) * reach * 0.94); g.stroke(); }
      } else { const v = Math.round(leaf.rank * 255); g.fillStyle = `rgb(${v},${v},${v})`; g.fill(); }
      g.restore();
    }
  }
  const c = paint.getImageData(0, 0, W, H).data, k = rank.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { out[i * 4] = c[i * 4]; out[i * 4 + 1] = c[i * 4 + 1]; out[i * 4 + 2] = c[i * 4 + 2]; out[i * 4 + 3] = k[i * 4]; }
  picture = finish(out, W, H, RGBA, 'ground-litter', true);
  return picture;
}

/** Strips along both gutters; v = 0 at the kerb. */
export function layLitter(decals, armId) {
  const { length } = ARMS[armId], r = seeded('litter-' + armId), across = [0.004, 0.36, 0.78];
  for (const side of [1, -1]) {
    const thick = drift(armId, side), shift = r() * LITTER.length, rows = [];
    const near = drains(armId).filter((d) => d.side === side).map((d) => d.s);
    for (let s = CORNER; s <= length; s += near.some((d) => Math.abs(d - s) < 1.6) ? 0.25 : 1) rows.push(across.map((d) => decals.vertex([side * (ROAD - d), roadAt(ROAD - d, s, armId) + 0.003, s], [0, 1, 0], (s + shift) / LITTER.length, d / LITTER.width, thick(s))));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < across.length - 1; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      if (side > 0) decals.index.push(a, c, b, a, d, c); else decals.index.push(a, b, c, a, c, d);
    }
  }
}
