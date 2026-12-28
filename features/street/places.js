// Where the posters hang: round advertising columns at the kerb, three posters each, and market stalls on lots nobody has built on
// yet, for what people have made themselves. All 15 places are filled together, so 4 of them can be left to the lot.
import { Matrix4, Vector3 } from 'three/webgpu';
import { ARMS, LOTS, STREET, along, facing } from '../../src/world/plan.js';

export const COLUMN = { radius: 0.62, foot: 0.78, across: 6.32, face: (2 * Math.PI) / 3 }; // metres from the middle of the street, and the angle between two posters
export const POSTER = { width: 1.08, height: 1.62, middle: 1.72 }; // high enough to be read over somebody's head
export const STALL = { width: 3.4, aside: -2.15, back: -2.5, front: -0.42, sheet: { width: 1.62, height: 1.08, middle: 1.62 } }; // in the lot's own directions: +z is the street. It stands aside, so that the rest of the lot can still be built on
const READING = { column: 1.75, stall: 1.75 }; // how far away somebody stands who reads

/** Eleven posters on four columns and four stalls. Columns: [street, side, metres from the square], between the crossing and the first tree.
 *  notice: the one side of a column that looks at the pavement and says what all of this is. */
export const CORNERS = Object.freeze({ id: 'corners', columns: [['timeline', 1, 6.7], ['com', 1, 6.7], ['localhost', 1, 6.7], ['org', 1, 6.7]], stalls: ['localhost-right-03', 'com-right-06', 'org-left-07', 'localhost-left-04'], notice: 'timeline-2' });

/** The frame of a column: its front looks at the square, so somebody who leaves the square sees a poster. */
export const columnAt = ([arm, side, s]) => facing(along(arm, s, side * COLUMN.across, STREET.height), ARMS[arm].dir.clone().negate());
const lotOf = (id) => LOTS.find((lot) => lot.id === id);
const stallAt = (lot) => lot.matrix.clone().multiply(new Matrix4().makeTranslation(STALL.aside, 0, 0));

/** @returns {{id:string, kind:'column'|'stall', arm:string, group:string, lot?:object, frame:Matrix4, turn:number, at:Vector3, stand:Vector3}[]}
 *    frame: of the column or the stall; turn: the angle of the poster on its column; at: its middle; stand: where somebody reads it */
export function sidesOf({ id: group, columns, stalls }) {
  const posters = columns.flatMap((column) => [0, 1, 2].map((n) => {
    const frame = columnAt(column), turn = (n === 2 ? -1 : n) * COLUMN.face, on = (r, y) => new Vector3(Math.sin(turn) * r, y, Math.cos(turn) * r).applyMatrix4(frame);
    return { id: `${column[0]}${column[1] > 0 ? '' : '-left'}-${n + 1}`, kind: 'column', arm: column[0], group, frame, turn, at: on(COLUMN.radius, POSTER.middle), stand: on(COLUMN.radius + READING.column, 0) };
  }));
  const counters = stalls.map((lotId) => {
    const lot = lotOf(lotId), on = (z, y) => new Vector3(STALL.aside, y, z).applyMatrix4(lot.matrix);
    return { id: `stall-${lotId}`, kind: 'stall', arm: lot.arm, group, lot, frame: stallAt(lot), turn: 0, at: on(STALL.front - 0.3, STALL.sheet.middle), stand: on(STALL.front - 0.3 + READING.stall, 0) };
  });
  return [...posters, ...counters];
}
/** The places something is chosen for. */
export const placesOf = (group) => sidesOf(group).filter((p) => p.id !== group.notice);
export const noticeOf = (group) => sidesOf(group).find((p) => p.id === group.notice);
/** What stands in the way, for ways.add: a column is as good as round when two squares lie across each other. */
export const footprints = {
  column: (column) => [0, Math.PI / 4].map((turn) => ({ matrix: columnAt(column).multiply(new Matrix4().makeRotationY(turn)), w: COLUMN.foot * 1.85, d: COLUMN.foot * 1.85 })),
  stall: (lotId) => { const depth = STALL.front - STALL.back; return { matrix: stallAt(lotOf(lotId)).multiply(new Matrix4().makeTranslation(0, 0, (STALL.front + STALL.back) / 2)), w: STALL.width, d: depth }; },
};
