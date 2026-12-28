// Where the slips with the words go: over the head of whoever speaks, higher or to the side when something is in the way, and never on a face.
// Only rectangles in pixels, y goes down: a test can ask it from every chair.
const EDGE = 10, GAP = 8; // pixels to the edge of the picture, and between a slip and anything else
const ASIDE = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1, 1.4, -1.4]; // widths of a slip
const SIDEWAYS = 0.7, STAYS = 0.6; // a pixel to the side is less bad than one up; a pixel away from where it hangs already is bad as well: nobody can read what jumps
const COARSE = [40, 24]; // pixels: a picture that is crowded is searched all over, in steps of this size
const REACH = 90, FAR = 4; // pixels between a slip and its head within which nobody asks whose it is; each pixel beyond counts so many times
const OTHERS = 240; // pixels that it counts to hang nearer to the head of somebody else than to one's own: rather higher, over one's own

/** @param {{key:any, who?:any, x:number, y:number, width:number, height:number, was?:{dx:number, dy:number}|null}[]} slips the most important first. x, y: the middle of the lower edge, where it
 *    would like to be; was: how far from there it hangs by now
 *  @param {{left:number, right:number, top:number, bottom:number}[]} blocked faces, and whatever else has to stay free
 *  @param {{who:any, x:number}[]} heads everybody who could be taken for the speaker
 *  @returns {Map<any, {left:number, top:number}>} without a slip that finds no room at all */
export function arrange(slips, blocked, { width, height }, heads = []) {
  const taken = [...blocked], places = new Map();
  for (const { key, who, x, y, width: w, height: h, was } of slips) {
    const others = heads.filter((head) => head.who !== who);
    /** What is wrong with a place besides being away from the wish: that somebody else could have said it. */
    const mistaken = (left, top) => {
      const off = Math.hypot(Math.max(left - x, 0, x - left - w), top + h - y), middle = left + w / 2;
      return Math.max(0, off - REACH) * FAR + (others.some((head) => Math.abs(middle - head.x) < Math.abs(middle - x)) ? OTHERS : 0);
    };
    const free = (left, top) => top >= EDGE && top + h <= height - EDGE && taken.every((o) => left >= o.right + GAP || left + w + GAP <= o.left || top >= o.bottom + GAP || top + h + GAP <= o.top);
    const inside = (left) => Math.min(Math.max(left, EDGE), Math.max(EDGE, width - EDGE - w));
    let best = null, least = Infinity;
    const consider = (left, top) => {
      const away = Math.hypot((left + w / 2 - x) * SIDEWAYS, top + h - y) + (was ? STAYS * Math.hypot(left + w / 2 - x - was.dx, top + h - y - was.dy) : 0) + mistaken(left, top);
      if (away < least && free(left, top)) { least = away; best = { left, top }; }
    };
    if (was) consider(inside(x + was.dx - w / 2), y + was.dy - h);
    for (const aside of ASIDE) {
      const left = inside(x + (aside - 0.5) * w);
      for (const top of [y - h, ...taken.map((o) => o.top - GAP - h), ...taken.map((o) => o.bottom + GAP)]) consider(left, top);
    }
    if (!best) for (let top = EDGE; top < height - h; top += COARSE[1]) for (let left = EDGE; left < width - w; left += COARSE[0]) consider(left, top);
    if (!best) continue;
    taken.push({ left: best.left, right: best.left + w, top: best.top, bottom: best.top + h });
    places.set(key, best);
  }
  return places;
}

const HEAD = { aside: 0.12, above: 0.2, below: 0.15 }; // metres from between the eyes to the end of the hair and of the chin
/** The face of somebody in the picture. x, y: pixels, between their eyes; metre: so many pixels are a metre there */
export const faceAt = ({ x, y, metre }) => ({ left: x - HEAD.aside * metre, right: x + HEAD.aside * metre, top: y - HEAD.above * metre, bottom: y + HEAD.below * metre });

const CROWN = 0.16, UNDER = 7; // metres from between the eyes up to where the hair begins, and pixels that the tail begins under its paper
/** The tail of a slip: from its lower edge to the hair of whoever says it. It ends there and not at the mouth: a line across somebody's hair and cheek is in the way of the face.
 *  @param {{left:number, right:number, bottom:number}} slip @param {{x:number, y:number, metre:number}} head in the picture
 *  @returns {{from:{x:number, y:number}, to:{x:number, y:number}}|null} null for a slip that found its place beside a head or below it: there the name says enough */
export function tailOf({ left, right, bottom }, { x, y, metre }) {
  const tip = y - CROWN * metre;
  return tip < bottom + UNDER ? null : { from: { x: Math.min(Math.max(x, left + 14), right - 14), y: bottom - UNDER }, to: { x, y: tip } };
}

const AIR = 0.05, MOST = 26; // metres of air between hair and paper, and never more pixels than that
/** Where the words of somebody would like to hang. Whoever is not in the picture speaks from its edge, on the side on which they are. */
export function wishFor({ x, y, depth, metre }, { width, height }) {
  const behind = depth < 0.35, side = behind ? (x < 0 ? 0 : width) : Math.min(Math.max(x, 0), width);
  return { x: side, y: behind ? height * 0.4 : Math.min(Math.max(y - HEAD.above * metre - Math.min(AIR * metre, MOST), height * 0.12), height * 0.8) };
}
