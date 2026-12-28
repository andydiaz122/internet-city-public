// The ground floor of every building: shops, stoops, doors, awnings and names. The parts are in shopfronts/:
//   build.js     one ground floor from start to finish       layout.js   who gets which openings, in plain numbers
//   tenants.js   the look of every site                      fillers.js  the look of every joke
//   trades.js    the look of everybody else
//   fronts.js, fronts/, parts.js, windows.js, doors.js       the joinery and masonry
//   bays.js, names.js, dress.js, awning.js, fixtures.js, outside.js, leaves.js   what is added to it
//   stoop.js, stoop/, ironwork.js                            row houses with steps and railings
//   inside.js, room.js, goods.js, goods/, atlas.js, atlasPaint.js, atlas/        what you see through the glass
//   kit.js, lettering.js, letters3d.js                       the tools: mouldings, painted and solid letters
import { buildGround } from './shopfronts/build.js';

/** Same local frame as the facade, y 0 to GROUND_FLOOR.
 *  @returns {{page:?{matrix:Matrix4, width:number, height:number},
 *             roller:?{matrix:Matrix4, width:number, height:number},
 *             door:{x:number, y?:number, width:number, step?:{x:number, y:number, z:number, width:number, depth:number}},
 *             obstacles:{x:number, z:number, w:number, d:number}[]}}
 *  page: the pane the website shows on (its middle, local frame), only for buildings you can enter.
 *  roller: only for a garage: the opening its roller door closes (the middle of it, on the paving), between the pane and the street. rollers.js draws it.
 *  door: y is the height of its floor, left out at street level; step is the threshold plate, relative to the door on the paving line */
export const buildGroundFloor = (batch, spec, ctx) => buildGround(batch, spec, ctx);
