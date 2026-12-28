// The keys on one slip, and the few words a first visitor gets.
import { action, el } from './dom.js';
import { createSlip } from './slip.js';

const KEYS = [
  [['W', 'A', 'S', 'D'], 'Walk. The arrows do too, and so does a click on the ground.'],
  [['Shift'], 'Hold it to run.'],
  [['B'], 'Your bicycle: on and off.'],
  [['E'], 'Step inside, read, say hello.'],
  [['Esc'], 'Step outside, or put a slip away.'],
  [['/'], 'Go to an address.'],
  [['M'], 'Map'],
  [['T'], 'Talk'],
  [['G'], 'Wave'],
  [['C'], 'Wardrobe'],
  [['H'], 'This slip'],
];
/** In a place that has no map and no streets some keys do something else, and some do nothing. */
const SMALL = { B: null, M: null, W: 'Walk. So do the arrows up and down; left and right they turn your head.', E: 'Step inside, sit down, get up.', T: 'Say something.', Esc: 'Get up, or put a slip away.', '/': 'Go to an address in the city.' };
const HANDS = [
  ['Tap the ground', 'Walk there.'],
  ['Tap a door', 'Step inside.'],
  ['Drag', 'Look around.'],
  ['Pinch', 'Come closer, step back.'],
  ['Tap the address', 'Go somewhere else.'],
];

export function createHelp({ close, open, touch, mapped = true }) {
  const slip = createSlip({ id: 'help', title: 'Help', close });
  const rows = touch ? HANDS.map(([hand, what]) => el('tr', {}, el('th', { scope: 'row' }, hand), el('td', {}, what)))
    : KEYS.map(([keys, what]) => [keys, mapped || SMALL[keys[0]] === undefined ? what : SMALL[keys[0]]]).filter(([, what]) => what).map(([keys, what]) => el('tr', {}, el('th', { scope: 'row' }, el('kbd', {}, keys.join(' '))), el('td', {}, what)));
  slip.body.append(
    el('table', {}, el('tbody', {}, rows)),
    el('hr'),
    ...(mapped ? [el('p', {}, 'A ', el('span', { class: 'link still' }, 'blue line'), ` leads from the square to every door. ${touch ? 'Tap' : 'Click'} it and you are there; once you have been, it is `, el('span', { class: 'link visited still' }, 'purple'), '. An address nobody has built yet gets its building, and its line, when you go there.')] : []),
    el('p', {}, action('Settings', () => open('settings'))));
  return slip;
}

/** The most important keys, once, each of them until it has been used. */
export function createFirstWords({ touch }) {
  const HINTS = touch
    ? [['walk', 'Tap the ground to walk'], ['use', 'Tap a door to step inside']]
    : [['walk', [...'WASD'].flatMap((k, i) => [i ? ' ' : null, el('kbd', {}, k)]), ' walk'], ['use', el('kbd', {}, 'E'), ' step inside'], ['address', el('kbd', {}, '/'), ' go anywhere'], ['map', el('kbd', {}, 'M'), ' map'], ['help', el('kbd', {}, 'H'), ' help']];
  const root = el('p', { class: 'first', hidden: true }, HINTS.map(([id, ...parts]) => el('span', { 'data-hint': id }, parts)));
  let left = new Set(HINTS.map(([id]) => id)), shown = false;
  return {
    root,
    show(on) {
      if (!on || shown) return;
      shown = true;
      root.hidden = false;
    },
    used(id) {
      if (!shown || !left.has(id)) return;
      left = new Set([...left].filter((x) => x !== id));
      root.querySelector(`[data-hint="${id}"]`)?.remove();
      // Whoever walks, uses doors and types addresses needs no more words.
      if (!left.size || !['walk', 'use', 'address'].some((x) => left.has(x))) root.hidden = true;
    },
    /** They have been there long enough to be read. */
    rest() { root.hidden = true; },
  };
}
