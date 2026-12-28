// The web itself, painted on the pavement. Every site has a line in link blue from the compass to its door, purple where
// somebody has been. Before its street it is the underline of the site's name, so somebody who looks into a street can read
// where its lines go, and once more before the door. The lines of a street lie side by side in the middle of the road, those of
// the farthest doors innermost: so each of them can turn off to its door without crossing another.
import { CanvasTexture, Color, LinearMipmapLinearFilter, MeshStandardNodeMaterial, RedFormat, Vector3 } from 'three/webgpu';
import { Discard, Fn, attribute, float, fwidth, mix, uniform, uv, vec3 } from 'three/tsl';
import { LINK, VISITED } from '../geometry/colour.js';
import { oldPaint } from './ground/shaders/paint.js';
import { evenly, flatPaint, letters, nearestLine, rounded } from './lines.js';
import { crossingNear } from './placement.js';
import { ARMS, LOTS, SQUARE, along } from './plan.js';

export const GAP = 0.24; // from the middle of one line to the middle of the next
const WIDTH = 0.09;
const HUB = 10.7; // the lines begin here, just outside the dark ring of the compass
const WALK = 8.2; // so far from the middle of the street the way along a sidewalk is free: trees, benches and lamps stand nearer to the kerb
const WORD = { from: 7.35, to: 9.4, least: 6 }; // the part of a sidewalk that people keep free, for the word before a door; a long one reaches toward the kerb where nothing stands
const TURN = 1.1; // radius of a bend
const FOOT = 0.5; // a door has its blue step up to here
const RUN = 1.6; // seconds in which the line to a new house is painted, while the house rises
const NEVER = 1e9;
const LETTERS = { street: 0.36, square: 0.52, name: 0.4, long: 1.8 }; // height of the letters in metres; they are drawn long, as on a road, because they are read at a shallow angle
// The names before a street, one under the other between the compass and the houses. The line of the farthest door has the row next
// to the compass. Its way comes from outside and turns into the street at the inner end of the row, so it crosses no other; the
// paint begins where the name does.
const ROWS = { first: -11.85, apart: 1, aside: 0.36, turn: 0.42, room: { timeline: 2.7, localhost: 2.7, com: 1.75, org: 1.75 } }; // room: benches and trees stand beside two of the avenues

const spot = (door, z, x = 0) => new Vector3(x, 0, z).applyMatrix4(door.at).setY(0);

/** How many doors of its side lie farther out. Empty lots count, too, so nothing has to move when a house rises. */
const beyond = ({ arm, side, s }) => LOTS.filter((l) => l.arm === arm && l.side === side && l.s > s && (l.empty || l.spec?.site)).length;
const long = (points) => points.reduce((sum, p, i) => sum + (i ? p.distanceTo(points[i - 1]) : 0), 0);

// Addresses that lend their name to everybody: there the part in front is the name.
const LENT = /(^|\.)((github|gitlab)\.io|js\.org|(vercel|netlify|web)\.app|pages\.dev|neocities\.org|(blogspot|wordpress|substack|tumblr)\.com|itch\.io|[a-z]{2,3}\.[a-z]{2})$/;
/** What people say for an address: "windy.com", not "embed.windy.com". A part in front stays where the house is called after it. */
export function spoken(text, id = '') {
  const [host, ...rest] = text.split(' '), parts = host.split('.');
  if (parts.length < 3 || /^[\d.:]+$/.test(host)) return text;
  const keep = LENT.test(host) ? 3 : 2, before = parts.at(-keep - 1);
  return [parts.slice(before && !id.includes('.') && id.includes(before) ? -keep - 1 : -keep).join('.'), ...rest].join(' ');
}

/** @param {{at:Matrix4, lot:object}[]} doors entries of city.doors
 *  @param {(door:object) => number} wide  how wide the word before a door is, in letter heights
 *  @returns {{door:object, points:Vector3[], painted:Vector3[], stub:Vector3[], words:object[]}[]} on the ground plan (y = 0).
 *    points: from the compass to the step, at least every 30 cm; painted: those that have paint; stub: the rest of the underline before
 *    the door; words: before the door and before the street, each {at: its lower left corner, right, up, width, height, after: metres
 *    along the paint} */
export function layWeb(doors, ways, wide = () => 4) {
  /** On a street the words are written for somebody who walks away from the square: they name the doors ahead. */
  function downTheStreet(door) {
    const { arm, side } = door.lot, { dir, right } = ARMS[arm], foot = spot(door, FOOT), n = beyond(door.lot), lane = side * (n + 0.5) * GAP;
    const s = foot.x * dir.x + foot.z * dir.z - SQUARE.half, gap = crossingNear(arm, side, s), aside = gap !== s;
    const { row, name, ...unpainted } = beforeTheStreet(arm, side, n, lane, wide(door));
    const points = [along(arm, row + 1, lane), along(arm, gap, lane)], need = wide(door) * LETTERS.street;
    if (aside) points.push(along(arm, gap, side * WALK), along(arm, s, side * WALK));
    let from = WORD.from;
    while (WORD.to - from < need && from > WORD.least && [0, 0.35, 0.7].every((d) => { const p = along(arm, s + d, side * (from - 0.4)); return ways.free(p.x, p.z); })) from -= 0.1;
    const room = WORD.to - from, em = Math.min(LETTERS.street, room / wide(door)), left = side > 0 ? from : -WORD.to;
    const word = { at: along(arm, s, left + (room - em * wide(door)) / 2), right, up: dir, width: em * wide(door), height: em * LETTERS.long, after: 0 };
    return { ...unpainted, points: [...points, foot], stub: aside ? [along(arm, s, side * WALK), along(arm, s, side * from)] : [], words: [word, name] };
  }
  /** The beginning of a line: from the compass out beside the avenue, under its name, and into its place in the street. */
  function beforeTheStreet(arm, side, n, lane, wide) {
    const { dir, right } = ARMS[arm], room = ROWS.room[arm], inner = Math.abs(lane) + ROWS.aside, outer = inner + room;
    const turned = dir.z > 0, em = Math.min(LETTERS.name, room / wide), height = em * LETTERS.long; // as on a map: the southern names stand with their heads to the north
    const row = ROWS.first + n * ROWS.apart + (turned ? 0.7 : 0), ends = [side * inner, side * (inner + em * wide)];
    const lead = rounded([along(arm, Math.sqrt(HUB ** 2 - outer ** 2) - SQUARE.half, side * outer), along(arm, row, side * outer), along(arm, row, lane), along(arm, row + 1, lane)], ROWS.turn);
    // Bare up to the end of the name. A name that fills its row reaches into the bend before it: so the paint has a beginning of its own.
    const begin = along(arm, row, side * (inner + em * wide)), bare = (p) => Math.abs(p.x * right.x + p.z * right.z) > inner + em * wide || Math.abs(p.x * dir.x + p.z * dir.z - SQUARE.half - row) > 0.01;
    return { row, lead, begin, bare, name: { at: along(arm, row, turned ? Math.max(...ends) : Math.min(...ends)), right: turned ? right.clone().negate() : right, up: turned ? dir.clone().negate() : dir, width: em * wide, height, after: em * wide } };
  }
  /** On the square they are written for somebody before the door, and the line runs along below the word before it turns to the step. */
  function acrossTheSquare(door) {
    const em = LETTERS.square, width = em * wide(door), before = em * LETTERS.long + 1.1, middle = spot(door, before);
    const x = new Vector3().setFromMatrixColumn(door.at, 0), side = Math.sign(-middle.dot(x)) || 1; // the word lies on the side of the door where the compass is
    const end = spot(door, before, side * (width + 0.5)), start = end.clone().setLength(HUB);
    const left = spot(door, before, side > 0 ? 0.3 : -0.3 - width);
    return { lead: [], points: [start, ...(ways.path(start, end) || [start, end]).slice(1).map((p) => p.setY(0)), middle, spot(door, FOOT)], stub: [], words: [{ at: left, right: x, up: new Vector3().setFromMatrixColumn(door.at, 2).negate(), width, height: em * LETTERS.long, after: 0 }] };
  }
  return doors.map((door) => {
    const { lead, begin, bare, points, stub, words } = door.lot.arm === 'square' ? acrossTheSquare(door) : downTheStreet(door);
    const way = [...(lead.length ? evenly(lead, 0.15).slice(0, -1) : []), ...evenly(rounded(points, TURN))], painted = begin ? [begin, ...way.slice(way.findIndex((p) => !bare(p)))] : way;
    words[0].after = long(painted);
    return { door, points: way, painted, stub, words };
  });
}

/** The same way with only as many points as its bends need, for the map and for the paint. `off`: metres it may stray. */
export function bends(points, stray = 0.03) {
  const kept = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const from = kept.at(-1), a = points[i], b = points[i + 1], long = Math.hypot(b.x - from.x, b.z - from.z) || 1;
    // How far everything since the last kept point lies beside the straight way to the next one.
    let off = 0;
    for (let k = i; k > 0 && points[k] !== from; k--) off = Math.max(off, Math.abs((points[k].x - from.x) * (b.z - from.z) - (points[k].z - from.z) * (b.x - from.x)) / long);
    if (off > stray) kept.push(a);
  }
  return [...kept, points.at(-1)];
}

const SHEET = { width: 4096, height: 2048 };
/** All words on one sheet, each drawn once. */
function createWords() {
  const SIZE = 110, ROW = 146, canvas = Object.assign(document.createElement('canvas'), { width: SHEET.width, height: SHEET.height }), g = canvas.getContext('2d'), places = new Map();
  const map = Object.assign(new CanvasTexture(canvas), { format: RedFormat, minFilter: LinearMipmapLinearFilter, anisotropy: 16 });
  let x = 0, y = 0;
  Object.assign(g, { font: `${SIZE}px "Times New Roman", Times, serif`, strokeStyle: '#fff', lineWidth: SIZE * 0.05, lineJoin: 'round' });
  const wide = (text) => g.measureText(text).width / SIZE;
  function empty() { places.clear(); x = y = 0; g.fillStyle = '#000'; g.fillRect(0, 0, SHEET.width, SHEET.height); g.fillStyle = '#fff'; }
  function place(text) {
    if (places.has(text)) return places.get(text);
    const w = Math.ceil(wide(text) * SIZE);
    if (x + w + 12 > SHEET.width) { x = 0; y += ROW; }
    if (y + ROW > SHEET.height) return null;
    g.fillText(text, x + 6, y + SIZE);
    g.strokeText(text, x + 6, y + SIZE); // no stroke thinner than a brush: 2.5 cm on the ground
    places.set(text, [(x + 6) / SHEET.width, 1 - (y + SIZE * 1.24) / SHEET.height, (x + 6 + w) / SHEET.width, 1 - (y + SIZE * 0.2) / SHEET.height]);
    x += w + 12;
    map.needsUpdate = true;
    return places.get(text);
  }
  empty();
  return {
    map, wide,
    /** Where these words stand on the sheet: [u0, v0, u1, v1] each. When it is full, those no longer needed go. */
    places(texts) {
      const all = texts.map(place);
      if (all.every(Boolean)) return all;
      empty();
      return texts.map((text) => place(text) || [0, 0, 0, 0]);
    },
  };
}

/** @param {{wordOf:(door:object) => string, calm?:() => boolean}} o  wordOf: what is painted before a door; calm: somebody who wants less movement finds new lines complete */
export function createWeb({ scene, ways, materials, wordOf, calm = () => false }) {
  const visited = new Set(), words = createWords(), clock = uniform(0);
  const starts = new WeakMap(); // door → {from, pace}: since when its line is being painted, and how many metres a second
  let lines = [], meshes = [], begun = false;

  const colour = (hex) => { const c = new Color(hex); return vec3(c.r, c.g, c.b); }, been = attribute('been', 'float');
  const paint = { colour: mix(colour(LINK), colour(VISITED), been), been };
  const make = (cover, name, spared = 0) => {
    const old = oldPaint(materials.kit, { ...paint, spared });
    const material = new MeshStandardNodeMaterial({ name, roughness: 0.75, transparent: true, depthWrite: false });
    material.colorNode = old.colour;
    material.opacityNode = Fn(() => { Discard(attribute('due', 'float').greaterThan(clock)); return cover(old.ragged).mul(old.cover); })();
    material.polygonOffset = true; material.polygonOffsetFactor = -2; material.polygonOffsetUnits = -2;
    return material;
  };
  // The edge of a line is ragged close by and as soft as a pixel is large, and a line thinner than a pixel grows paler instead of breaking up.
  const stripe = make((ragged) => {
    const aside = uv().y.sub(0.5).abs().mul(GAP), pixel = fwidth(aside).max(1e-4);
    return float(WIDTH / 2).sub(aside.add(ragged)).div(pixel).add(0.5).clamp(0, 1).mul(float(WIDTH).div(pixel).min(1));
  }, 'web lines');
  const lettering = make((ragged) => letters(words.map, SHEET.width, ragged), 'web words', 0.07);

  function build() {
    for (const mesh of meshes) { scene.remove(mesh); mesh.geometry.dispose(); }
    const paths = flatPaint(ways, ['due', 'been']), names = flatPaint(ways, ['due', 'been']), places = words.places(lines.map((l) => l.text));
    for (const [i, { door, painted, stub, words: signs }] of lines.entries()) {
      const purple = visited.has(door) ? 1 : 0, start = starts.get(door), when = (walked) => (start ? start.from + walked / start.pace : NEVER);
      let walked = 0;
      for (const run of [painted, stub]) {
        const at = new Map(run.map((p, k) => [p, (walked += k ? p.distanceTo(run[k - 1]) : 0)]));
        if (run.length) paths.stripe(bends(run, 0.004).map((p) => ({ x: p.x, z: p.z, u: at.get(p), more: [when(at.get(p)), purple] })), GAP);
      }
      const [u0, v0, u1, v1] = places[i];
      // The sheet shows a word from .24 below its line to .8 above it, in letter heights.
      for (const { at, right, up, width, height, after } of signs) names.piece([[v0, -0.24], [v1, 0.8]].flatMap(([v, h]) => [[u0, 0], [u1, width]].map(([u, x]) => {
        const y = h * height + 0.06; // a little above the line, so the line does not cut its feet
        return { x: at.x + right.x * x + up.x * y, z: at.z + right.z * x + up.z * y, uv: [u, v], more: [when(after), purple] };
      })));
    }
    meshes = [paths.mesh(stripe, 'web', 1), names.mesh(lettering, 'web words', 1)];
    scene.add(...meshes);
  }

  return {
    /** Paints a line and a word to each of these doors. The line to a new one runs out from the compass, once `grow` has been called. */
    lay(doors) {
      if (lines.length === doors.length && doors.every((door, i) => lines[i].door === door)) return;
      const texts = new Map(doors.map((door) => [door, spoken(wordOf(door), door.site)])); // asked only now: later the site of a door may be forgotten
      lines = layWeb(doors, ways, (door) => words.wide(texts.get(door))).map((l) => ({ ...l, text: texts.get(l.door) }));
      if (begun) for (const { door, painted } of lines) if (!starts.has(door)) starts.set(door, { from: clock.value, pace: calm() ? Infinity : long(painted) / RUN });
      build();
    },
    visit(door, been = true) { if (visited.has(door) === been) return; if (been) visited.add(door); else visited.delete(door); if (lines.length) build(); },
    /** All lines run out from the compass, equally fast, the longest in so many seconds; with 0 seconds they are there. */
    grow(seconds) {
      const longest = Math.max(...lines.map((l) => long(l.painted)));
      begun = true;
      for (const { door } of lines) starts.set(door, { from: clock.value, pace: longest / seconds });
      build();
    },
    /** @returns the door whose line or word lies here, or null */
    at: (x, z) => nearestLine(lines, x, z)?.door || null,
    /** The whole way from the compass, round the names of the others. */
    pathTo: (door) => lines.find((l) => l.door === door)?.points || null,
    /** For the map: the lot a line leads to, and its way. */
    get paths() { return lines.map(({ door, painted }) => ({ lot: door.lot.id, points: bends(painted).map(({ x, z }) => ({ x, z })) })); },
    update(dt) { clock.value += dt; },
  };
}
