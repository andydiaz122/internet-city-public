// Who stands where, and what the room looks like. All of them are invented; nobody here is meant to look like anybody.
// Places are in the measure of scenes.json: metres on the stage, +z toward the audience, `face` in degrees, 0 looks to the audience.
const look = (body, height, build, skin, hair, hairColour, topStyle, top, bottom, more = {}) => ({ body, height, build, skin, hair, hairColour, topStyle, top, bottomStyle: 'chinos', bottom, shoes: '#1d1b1a', ...more });

/** them: where the other one is and what they sit on; you: the visitor's mark; second: somebody else who belongs to the scene;
 *  own: what makes the room somebody's (OWN in props.js): [thing, place, face, height]; floor: [material, colour]; wall: the paint of the room; voices: the best ones of this computer first; look down: at what lies before them now and then */
export const CAST = {
  'interview-new-field': { them: { at: [0.6, -0.78], face: 0, seat: 'chair', hands: 'table' }, you: [-0.25, 1.05], floor: ['fabric', '#7a7f78'], wall: '#c9c6ba', voices: ['Samantha', 'Tessa'],
    own: [['coat', [0.6, -0.9]], ['calendar', [1.5, -1.93], 0, 1.5], ['mug', [1.2, -0.1], 0, 0.74], ['bag', [1.15, 1.25], 200]],
    look: look('b', '1.70', 'slim', '#d6a785', 'bob', '#77736d', 'sweater', '#1f2226', '#2a2a2c', { glasses: 'square', eyes: '#4f6f86' }) },
  'ask-for-pay': { them: { at: [0.5, -1.08], face: 0, seat: 'chair', hands: 'table' }, you: [-0.4, 0.95], floor: ['wood_varnished', '#c9b094'], wall: '#b9c4c6', voices: ['Daniel', 'Rishi'],
    own: [['photos', [0.7, -1.68], 0, 1.62], ['coat', [0.5, -1.2]], ['mug', [1.05, -0.15], 30, 0.74]],
    look: look('a', '1.80', 'sturdy', '#c89573', 'part', '#2b1d14', 'sweater', '#8fa9bf', '#263650', { beard: 'stubble', eyes: '#6b4a24' }) },
  'family-expects-otherwise': { them: { at: [0.75, -0.25], face: -18 }, you: [-0.35, 1.75], floor: ['glazed_tile', '#b9a98c'], wall: '#d8c39a', voices: ['Rishi', 'Daniel'],
    own: [['drawing', [-1.9, -2.43], 0, 1.5], ['flowers', [-1.8, 0.95], 0, 0.74], ['radio', [0.75, -1.2], 0, 1.055], ['shoes', [2.45, 1.75], -60]],
    look: look('a', '1.75', 'heavy', '#e1b69a', 'crop', '#cfcac0', 'sweater', '#e0dbcf', '#5a5a52', { beard: 'short', eyes: '#6f7a80', shoes: '#7a4a2a' }) },
  'two-years-at-home': { them: { at: [0.9, 0], face: -68, seat: 'chair', hands: 'knees' }, you: [-0.45, 1.3], floor: ['wood_varnished', '#d8b48c'], wall: '#c7ad95', voices: ['Tessa', 'Samantha'],
    own: [['drawing', [1.25, -1.93], 0, 1.45], ['mug', [0.35, 0.2], 60, 0.74], ['shoes', [-1.5, 1.75], 100], ['coat', [0.9, 0], -90]],
    look: look('b', '1.65', 'usual', '#a7704e', 'curls', '#14100e', 'hoodie', '#c9992e', '#3c5473', { bottomStyle: 'jeans', shoes: '#d9d4c8' }) },
  'pitch-to-lender': { them: { at: [0.8, -1.31], face: -6, seat: 'chair', hands: 'table' }, you: [0.05, 1.25], floor: ['fabric', '#5f6b74'], wall: '#bfc3b4', voices: ['Moira', 'Karen'],
    own: [['calendar', [1.9, -2.43], 0, 1.5], ['photos', [-1.9, -2.43], 0, 1.62], ['bag', [0.75, 1.45], 160], ['mug', [1.2, -0.55], 0, 0.74]],
    look: look('b', '1.75', 'sturdy', '#e8c3ad', 'waves', '#8f7350', 'sweater', '#5b3a4f', '#2a2a2c', { glasses: 'round', eyes: '#6f7a80' }) },
  'oral-exam': { them: { at: [0, -1.85], face: 0, seat: 'chair', hands: 'table' }, you: [-0.7, 0.7], floor: ['wood_varnished', '#c4a27c'], wall: '#cdbfa3', voices: ['Tessa', 'Moira'],
    own: [['coat', [0, -1.9]], ['bag', [0.5, 0.95], 190], ['papers', [-1.1, -1], 10, 0.74], ['calendar', [1.6, -2.43], 0, 1.5]],
    look: look('b', '1.60', 'slim', '#7d4d33', 'crop', '#cfcac0', 'coat', '#33475b', '#2a2a2c', { glasses: 'round' }) },
  'first-day': { them: { at: [0.5, -0.8], face: -8 }, you: [-0.35, 1.15], floor: ['glazed_tile', '#9fa79c'], wall: '#a9b9b2', voices: ['Karen', 'Samantha'],
    own: [['flowers', [0.75, -1.8], 0, 1.055], ['calendar', [-1.3, -2.93], 0, 1.5], ['papers', [-0.8, -1.8], 0, 1.055]],
    look: look('b', '1.70', 'sturdy', '#b98361', 'bob', '#2b1d14', 'puffer', '#7a3b2e', '#263650', { bottomStyle: 'jeans', shoes: '#d9d4c8' }) },
  'hard-criticism': { them: { at: [0, -1.38], face: 0, seat: 'armchair', hands: 'knees' }, you: [-0.7, 1.05], floor: ['fabric', '#6d4a3c'], wall: '#7f8576', voices: ['Daniel', 'Rishi'],
    own: [['papers', [-0.95, -1.5], 20], ['papers', [1.75, 0.2], -30], ['photos', [0.9, -2.18], 0, 1.62], ['mug', [-0.35, -0.3], 0, 0.74]],
    look: look('a', '1.85', 'slim', '#935f3e', 'none', '#77736d', 'coat', '#8a6a45', '#5a5a52', { beard: 'short', glasses: 'round', shoes: '#7a4a2a' }) },
  'first-evening-at-a-club': { them: { at: [-2.2, -1.35], face: 14 }, you: [-1.7, 0.75], floor: ['wood_varnished', '#c08a5c'], wall: '#c98f6a', voices: ['Moira', 'Tessa'],
    own: [['photos', [2.2, -2.93], 0, 1.66], ['coat', [1.2, -1], 90], ['flowers', [-2.2, -2.2], 0, 1.055], ['mug', [2.05, -0.9], 40, 0.74]],
    look: look('b', '1.65', 'heavy', '#e1b69a', 'long', '#7d4128', 'sweater', '#2f4f3d', '#8a7a5f', { shoes: '#7a4a2a' }),
    second: { name: 'Bram Tolvaj', at: [2.35, -1.9], face: 0, seat: 'bench', hands: 'table', you: [1.35, 0.55], voices: ['Fred', 'Daniel'], look: look('a', '1.90', 'slim', '#c89573', 'sweep', '#4a3120', 'hoodie', '#6f7f6c', '#3c5473', { beard: 'short', hat: 'beanie', hatColour: '#3a3f45' }) } },
  'client-wants-more': { them: { at: [2.7, -0.35], face: -38 }, you: [-0.5, 0.95], floor: ['wood_varnished', '#c9a47c'], wall: '#b7b3c2', voices: ['Rishi', 'Daniel'], away: true,
    own: [['calendar', [-1.25, -1.93], 0, 1.45], ['drawing', [1.25, -1.93], 0, 1.45], ['mug', [-0.6, -0.55], 20, 0.74], ['bag', [0.45, 0.45], 190]],
    look: look('a', '1.75', 'usual', '#e8c3ad', 'waves', '#b89c74', 'puffer', '#c9992e', '#8a7a5f', { shoes: '#7a4a2a' }) },
  'hostile-question': { them: { at: [0.62, -1.25], face: -4 }, you: [0, 3.15], floor: ['fabric', '#4d5a66'], wall: '#8c98a6', voices: ['Daniel', 'Rishi'], far: true,
    own: [['coat', [-1.2, -1.8], 0], ['bag', [1.6, -0.5], 20], ['photos', [-2.4, -3.93], 0, 1.7]],
    look: look('a', '1.80', 'usual', '#673f2a', 'crop', '#77736d', 'coat', '#45494e', '#2a2a2c', { glasses: 'square' }) },
  'no-thanks': { them: { at: [0.45, -0.8], face: -10 }, you: [-0.35, 1.1], floor: ['wood_varnished', '#a87a58'], wall: '#7a5f73', voices: ['Rishi', 'Fred'],
    own: [['photos', [1.35, -2.43], 0, 1.66], ['flowers', [-0.7, -1.8], 0, 1.055], ['radio', [0.7, -1.85], 0, 1.055]],
    look: look('a', '1.85', 'sturdy', '#d6a785', 'curls', '#7d4128', 'hoodie', '#7a3b2e', '#263650', { bottomStyle: 'jeans', beard: 'stubble', shoes: '#d9d4c8' }) },
};

/** Somebody who only sits or stands there, when the visitor has asked for it to be harder. */
export const SILENT = {
  'interview-new-field': { at: [1.75, -1.25], face: -24, look: look('a', '1.80', 'usual', '#a7704e', 'part', '#14100e', 'sweater', '#45494e', '#2a2a2c') },
  'family-expects-otherwise': { at: [1.5, -1], face: -34, look: look('b', '1.60', 'sturdy', '#d6a785', 'waves', '#77736d', 'sweater', '#6f7f6c', '#5a5a52') },
  'pitch-to-lender': { at: [1.7, -1.5], face: -31, look: look('a', '1.75', 'slim', '#7d4d33', 'buzz', '#14100e', 'sweater', '#e0dbcf', '#263650') },
  'oral-exam': { at: [1.2, -1.85], face: -4, seat: 'chair', hands: 'table', down: true, look: look('a', '1.80', 'heavy', '#e1b69a', 'crop', '#b89c74', 'coat', '#45494e', '#2a2a2c', { glasses: 'square' }) },
  'hard-criticism': { at: [0.85, -1.6], face: -30, look: look('b', '1.75', 'slim', '#c89573', 'bob', '#2b1d14', 'sweater', '#7a3b2e', '#263650') },
  'no-thanks': { at: [1.4, -0.5], face: -45, look: look('b', '1.70', 'usual', '#935f3e', 'curls', '#14100e', 'sweater', '#c9992e', '#263650') },
};

export const SEATS = { chair: 0.46, armchair: 0.41, bench: 0.45 }; // metres above the floor
