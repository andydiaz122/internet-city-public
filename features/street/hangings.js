// The sheets of paper themselves: one canvas for each place, curved on a column, flat on a stall. When something else is chosen for a
// place, the old sheet rolls up and the new one comes down, so nobody wonders whether pressing the key did anything.
import { CanvasTexture, Group, LinearMipmapLinearFilter, Matrix4, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu';
import { texture } from 'three/tsl';
import { random } from '../../src/geometry/random.js';
import { shell } from './column.js';
import { COLUMN, POSTER, STALL } from './places.js';
import { SIZE, drawPoster, layoutFor } from './poster.js';

const ROLL = 0.38; // seconds to roll a sheet up, and as long to let the next one down
const PATIENCE = 2.5; // and as long a new sheet waits for its picture; one that comes later is printed in afterwards
const PASTE = 0.011; // metres of old paper below the newest sheet

/** @param {{places:object[], load:(url:string)=>Promise<object|null>, calm:()=>boolean}} o  load: a picture for a canvas, or null when there is none */
export function createHangings({ places, load, calm }) {
  const group = Object.assign(new Group(), { name: 'street posters' }), sheets = new Map();
  for (const place of places) {
    const r = random(`sheet ${place.id}`), stall = place.kind === 'stall', [width, height] = SIZE[place.kind];
    const canvas = Object.assign(document.createElement('canvas'), { width, height }), map = Object.assign(new CanvasTexture(canvas), { colorSpace: SRGBColorSpace, anisotropy: 16, minFilter: LinearMipmapLinearFilter });
    const material = Object.assign(new MeshStandardNodeMaterial({ roughness: 0.82, map }), { name: `poster ${place.id}` });
    material.emissiveNode = texture(map).rgb.mul(0.1); // paper in the shade of a tree still has to be read
    const { sheet } = STALL, top = stall ? sheet.middle + sheet.height / 2 : POSTER.middle + POSTER.height / 2 + r.range(-0.012, 0.012);
    const geometry = stall ? new PlaneGeometry(sheet.width, sheet.height).translate(0, -sheet.height / 2, 0) : shell({ radius: COLUMN.radius + PASTE, width: POSTER.width, low: -POSTER.height, high: 0, turn: place.turn + r.range(-0.02, 0.02) });
    const mesh = Object.assign(new Mesh(geometry, material), { name: `poster ${place.id}`, receiveShadow: true, matrixAutoUpdate: false, visible: false });
    group.add(mesh);
    sheets.set(place.id, { place, canvas, g: canvas.getContext('2d'), map, mesh, top, item: null, waiting: null, late: false, down: 0, picture: null, layout: null });
    settle(sheets.get(place.id));
  }

  /** How far a sheet is let down: 0 is rolled up below its upper edge, 1 hangs. */
  function settle(s) {
    const { place, mesh, top, down } = s, z = place.kind === 'stall' ? STALL.front - 0.3 : 0;
    mesh.visible = down > 0.01;
    mesh.matrix.copy(place.frame).multiply(new Matrix4().makeTranslation(0, top, z)).multiply(new Matrix4().makeScale(1, Math.max(0.01, down), 1));
    mesh.matrixWorldNeedsUpdate = true;
  }
  /** The layouts of the other sheets on the same column. */
  const beside = (s) => [...sheets.values()].filter((o) => o !== s && o.item && o.place.kind === 'column' && o.place.arm === s.place.arm && o.place.frame.equals(s.place.frame)).map((o) => o.layout);
  function print(s) {
    if (!s.item) return;
    s.layout = layoutFor(s.item, s.picture, { stall: s.place.kind === 'stall', taken: beside(s) });
    drawPoster(s.g, SIZE[s.place.kind], s.item, { layout: s.layout, picture: s.picture, rng: random(`stains ${s.item.id}`) });
    s.map.needsUpdate = true;
  }
  return {
    group,
    /** What hangs at a place from now on; null takes it down and leaves the place empty. */
    show(id, item) {
      const s = sheets.get(id);
      if (!s || (s.waiting ? s.waiting.item : s.item)?.id === item?.id) return;
      const coming = s.waiting = { item, picture: null, ready: !item?.image, since: 0, quick: calm() };
      if (item?.image) load(item.image).then((picture) => { if (s.waiting === coming) Object.assign(coming, { picture, ready: true }); else if (picture && s.item === item) Object.assign(s, { picture, late: true }); });
    },
    /** Takes a whole stall's or column's sheets away with it, or brings them back. */
    hide(id, on) { const s = sheets.get(id); if (s) { s.mesh.visible = !on && s.down > 0.01; s.gone = on; } },
    layoutOf: (id) => sheets.get(id)?.layout,
    canvasOf: (id) => sheets.get(id)?.canvas,
    /** One sheet is printed for each picture of the city at most: fifteen at once would hold it up. */
    update(dt) {
      let printed = false;
      for (const s of sheets.values()) {
        if (s.gone) continue;
        const { waiting: w } = s, before = s.down;
        if (w) {
          w.since += dt;
          s.down = s.item && !w.quick ? Math.max(0, s.down - dt / ROLL) : 0;
          if (s.down === 0 && !printed && (w.ready || w.since > PATIENCE)) { Object.assign(s, { item: w.item, picture: w.picture, waiting: null, late: false, down: w.item && w.quick ? 1 : 0 }); print(s); printed = true; }
        } else if (s.late && !printed) { s.late = false; print(s); printed = true; } else if (s.item && s.down < 1) s.down = Math.min(1, s.down + dt / ROLL);
        if (s.down !== before) settle(s);
      }
    },
  };
}
