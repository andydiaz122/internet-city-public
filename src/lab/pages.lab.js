// Colours of pages in the street: each patch must come out as it is written, and thin grey letters must stay readable.
//   --query old=1.6   how they came out when they were only made brighter
import { CanvasTexture, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu';
import { color, materialReference } from 'three/tsl';
import { pageLight } from '../web/pages.js';

export const ground = false;
export const PATCHES = ['#ffffff', '#f6f6ef', '#eeeeee', '#cccccc', '#999999', '#777777', '#444444', '#222222', '#000000', '#0000ee', '#551a8b', '#ff6600', '#1da1f2', '#cc0000', '#008000', '#ffcc00'];
export const views = { patches: { cam: [0, 1.7, 7], look: [0, 1.7, 0], fov: 50 } };

function sheet(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export default function lab({ scene, query }) {
  const old = Number(query.get('old')), map = materialReference('map', 'texture').rgb, seen = old ? map.mul(old) : pageLight(map);
  const hang = (texture, x, y, width, height) => {
    const material = new MeshBasicNodeMaterial({ fog: false, map: texture });
    material.colorNode = seen;
    const mesh = new Mesh(new PlaneGeometry(width, height), material);
    mesh.position.set(x, y, 0);
    scene.add(mesh);
  };
  // A street half in the sun is about this bright, so the eye stays as it is.
  const around = new Mesh(new PlaneGeometry(60, 40), new MeshBasicNodeMaterial({ fog: false }));
  around.material.colorNode = color(0.1, 0.1, 0.1);
  around.position.z = -0.1;
  scene.add(around);
  PATCHES.forEach((colour, i) => hang(sheet(64, 64, (pen) => { pen.fillStyle = colour; pen.fillRect(0, 0, 64, 64); }), -3.5 + (i % 8), 3.4 - Math.floor(i / 8) * 0.9, 0.7, 0.6));
  hang(sheet(1280, 500, (pen) => {
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, 1280, 500);
    [['#000', 34], ['#000', 22], ['#000', 14], ['#828282', 22], ['#828282', 14], ['#828282', 10]].forEach(([ink, size], i) => {
      pen.fillStyle = ink;
      pen.font = `${size}px Verdana, sans-serif`;
      pen.fillText(`${size} pixels: the quick brown fox jumps over the lazy dog, 1552 points by somebody 16 hours ago`, 24, 60 + i * 74);
    });
  }), 0, 0.65, 5.6, 2.2);
  return {};
}
