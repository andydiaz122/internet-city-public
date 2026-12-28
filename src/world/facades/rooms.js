// Who lives behind the windows: rooms that reach over several windows, their lamps, and what hangs in front of them.
import { linear } from '../../geometry/colour.js';
import { random } from '../../geometry/random.js';
import { COVER, ROOM } from '../../materials/recipes/windows.js';

const SHADES = ['#efe9da', '#e6dcc4', '#f3f1ea', '#d9cfb8', '#c9b98f', '#8f9a86'].map(linear);
const SLATS = ['#f1efe9', '#e9e5da', '#cfcac0', '#77604a'].map(linear);
const OFFICE_SLATS = SLATS.slice(0, 3);
const DRAPES = ['#e9e2d2', '#7d2f2a', '#3f5140', '#b98b3e', '#5a6f80', '#d8c9b4', '#efece4', '#8a5a4a'].map(linear);
const NETS = ['#f6f4ee', '#f1ecdf'].map(linear);
const PAPER = ['#cbbd9c', '#d6cdb6'].map(linear);

/** How many windows of 100 have each kind of covering, by the life that goes on inside. */
const HABITS = {
  home: { shade: 26, slats: 9, drapes: 27, net: 15, half: 4, none: 19 },
  flats: { shade: 32, slats: 20, drapes: 17, net: 9, half: 4, none: 18 },
  loft: { shade: 39, slats: 11, drapes: 20, net: 8, half: 0, none: 22 },
  hall: { shade: 16, slats: 8, drapes: 6, net: 4, half: 0, none: 66 }, // reading rooms: nobody lives there
  office: { shade: 24, slats: 34, drapes: 0, net: 0, half: 0, none: 42 },
  empty: { shade: 10, slats: 4, drapes: 0, net: 0, half: 0, none: 46, paper: 40 },
};
/** Share of windows with something of their own hanging in them: several firms rent one floor of a loft, a room and a half each. */
const ON_THEIR_OWN = { loft: 0.6 };
const COLOURS = { shade: SHADES, slats: SLATS, drapes: DRAPES, net: NETS, half: DRAPES, paper: PAPER };

/** Whoever sits on the first floor of a loft can be looked at from the sidewalk: most of them have hung up something. */
const LOWEST = { ...HABITS.loft, none: 6 };

function choose(r, habits) {
  let left = r() * Object.values(habits).reduce((a, b) => a + b, 0);
  for (const [kind, share] of Object.entries(habits)) { left -= share; if (left < 0) return kind; }
  return 'none';
}

const AMOUNT = {
  none: () => 0,
  shade: (r) => (r.chance(0.12) ? 0.97 : r.range(0.16, 0.62)),
  slats: (r) => (r.chance(0.35) ? 0.97 : r.range(0.2, 0.75)),
  drapes: (r) => (r.chance(0.1) ? 0.96 : r.range(0.22, 0.5)),
  net: (r) => r.range(0.7, 0.9),
  half: (r) => r.range(0.44, 0.54),
  paper: () => 0.5,
};

/** Adds `glass` (tint, grime, extra for the panes) to every opening. Openings need x, y, w, h and `floor` (height of that storey's floor).
 *  life: key of HABITS; lit: share of rooms with a lamp on; span: most windows one room may have. */
export function furnish(openings, r, { life = 'flats', lit = 0.2, span = 2, dirt = 0.25, tint = null } = {}) {
  const storeys = new Map();
  for (const o of openings) { const key = o.floor.toFixed(2); if (!storeys.has(key)) storeys.set(key, []); storeys.get(key).push(o); }
  const kind = { home: ROOM.home, flats: ROOM.home, loft: ROOM.loft, hall: ROOM.loft, office: ROOM.office, empty: ROOM.empty }[life];
  const lowest = Math.min(...openings.map((o) => o.floor));
  for (const storey of storeys.values()) {
    const row = [...storey].sort((a, b) => a.x - b.x);
    while (row.length) {
      const mine = row.splice(0, Math.min(row.length, r.int(1, span)));
      const left = mine[0].x - mine[0].w / 2 - r.range(0.3, 0.9), right = mine.at(-1).x + mine.at(-1).w / 2 + r.range(0.3, 0.9);
      const seed = r.int(0, 65000), usually = choose(r, HABITS[life]), theirs = r.pick(life === 'office' && usually === 'slats' ? OFFICE_SLATS : COLOURS[usually] || SHADES);
      const depth = life === 'loft' || life === 'hall' ? r.range(6, 9) : r.range(3.4, 5.4), lamp = r.chance(lit) ? r.range(0.45, 0.95) : 0;
      const usual = AMOUNT[usually](r);
      for (const [i, o] of mine.entries()) {
        const own = random(`${seed}-${i}`), alone = own.chance(ON_THEIR_OWN[life] || 0), hangs = alone ? choose(own, life === 'loft' && o.floor === lowest ? LOWEST : HABITS[life]) : usually, colour = alone ? own.pick(COLOURS[hangs] || SHADES) : theirs;
        // Neighbouring windows of one room match, but nobody pulls two blinds to the same height.
        const amount = hangs === 'none' ? 0 : alone || r.chance(0.35) ? AMOUNT[hangs](r) : Math.min(0.97, Math.max(0.05, usual + r.range(-0.05, 0.05)));
        const bare = hangs === 'none' || (hangs !== 'paper' && r.chance(0.1));
        o.glass = {
          tint: bare ? tint || [1, 1, 1] : colour,
          grime: Math.max(0, dirt + r.range(-0.15, 0.25)),
          extra: {
            room: [o.x - (left + right) / 2, Math.max(0.2, o.y - o.floor), right - left, depth],
            look: [seed, (bare ? COVER.none : COVER[hangs]) + (bare ? 0 : amount), kind + lamp, Math.round(o.w * 100) * 1000 + Math.round(o.h * 100)],
          },
        };
      }
    }
  }
  return openings;
}

/** The same window seen through the slot of an open sash: no glass, just the dark room. */
export const openAir = (glass) => ({ tint: [1, 1, 1], grime: 0, extra: { room: glass.extra.room, look: [glass.extra.look[0], COVER.open, glass.extra.look[2], glass.extra.look[3]] } });
