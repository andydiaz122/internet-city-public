// The street that crosses ours behind the hoarding: a row of houses of different ages, with their backs to nothing. From the square its cornices
// are what one sees between the crowns of the trees.
import { linear } from '../../geometry/colour.js';
import { painter, wallOf } from '../facades/paint.js';
import { raiseHouse } from './house.js';

export const BEYOND = 28; // metres from the end of the street to these fronts

const CREAM = '#ded4be', STONE = '#c9bca2', BROWN = '#7a5644', GREEN = '#34453a', BLACK = '#2b2927', WHITE = '#e8e2d2', TEAL = '#5b776c';
/** From left to right as our street sees them. `at` is the middle of the front, in metres right of the axis. */
const ROWS = {
  timeline: [
    { at: -25.3, wide: 8.2, floors: 3, kind: 'loft', wall: '#7f3f2b', trim: STONE, sash: GREEN },
    { at: -17.7, wide: 7.0, floors: 4, kind: 'flats', wall: '#9a5539', trim: CREAM, sash: BLACK, crown: GREEN },
    { at: -10.9, wide: 6.6, floors: 3, kind: 'terrace', wall: '#8c4129', trim: WHITE, sash: WHITE },
    { at: -5.6, wide: 4.0, floors: 3, kind: 'stone', wall: '#cdbfa4', trim: CREAM, sash: BLACK, bays: 1 },
    { at: 6.9, wide: 6.6, floors: 3, kind: 'flats', wall: '#7f5b42', trim: STONE, sash: WHITE, crown: BROWN },
    { at: 14.2, wide: 8.0, floors: 3, kind: 'stone', wall: '#c9bda6', trim: CREAM, sash: GREEN },
    { at: 21.6, wide: 6.8, floors: 4, kind: 'flats', wall: '#6f3425', trim: CREAM, sash: WHITE, crown: TEAL },
    { at: 28.6, wide: 7.2, floors: 3, kind: 'terrace', wall: '#94694d', trim: WHITE, sash: BLACK },
  ],
  com: [
    { at: -24.9, wide: 7.4, floors: 4, kind: 'flats', wall: '#8c4129', trim: CREAM, sash: WHITE, crown: TEAL },
    { at: -17.1, wide: 8.2, floors: 3, kind: 'stone', wall: '#c4b8a3', trim: CREAM, sash: BLACK },
    { at: -9.6, wide: 6.8, floors: 3, kind: 'flats', wall: '#6f3425', trim: STONE, sash: WHITE, crown: CREAM },
    { at: -2.9, wide: 6.6, floors: 2, kind: 'terrace', wall: '#9a5539', trim: WHITE, sash: WHITE },
    { at: 4.6, wide: 8.4, floors: 2, foot: 6, kind: 'loft', wall: '#7f3f2b', trim: STONE, sash: BLACK },
    { at: 12.3, wide: 7.0, floors: 3, kind: 'flats', wall: '#a67d54', trim: STONE, sash: GREEN, crown: BROWN },
    { at: 19.3, wide: 7.0, floors: 4, kind: 'flats', wall: '#7f5b42', trim: CREAM, sash: BLACK, crown: GREEN },
    { at: 26.4, wide: 7.2, floors: 3, kind: 'loft', wall: '#5f3d30', trim: STONE, sash: WHITE },
  ],
};

/** Where the rows begin and end, in metres right of the axis. */
export const SPAN = Object.fromEntries(Object.entries(ROWS).map(([id, row]) => [id, [row[0].at - row[0].wide / 2, row.at(-1).at + row.at(-1).wide / 2]]));

/** @param batch placed on the axis of the street, `BEYOND` metres past its end, looking back at the square
 *  @param {{material, tint}} roof what the slates and decks are made of, so that an end of a street gets by with few draws */
export function raiseRow(batch, arm, surfaces, roof) {
  const paint = painter(surfaces);
  for (const [i, { at, wall, trim, sash, crown = trim, ...house }] of ROWS[arm].entries()) {
    const style = house.kind === 'stone' ? 'limestone' : 'tenement';
    raiseHouse(batch.at({ x: at }), { ...house, wall: wallOf({ style, colours: { wall } }, surfaces), trim: paint('limestone', trim), sash: paint('limestone', sash), crown: paint('limestone', crown), roof, party: linear('#6d4a3f'), pots: paint('limestone', '#8d5a42'), seed: `${arm}-beyond-${i}` });
  }
}
