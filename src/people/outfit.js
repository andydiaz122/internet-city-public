// Shared wardrobe choices and bounds for looks received over the network.
const TALL = { least: 1.5, most: 2.05, step: 0.05 };
export const HEIGHTS = [{ id: 'usual', name: 'As drawn' }, ...Array.from({ length: Math.round((TALL.most - TALL.least) / TALL.step) + 1 }, (_, i) => { const id = (TALL.least + i * TALL.step).toFixed(2); return { id, name: `${id} m` }; })];
export const BUILDS = [{ id: 'slim', name: 'Slim' }, { id: 'usual', name: 'Usual' }, { id: 'sturdy', name: 'Sturdy' }, { id: 'heavy', name: 'Heavy' }];
export const SIZE = { a: 1, b: 0.94 };

export const CHOICES = {
  body: [{ id: 'a', name: 'Body A' }, { id: 'b', name: 'Body B' }],
  height: HEIGHTS,
  build: BUILDS,
  skin: ['#e8c3ad', '#e1b69a', '#d6a785', '#c89573', '#b98361', '#a7704e', '#935f3e', '#7d4d33', '#673f2a', '#573624', '#462c1f', '#38231a'],
  hair: [{ id: 'crop', name: 'Short' }, { id: 'part', name: 'Side parting' }, { id: 'sweep', name: 'Swept back' }, { id: 'curls', name: 'Curls' }, { id: 'bob', name: 'Bob' }, { id: 'waves', name: 'Waves' }, { id: 'long', name: 'Long' }, { id: 'buzz', name: 'Buzz cut' }, { id: 'none', name: 'Bald' }],
  hairColour: ['#14100e', '#2b1d14', '#4a3120', '#6d4a2c', '#8f7350', '#b89c74', '#7d4128', '#77736d', '#cfcac0'],
  beard: [{ id: 'none', name: 'None' }, { id: 'stubble', name: 'Stubble' }, { id: 'short', name: 'Short beard' }],
  eyes: ['#4a3421', '#6b4a24', '#5b6b3a', '#4f6f86', '#6f7a80'],
  glasses: [{ id: 'none', name: 'None' }, { id: 'round', name: 'Round' }, { id: 'square', name: 'Square' }],
  hat: [{ id: 'none', name: 'None' }, { id: 'beanie', name: 'Beanie' }, { id: 'cap', name: 'Cap' }],
  hatColour: ['#3a3f45', '#7a3b2e', '#c9992e', '#2f4f3d', '#33475b', '#cfc6b4', '#1b1c1f'],
  topStyle: [{ id: 'hoodie', name: 'Hoodie' }, { id: 'sweater', name: 'Jumper' }, { id: 'coat', name: 'Overcoat' }, { id: 'puffer', name: 'Quilted jacket' }],
  top: ['#45494e', '#6f7f6c', '#33475b', '#8b8d8f', '#1f2226', '#7a3b2e', '#c9992e', '#e0dbcf', '#2f4f3d', '#8fa9bf', '#5b3a4f', '#8a6a45'],
  bottomStyle: [{ id: 'jeans', name: 'Jeans' }, { id: 'chinos', name: 'Chinos' }],
  bottom: ['#263650', '#3c5473', '#6d86a3', '#2a2a2c', '#8a7a5f', '#5a5a52'],
  shoes: ['#d9d4c8', '#1d1b1a', '#7a4a2a', '#8f2f28', '#4d5d6e'],
};
export const DEFAULT_LOOK = { body: 'a', height: 'usual', build: 'usual', skin: '#b98361', hair: 'crop', hairColour: '#2b1d14', beard: 'none', eyes: '#4a3421', glasses: 'none', hat: 'none', hatColour: '#3a3f45', topStyle: 'hoodie', top: '#45494e', bottomStyle: 'jeans', bottom: '#263650', shoes: '#d9d4c8' };

/** A look from anywhere (an old visit, another visitor) -> one with every field, and nothing unknown in it. */
export function whole(look = {}) {
  const out = { ...DEFAULT_LOOK };
  for (const [k, v] of Object.entries(look || {})) {
    if (!Object.hasOwn(out, k)) continue;
    const list = CHOICES[k];
    if (/^#[0-9a-f]{6}$/i.test(DEFAULT_LOOK[k]) ? /^#[0-9a-f]{6}$/i.test(v) : list.some((o) => o.id === v)) out[k] = v;
  }
  return out;
}
