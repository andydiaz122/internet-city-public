// Two places on the square whose words change: the letters on the canopy of the set house and the plate beside the door of the home.
import { CanvasTexture, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu';
import { float, texture, vec3 } from 'three/tsl';
import { random } from '../../geometry/random.js';

/** A flat picture w x h metres that is painted again whenever its words change. */
function board({ w, h, sharpness, x, y, z, ry, glow = 0, metal = 0, rough = 0.6, dim = 0.7 }, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * sharpness); canvas.height = Math.round(h * sharpness);
  const map = new CanvasTexture(canvas), m = new MeshStandardNodeMaterial(), g = canvas.getContext('2d');
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const ink = texture(map).rgb;
  m.colorNode = ink.mul(dim); m.emissiveNode = ink.mul(vec3(1, 0.88, 0.66)).mul(glow); m.roughnessNode = float(rough); m.metalnessNode = float(metal);
  const mesh = new Mesh(new PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z); mesh.rotation.y = ry;
  mesh.castShadow = false; mesh.receiveShadow = true; mesh.userData.bake = false;
  let shown = null;
  return { mesh, write(text) { if (text === shown) return; shown = text; g.save(); g.clearRect(0, 0, canvas.width, canvas.height); paint(g, canvas.width, canvas.height, String(text ?? '')); g.restore(); map.needsUpdate = true; } };
}

/** The frame on the canopy: milk glass with rails, and black letters that somebody has pushed in one by one. */
export const letterBoard = (at) => board({ w: 5.66, h: 0.46, sharpness: 300, glow: 0.42, ...at }, (g, W, H, text) => {
  g.fillStyle = '#efe7d2'; g.fillRect(0, 0, W, H);
  const r = random('letters'), fade = g.createLinearGradient(0, 0, 0, H);
  fade.addColorStop(0, 'rgba(120,96,60,.34)'); fade.addColorStop(0.3, 'rgba(120,96,60,0)'); fade.addColorStop(1, 'rgba(120,96,60,.2)');
  g.fillStyle = fade; g.fillRect(0, 0, W, H);
  for (let i = 1; i < 5; i++) { g.fillStyle = 'rgba(90,70,45,.22)'; g.fillRect((W * i) / 5 - 1, 0, 2, H); } // the panes of milk glass
  const words = text.toUpperCase(), size = H * 0.8;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `600 ${size}px "Futura", "Avenir Next", sans-serif`;
  const each = [...words].map((c) => (c === ' ' ? size * 0.34 : g.measureText(c).width + size * 0.075)), long = each.reduce((a, b) => a + b, 0), fit = Math.min(1, (W * 0.95) / Math.max(1, long));
  let x = (W - long * fit) / 2;
  [...words].forEach((c, i) => {
    g.save(); g.translate(x + (each[i] * fit) / 2, H * 0.79 + r.range(-0.012, 0.012) * H); g.rotate(r.range(-0.014, 0.014)); g.scale(fit, 1);
    g.fillStyle = 'rgba(70,52,30,.3)'; g.fillText(c, 2, 3); g.fillStyle = r.chance(0.12) ? '#3a2019' : '#1c1916'; g.fillText(c, 0, 0); g.restore();
    x += each[i] * fit;
  });
  g.fillStyle = 'rgba(60,46,30,.5)'; g.fillRect(0, H * 0.055, W, 2); g.fillRect(0, H * 0.94, W, 2);
});

/** A small plate of brass with four screws. Without a name it is only polished. */
export const namePlate = (at) => board({ w: 0.26, h: 0.11, sharpness: 1600, metal: 0.55, rough: 0.34, dim: 0.95, ...at }, (g, W, H, text) => {
  const shine = g.createLinearGradient(0, 0, W, H);
  shine.addColorStop(0, '#d9b968'); shine.addColorStop(0.45, '#f0dc9c'); shine.addColorStop(1, '#b58f45');
  g.fillStyle = shine; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(80,54,18,.65)'; g.lineWidth = 3; g.strokeRect(9, 9, W - 18, H - 18);
  for (const [x, y] of [[20, 20], [W - 20, 20], [20, H - 20], [W - 20, H - 20]]) { g.fillStyle = '#8a6a30'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  if (!text) return;
  g.fillStyle = '#2e210f'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = H * 0.5;
  do { g.font = `600 ${size}px "Baskerville", serif`; size *= 0.94; } while (g.measureText(text).width > W * 0.82 && size > 12);
  g.fillText(text, W / 2, H * 0.52);
});
