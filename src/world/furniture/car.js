// A small hatchback, a wagon and a saloon of no particular make. The body is a function (carShape), so panel gaps, lamps and
// windows all follow its curves. Each model is built once; paint, plate, wheels and what lies on the bonnet differ.
import { box, tube } from '../../geometry/shapes.js';
import { linear } from '../../geometry/colour.js';
import { buildBody, BLACK, TRIM } from './carBody.js';
import { buildCabin } from './carCabin.js';
import { carShape } from './carShape.js';
import { INK, line } from './lettering.js';
import { numberPlate } from './plates.js';
import { Prefab, pair, remember, stamp } from './prefab.js';
import { bead, dense, lay, patch, roundedRect, sheet, shutLine, soften, spread, swell, trace } from './sheet.js';
import { fallenLeaves } from './smallthings.js';
import { buildWheel, tyreLetters } from './wheels.js';

export const MODELS = {
  hatch: {
    A: 0.825, front: 1.86, rear: -1.8, nose: [3.4, 6], tail: [6, 6], m: 7,
    deck: [[-1.8, 0.93], [-1.2, 0.925], [-0.6, 0.91], [0.3, 0.9], [0.9, 0.888], [1.3, 0.856], [1.65, 0.81], [1.86, 0.772]],
    crease: [0.7, 0.006], ridge: 0.009, cowl: 0.78,
    wheel: { y: 0.292, arch: 0.336 }, axles: [1.15, -1.16],
    glass: { n: 5, m: 5, low: 0.82, wide: [0.94, 0.76], front: [0.9, 0.3], rear: [-1.72, -1.47], edge: 0.9 },
    roof: [[-1.5, 1.365], [-1, 1.408], [-0.4, 1.424], [0.2, 1.415], [0.5, 1.41]],
    sillY: 0.874, screen: { low: 0.905, high: 1.304, margin: 0.045, hide: 0.14 }, rearGlass: { low: 0.9, high: 1.287, margin: 0.06, hide: 0.42 },
    windows: [{ front: 'post', rear: -0.42, hide: 0.24, sill: 0.874 }, { front: -0.515, rear: 'post', hide: 0.5, sill: 0.874 }],
    doors: [{ front: 0.745, rear: -0.465, handle: -0.33 }],
    lamp: [[0.4, 0.535], [1.02, 0.535], [1.0, 0.657], [0.4, 0.657]], bowls: [[0.47, 0.057], [0.72, 0.05]], blinker: 0.93,
    grille: [[-0.33, 0.555], [0.33, 0.555], [0.33, 0.645], [-0.33, 0.645]],
    tailLamp: [[0.58, 0.575], [1.0, 0.575], [1.0, 0.775], [0.58, 0.775]], gate: 0.555, bumper: 'plastic', wiper: true, rails: false, antenna: -1.3,
      seats: [0.02, -0.86], shelf: -1.42,
  },
  wagon: {
    A: 0.835, front: 1.94, rear: -2.12, nose: [3.8, 6], tail: [6, 7], m: 7,
    deck: [[-2.12, 0.95], [-1.4, 0.94], [-0.6, 0.915], [0.3, 0.9], [0.95, 0.888], [1.35, 0.855], [1.72, 0.815], [1.94, 0.778]],
    crease: [0.705, -0.012], ridge: 0.008, cowl: 0.83,
    wheel: { y: 0.3, arch: 0.342 }, axles: [1.22, -1.34],
    glass: { n: 5.5, m: 5, low: 0.82, wide: [0.94, 0.77], front: [0.95, 0.33], rear: [-2.04, -1.82], edge: 0.9 },
    roof: [[-1.9, 1.4], [-1.3, 1.435], [-0.5, 1.455], [0.2, 1.44], [0.5, 1.43]],
    sillY: 0.876, screen: { low: 0.905, high: 1.33, margin: 0.045, hide: 0.14 }, rearGlass: { low: 0.92, high: 1.32, margin: 0.06, hide: 0.42 },
    windows: [{ front: 'post', rear: -0.27, hide: 0.24, sill: 0.876 }, { front: -0.35, rear: -1.08, hide: 0.38, sill: 0.88 },
      { front: -1.18, rear: 'post', hide: 0.5, sill: 0.886 }],
    doors: [{ front: 0.79, rear: -0.31, handle: -0.19 }, { front: -0.31, rear: -1.02, handle: -0.86 }],
    lamp: [[0.4, 0.545], [1.04, 0.545], [1.02, 0.665], [0.4, 0.665]], bowls: [[0.47, 0.057], [0.72, 0.05]], blinker: 0.94,
    grille: [[-0.32, 0.56], [0.32, 0.56], [0.35, 0.655], [-0.35, 0.655]],
    tailLamp: [[0.62, 0.57], [1.02, 0.57], [1.02, 0.79], [0.62, 0.79]], gate: 0.595, bumper: 'body', wiper: true, rails: true, antenna: -0.1,
      seats: [0.08, -0.8], shelf: 0,
  },
  saloon: {
    A: 0.85, front: 1.98, rear: -2.26, nose: [3.3, 6], tail: [4.4, 6], m: 7,
    deck: [[-2.26, 0.955], [-1.5, 0.957], [-0.8, 0.93], [0.3, 0.9], [0.95, 0.886], [1.35, 0.854], [1.75, 0.808], [1.98, 0.77]],
    crease: [0.712, -0.01], ridge: 0.01, cowl: 0.86,
    wheel: { y: 0.3, arch: 0.342 }, axles: [1.27, -1.33],
    glass: { n: 5, m: 5, low: 0.82, wide: [0.94, 0.7], front: [0.99, 0.2], rear: [-1.7, -0.96], edge: 0.9 },
    roof: [[-1.1, 1.375], [-0.7, 1.405], [-0.3, 1.415], [0.1, 1.405], [0.4, 1.39]],
    sillY: 0.876, screen: { low: 0.905, high: 1.29, margin: 0.045, hide: 0.14 }, rearGlass: { low: 0.985, high: 1.29, margin: 0.06, hide: 0.42 },
    windows: [{ front: 'post', rear: -0.2, hide: 0.24, sill: 0.876 }, { front: -0.285, rear: 'post', hide: 0.42, sill: 0.884 }],
    doors: [{ front: 0.83, rear: -0.24, handle: -0.12 }, { front: -0.24, rear: -1.0, handle: -0.85 }],
    lamp: [[0.4, 0.548], [1.06, 0.548], [1.04, 0.656], [0.4, 0.656]], bowls: [[0.47, 0.053], [0.72, 0.046]], blinker: 0.95,
    grille: [[-0.33, 0.552], [0.33, 0.552], [0.37, 0.662], [-0.37, 0.662]],
    tailLamp: [[0.5, 0.64], [1.04, 0.64], [1.04, 0.79], [0.5, 0.79]], gate: 0.6, bumper: 'body', wiper: false, rails: false, antenna: -0.95,
      seats: [0.1, -0.76], shelf: -1.18,
  },
};

/** What is parked in a real street: mostly white, silver, grey and black, some blue, seldom red or green. */
const PAINTS = ['#dcdcd6', '#cfd0cb', '#a4a8aa', '#8b9094', '#5d6266', '#3a3e42', '#1a1b1d', '#1f2b40', '#3f5874', '#5c1a1a', '#24372d', '#a99f8a'];
const RIMS = [['cover', [0.62, 0.62, 0.61]], ['alloy', [0.7, 0.7, 0.69]], ['steel', [0.3, 0.3, 0.3]], ['cover', [0.5, 0.5, 0.5]],
  ['steel', [0.62, 0.6, 0.55]]];

function assemble(b, o) {
  const shape = carShape(o), { body, cabin } = shape;
  const both = pair(b);
  const flanks = buildBody(b, shape), { windows, side } = buildCabin(b, shape), flank = body.skin, [fa, ra] = o.axles, r = body.arch;
  // Doors: a gap round each one, on the body and round the window frame, and a handle in a hollow. The second door shares
  // the gap of the first and only adds its own lower corner.
  o.doors.forEach((d, i) => {
    const front = i ? [[d.front + 0.011, 0.36], [d.front + 0.015, 0.262]] : [[d.front - 0.02, 0.826], [d.front, 0.6], [d.front - 0.02, 0.262]];
    const down = soften([...front, [Math.max(d.rear + 0.015, ra + r + 0.05), 0.262], [d.rear, 0.62], [d.rear, 0.826]],
      [0, ...(i ? [] : [0.1]), 0.07, 0.07, 0.12, 0], 4);
    const gap = dense(down, 0.12, false).filter(([z, y]) => y > body.archAt(z) + 0.02);
    both('seam', shutLine(...lay(trace(flank, gap, -1), flanks), 0.006));
    const frame = windows[i].outline(-0.024).filter(([, y]) => y > windows[i].sill - 0.01);
    both('seam', shutLine(...lay(trace(cabin.side, frame, -1), side), 0.005));
    const y = 0.752, hollow = dense(soften([[d.handle - 0.085, y - 0.024], [d.handle + 0.085, y - 0.024], [d.handle + 0.085, y + 0.022],
      [d.handle - 0.085, y + 0.022]], 0.02, 3), 0.06);
    both('rubber', patch(flank, hollow, { flip: true, lift: 0.001 }), { tint: BLACK });
    const [grip, ng] = trace(flank, spread(d.handle - 0.088, d.handle + 0.088, 6).map((z) => [z, y + 0.006]), -1);
    both('car_paint', bead(grip, ng, 0.024, 0.017), { slot: 'body' });
  });
  // Rubbing strip along the doors.
  const [strip, ns] = trace(flank, dense([[ra + r + 0.035, 0.485], [fa - r - 0.035, 0.485]], 0.12, false), -1);
  both('rubber', bead(strip, ns, 0.045, 0.013, { steps: 2, ends: true }), { tint: TRIM });
  // Fuel flap on one side only.
  const flap = soften([[ra - 0.09, 0.73], [ra + 0.07, 0.73], [ra + 0.07, 0.8], [ra - 0.09, 0.8]], 0.02, 3);
  const seam = lay(trace(flank, flap, -1), flanks, { closed: true }).map((list) => list.map(([x, y, z]) => [-x, y, z]));
  b.add('seam', shutLine(...seam, 0.004, { closed: true }));
  mirrors(b, both, cabin, o);
}

/** Wing mirrors: a black plate in the corner of the front window, a short arm, a housing that is round toward the wind. */
function mirrors(b, both, cabin, o) {
  const post = cabin.post(Math.PI / 4), z = (y) => post(y).z - 0.05, lo = o.sillY + 0.006, foot = cabin.side(z(lo) - 0.06, lo + 0.035);
  both('rubber', patch(cabin.side, [[z(lo), lo], [z(lo) - 0.15, lo], [z(lo + 0.1) - 0.012, lo + 0.1], [z(lo + 0.1), lo + 0.1]],
    { flip: true, lift: 0.004 }), { tint: BLACK });
  const head = { x: 0.905, y: 0.958, z: foot[2] - 0.035 }, q = Math.PI / 2;
  const housing = sheet((a, c) => {
    const k = swell(Math.cos(c), 0.8), f = Math.cos(a);
    return [0.1 * k * swell(Math.sin(a), 0.7), 0.064 * swell(Math.sin(c), 0.85), (f > 0 ? 0.08 : 0.02) * k * swell(f, 0.95)];
  }, spread(0, Math.PI * 2, o.bumper === 'body' ? 12 : 18), [-q, -0.8 * q, -0.4 * q, 0.4 * q, 0.8 * q, q]);
  for (const s of [1, -1]) {
    const c = b.at({ x: s * head.x, y: head.y, z: head.z, ry: s * 0.14 });
    if (o.bumper === 'body') c.add('car_paint', housing, { slot: 'body' }); else c.add('rubber', housing, { tint: TRIM });
    c.add('chrome', patch((x, y) => [x, y, 0], roundedRect(0.158, 0.092, 0.028, 3)), { z: -0.0215, ry: Math.PI, tint: [0.82, 0.86, 0.88] });
    b.add('rubber', tube([[s * (foot[0] - 0.004), foot[1], foot[2]], [s * (head.x - 0.05), head.y - 0.03, head.z + 0.012]], [0.026, 0.022],
      { sides: 7 }), { tint: BLACK });
  }
}

export function buildCar(b, item, ctx, rng) {
  const kind = item.body || rng.pick(Object.keys(MODELS)), o = MODELS[kind];
  const paint = item.paint || rng.pick(PAINTS), rim = item.rim ?? rng.int(0, RIMS.length - 1), [style, tint] = RIMS[rim];
  remember(ctx, `car ${kind}`, () => new Prefab((p) => assemble(p, o))).place(b, {}, { body: linear(paint) });
  const size = { radius: o.wheel.y, rim: 0.188, width: 0.17, sides: 28 },
    wheel = remember(ctx, `wheel ${rim} ${o.wheel.y}`, () => new Prefab((p) => buildWheel(p, { ...size, kind: style, tint })));
  const steer = rng.chance(0.4) ? rng.range(-0.22, 0.22) : 0, x = o.A - 0.1;
  o.axles.forEach((z, i) => { for (const s of [1, -1]) {
    const c = b.at({ x: s * x, y: o.wheel.y, z, ry: (s < 0 ? Math.PI : 0) + (i ? 0 : steer) }).at({ rx: rng.range(0, 6) });
    wheel.place(c);
    tyreLetters(ctx, c, size);
  } });
  extras(b, ctx, rng, o);
  return { obstacle: { w: 1.78, d: o.front - o.rear + 0.1, z: (o.front + o.rear) / 2 } };
}

function drawTicket(g, w, h) {
  g.fillStyle = '#e2cf8e'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d2018'; g.fillRect(0, 0, w, 2.6);
  line(g, 'PARKING NOTICE', w / 2, 1.4, 1.5, { weight: '700', colour: '#f3e8cb', spacing: 0.08 });
  line(g, '429', w / 2, 5.2, 4, { weight: '700', font: 'Rockwell, serif', colour: '#7d2018' });
  line(g, 'TOO MANY REQUESTS', w / 2, 8.2, 1.5, { weight: '700', colour: INK });
  line(g, 'please retry after 3600 seconds', w / 2, 9.9, 1.05, { colour: INK });
}
function drawBuffering(g, w, h) {
  g.fillStyle = '#d3a62a'; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w, h / 2); g.lineTo(w / 2, h); g.lineTo(0, h / 2); g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 0.3;
  g.beginPath();
  g.moveTo(w / 2, 1);
  g.lineTo(w - 1, h / 2);
  g.lineTo(w / 2, h - 1);
  g.lineTo(1, h / 2);
  g.closePath();
  g.stroke();
  line(g, 'BUFFERING', w / 2, h / 2 - 1, 2.1, { weight: '700', font: 'Futura, sans-serif' });
  line(g, 'ON BOARD', w / 2, h / 2 + 1.6, 1.7, { weight: '700', font: 'Futura, sans-serif' });
}

function extras(b, ctx, rng, o) {
  const shape = remember(ctx, `shape ${o.front}`, () => carShape(o)), { body, cabin } = shape;
  const plate = numberPlate(ctx, `192.168.${rng.int(0, 1)}.${rng.int(2, 254)}`);
  const nose = body.face(1)(0, 0.4, 0.05), stern = body.face(-1)(0, 0.632, -0.012);
  plate.add(b, { y: 0.4, z: nose[2] }); plate.add(b, { y: 0.628, z: stern[2] + 0.006, ry: Math.PI });
  b.add('rubber', box(0.52, 0.128, 0.012), { y: 0.4, z: nose[2] - 0.007, tint: BLACK });
  // Paper on glass follows the glass, which lies a little deeper than the skin of the cabin.
  const stick = (sheet, end, x0, y0, turn = 0) => {
    const skin = cabin.screen(end), on = (x, y) => { const [[p], [n]] = trace(skin, [[x, y]], end); return [p, n]; }, lean = on(x0, y0)[1][1];
    b.add(sheet.material, sheet.laid((x, y) => {
      const [u, v] = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
      const [p, n] = on(x0 + u * end, y0 + v * Math.sqrt(1 - lean * lean)); return p.map((c, k) => c - n[k] * 0.006);
    }, 3));
  };
  if (rng.chance(0.3)) stick(stamp(ctx, 'parking ticket', { width: 0.21, height: 0.11, sharpness: 520 }, drawTicket), 1, rng.range(-0.42, -0.3),
    o.screen.low + 0.085, rng.range(-0.12, 0.08));
  if (rng.chance(0.3)) stick(stamp(ctx, 'buffering', { width: 0.17, height: 0.17, sharpness: 460 }, drawBuffering), -1,
    0.36 * (rng.chance(0.5) ? 1 : -1), o.rearGlass.low + 0.12);
  const deck = (x, z) => ({ x, y: body.top(x, z) + 0.012, z });
  fallenLeaves(b, rng, rng.int(3, 9), (u, v) => deck((u - 0.5) * 1.1, o.cowl + 0.12 + v * v * 0.55));
}
