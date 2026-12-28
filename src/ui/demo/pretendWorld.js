// A pretend city behind the interface: the real plan and the real directory of sites, everything else invented.
import { LOTS, ARMS, SQUARE, STREET } from '../../world/plan.js';
import { placesOf } from '../../world/placement.js';
import { SITES } from '../../web/sites.js';
import { NAMED } from '../../world/quarters/plan.js';

export const city = { lots: LOTS, arms: ARMS, quarters: NAMED, square: SQUARE, street: STREET, trees: placesOf('tree').filter((t) => !t.wild).map((t) => ({ x: t.matrix.elements[12], z: t.matrix.elements[14] })) };
export const sites = SITES;
// The same groups as in src/people/outfit.js, and one empty one, which has to stay away.
export const choices = {
  body: [{ id: 'a', name: 'Body A' }, { id: 'b', name: 'Body B' }],
  skin: ['#f6d7c3', '#eec3a5', '#e3b08c', '#d69f77', '#c68e6b', '#b47a55', '#9f6843', '#875536', '#6f432b', '#593423', '#44271b', '#311b13'],
  hair: [{ id: 'crop', name: 'Short' }, { id: 'sweep', name: 'Swept back' }, { id: 'curls', name: 'Curls' }, { id: 'bob', name: 'Bob' }, { id: 'long', name: 'Long' }, { id: 'buzz', name: 'Buzz cut' }, { id: 'none', name: 'Bald' }],
  hairColour: ['#14100e', '#2b1d14', '#4a3120', '#6d4a2c', '#96703f', '#c9a368', '#8c3f20', '#77736d', '#cfcac0'],
  beard: [{ id: 'none', name: 'None' }, { id: 'stubble', name: 'Stubble' }, { id: 'short', name: 'Short beard' }],
  eyes: ['#4a3421', '#6b4a24', '#5b6b3a', '#4f6f86', '#6f7a80'],
  glasses: [{ id: 'none', name: 'None' }, { id: 'round', name: 'Round' }, { id: 'square', name: 'Square' }],
  hat: [{ id: 'none', name: 'None' }, { id: 'beanie', name: 'Beanie' }, { id: 'cap', name: 'Cap' }],
  hatColour: ['#3a3f45', '#7a3b2e', '#c9992e', '#2f4f3d', '#33475b', '#cfc6b4', '#1b1c1f'],
  topStyle: [{ id: 'hoodie', name: 'Hoodie' }, { id: 'sweater', name: 'Jumper' }, { id: 'coat', name: 'Overcoat' }, { id: 'puffer', name: 'Quilted jacket' }],
  top: ['#6f7f6c', '#33475b', '#8b8d8f', '#1f2226', '#7a3b2e', '#c9992e', '#e0dbcf', '#2f4f3d', '#8fa9bf', '#5b3a4f', '#8a6a45'],
  bottomStyle: [{ id: 'jeans', name: 'Jeans' }, { id: 'chinos', name: 'Chinos' }],
  bottom: ['#2f4466', '#1d2632', '#6d86a3', '#2a2a2c', '#8a7a5f', '#5a5a52'],
  shoes: ['#d9d4c8', '#1d1b1a', '#7a4a2a', '#8f2f28', '#4d5d6e'],
  scarf: [],
};
export const look = { body: 'a', skin: '#c68e6b', hair: 'crop', hairColour: '#2b1d14', beard: 'none', eyes: '#4a3421', glasses: 'none', hat: 'none', hatColour: '#3a3f45', topStyle: 'hoodie', top: '#6f7f6c', bottomStyle: 'jeans', bottom: '#2f4466', shoes: '#d9d4c8' };

export const people = [
  { id: 'p1', name: 'Orla', x: 6.5, z: 4 }, { id: 'p2', name: 'Teo Brandt', x: -6.4, z: -58 }, { id: 'p3', name: '', x: 66, z: 7 }, { id: 'p4', name: 'Maud Ito', x: -58, z: -6.6 },
];
export const town = {
  visited: ['corner-n-e', 'corner-w-n', 'com-right-03', 'org-right-06', 'timeline-left-01', 'com-right-06'],
  built: [
    { lot: 'com-right-06', url: 'https://slow-tomatoes.example/', title: 'Slow Tomatoes' }, { lot: 'org-left-07', url: 'https://museum-of-doorknobs.example/', title: 'Museum of Doorknobs' },
    { lot: 'localhost-right-03', url: 'https://bsky.app/profile/orla-finch.example', title: 'Orla Finch' }, { lot: 'localhost-left-04', url: 'https://social.example/@teo', title: 'Teo Brandt' },
  ],
  line: null,
};

/** What src/app/likeness.js would tell about a face from two photos of nobody, and what src/app/mirror.js would say about where they hang. */
const nobody = (nose) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="520"><rect width="400" height="520" fill="#9db0a5"/><ellipse cx="200" cy="260" rx="120" ry="165" fill="#d69f77"/><circle cx="155" cy="230" r="11"/><circle cx="245" cy="230" r="11"/><path d="M${nose} 240V300H200M165 340H235" fill="none" stroke="#000" stroke-width="5"/></svg>`)}`;
export const PRINT = { x: 24, y: 90, width: 275, height: 352, tall: 110, eyes: 248 };
const slider = (id, words) => ({ id, words, from: -3, to: 3, step: 0.1, value: 0, own: 0 });
const GROUPS = [{ name: 'Nose', sliders: [{ ...slider('nose-long', 'Length'), value: 1.5, own: 1.5 }, slider('nose-wide', 'Width'), slider('nose-tip', 'Tip up or down')] }, { name: 'Colours', sliders: [slider('skin:0', 'Skin, dark or light')] }];
export const face = {
  ui: null, now: { busy: '', worn: false, lines: [], photos: [], groups: null, changed: false },
  tell(next) { face.now = { ...face.now, ...next }; face.ui.face(face.now); },
  act(what, value) {
    const { groups } = face.now, slid = (to) => groups?.map((g) => ({ ...g, sliders: g.sliders.map((s) => ({ ...s, value: to(s) })) }));
    if (what === 'head') face.ui.beside(value?.photo ? PRINT : null);
    if (what === 'read') face.tell({ busy: '', worn: true, changed: false, lines: ['Photo 2: One eye is closed. A photo with both open works better.'], photos: [{ src: nobody(180), width: 400, yaw: 4, eyes: [200, 230], mouth: [200, 340] }, { src: nobody(150), width: 400, yaw: -32, eyes: [200, 230], mouth: [200, 340] }] });
    if (what === 'correct') face.tell({ groups: value ? GROUPS : null });
    if (what === 'slide') face.tell({ changed: true, groups: slid((s) => (s.id === value.id ? value.value : s.value)) });
    if (what === 'undo') face.tell({ changed: false, groups: slid((s) => s.own) });
    if (what === 'off') face.tell({ worn: false, lines: [], photos: [], groups: null, changed: false });
  },
};

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Writes down everything the interface asks for. A name that is not in the contract is an error, not a shrug. */
export function createActions(calls, answers = {}) {
  const usual = {
    async go(intent) {
      const url = intent?.url || '';
      if (url.includes('slow.example')) { await wait(1600); return { ok: true }; }
      if (url.includes('refuses.example')) return { ok: false, message: 'refuses.example does not answer. Perhaps the address has a mistake in it.' };
      if (url.includes('throws.example')) throw new Error('a mistake in the world');
      return { ok: true };
    },
  };
  for (const name of ['use', 'leave', 'back', 'reload', 'fill', 'year', 'outside', 'say', 'writes', 'wave', 'look', 'name', 'face', 'wardrobe', 'setting', 'forget', 'act']) usual[name] = () => undefined;
  return new Proxy({ ...usual, ...answers }, {
    get(target, name) {
      if (typeof name === 'symbol') return undefined;
      if (!(name in target)) { console.error(`The interface asked for "${name}", which is not in docs/INTERFACE.md.`); return undefined; }
      return (...args) => { calls.push([name, ...args]); return target[name](...args); };
    },
  });
}
