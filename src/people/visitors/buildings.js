// The buildings of the city as plain boxes, for the question who is hidden behind them. Asked again whenever a house is
// raised or taken away (world/additions.js sets `spec` on its lot).
import { Vector3 } from 'three/webgpu';
import { LOTS, totalHeight } from '../../world/plan.js';

const ROOF = 1; // metres of parapet and roof above the last floor

function boxOf({ matrix, width, spec }) {
  const corners = [new Vector3(-width / 2, 0, 0), new Vector3(width / 2, totalHeight(spec) + ROOF, -spec.depth)].map((v) => v.applyMatrix4(matrix));
  return { min: corners[0].clone().min(corners[1]), max: corners[0].clone().max(corners[1]) }; // every street runs along x or z
}

/** @returns {()=>{min:Vector3, max:Vector3}[]} */
export function buildingBoxes(lots = LOTS) {
  let boxes = [], standing = [];
  return () => {
    if (lots.some((lot, i) => lot.spec !== standing[i])) {
      standing = lots.map((lot) => lot.spec);
      boxes = lots.filter((lot) => lot.spec).map(boxOf);
    }
    return boxes;
  };
}
