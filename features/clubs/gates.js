// What stands at the six gates of the walled gardens: two iron leaves that are a real obstacle while they are shut, a plate with the name of
// the club and its rule, and on the table inside a lantern that burns when something has been said since the last visit. The same light stands in
// the large window of the house, and that one can be seen from the alley.
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from 'three/webgpu';
import { Batch } from '../../src/geometry/batch.js';
import { linear } from '../../src/geometry/colour.js';
import { box, tube, turned } from '../../src/geometry/shapes.js';
import { PORTAL, WINDOWS, houseOf } from '../../src/world/quarters/houses.js';
import { GARDENS } from '../../src/world/quarters/plan.js';

const FLOOR = 0.15, IRON = linear('#1d2326'), WIDE = 0.93, SECONDS = 1.6, OPEN = 1.7; // OPEN: radians, a little more than a right angle
const PLATE = { width: 0.44, height: 0.78, y: 1.52, pixels: 1150 }, SERIF = '"Times New Roman", Times, serif';
const LINK = '#0000ee', CARD = { width: 0.34, height: 0.117, lean: 0.04, places: [2, 1, 3, 0, 4] }; // metres; places: the chairs of the far side from the middle outwards
const topAt = (x) => 1.92 + 0.55 * Math.sqrt(Math.max(0, 1 - 0.96 * (1 - x / WIDE) ** 2)); // both leaves together make an arch

function buildLeaf(materials) {
  const b = new Batch(), iron = { tint: IRON, grime: 0.24 }, bars = 8, tip = turned([[0.0001, 0.1], [0.019, 0.03], [0.008, 0], [0.0001, 0]].reverse(), 6);
  for (const x of [0.022, WIDE - 0.022]) b.add('metal_painted', box(0.044, topAt(x) - 0.05, 0.044, { base: true }), { x, y: 0.05, ...iron });
  for (const y of [0.13, 0.98, 1.12]) b.add('metal_painted', box(WIDE - 0.06, 0.035, 0.028), { x: WIDE / 2, y, ...iron });
  b.add('metal_painted', tube(Array.from({ length: 13 }, (_, i) => { const x = 0.02 + ((WIDE - 0.04) * i) / 12; return [x, topAt(x), 0]; }), 0.017, { sides: 6 }), iron);
  for (let i = 1; i <= bars; i++) {
    const x = (WIDE * i) / (bars + 1), high = topAt(x) + 0.07;
    b.add('metal_painted', box(0.016, high - 0.09, 0.016, { base: true }), { x, y: 0.09, ...iron });
    b.add('metal_painted', tip, { x, y: high, ...iron });
  }
  b.add('metal_painted', box(0.1, 0.17, 0.05, { bevel: 0.006 }), { x: WIDE - 0.07, y: 1.05, ...iron });
  for (const z of [-0.045, 0.045]) b.add('brass', turned([[0.0001, -0.02], [0.02, -0.014], [0.026, 0], [0.02, 0.014], [0.0001, 0.02]], 14), { x: WIDE - 0.07, y: 1.07, z });
  return b.build(materials, { name: 'gate-leaf' });
}
function buildLantern(materials) {
  const b = new Batch(), iron = { tint: IRON, grime: 0.15 }, group = new Group();
  b.add('metal_painted', turned([[0.0001, 0], [0.085, 0], [0.085, 0.02], [0.07, 0.03]], 12), iron);
  b.add('metal_painted', turned([[0.08, 0.2], [0.08, 0.215], [0.03, 0.26], [0.03, 0.28], [0.0001, 0.28]], 12), iron);
  for (let i = 0; i < 4; i++) { const a = Math.PI * (0.25 + i / 2); b.add('metal_painted', box(0.008, 0.18, 0.008, { base: true }), { x: Math.cos(a) * 0.072, y: 0.025, z: Math.sin(a) * 0.072, ...iron }); }
  b.add('metal_painted', tube(Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * i) / 8; return [Math.cos(a) * 0.06, 0.27 + Math.sin(a) * 0.07, 0]; }), 0.005, { sides: 5 }), iron);
  group.add(b.build(materials, { name: 'lantern' }));
  const glass = new MeshStandardNodeMaterial({ color: 0xffe2ae, roughness: 0.3, emissive: 0xffb457, emissiveIntensity: 0 });
  group.add(new Mesh(turned([[0.0001, 0.03], [0.058, 0.03], [0.062, 0.12], [0.055, 0.2], [0.0001, 0.2]], 16), glass));
  return { group, glass };
}

/** Lamplight in the large window of the house of a club: brighter where the lamp hangs, dark until somebody has been in. */
function buildWindow(plot, glow) {
  const { n, x, z, ry } = houseOf(plot), { x: wx, y, w, h, z: back } = WINDOWS[n], shape = new PlaneGeometry(w, h, 4, 6), place = shape.attributes.position, colours = [];
  for (let i = 0; i < place.count; i++) { const by = 0.42 + 0.95 * Math.exp(-((place.getX(i) / w) ** 2 * 5 + (place.getY(i) / h - 0.12) ** 2 * 5)); colours.push(1.25 * by, 0.78 * by, 0.36 * by); }
  shape.setAttribute('color', new Float32BufferAttribute(colours, 3));
  const mesh = new Mesh(shape, glow);
  mesh.position.set(x + wx * Math.cos(ry) + back * Math.sin(ry), FLOOR + y + h / 2, z + back * Math.cos(ry) - wx * Math.sin(ry)); mesh.rotation.y = ry; mesh.visible = false; mesh.name = 'club-window';
  return mesh;
}

/** Small folded cards on the table, one before each taken chair on the far side, so that whoever comes in reads who sits there. */
function buildCards({ table: [tx, tz], side }) {
  const rows = CARD.places.length, canvas = Object.assign(document.createElement('canvas'), { width: 512, height: rows * 176 }), map = new CanvasTexture(canvas), corners = [], uv = [];
  CARD.places.forEach((place, row) => {
    const x = tx - 1.8 + place * 0.9, y = FLOOR + 0.775, z = tz + side * 0.26, low = 1 - (row + 1) / rows, high = 1 - row / rows;
    for (const to of [-side, side]) {
      const half = (to * CARD.width) / 2, bl = [x - half, y, z + to * CARD.lean], br = [x + half, y, z + to * CARD.lean], tr = [x + half, y + CARD.height, z], tl = [x - half, y + CARD.height, z];
      corners.push(...bl, ...br, ...tr, ...bl, ...tr, ...tl); uv.push(0, low, 1, low, 1, high, 0, low, 1, high, 0, high);
    }
  });
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(corners, 3)).setAttribute('uv', new Float32BufferAttribute(uv, 2));
  shape.computeVertexNormals();
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const mesh = new Mesh(shape, new MeshStandardNodeMaterial({ map, roughness: 0.85 }));
  mesh.visible = false; mesh.receiveShadow = true;
  return { mesh, canvas, map, said: '[]' };
}
function writeCards({ mesh, canvas, map }, names) {
  const g = canvas.getContext('2d'), { width: w } = canvas, h = canvas.height / CARD.places.length;
  g.fillStyle = '#fdfcf8'; g.fillRect(0, 0, w, canvas.height); g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
  names.forEach((name, row) => { let size = h * 0.5; do { g.font = `700 ${size}px ${SERIF}`; size *= 0.92; } while (size > 12 && g.measureText(name).width > w * 0.88); g.fillText(name, w / 2, h * (row + 0.52), w * 0.92); });
  map.needsUpdate = true; mesh.visible = names.length > 0; mesh.geometry.setDrawRange(0, names.length * 12);
}

/** Lines of words that fit into `width`. A word that is too long for a line is broken. */
export function wrap(g, text, width) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const pieces = [];
    for (let rest = word; rest;) { let n = rest.length; while (n > 1 && g.measureText(rest.slice(0, n)).width > width) n--; pieces.push(rest.slice(0, n)); rest = rest.slice(n); }
    for (const piece of pieces) { const more = line ? `${line} ${piece}` : piece; if (g.measureText(more).width <= width) line = more; else { if (line) lines.push(line); line = piece; } }
  }
  return line ? [...lines, line] : lines;
}
/** What the plate of each gate is made of: four tones across the sheet, the colour of its letters, and the tint that turns brass into its frame. */
const METALS = {
  1: { sheen: ['#c9a75c', '#e0c581', '#bd9a4e', '#a98741'], ink: '#2a2010', frame: [1, 1, 1] }, // brass
  2: { sheen: ['#5f4f3a', '#7a6748', '#524331', '#43362a'], ink: '#f1e4c4', frame: [0.4, 0.38, 0.36] }, // dark bronze
  3: { sheen: ['#a7adaf', '#cbd1d3', '#989fa2', '#848b8e'], ink: '#1b2023', frame: [0.72, 0.92, 1.5] }, // pewter
  4: { sheen: ['#bd7850', '#d99c74', '#ae6a43', '#985837'], ink: '#2b150a', frame: [0.95, 0.66, 0.56] }, // copper
  5: { sheen: ['#6c9a88', '#8cb7a5', '#5f8a79', '#507868'], ink: '#0f251d', frame: [0.36, 0.7, 0.86] }, // copper that has turned green
  6: { sheen: ['#383d40', '#4c5256', '#313639', '#282c2f'], ink: '#ece6d6', frame: [0.16, 0.2, 0.28] }, // black iron
};
/** The frame of a plate and what sits on top of it, another shape at every gate: it is known before the words can be read. */
function frame(at, number, { frame: tint }) {
  const { width: w, height: h } = PLATE, top = h / 2, put = (shape, o) => at.add('brass', shape, { tint, grime: 0.12, ...o }), disc = (r) => turned([[0.0001, 0], [r, 0], [r, 0.016], [r - 0.006, 0.022], [0.0001, 0.022]], 28);
  put(box(w + 0.03, h + 0.03, 0.022, { bevel: 0.006 }), { z: 0.008 });
  if (number === 1) put(disc(w * 0.34), { y: top, z: -0.005, rx: Math.PI / 2 });
  if (number === 2) { put(box(w + 0.16, 0.035, 0.05, { bevel: 0.01 }), { y: top + 0.03, z: 0.012 }); put(box(w + 0.05, 0.03, 0.04, { bevel: 0.01 }), { y: top + 0.066, z: 0.01 }); }
  if (number === 3) for (const [y, wide] of [[0.03, w], [0.058, w * 0.76], [0.086, w * 0.52]]) put(box(wide, 0.026, 0.034, { bevel: 0.006 }), { y: top + y, z: 0.01 });
  if (number === 4) for (const e of [-1, 1]) put(disc(w * 0.22), { y: e * top, z: -0.004, rx: Math.PI / 2 });
  if (number === 5) for (const x of [-1, 0, 1]) put(disc(x ? 0.05 : 0.075), { x: (x * w) / 2, y: top + (x ? 0.01 : 0.03), z: 0, rx: Math.PI / 2 });
  if (number === 6) { put(box(w * 0.5, w * 0.5, 0.018, { bevel: 0.005 }), { y: top, z: 0.002, rz: Math.PI / 4 }); for (const e of [-1, 1]) put(disc(0.022), { x: e * (w / 2 + 0.03), y: 0, z: 0, rx: Math.PI / 2 }); }
}

/** The words of a plate, as large as fits. @param {{title:string, text:string, foot:string, free:boolean}} says */
function engrave(canvas, { title, text, foot, free }, metal = METALS[1]) {
  const g = canvas.getContext('2d'), { width: w, height: h } = canvas, room = w * 0.86;
  if (free) { g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); } else {
    const sheen = g.createLinearGradient(0, 0, w, h);
    metal.sheen.forEach((colour, i) => sheen.addColorStop([0, 0.35, 0.6, 1][i], colour));
    g.fillStyle = sheen; g.fillRect(0, 0, w, h);
  }
  const ink = free ? '#000' : metal.ink;
  g.strokeStyle = ink; g.lineWidth = w * 0.006; g.strokeRect(w * 0.035, w * 0.035, w * 0.93, h - w * 0.07);
  g.fillStyle = ink;
  for (const [x, y] of [[0.075, 0.075 * w], [0.925, 0.075 * w], [0.075, h - 0.075 * w], [0.925, h - 0.075 * w]]) { g.beginPath(); g.arc(x * w, y, w * 0.014, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let size = w * 0.185, names, rule;
  for (; size > w * 0.05; size *= 0.95) { g.font = `400 ${size}px ${SERIF}`; names = wrap(g, title, room); g.font = `400 ${size * 0.66}px ${SERIF}`; rule = wrap(g, text, room); if (names.length * size * 1.06 + rule.length * size * 0.8 + size * 0.6 < h * 0.75) break; }
  let y = h * 0.085 + size;
  g.font = `400 ${size}px ${SERIF}`;
  for (const line of names) { g.fillText(line, w / 2, y); y += size * 1.06; }
  y += size * 0.12; g.fillRect(w * 0.4, y - size * 0.55, w * 0.2, w * 0.005);
  g.font = `400 ${size * 0.66}px ${SERIF}`; y += size * 0.28;
  if (free) g.fillStyle = LINK;
  for (const line of rule) { g.fillText(line, w / 2, y); if (free) g.fillRect(w / 2 - g.measureText(line).width / 2, y + size * 0.09, g.measureText(line).width, size * 0.035); y += size * 0.8; }
  g.fillStyle = ink; g.font = `italic 400 ${w * 0.082}px ${SERIF}`;
  g.fillText(foot, w / 2, h - w * 0.125, room);
}

/** @returns {{group:Group, set:(number:number, says:{title:string, text:string, foot:string, free:boolean, open:boolean, lit:boolean, club:boolean, names?:string[]}, o?:{quick?:boolean})=>void, update:(dt:number)=>void, at:(number:number)=>object}} */
export function createGates({ materials, ways, calm = () => false, onSwing = () => {} }) {
  const group = new Group(), rims = new Batch(), gates = new Map(), glow = new MeshBasicNodeMaterial({ vertexColors: true });
  // All twelve leaves are drawn as one thing, and so are the six frames of the plates: six gates cost little more than one.
  const swarm = buildLeaf(materials).children.map((part) => {
    const all = new InstancedMesh(part.geometry, part.material, GARDENS.plots.length * 2);
    all.name = part.name; all.receiveShadow = true; all.castShadow = part.castShadow && !part.name.endsWith(':brass'); // nobody misses the shadow of a knob
    group.add(all);
    return all;
  });
  group.name = 'club-gates';
  group.userData.bake = false;
  for (const plot of GARDENS.plots) {
    const { gate, side, table } = plot, number = Number(plot.id.slice(7)), canvas = Object.assign(document.createElement('canvas'), { width: Math.round(PLATE.width * PLATE.pixels), height: Math.round(PLATE.height * PLATE.pixels) });
    const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 16;
    const face = new MeshStandardNodeMaterial({ map, roughness: 0.38, metalness: 0.25 }), plate = new Mesh(new PlaneGeometry(PLATE.width, PLATE.height), face);
    const at = { x: gate.x - side * PORTAL.beside, y: FLOOR + PLATE.y, z: gate.z - side * (PORTAL.face + 0.004), ry: side > 0 ? Math.PI : 0 };
    frame(rims.at(at), number, METALS[number]);
    plate.position.set(at.x, at.y, at.z - side * 0.0215); plate.rotation.y = at.ry; plate.receiveShadow = true;
    const leaves = [-1, 1].map((end) => { const one = new Object3D(); one.position.set(gate.x + end * gate.half, FLOOR, gate.z); return one; });
    const lantern = buildLantern(materials); lantern.group.position.set(table[0] + 0.5, FLOOR + 0.77, table[1]); lantern.group.visible = false;
    const cards = buildCards(plot), window = buildWindow(plot, glow);
    group.add(plate, lantern.group, cards.mesh, window);
    const one = { number, plot, side, gate, canvas, map, face, plate, leaves, lantern, window, cards, swing: 1, goal: 1, blocked: null, words: '' };
    gates.set(number, one);
    turn(one);
  }
  group.add(rims.build(materials, { name: 'plate-rims', castShadow: false }));
  function turn({ number, leaves, swing, side }) {
    const angle = swing * swing * (3 - 2 * swing) * OPEN * side;
    leaves[0].rotation.y = -angle; leaves[1].rotation.y = Math.PI + angle;
    leaves.forEach((leaf, i) => { leaf.updateMatrix(); for (const all of swarm) all.setMatrixAt((number - 1) * 2 + i, leaf.matrix); });
    for (const all of swarm) { all.instanceMatrix.needsUpdate = true; all.boundingSphere = null; } // the sphere is worked out anew when it is asked for
  }
  /** Shut leaves are in the way of everybody. They stop being so when they begin to move, so that nobody is caught between them. */
  function block(one, shut) {
    if (shut && !one.blocked) one.blocked = ways.add({ matrix: new Matrix4().setPosition(one.gate.x, FLOOR, one.gate.z), w: one.gate.half * 2, d: 0.12 });
    if (!shut && one.blocked) { one.blocked(); one.blocked = null; }
  }
  return {
    group,
    at: (number) => gates.get(number),
    set(number, says, { quick = false } = {}) {
      const one = gates.get(number), words = JSON.stringify([says.title, says.text, says.foot, says.free]);
      if (words !== one.words) { one.words = words; engrave(one.canvas, says, METALS[number]); one.map.needsUpdate = true; one.face.metalness = says.free ? 0 : 0.25; one.face.roughness = says.free ? 0.7 : 0.38; }
      one.lantern.group.visible = says.club; one.lantern.glass.emissiveIntensity = says.lit ? 3.2 : 0; one.window.visible = Boolean(says.lit);
      const names = (says.names ?? []).slice(0, CARD.places.length), said = JSON.stringify(names);
      if (said !== one.cards.said) { one.cards.said = said; writeCards(one.cards, names); }
      const goal = says.open ? 1 : 0;
      if (goal !== one.goal) { one.goal = goal; block(one, !goal); if (!quick) onSwing(one); }
      if (quick || calm()) { one.swing = one.goal; turn(one); }
    },
    update(dt) {
      for (const one of gates.values()) if (one.swing !== one.goal) { one.swing += Math.sign(one.goal - one.swing) * Math.min(Math.abs(one.goal - one.swing), dt / SECONDS); turn(one); }
    },
  };
}
