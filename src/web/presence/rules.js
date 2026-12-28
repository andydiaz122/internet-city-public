// What people in the city may send each other, and in what form. The server applies this to everything it receives.
// The page applies it first, so that what you see of your own words and name is what the others get.
// This file runs in the browser and in the server, so it imports nothing but the plan of the quarters, which imports nothing.
import { quarterAt } from '../../world/quarters/plan.js';

export const LIMITS = {
  people: 40,
  name: 24, talk: 200, // characters
  message: 4096, // characters of one whole message
  speed: 12, // metres a second; running is 6.2
  look: { parts: 16, value: 32 },
  moves: { rate: 20, burst: 10 }, // rate: a second, burst: at once after a quiet moment
  talks: { rate: 2, burst: 4 },
  waves: { rate: 1, burst: 2 },
  changes: { rate: 4, burst: 8 }, // names and clothes
  nonsense: { rate: 0.1, burst: 20 }, // messages that mean nothing, before the server hangs up
  all: { rate: 200, burst: 400 },
};

/** The streets, the square and the houses along them, in metres. The same numbers as world/plan.js, which needs a 3D library
 *  the server does not have; tests/presence.test.mjs fails when the two stop agreeing. */
export const CITY = { north: 152, east: 136, south: 120, west: 136, beside: 24, low: -2, high: 30 };

const BLANK = /(?:[^\S\ufeff]|[\u0085\u2800])+/gu; // white space, but the byte order mark is nothing at all
const JOINERS = '\u200c\u200d'; // hold emoji and Persian or Indian letters together, so they may stay between two letters
const UNWANTED = new RegExp(`(?![${JOINERS}])[\\p{Cc}\\p{Cf}\\p{Cs}\\p{Co}\\p{Noncharacter_Code_Point}\\u034f\\u115f\\u1160\\u17b4\\u17b5\\u3164\\uffa0]`, 'gu');
const LOOSE_JOINERS = new RegExp(`(?<=^|\\s|[${JOINERS}])[${JOINERS}]+|[${JOINERS}]+(?=\\s|$)`, 'gu');
const TOWERS = /(\p{M}{4})\p{M}+/gu; // letters with dozens of accents climb over their neighbours
const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** One line of plain text, at most `most` characters, never cut through the middle of one. Anything that is not text gives ''. */
export function cleanText(input, most) {
  if (typeof input !== 'string') return '';
  const text = input.slice(0, most * 8).replace(BLANK, ' ').replace(UNWANTED, '').normalize('NFC')
    .replace(TOWERS, '$1').replace(LOOSE_JOINERS, '').replace(/ {2,}/g, ' ').replace(/^[\s\p{M}]+/u, '').trimEnd();
  if (text.length <= most) return text;
  let end = 0;
  for (const { segment, index } of letters.segment(text)) {
    if (index + segment.length > most) break;
    end = index + segment.length;
  }
  return text.slice(0, end).trim();
}

/** A look is a small flat object of short words. Returns a clean copy, or null when it is anything else. */
export function cleanLook(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const parts = Object.entries(input).filter(([, value]) => value !== undefined);
  if (parts.length > LIMITS.look.parts) return null;
  const look = {};
  for (const [part, value] of parts) {
    if (!/^[a-z][a-z0-9_-]{0,23}$/i.test(part) || part in Object.prototype) return null;
    if (typeof value !== 'string' || value.length > LIMITS.look.value || !/^[#\w .-]*$/.test(value)) return null;
    look[part] = value;
  }
  return look;
}

export const insideCity = (x, z) => (Math.abs(x) <= CITY.beside && z >= -CITY.north && z <= CITY.south)
  || (Math.abs(z) <= CITY.beside && x >= -CITY.west && x <= CITY.east) || Boolean(quarterAt(x, z));

const TURN = 2 * Math.PI;
/** From one heading to another, the short way round. */
export function turnBetween(from, to) {
  const d = (to - from) % TURN;
  return d > Math.PI ? d - TURN : d < -Math.PI ? d + TURN : d;
}
const fine = (v) => Math.round(v * 1000) / 1000 || 0;

/** Where somebody stands and how they move: [x, y, z, heading, speed along x, speed along z]. Null when it cannot be true. */
export function cleanPlace(input) {
  if (!Array.isArray(input) || input.length !== 6 || !input.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const [x, y, z, heading, vx, vz] = input;
  if (!insideCity(x, z) || y < CITY.low || y > CITY.high || Math.hypot(vx, vz) > LIMITS.speed) return null;
  return [fine(x), fine(y), fine(z), fine(turnBetween(0, heading)), fine(vx), fine(vz)];
}

/** Says yes `rate` times a second, and `burst` times in a row after a quiet moment. */
export function createAllowance({ rate, burst }, now) {
  let left = burst, at = now();
  return () => {
    const t = now();
    left = Math.min(burst, left + (Math.max(0, t - at) / 1000) * rate);
    at = t;
    if (left < 1) return false;
    left -= 1;
    return true;
  };
}
