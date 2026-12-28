// Everything above the shop floor: street walls, windows, cornices, roofs, fire escapes, side walls. Each style has its file in facades/styles.
import { raise } from './facades/build.js';

export { wallOf } from './facades/paint.js';
export { screenOf } from './facades/screen.js';

/** Local frame: origin at the middle of the front on the paving, front plane z = 0, street on +z, building goes back to z = -depth.
 *  @param {{materials, signs, rng}} ctx rng decides everything the plan leaves open; the same rng gives the same building */
export function buildFacade(batch, spec, ctx) {
  raise(batch, spec, ctx);
}
