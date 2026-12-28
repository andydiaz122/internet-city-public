// Awnings and lamps: what is fixed to a shopfront last of all.
import { linear, scaleTint } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { awning } from './awning.js';
import { gooseneck } from './fixtures.js';
import { splitName } from './lettering.js';

/** Does this front look toward the afternoon sun? */
function sunny(b) {
  const e = b.origin ? b.origin.elements : null;
  return !e || e[8] * -0.4222 + e[10] * 0.7337 > 0.1;
}

/** The line under the fascia that the awnings hang from, how far they reach and how far they fall. */
export function hang(L) {
  const y = L.bands.fascia[0] - 0.07;
  return { y, z: 0.09, out: 1.12, drop: Math.min(0.74, y - 2.68) };
}

/** Awnings hang under the fascia, never over the page window: a website is no use with its top in the shade. */
export function awnings(s) {
  const { b, ctx, L, look, r, spec } = s;
  if (!look.awning) return;
  const [stripe, words] = look.awning, groups = [];
  for (const bay of L.bays) {
    const usable = bay.kind === 'window' || (bay.kind === 'door' && !s.side), last = groups.at(-1);
    if (!usable) {
      groups.push(null);
      continue;
    }
    if (last && !L.wide) last.x1 = bay.x + bay.w / 2;
    else groups.push({ x0: bay.x - bay.w / 2, x1: bay.x + bay.w / 2 });
  }
  const glow = sunny(b) ? 0.5 : 0.2, [red, green, blue] = linear(look.awningColour), pale = 0.21 * red + 0.72 * green + 0.07 * blue > 0.35;
  const closed = !spec.enter && random(spec.seed + '-awning').chance(0.35); // a closed end would hide a corner of the website from the side
  groups.filter(Boolean).forEach(({ x0, x1 }, i) => {
    const x = (x0 + x1) / 2, wide = x1 - x0;
    awning(b, ctx, {
      x,
      w: wide + 0.2,
      ...hang(L),
      colour: look.awningColour,
      stripe,
      glow,
      scallop: Boolean(stripe) || r.chance(0.5),
      closed,
      piers: L.piers.map((p) => p.x - x), // a middle arm has to be bolted to something solid, not to a door
      text: wide > 2.2 ? words || (spec.enter ? '' : splitName(spec.sign).trade) : '',
      face: look.lettering.how === 'paint' ? look.lettering.face : 'gill',
      ink: pale ? '#3b352a' : stripe || '#f6efdd',
      seed: spec.seed + i,
    });
  });
}

/** Swan-neck lamps, fixed above the cornice where there is one: any lower and their shades hide the name from the street. */
export function lamps({ b, L, look, paint }) {
  if (!look.lamps) return;
  const arch = L.design === 'arch', y = arch ? L.bands.cornice[0] - 0.2 : L.bands.cornice[1] + 0.05, n = Math.max(2, Math.round(L.length / 2.1));
  for (let i = 0; i < n; i++)
    gooseneck(b, { x: -L.length / 2 + (L.length * (i + 0.5)) / n, y, z: arch ? 0.03 : 0.02, out: arch ? 0.46 : 0.66, paint: scaleTint(paint, 0.5) });
}
