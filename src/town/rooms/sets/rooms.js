// The rooms of the set house, as data: nothing here needs a browser, so tests/sets.test.mjs can walk through them.
// The frame of a room: x to the right for whoever comes in, z toward the door, y up, the origin in the middle of the floor. Metres, radians.
//   openings  wall n (opposite the door) e s (the door) w, `at` = where its middle lies along the wall, in the room's own x or z
//   things    one entry per thing of ../props: x, z, ry; or wall + at + y for what hangs; or on: key of what it lies on, in that thing's own frame
//   feet      what it takes of the floor, see feet.js; seats and tables as in the contract, ry = where whoever sits there looks (0 = toward the door)
const { PI } = Math;

const office = {
  id: 'office', title: 'The office', line: 'a talk about a job', size: [5, 4, 2.8], noise: 0.12,
  walls: { tint: '#dcd5c3', lower: { h: 1.12, tint: '#8c9888', rail: '#6f7a6c' }, skirting: { h: 0.1, tint: '#5f584d' } },
  floor: { kind: 'lino', tint: '#857c6e', seam: 2 }, ceiling: { tint: '#e6e2d6' },
  openings: [
    { kind: 'door', wall: 's', at: -1.35, w: 0.92, h: 2.06, tint: '#d8d0bd', leaf: { tint: '#cfc6b0', pane: { w: 0.52, h: 0.86 } }, hinge: 'r', glow: '#ffcf8f' },
    { kind: 'window', wall: 'w', at: -0.5, y: 0.86, w: 1.75, h: 1.5, deep: 0.24, bars: 0.7, light: { colour: '#dbe6f2', strength: 9.5 } },
  ],
  view: { kind: 'yard', wide: 14, high: 10, far: 8, bright: [1.45, 1.5, 1.55], x: 0.5, y: 0.42 },
  things: [
    { id: 'writing_desk', key: 'desk', x: 0.25, z: -0.35, ry: -PI / 2, top: 0.742 },
    { id: 'desk_chair', x: 1.06, z: -0.42, ry: -PI / 2 + 0.08, tint: '#33404a', cardigan: '#8d5a3c' },
    { id: 'visitor_chair', x: 0.2, z: 0.86, ry: PI, tint: '#5f6d60' },
    { id: 'visitor_chair', x: -0.56, z: -0.78, ry: PI / 2 - 0.12, tint: '#5f6d60' },
    { id: 'binder_shelf', wall: 'e', at: -1.05, w: 1.02 },
    { id: 'filing_cabinet', x: 2.17, z: 0.02, ry: -PI / 2, key: 'cabinet', top: 1.32 },
    { id: 'pot_plant', on: 'cabinet', x: -0.08, z: -0.05, r: 0.085, tall: 0.34, leaves: 30, tint: '#e2ddd0', seed: 'fridays' },
    { id: 'papers', on: 'cabinet', x: 0.12, z: 0.1, n: 9, spread: 0.02, folder: '#a4553f', seed: 'top', ry: 0.2 },
    { id: 'pinboard', wall: 'n', at: 1.2, y: 1.55, w: 1.15, h: 0.8 },
    { id: 'wall_clock', wall: 'n', at: 0.22, y: 2.12, hour: 10.32 },
    { id: 'radiator', wall: 'w', at: -0.5, w: 1.35, h: 0.52 },
    { id: 'pot_plant', wall: 'w', at: -1.12, y: 0.88, out: -0.06, r: 0.062, tall: 0.2, leaves: 18, tint: '#a8623e', seed: 'sill' },
    { id: 'blind', wall: 'w', at: -0.5, y: 2.33, out: -0.12, w: 1.68, down: 0.44 },
    { id: 'rubber_plant', x: -2.06, z: -1.6, foot: [0.32, 0.32, 1.4] },
    { id: 'framed', wall: 'e', at: 0.75, y: 1.62, w: 0.3, h: 0.4, kind: 'certificate' }, { id: 'framed', wall: 'e', at: 1.3, y: 1.6, w: 0.62, h: 0.46, kind: 'map', seed: 'map' }, { id: 'framed', wall: 'n', at: -0.75, y: 1.66, w: 0.5, h: 0.34, kind: 'hills', seed: 'hills', tint: '#8a7a5c' },
    { id: 'coat_on_hook', wall: 'w', at: 1.42, y: 1.78 },
    { id: 'basket', x: 0.66, z: -1.62 },
    { id: 'carton', key: 'carton', x: 2.12, z: 1.6, ry: PI + 0.1, top: 0.324 },
    { id: 'papers', on: 'carton', x: 0.04, z: 0.02, n: 6, spread: 0.03, seed: 'carton' },
    { id: 'ceiling_lamp', x: 0.1, z: 0.1, y: 2.8, bright: 0.45 },
    { id: 'lightswitch', wall: 's', at: -0.68, y: 1.1 },
    { id: 'socket', wall: 'n', at: -0.6, y: 0.32 },
    // On the desk: whoever works here sits at its −z, the visitor at its +x end.
    { id: 'monitor', on: 'desk', x: -0.5, z: 0.14, ry: PI - 0.42 }, { id: 'keyboard', on: 'desk', x: -0.42, z: -0.17, ry: PI - 0.1 }, { id: 'mouse', on: 'desk', x: -0.12, z: -0.2, ry: PI + 0.2 },
    { id: 'arm_lamp', on: 'desk', x: 0.06, z: 0.3, ry: PI - 0.75 },
    { id: 'telephone', on: 'desk', x: -0.1, z: 0.13, ry: PI - 0.2 }, { id: 'pen_pot', on: 'desk', x: 0.2, z: 0.25 },
    { id: 'page_with_notes', on: 'desk', x: 0.27, z: -0.2, ry: PI + 0.14 }, { id: 'papers', on: 'desk', x: 0.42, z: 0.2, ry: 0.3, n: 8, folder: '#7d8f86', top: 'table', seed: 'shifts' },
    { id: 'tumbler', on: 'desk', x: 0.64, z: -0.22, coaster: '#6b4a34' }, { id: 'mug', on: 'desk', x: 0.08, z: -0.03, ry: 2.4 }, { id: 'mug_ring', on: 'desk', x: 0.17, z: 0.05 },
    { id: 'photo_frame', on: 'desk', x: -0.7, z: -0.02, ry: PI + 0.7 },
  ],
  tables: [{ id: 'desk', x: 0.25, z: -0.35, w: 0.8, d: 1.6, h: 0.742 }],
  seats: [
    { id: 'you', table: 'desk', kind: 'chair', x: 0.2, z: 0.86, ry: PI },
    { id: 'host', table: 'desk', kind: 'chair', x: 1.06, z: -0.42, ry: -PI / 2 },
    { id: 'third', table: 'desk', kind: 'chair', x: -0.56, z: -0.78, ry: PI / 2 },
  ],
};

const slim = { id: 'visitor_chair', tint: '#39485a', frame: [0.3, 0.31, 0.32] };
const meeting = {
  id: 'meeting', title: 'The long table', line: 'six people, one question', size: [6, 7, 3], noise: 0.18, beyond: { e: 1.6 },
  walls: { tint: '#e3e1d8', skirting: { h: 0.07, tint: '#8c8f8c' }, n: { tint: '#5f7480', surface: 'glaze', grime: 0.92 } },
  floor: { kind: 'carpet', tint: '#9a9b95', wrong: 88 }, ceiling: { kind: 'grid', tint: '#e6e6e0', lamps: [[2, 3], [2, 4], [2, 7], [2, 8], [6, 3], [6, 4], [6, 7], [6, 8]], fields: [[-1.5, -1.2, 0.6, 1.2], [0.9, -1.2, 0.6, 1.2]], bright: 0.75 },
  openings: [
    { kind: 'door', wall: 's', at: 0.85, w: 0.95, h: 2.1, tint: '#a9adaf', leaf: { tint: '#6b7f8a' }, hinge: 'l', glow: '#eef2ff' },
    { kind: 'window', wall: 'w', at: -1.75, y: 0.88, w: 2.2, h: 1.62, deep: 0.11, tint: '#d9dbd8', light: { colour: '#e4ecf4', strength: 13 } },
    { kind: 'window', wall: 'w', at: 0.95, y: 0.88, w: 2.2, h: 1.62, deep: 0.11, tint: '#d9dbd8', light: { colour: '#e4ecf4', strength: 13 } },
    { kind: 'glass_wall', wall: 'e', at: -0.3, y: 0.04, w: 5.6, h: 2.5, parts: 4 },
  ],
  view: { kind: 'park', wide: 34, high: 23, far: 20, bright: [1.3, 1.3, 1.3], x: 0.5, y: 0.56 },
  things: [
    { id: 'corridor', wall: 'e', at: 0, long: 7, wide: 1.45 },
    { id: 'conference_table', key: 'table', x: -0.3, z: -0.2, ry: PI / 2, top: 0.742 },
    ...[-1.05, -0.2, 0.65].flatMap((z, i) => [{ ...slim, x: -1.28, z, ry: PI / 2 + [0.1, 0, -0.16][i] }, { ...slim, x: 0.68, z, ry: -PI / 2 + [0, -0.12, 0.2][i] }]),
    { id: 'wooden_chair', x: -0.32, z: -1.98, ry: 0.1, paint: '#7c9a8c' }, { id: 'shell_chair', x: -0.22, z: 1.62, ry: PI - 0.3 },
    { id: 'wall_screen', wall: 'n', at: -0.3, y: 1.55 }, { id: 'whiteboard', wall: 's', at: -1.25, y: 1.5 },
    { id: 'flipchart', x: 2.3, z: -2.85, ry: -0.55, foot: [0.75, 0.6, 1.9] }, { id: 'rubber_plant', x: -2.55, z: -3.0, tall: 1.6, seed: 'meeting', foot: [0.32, 0.32, 1.5] },
    { id: 'radiator', wall: 'w', at: -1.75, w: 1.8, h: 0.5 }, { id: 'radiator', wall: 'w', at: 0.95, w: 1.8, h: 0.5 },
    { id: 'lightswitch', wall: 's', at: 0.2, y: 1.1 }, { id: 'socket', wall: 'n', at: 1.2, y: 0.3 },
    { id: 'conference_phone', on: 'table', x: 0.1, z: 0.05, ry: 0.4 }, { id: 'biscuits', on: 'table', x: -0.36, z: 0.02 }, { id: 'carafe', on: 'table', x: 0.52, z: -0.08 },
    { id: 'tumbler', on: 'table', x: 0.62, z: 0.08, full: 0 }, { id: 'tumbler', on: 'table', x: 0.68, z: -0.04, full: 0 }, { id: 'tumbler', on: 'table', x: 0.16, z: -0.3, ry: 0.3 },
    { id: 'notebook', on: 'table', x: -0.06, z: -0.36, ry: 0 }, { id: 'laptop', on: 'table', x: 0.88, z: 0.34, ry: PI + 0.1 }, { id: 'notebook', on: 'table', x: -0.02, z: 0.36, ry: PI + 0.08, seed: 'full', tint: '#7a2f2a' },
    { id: 'papers', on: 'table', x: -0.82, z: 0.33, ry: PI - 0.1, n: 5, seed: 'agenda' }, { id: 'mug', on: 'table', x: -0.56, z: 0.3, tint: '#dcd8cc', ry: 0.4 }, { id: 'mug', on: 'table', x: 0.62, z: 0.36, tint: '#38506b', ry: 2 }, { id: 'papers', on: 'table', x: -0.86, z: -0.3, n: 4, seed: 'other', spread: 0.04 },
  ],
  tables: [{ id: 'table', x: -0.3, z: -0.2, w: 1.2, d: 2.8, h: 0.742 }],
  seats: [
    { id: 'you', table: 'table', kind: 'chair', x: -1.28, z: -0.2, ry: PI / 2 },
    { id: 'across', table: 'table', kind: 'chair', x: 0.68, z: -0.2, ry: -PI / 2 }, { id: 'across-left', table: 'table', kind: 'chair', x: 0.68, z: -1.05, ry: -PI / 2 }, { id: 'across-right', table: 'table', kind: 'chair', x: 0.68, z: 0.65, ry: -PI / 2 },
    { id: 'left', table: 'table', kind: 'chair', x: -1.28, z: -1.05, ry: PI / 2 }, { id: 'right', table: 'table', kind: 'chair', x: -1.28, z: 0.65, ry: PI / 2 },
    { id: 'head', table: 'table', kind: 'chair', x: -0.3, z: -1.98, ry: 0 }, { id: 'foot', table: 'table', kind: 'chair', x: -0.3, z: 1.6, ry: PI },
  ],
};

/** Evening. The lamp hangs low over the table, the kettle has just been taken off, and whoever sits at the window end does so every day. */
const kitchen = {
  id: 'kitchen', title: 'The kitchen', line: 'at home, in the evening', size: [6, 5, 2.8], noise: 0.15,
  walls: { tint: '#e2d3b0', skirting: { h: 0.1, tint: '#d9cfb8' } },
  floor: { kind: 'boards', tint: '#bfa687' }, ceiling: { tint: '#ebe5d6' },
  openings: [
    { kind: 'door', wall: 's', at: 0.8, w: 0.9, h: 2.06, tint: '#e6dfcd', leaf: { tint: '#ded5bd' }, hinge: 'l', glow: '#ffcf8f', brass: true },
    { kind: 'window', wall: 'n', at: -0.55, y: 1.12, w: 1.5, h: 1.15, deep: 0.17, tint: '#efe9db', light: { colour: '#8ea4cc', strength: 1.8, shows: 0.45 } },
  ],
  view: { kind: 'evening', wide: 16, high: 11, far: 14, bright: [1.15, 1.15, 1.2], x: 0.45, y: 0.5 },
  things: [
    { id: 'wall_tiles', wall: 'n', at: -0.55, y: 0.9, w: 1.62, h: 0.2 }, { id: 'wall_tiles', wall: 'n', at: -1.68, y: 0.9, w: 0.64, h: 0.55 }, { id: 'wall_tiles', wall: 'n', at: 1.0, y: 0.9, w: 1.48, h: 0.55 },
    { id: 'kitchen_counter', wall: 'n', at: -0.55, w: 2.9, units: 6, sink: 0.05, drawers: [1], odd: 4, key: 'counter', top: 0.9 },
    { id: 'stove', wall: 'n', at: 1.21, w: 0.6 }, { id: 'fridge', wall: 'n', at: 2.3 },
    { id: 'wall_cupboard', wall: 'n', at: 1.02, y: 1.82, w: 1.38, h: 0.7, units: 3, odd: 0, lamp: '#ffe0b0' },
    { id: 'wall_shelf', wall: 'n', at: -1.82, y: 1.62, w: 0.8, what: ['jar', 'jar', 'tin', 'jar'], seed: 'spice' }, { id: 'wall_shelf', wall: 'n', at: -1.82, y: 2.0, w: 0.8, what: ['books', 'gap', 'jar'], seed: 'cookbooks' },
    { id: 'radio', on: 'counter', x: 1.12, z: 0.2, ry: -0.2 }, { id: 'pot_plant', on: 'counter', x: -0.62, z: 0.17, r: 0.06, tall: 0.22, leaves: 34, tint: '#c98b52', seed: 'basil' }, { id: 'tumbler', on: 'counter', x: -0.47, z: 0.36, full: 0 }, { id: 'plate', on: 'counter', x: 0.62, z: 0.36, r: 0.12 }, { id: 'plate', on: 'counter', x: 0.62, y: 0.007, z: 0.36, r: 0.115 }, { id: 'mug', on: 'counter', x: 0.8, z: 0.3, tint: '#47697c', ry: 2.4 },
    { id: 'dresser', wall: 'e', at: 0.35 },
    { id: 'family_table', key: 'table', x: -0.95, z: 0.5, w: 1.6, d: 0.9, top: 0.742 },
    { id: 'wooden_chair', x: -1.2, z: 1.36, ry: PI - 0.06 }, { id: 'wooden_chair', x: -0.72, z: -0.36, ry: 0.05 }, { id: 'wooden_chair', x: -2.16, z: 0.5, ry: PI / 2 + 0.1, paint: '#8fa39a' }, { id: 'wooden_chair', x: 0.42, z: 0.84, ry: -PI / 2 - 0.5, paint: '#b5533c' },
    { id: 'pendant', x: -0.95, z: 0.5, y: 2.8, drop: 1.22 },
    { id: 'wall_clock', wall: 'w', at: -0.7, y: 1.95, hour: 6.62, r: 0.14, tint: '#7a2f25' }, { id: 'calendar', wall: 'w', at: -1.35, y: 1.6 },
    { id: 'framed', wall: 'w', at: 0.35, y: 1.62, w: 0.42, h: 0.32, kind: 'hills', seed: 'lake', tint: '#8a6a45' }, { id: 'framed', wall: 'w', at: 0.95, y: 1.68, w: 0.2, h: 0.26, kind: 'certificate', seed: 'guild', tint: '#3a2f26' },
    { id: 'coat_on_hook', wall: 's', at: 2.1, y: 1.78, tint: '#7a4a35', scarf: '#d8c9a8' }, { id: 'lightswitch', wall: 's', at: 0.16, y: 1.12 }, { id: 'socket', wall: 'w', at: 1.7, y: 0.3 },
    { id: 'radiator', wall: 'w', at: 1.5, w: 0.8, h: 0.56 },
    { id: 'bread_board', on: 'table', x: 0.12, z: -0.1, ry: 0.25 }, { id: 'butter', on: 'table', x: -0.24, z: -0.2, ry: -0.3 }, { id: 'teapot', on: 'table', x: 0.5, z: 0.08, ry: 2.6 },
    { id: 'plate', on: 'table', x: -0.27, z: 0.24, r: 0.105 }, { id: 'tumbler', on: 'table', x: -0.05, z: 0.14 }, { id: 'mug', on: 'table', x: 0.18, z: -0.3, tint: '#e2dccb', ry: 2.2 }, { id: 'plate', on: 'table', x: -0.6, z: -0.02, r: 0.105 }, { id: 'mug', on: 'table', x: -0.5, z: 0.18, tint: '#47697c', ry: 0.4 },
    { id: 'newspaper', on: 'table', x: 0.55, z: 0.28, ry: -0.22 },
  ],
  tables: [{ id: 'table', x: -0.95, z: 0.5, w: 1.6, d: 0.9, h: 0.742 }],
  seats: [
    { id: 'you', table: 'table', kind: 'chair', x: -1.2, z: 1.36, ry: PI },
    { id: 'father', table: 'table', kind: 'chair', x: -0.72, z: -0.36, ry: 0 },
    { id: 'end', table: 'table', kind: 'chair', x: -2.16, z: 0.5, ry: PI / 2 },
  ],
};

/** The same evening behind the shop: the last trays are out, tomorrow's dough is under its cloth. */
const bakery = {
  id: 'bakery', title: 'The bakery', line: 'after the shop has closed', size: [6, 5, 2.8], noise: 0.22,
  walls: { tint: '#e6dfcc', lower: { h: 1.52, tint: '#e8e6da', surface: 'glazed_tile', rail: '#7d8f88' }, skirting: { h: 0.12, tint: '#7b4c3a' } },
  floor: { kind: 'tiles', tint: '#94604a', other: '#7f4f3d' }, ceiling: { tint: '#e6e0d0' },
  openings: [
    { kind: 'door', wall: 's', at: 0.8, w: 0.95, h: 2.06, tint: '#7d8f88', leaf: { tint: '#6f827b' }, hinge: 'l', glow: '#ffcf8f' },
    { kind: 'window', wall: 'n', at: 1.05, y: 1.2, w: 1.25, h: 1.05, deep: 0.17, tint: '#dfe0d6', light: { colour: '#8ea4cc', strength: 1.8, shows: 0.45 } },
  ],
  view: { kind: 'evening', wide: 16, high: 11, far: 14, bright: [1.15, 1.15, 1.2], x: 0.55, y: 0.48 },
  things: [
    { id: 'deck_oven', wall: 'n', at: -2.02 }, { id: 'bread_rack', x: -0.62, z: -1.98, ry: 0.06 }, { id: 'bread_rack', x: 2.55, z: -1.9, ry: 0.02, seed: 'second', empty: [0, 1, 4, 5] },
    { id: 'kitchen_counter', wall: 'n', at: 1.05, w: 1.3, units: 2, sink: 0.0, drawers: [], tint: '#a9b2ad', key: 'counter', top: 0.9 },
    { id: 'family_table', key: 'table', x: -0.95, z: 0.4, w: 2.0, d: 0.95, top: 0.742, flour: true, seed: 'bench' },
    { id: 'wooden_chair', x: -1.2, z: 1.28, ry: PI - 0.05, paint: '#d9d3c2' }, { id: 'wooden_chair', x: -0.7, z: -0.47, ry: 0.08, paint: '#d9d3c2' }, { id: 'wooden_chair', x: 0.46, z: 0.4, ry: -PI / 2 - 0.1 },
    { id: 'pendant', x: -0.95, z: 0.4, y: 2.8, drop: 1.16, tint: '#3c4346', strength: 4.2 },
    { id: 'flour_sacks', x: 2.62, z: 0.5, ry: PI / 2 }, { id: 'peel', wall: 'w', at: -1.1, y: 0.02, out: 0.24, foot: [0.3, 0.3, 1.9, 0.15] },
    { id: 'apron_on_nail', wall: 'w', at: 0.05, y: 1.86 }, { id: 'order_slips', wall: 'w', at: 0.95, y: 1.72 }, { id: 'wall_clock', wall: 'w', at: 0.95, y: 2.14, hour: 6.37, r: 0.15 },
    { id: 'wall_shelf', wall: 'e', at: 0.5, y: 1.62, w: 1.3, what: ['tin', 'tin', 'jar', 'jar', 'gap', 'jar', 'tin'], seed: 'salt' }, { id: 'wall_shelf', wall: 'e', at: 0.5, y: 2.0, w: 1.3, what: ['books', 'gap', 'tin', 'tin', 'jar'], seed: 'years' },
    { id: 'coat_on_hook', wall: 's', at: 2.2, y: 1.8, tint: '#3d4a55', scarf: '#b5533c' }, { id: 'lightswitch', wall: 's', at: 0.14, y: 1.62 }, { id: 'framed', wall: 's', at: -1.3, y: 1.95, w: 0.32, h: 0.42, kind: 'certificate', seed: 'master', tint: '#6a5232' },
    { id: 'scales', on: 'table', x: -0.76, z: -0.18, ry: 0.5 }, { id: 'dough_bowl', on: 'table', x: 0.66, z: -0.12, ry: 0.3 }, { id: 'rolling_pin', on: 'table', x: 0.3, z: 0.08, ry: 0.5 },
    { id: 'loaf', on: 'table', x: -0.36, z: 0.18, ry: 0.4, kind: 'round', near: true }, { id: 'loaf', on: 'table', x: -0.2, z: -0.18, ry: -0.3, long: 0.32, near: true },
    { id: 'mug', on: 'table', x: 0.05, z: -0.3, tint: '#e2dccb', ry: 2.2 }, { id: 'tumbler', on: 'table', x: -0.03, z: 0.26 }, { id: 'newspaper', on: 'table', x: 0.74, z: 0.3, ry: 1.3 },
  ],
  tables: [{ id: 'table', x: -0.95, z: 0.4, w: 2.0, d: 0.95, h: 0.742 }],
  seats: [
    { id: 'you', table: 'table', kind: 'chair', x: -1.2, z: 1.28, ry: PI },
    { id: 'father', table: 'table', kind: 'chair', x: -0.7, z: -0.47, ry: 0 },
    { id: 'end', table: 'table', kind: 'chair', x: 0.46, z: 0.4, ry: -PI / 2 },
  ],
};

export const ROOMS = { office, meeting, kitchen, bakery };
