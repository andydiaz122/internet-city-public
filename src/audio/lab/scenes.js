// The scenes render.mjs records: a minute of every place, every sound on its own, steps on every ground, and everything at once.
import { NAMES, render, walk } from './page.js';
import { SURFACES } from '../synth/steps.js';

const WEST = Math.PI / 2, EAST = -WEST, SOUTH = Math.PI;
const PLACES = {
  square: () => ({ position: { x: 2, y: 0.15, z: 12 }, heading: 0, place: 'X Square', speed: 0 }),
  timeline: () => ({ position: { x: 3, y: 0.15, z: -62 }, heading: 0, place: 'The Timeline', speed: 0 }),
  com: () => ({ position: { x: 60, y: 0.15, z: 6 }, heading: EAST, place: '.com Street', speed: 0 }),
  org: () => ({ position: { x: -62, y: 0.15, z: -6 }, heading: WEST, place: '.org Street', speed: 0 }),
  localhost: () => ({ position: { x: 6, y: 0.15, z: 70 }, heading: SOUTH, place: 'Localhost Lane', speed: 0 }),
};
const at = PLACES.square;

export const SCENES = {};
for (const [name, where] of Object.entries(PLACES)) SCENES[`place-${name}`] = () => render({ seconds: 60, seed: 'one minute', at: where }); // the same weather everywhere, so that places can be compared
for (const name of NAMES) SCENES[`play-${name}`] = () => render({ seconds: name === 'arrive' ? 13 : name === 'bell' ? 10 : 6, seed: `play ${name}`, alone: name !== 'arrive', at: PLACES.com, script: [[0.5, (s) => s.play(name)]] });
for (const surface of SURFACES) {
  SCENES[`walk-${surface}`] = () => render({ seconds: 7, seed: surface, alone: true, at: PLACES.com, script: walk(0.5, 6, 2.5, surface) });
  SCENES[`run-${surface}`] = () => render({ seconds: 7, seed: surface, alone: true, at: PLACES.com, script: walk(0.5, 6, 6.2, surface) });
}
for (const seed of ['b', 'c', 'd']) SCENES[`weather-${seed}`] = () => render({ seconds: 60, seed, at: PLACES.com }); // the same street on other days
SCENES['street-walk'] = () => render({ seconds: 20, seed: 'walk', at: (t) => ({ ...PLACES.com(), position: { x: 50 + t * 2.5, y: 0.15, z: 7 }, speed: 2.5 }), script: walk(5, 19) });
SCENES['page-open'] = () => render({ seconds: 24, seed: 'page', at: (t) => ({ ...at(), inside: t > 8 && t < 16 }), script: [[8, (s) => s.play('door')], [16, (s) => s.play('outside')]] });
// As loud as it can get: a gust, twelve strokes, every sound within two seconds, and somebody running through it.
SCENES.everything = () => render({ seconds: 30, seed: 'everything', at: (t) => ({ ...at(), place: 'timeline', position: { x: 3, y: 0.15, z: -40 - 6 * t }, speed: 6.2 }),
  script: [...walk(3, 29, 6.2), ...NAMES.filter((n) => n !== 'arrive').flatMap((n, i) => [6, 14, 22].map((t) => [t + i * 0.13, (s) => s.play(n)])), [5, (s) => s.engine.life.toll(5, 12)]] });
