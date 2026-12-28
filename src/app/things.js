// What the visitor can do something with: doors, posts, the big screen, empty lots, their bicycle, other people, and whatever the parts in
// features/ have put there. Finds the one you are facing and the one under the mouse.
import { Matrix4, Plane, Raycaster, Vector2, Vector3 } from 'three/webgpu';
import { LOTS, STREET } from '../world/plan.js';

const REACH = { door: 3.4, post: 2.9, screen: 15, person: 2.4, lot: 3.2, bicycle: 1.7, desk: 2.9 }, BICYCLE = 0.65; // metres
const ray = new Raycaster(), mouse = new Vector2(), ground = new Plane(new Vector3(0, 1, 0)), hit = new Vector3(), near = new Vector3(), inverse = new Matrix4();

const place = (m, x, y, z) => new Vector3(x, y, z).applyMatrix4(m);

/** @param {{web?, lines?, lots?:object[], street?:{height:number}}} o  web, lines: the thin lines (world/web.js) and the bold ones (world/lines.js) on the pavement: whoever
 *  points at one means the door it leads to; lots, street: where houses stand and how high the pavement lies, for a place that is not the city */
export function createThings({ camera, walker, ways, rig, web = null, lines = null, lots = LOTS, street = STREET }) {
  const things = new Set();

  /** @param {{kind:string, pane?:object, door?:object, site?:string, lot?:object}} o  door: an entry of city.doors; pane: a window of pages.js; lot: one nobody has built on.
   *  A 'desk' is anything else, and says itself what it is (docs/FEATURES.md): { pane?, at?: () => Vector3, stand?, reach?, size?, behind?, room?, name?, about(near), use?(), act?(id) } */
  function add(o) {
    const thing = { ...o };
    if (o.kind === 'bicycle') { // it moves about, so it is asked anew each time
      Object.defineProperties(thing, { middle: { get: () => new Vector3(o.bike.x, o.bike.y + 0.7, o.bike.z) }, stand: { get: () => new Vector3(o.bike.x, o.bike.y, o.bike.z) } });
    } else if (o.kind === 'desk' && !o.pane) { // it may walk about, too
      Object.defineProperties(thing, { middle: { get: o.at }, stand: { get: o.stand || (() => o.at().clone().setY(street.height)) } });
    } else if (o.kind === 'door') {
      thing.stand = place(o.door.at, 0, 0, 1.25);
      thing.middle = place(o.door.at, 0, 1.3 + (o.door.door.y || 0), 0); // some doors are at the head of a few steps
    } else if (o.kind === 'lot') {
      thing.stand = place(o.lot.matrix, 0, 0, 1.4);
      thing.middle = place(o.lot.matrix, 0, 1.3, 0);
    } else {
      const m = o.pane.matrix, back = o.kind === 'screen' ? 11 : 1.7;
      thing.middle = place(m, 0, 0, 0);
      thing.stand = o.stand?.() || place(m, 0, 0, back).setY(street.height);
    }
    things.add(thing);
    return thing;
  }

  /** The point of a window that is nearest to the visitor. Some are wide, and whoever stands at their side stands in front of them, too. */
  function before({ matrix, width }) {
    const e = matrix.elements, x = (walker.position.x - e[12]) * e[0] + (walker.position.z - e[14]) * e[2], aside = Math.max(-width / 2, Math.min(width / 2, x));
    return near.set(e[12] + e[0] * aside, 0, e[14] + e[2] * aside);
  }

  const away = ({ bike }) => !bike.here || walker.riding; // there is no bicycle to get on

  /** The thing in front of you, or null. */
  function facing(people = null) {
    const forward = rig.forward();
    let best = null, bestScore = Infinity;
    const consider = (thing, at, reach) => {
      const dx = at.x - walker.position.x, dz = at.z - walker.position.z, d = Math.hypot(dx, dz);
      if (d > reach) return;
      const looking = d < 0.6 ? 1 : (dx * forward.x + dz * forward.z) / d;
      const turned = d < 0.6 ? 1 : (dx * Math.sin(walker.heading) + dz * Math.cos(walker.heading)) / d;
      if (Math.max(looking, turned) < 0.25 && !thing.behind) return; // behind: offered as well to somebody who has their back to it
      const score = d * (1.6 - 0.6 * Math.max(looking, turned)) + (thing.kind === 'screen' ? 9 : 0);
      if (score < bestScore) { best = thing; bestScore = score; }
    };
    for (const thing of things) {
      if ((thing.pane && !thing.pane.content) || thing.lot?.spec || (thing.bike && away(thing))) continue; // nothing in the window, or a house on the lot by now
      const reach = thing.reach ?? REACH[thing.kind];
      consider(thing, thing.middle, reach);
      if ((thing.kind === 'door' || thing.kind === 'desk') && thing.pane) consider(thing, before(thing.pane), reach);
    }
    if (people) for (const p of people) consider({ kind: 'person', person: p }, p.position, REACH.person);
    return best;
  }

  /** What is under the mouse: { thing }, { thing, line: true } for the line that leads to it, { ground: Vector3 } or null. Buildings hide what is behind them. */
  function pick(x, y, width, height) {
    mouse.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    ray.setFromCamera(mouse, camera);
    const { origin, direction } = ray.ray;
    const wall = firstWall(origin, direction);
    let best = null, nearest = wall.distance + 0.8;
    for (const thing of things) {
      const size = thing.bike ? !away(thing) && BICYCLE : thing.size;
      if (size) { const { middle } = thing, d = middle.distanceTo(origin); if (d < nearest && ray.ray.distanceToPoint(middle) < size) { nearest = d; best = thing; } }
      if (!thing.pane || !thing.pane.content) continue;
      const d = rectangle(thing.pane.matrix, thing.pane.width / 2 + 0.1, thing.pane.height / 2 + 0.1, origin, direction);
      if (d < nearest) { nearest = d; best = thing; }
    }
    if (best) return { thing: best };
    const floor = underMouse();
    if (floor < wall.distance) {
      const door = web?.at(hit.x, hit.z), leads = lines?.at(hit.x, hit.z) || (door && [...things].find((t) => t.door === door));
      if (leads) return { thing: leads, line: true };
      return ways.open(hit.x, hit.z) ? { ground: hit.clone() } : null;
    }
    const there = wall.lot && [...things].find((t) => (wall.lot.spec ? t.kind === 'door' && t.door.lot === wall.lot : t.lot === wall.lot));
    return there ? { thing: there } : null;
  }

  /** Where the sight line meets the ground, in `hit`, and how far away that is. The road lies a kerb lower than the rest. */
  function underMouse() {
    for (const height of [street.height, 0]) {
      ground.constant = -height;
      if (!ray.ray.intersectPlane(ground, hit)) return Infinity;
      if (Math.abs(ways.height(hit.x, hit.z) - height) < 0.06) break;
    }
    return hit.distanceTo(ray.ray.origin);
  }

  /** Follows the sight line until it leaves the streets: that is where a building begins. */
  function firstWall(origin, direction) {
    for (let d = 0.5; d < 160; d += 0.4) {
      const x = origin.x + direction.x * d, z = origin.z + direction.z * d, y = origin.y + direction.y * d;
      if (y < -0.5 || y > 26) break;
      if (!ways.open(x, z)) return { distance: d, lot: lotAt(lots, x + direction.x * 0.8, z + direction.z * 0.8) };
    }
    return { distance: Infinity, lot: null };
  }
  return { add, remove: (thing) => things.delete(thing), facing, pick, all: things };
}

function rectangle(matrix, halfWidth, halfHeight, origin, direction) {
  inverse.copy(matrix).invert();
  const o = origin.clone().applyMatrix4(inverse), d = direction.clone().transformDirection(inverse);
  if (d.z >= -0.02) return Infinity; // seen from behind or edge on
  const t = -o.z / d.z;
  return t > 0 && Math.abs(o.x + d.x * t) < halfWidth && Math.abs(o.y + d.y * t) < halfHeight ? t : Infinity;
}

function lotAt(lots, x, z) {
  const p = new Vector3();
  return lots.find((lot) => {
    p.set(x, 0, z).applyMatrix4(inverse.copy(lot.matrix).invert());
    return Math.abs(p.x) < lot.width / 2 + 0.1 && p.z < 0.6 && p.z > -14;
  }) || null;
}
