// Boards on the sidewalk before the doors of pages that were left open: the tabs of this browser. When a page is closed its board folds and
// is gone. All of them are two draws, the wood and the slates (boards/slate.js), which know them as instances: two leaves to a board.
import { Group, InstancedMesh, Matrix4, PlaneGeometry, Vector3 } from 'three/webgpu';
import { Batch } from '../geometry/batch.js';
import { random } from '../geometry/random.js';
import { box } from '../geometry/shapes.js';
import { SLATES, writeSlate } from './boards/slate.js';
import { crossingNear, crossings } from './placement.js';
import { ARMS, SQUARE } from './plan.js';

const WIDE = 0.6, HIGH = 1, LEAN = 0.19, SECONDS = 0.7;
const OUT = 3.5; // metres before the door: by the kerb, where nobody walks
const ASIDE = Array.from({ length: 26 }, (_, i) => 1.2 + i * 0.1).flatMap((x) => [x, -x]); // metres beside the door, the best first
const LINE = 0.5; // metres from its middle to where the line to a door crosses the kerb

const smooth = (t) => t * t * (3 - 2 * t);

/** Half a board, hanging from its hinge at the origin, its face toward +z. */
function leaf(materials) {
  const b = new Batch(), oak = { tint: [1.25, 1.2, 1.12] };
  for (const s of [-1, 1]) b.add('wood_varnished', box(0.05, HIGH, 0.026, { bevel: 0.004 }), { x: s * (WIDE / 2 - 0.025), y: -HIGH / 2, grime: 0.25, ...oak });
  for (const y of [-0.035, -HIGH + 0.15]) b.add('wood_varnished', box(WIDE - 0.1, 0.07, 0.022, { bevel: 0.004 }), { y, grime: 0.2, ...oak });
  b.add('wood_varnished', box(WIDE - 0.1, HIGH - 0.22, 0.008), { y: -HIGH / 2 + 0.06, z: -0.006, grime: 0.4, ...oak });
  return b.build(materials).children[0].geometry;
}

/** @returns {{group:Group, set:(open:{door:object, title:string}[])=>void, update:(dt:number)=>void}}
 *  set: every page that is open just now, several times a second and mostly unchanged. door: an entry of city.doors */
export function createBoards({ materials, ways }) {
  const group = new Group(), boards = Array.from({ length: SLATES }, () => ({ door: null, title: null, shown: 0, wanted: false, matrix: new Matrix4(), clear: null }));
  group.name = 'boards';
  group.userData.bake = false;
  let wood = null, slates = null;

  /** Made when the first page is left open: most visitors read one after the other. */
  function build() {
    const face = new PlaneGeometry(WIDE - 0.1, HIGH - 0.255).translate(0, -HIGH / 2 + 0.06, 0.002);
    wood = new InstancedMesh(leaf(materials), materials.get('wood_varnished'), SLATES * 2);
    slates = new InstancedMesh(face, materials.get('slate'), SLATES * 2);
    wood.castShadow = wood.receiveShadow = slates.receiveShadow = true;
    group.add(wood, slates);
    boards.forEach(lay);
  }

  /** Where the board of this door stands, or null when there is no room. */
  function spotFor(door) {
    const e = door.at.elements, { arm, side } = door.lot, p = new Vector3(), street = ARMS[arm], up = (at) => at.dot(street.dir) - SQUARE.half; // up: metres up its street
    const lines = street ? [crossingNear(arm, side, up(p.setFromMatrixPosition(door.at))), ...crossings(arm, side)] : [];
    for (const aside of ASIDE) {
      p.set(aside, 0, OUT).applyMatrix4(door.at);
      if (lines.some((s) => Math.abs(up(p) - s) < LINE)) continue;
      if (![[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]].every(([x, z]) => ways.free(p.x + x, p.z + z))) continue; // that leaves room for a person round each of these spots
      const turn = Math.atan2(e[8], e[10]) + Math.PI / 2 + random(`board ${door.site}`).range(-0.16, 0.16); // it speaks to those who come along the street
      return new Matrix4().makeRotationY(turn).setPosition(p.x, ways.height(p.x, p.z), p.z);
    }
    return null;
  }

  const m = new Matrix4(), part = new Matrix4();
  /** First it comes up out of the pavement, folded, then it opens. */
  function lay({ matrix, shown }, i) {
    const up = smooth(Math.min(1, shown * 2)), lean = LEAN * smooth(Math.max(0, shown * 2 - 1));
    for (const back of [0, 1]) {
      m.copy(matrix).multiply(part.makeTranslation(0, up * HIGH * Math.cos(lean) + (up - 1) * 0.05, 0)).multiply(part.makeRotationY(back * Math.PI)).multiply(part.makeRotationX(-lean)).multiply(part.makeTranslation(0, 0, 0.014));
      if (!shown) m.makeScale(0, 0, 0);
      for (const mesh of [wood, slates]) mesh.setMatrixAt(i * 2 + back, m);
    }
    for (const mesh of [wood, slates]) { mesh.instanceMatrix.needsUpdate = true; mesh.visible = boards.some((b) => b.shown); mesh.computeBoundingSphere(); }
  }

  return {
    group,
    set(open) {
      for (const b of boards) b.wanted = false;
      for (const { door, title } of open) {
        let b = boards.find((o) => o.door === door);
        if (!b) {
          b = boards.find((o) => !o.door);
          const matrix = b && spotFor(door);
          if (!matrix) continue;
          if (!wood) build();
          Object.assign(b, { door, matrix, title: null, clear: ways.add({ matrix, w: WIDE + 0.04, d: 0.5 }) });
        }
        b.wanted = true;
        if (b.title !== title) { b.title = title; writeSlate(slates.material.userData.map, boards.indexOf(b), title); }
      }
    },
    update(dt) {
      boards.forEach((b, i) => {
        if (!b.door || b.shown === Number(b.wanted)) return;
        b.shown = Math.min(1, Math.max(0, b.shown + (dt / SECONDS) * (b.wanted ? 1 : -1)));
        if (!b.shown) { b.clear(); b.door = null; }
        lay(b, i);
      });
    },
  };
}
