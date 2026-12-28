// The visitor's home, as data like the rooms of the set house (../sets/rooms.js): x to the right for whoever comes in, z toward the door, metres.
// One has moved in not long ago: what one needs is there, a picture still waits to be hung, a box has not been unpacked.
const { PI } = Math;

export const home = {
  id: 'home', size: [6.6, 6, 2.7], noise: 0.04, beyond: { n: 2.7 },
  walls: { tint: '#e8dcc2', skirting: { h: 0.11, tint: '#dcd3bd' } },
  floor: { kind: 'boards', tint: '#ddd0bb', wide: 0.17 }, ceiling: { tint: '#efe8d8' },
  openings: [
    { kind: 'way_in', wall: 's', at: -0.05, w: 0.95, h: 2.1 },
    { kind: 'window_in', wall: 's', at: 2.25, y: 0.9, w: 1.5, h: 1.4, light: { colour: '#e3eaf0', strength: 11 } },
    { kind: 'stair_door', wall: 'n', at: -2.3, w: 0.8, h: 2.0, ajar: 0 }, // up there one sleeps; nobody can go there, so nothing invites them to
  ],
  things: [
    { id: 'beams', x: 0, z: 0, y: 2.7 }, { id: 'linen', wall: 's', at: 2.25, y: 2.42 },
    { id: 'rug', x: 0.95, z: -0.55, ry: 0.05 },
    // Where one says what lies ahead: at the window, with the square outside.
    { id: 'family_table', key: 'desk', x: 2.25, z: 2.55, ry: PI, w: 1.3, d: 0.66, top: 0.742, seed: 'desk', boards: 3 }, { id: 'wooden_chair', x: 2.2, z: 1.86, ry: 0.12 },
    { id: 'blank_sheet', on: 'desk', x: 0.03, z: 0.05, ry: 0.05 }, { id: 'pencil', on: 'desk', x: -0.13, z: 0.08, ry: 0.5 }, { id: 'arm_lamp', on: 'desk', x: 0.47, z: -0.16, ry: -0.7, tint: '#3f5a52', strength: 1.1 },
    { id: 'mug', on: 'desk', x: -0.36, z: -0.02, tint: '#c98b52', ry: 0.6 }, { id: 'envelopes', on: 'desk', x: -0.45, z: 0.17, ry: 0.25 }, { id: 'pen_pot', on: 'desk', x: 0.26, z: -0.2 },
    { id: 'pot_plant', on: 'desk', x: -0.42, z: -0.22, r: 0.055, tall: 0.2, leaves: 26, seed: 'moved in' },
    // By the door: where one looks at oneself, hangs up the coat, drops the keys.
    { id: 'hall_mirror', wall: 'w', at: 1.55, y: 0.36 }, { id: 'hook_board', wall: 'w', at: 2.45, y: 1.76 }, { id: 'coat_on_hook', wall: 'w', at: 2.52, y: 1.76, out: 0.02, tint: '#54616b', scarf: '#c98f4a' }, { id: 'key_shelf', wall: 's', at: -1.02, y: 1.02 },
    { id: 'lightswitch', wall: 's', at: 0.66, y: 1.12 },
    { id: 'ledger_stand', x: 0.05, z: -2.35, foot: [0.76, 0.52, 1.2] },
    { id: 'framed', wall: 'n', at: 0.05, y: 1.86, w: 0.34, h: 0.26, kind: 'hills', seed: 'home', tint: '#6a5232' },
    // The warm corner.
    { id: 'wood_stove', x: 2.86, z: -0.75, ry: -PI / 2, foot: [0.92, 0.86, 1.6] }, { id: 'log_basket', x: 2.92, z: 0.28, ry: PI / 2, foot: [0.46, 0.4, 0.4] },
    { id: 'armchair', x: 1.62, z: -2.05, ry: 0.55, foot: [0.86, 0.86, 0.95] }, { id: 'floor_lamp', x: 0.98, z: -2.6, strength: 3.4, foot: [0.27, 0.27, 1.6] }, { id: 'book_pile', x: 2.3, z: -2.35, ry: 0.4, foot: [0.3, 0.3, 0.25] },
    { id: 'wall_shelf', wall: 'n', at: 2.1, y: 1.5, w: 1.1, what: ['books', 'books', 'gap', 'jar'], seed: 'home books' },
    // Not unpacked yet.
    { id: 'carton', key: 'carton', x: -2.92, z: -0.75, ry: PI / 2 + 0.06, top: 0.324, text: 'BOOKS' }, { id: 'carton', on: 'carton', x: 0.02, z: 0.01, ry: 0.14, text: 'KITCHEN' }, { id: 'leaning_picture', wall: 'w', at: 0.1, foot: [0.67, 0.2, 0.86, 0.1] },
    { id: 'socket', wall: 'w', at: 0.75, y: 0.3 },
  ],
  tables: [{ id: 'desk', x: 2.25, z: 2.55, w: 1.3, d: 0.66, h: 0.742 }],
  seats: [{ id: 'desk', table: 'desk', kind: 'chair', x: 2.2, z: 1.86, ry: 0 }, { id: 'reading', table: null, kind: 'chair', x: 1.62, z: -2.05, ry: 0.55 }],
  /** Where one stands or sits for what can be done here, and where one looks then. */
  places: {
    desk: { x: 2.2, z: 1.86, ry: 0 }, mirror: { x: -2.35, z: 1.55, ry: -PI / 2 }, ledger: { x: 0.05, z: -1.72, ry: PI }, window: { x: 1.4, z: 2.2, ry: 0.5 },
  },
};
