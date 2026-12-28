// The address over the door of every site: an enamel strip with the blue serif letters of a link, and at its left the lock a browser
// shows. An https address has a brass padlock there, an http address an empty hook.
import { linear, LINK } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { tube } from '../../geometry/shapes.js';
import { SITES } from '../../web/sites.js';
import { hang } from './dress.js';
import { lathe, once, post, rod, sawn, slab } from './kit.js';

const TALL = 0.3, THICK = 0.022, LONGEST = 2.6;

const EM = 0.25, SMALLEST = 0.15; // size of the letters: a tall one is .17 m at .25, which can be read from the other side of the road
const NARROWEST = 0.7; // a sign writer squeezes a long word before he makes it small

const LOCK = 0.3, MARGIN = 0.13; // what the lock takes at the left, and the end of the strip at the right

const WHITE = '#ece9df', IRON = [0.03, 0.03, 0.032];

/** Widths of Times in thousandths of its size: the strip is cut before anybody can measure the letters. */
const WIDTHS = Object.fromEntries(
  Object.entries({ 250: '.', 278: 'ijlt:/', 333: 'fr-', 389: 's', 444: 'acez', 722: 'w', 778: 'm', 921: '@' }).flatMap(([w, all]) => [...all].map((c) => [c, w / 1000])),
);
const lengthOf = (text) => [...text].reduce((sum, c) => sum + (WIDTHS[c] ?? 0.5), 0);

/** What a site has over its door: { text, short, locked }. `short` is for a door with little room. */
export function addressOf(spec) {
  const url = SITES[spec.site]?.url;
  if (!URL.canParse(url)) return { text: spec.name || '', short: spec.name || '', locked: false };
  const { host, protocol, pathname } = new URL(url), text = host.replace(/^www\./, '');
  const person = spec.ground === 'stoop' && /^\/(profile\/)?[^/]+$/.test(pathname) ? pathname : ''; // who lives in a house has an address of his own
  return { text: text + person, short: /[a-z]$/.test(text) ? text.split('.').slice(-2).join('.') : text, locked: protocol === 'https:' };
}

/** Text, letter size, how narrow the letters are and the length of a strip that may be `room` long. */
export function fitted({ text, short }, room) {
  const most = Math.min(LONGEST, room) - LOCK - MARGIN, size = (t) => Math.min(EM, most / lengthOf(t));
  const words = size(text) < SMALLEST ? short : text, fits = size(words), narrow = Math.max(NARROWEST, Math.min(1, fits / SMALLEST));
  return { words, em: fits / narrow, narrow, width: lengthOf(words) * fits + LOCK + MARGIN };
}

/** A strip with round ends. */
const strip = (w) =>
  once('address-strip', [w], () => {
    const r = TALL / 2, end = (x, from) => Array.from({ length: 10 }, (_, i) => [x + r * Math.cos(from + (i / 9) * Math.PI), r * Math.sin(from + (i / 9) * Math.PI)]);
    return sawn([...end(w / 2 - r, -Math.PI / 2), ...end(r - w / 2, Math.PI / 2)], THICK, { chamfer: 0.006 });
  });

const HOOK = [[0, 0.034, 0], [0, 0.034, 0.02], [0, 0.02, 0.031], [0, 0.002, 0.03], [0, -0.006, 0.038], [0, 0.0, 0.048], [0, 0.012, 0.05]];

function padlock(v) {
  const brass = { tint: [1.2, 1.02, 0.7], grime: 0.12 };
  v.add('brass', slab(0.084, 0.068, 0.028, 0.008), { y: -0.038, z: 0.034, ...brass });
  v.add('brass', post(0.07, 0.01, 0.022), { y: -0.005, z: 0.034, ...brass });
  const bow = Array.from({ length: 6 }, (_, i) => [0.024 * Math.cos((i / 5) * Math.PI), 0.024 * Math.sin((i / 5) * Math.PI), 0]);
  v.add('steel', once('lock-bow', [], () => tube([[0.024, -0.03, 0], ...bow, [-0.024, -0.03, 0]], 0.0068, { sides: 5, caps: false })), { y: 0.022, z: 0.034 });
  v.add('iron', lathe('keyhole', [[0.0085, 0], [0.0085, 0.0014], [0, 0.0014]], 8), { y: -0.032, z: 0.0475, rx: Math.PI / 2, tint: IRON });
  v.add('iron', slab(0.0065, 0.022, 0.0016), { y: -0.045, z: 0.0485, tint: IRON });
}

/** Where enamel has been knocked off one sees the iron, and rust around it. */
function chip(g, r, x, y, size) {
  const rim = Array.from({ length: 8 }, (_, i) => [(i / 8) * Math.PI * 2, r.range(0.55, 1)]);
  for (const [colour, k] of [['#9a6a42', 1.35], ['#2c2522', 1]]) {
    g.fillStyle = colour;
    g.beginPath();
    for (const [a, l] of rim) g.lineTo(x + Math.cos(a) * l * k * size, y + Math.sin(a) * l * k * size * 0.8);
    g.fill();
  }
}

/** @param address from addressOf()   @param o  room: how long the strip may be; seed; and the place of its middle, on the back of the strip
 *  @returns its length */
export function addressStrip(b, ctx, address, { room = LONGEST, seed = '', ...place }) {
  const { words, em, narrow, width } = fitted(address, room), v = b.at(place), left = -width / 2;
  v.add('metal_painted', strip(width), { z: THICK / 2, tint: linear(LINK), grime: 0.1 });
  ctx.signs.add(v, { width: width - 0.024, height: TALL - 0.024, z: THICK + 0.0006, sharpness: 230 }, (g, W, H) => {
    const r = random(`${seed}${words}-enamel`), size = em * 100, x = LOCK * 100 - 1.2, y = H / 2 + size * 0.24;
    g.fillStyle = WHITE;
    g.beginPath();
    g.roundRect(0, 0, W, H, H / 2);
    g.fill();
    g.strokeStyle = LINK;
    g.lineWidth = 0.6;
    g.beginPath();
    g.arc(TALL * 50 - 1.2, H / 2, H * 0.385, 0, 7);
    g.stroke();
    g.font = `400 ${size}px "Times New Roman", Times, serif`;
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = LINK;
    g.save();
    g.translate(x, y);
    g.scale(narrow, 1);
    g.fillRect(0, size * 0.09, g.measureText(words).width, size * 0.052);
    g.strokeStyle = WHITE; // the line under a link stops at the tails of the letters
    g.lineWidth = size * 0.08;
    g.lineJoin = 'round';
    g.strokeText(words, 0, 0);
    g.fillText(words, 0, 0);
    g.restore();
    if (r.chance(0.7)) for (let i = r.int(1, 3); i--; ) chip(g, r, r.range(H * 0.4, W - H * 0.4), r.pick([0.2, H - 0.2]), r.range(0.5, 1.5));
    if (r.chance(0.4)) chip(g, r, W - r.range(4, 6), H / 2 + r.range(-1.6, 1.6), r.range(0.7, 1.3));
  });
  for (const x of [left + LOCK - 0.024, width / 2 - 0.05])
    v.add('steel', lathe('strip-screw', [[0.0095, 0], [0, 0.005]], 7), { x, z: THICK, rx: Math.PI / 2, grime: 0.3 });
  const lock = v.at({ x: left + TALL / 2, y: 0.018, z: THICK });
  const hook = once('lock-hook', [], () => tube(HOOK, 0.0048, { sides: 5 }));
  if (address.locked) {
    lock.add('steel', rod(0.036, 0.005, 5), { y: 0.04, rx: Math.PI / 2 });
    padlock(lock);
  } else {
    // Nothing hangs here, and one should see that from the sidewalk: a brass coat hook on a plate of its own.
    lock.add('brass', lathe('hook-plate', [[0.034, 0], [0.028, 0.006], [0, 0.007]], 14), { y: 0.012, rx: Math.PI / 2, grime: 0.15 });
    lock.add('brass', hook, { y: -0.03, s: 2.4 });
  }
  return width;
}

/** Hangs the strip over the door of a shop. There is one free line on every front, right above the leaf: higher up is the name of the shop,
 *  beside it the page. An awning would hide it there, so it becomes the board along the awning's front rail. */
export function overTheDoor(s, bay, address) {
  const { b, ctx, L, look, spec, face } = s;
  const beside = L.bays.filter((o) => o !== bay).map((o) => Math.abs(o.x - bay.x) - o.w / 2); // it never covers a page
  const o = { x: bay.x, room: 2 * Math.min(L.length / 2 - Math.abs(bay.x) - 0.05, ...beside), seed: spec.seed };
  const at = (w) => [-1, 1].map((q) => bay.x + q * (w / 2 - 0.22));
  if (look.awning) {
    const { y, z, out, drop } = hang(L), rail = y - drop, front = z + out + 0.03, w = addressStrip(b, ctx, address, { ...o, y: rail - 0.1, z: front });
    b.add('metal_painted', rod(w - 0.3, 0.014, 6), { x: bay.x - w / 2 + 0.15, y: rail, z: front - 0.03, rz: -Math.PI / 2, tint: IRON });
    for (const x of at(w)) b.add('metal_painted', slab(0.034, 0.05, 0.075, 0.006), { x, y: rail + 0.045, z: front - 0.018, tint: IRON });
    return;
  }
  const hung = { steel: [L.bands.fascia[0] - 0.02, 0.5], landmark: [L.bands.fascia[0], 0.42] }[L.design];
  if (hung) {
    // From the edge of the canopy, or between the columns from the beam they carry.
    const [from, z] = hung, y = Math.min(from - 0.24, 3.16), w = addressStrip(b, ctx, address, { ...o, y, z });
    for (const x of at(w)) b.add('metal_painted', rod(from - y - TALL / 2 + 0.03, 0.0075, 6), { x, y: y + TALL / 2 - 0.02, z: z + THICK / 2, tint: IRON });
    return;
  }
  const y = L.bands.door + 0.06 + TALL / 2, off = 0.05, w = addressStrip(b, ctx, address, { ...o, y, z: face + off });
  for (const x of at(w)) b.add('metal_painted', post(0.045, 0.2, off + 0.03, 0.004), { x, y: y - 0.1, z: face + (off - 0.03) / 2, tint: IRON });
}
