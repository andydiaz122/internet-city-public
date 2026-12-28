// Clock time in the zone of a club. Summer time is asked of the computer (Intl) and never worked out by hand.
const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, QUARTER = 15 * MINUTE;
export const WEEKDAYS = Object.freeze(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Asking Intl is slow and the same question always has the same answer, so answers are kept. No caller can tell the difference.
const formats = new Map(), offsets = new Map(), moments = new Map();
function kept(map, key, make) {
  if (!map.has(key)) { if (map.size >= 5000) map.clear(); map.set(key, make()); }
  return map.get(key);
}

export const isTime = (at) => typeof at === 'number' && Number.isFinite(at) && Math.abs(at) < 8.64e15 - 400 * DAY;
/** @returns {number} the same time, or an error when it is none (milliseconds since 1970, as Date.now() gives them) */
export function timeOf(at) { if (!isTime(at)) throw new TypeError('The time must be a number of milliseconds since 1970.'); return at; }

function format(zone) {
  // Without this check a missing zone would silently become the zone of this computer.
  if (typeof zone !== 'string' || !/^[A-Za-z]/.test(zone)) throw new TypeError('A club needs a time zone, written like Europe/Berlin.');
  return kept(formats, zone, () => {
    try { return new Intl.DateTimeFormat('en-US', { timeZone: zone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { throw new RangeError(`"${zone}" is no time zone. Write it like Europe/Berlin.`); }
  });
}
/** Throws when there is no such zone. */
export const checkZone = (zone) => { format(zone); return zone; };

/** How far the clocks of a zone are ahead of universal time. Clocks are changed at full quarters of an hour only. */
function offset(zone, at) {
  const quarter = Math.floor(at / QUARTER) * QUARTER;
  return kept(offsets, `${zone} ${quarter}`, () => {
    const p = Object.fromEntries(format(zone).formatToParts(quarter).map(({ type, value }) => [type, Number(value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - quarter;
  });
}
const toWall = (zone, at) => at + offset(zone, at);
/** The moment at which the clocks show this. Shown twice, in autumn: the first time. Never shown, in spring: the same stretch after the jump. */
function fromWall(zone, wall) {
  return kept(moments, `${zone} ${wall}`, () => {
    const before = offset(zone, wall - DAY), after = offset(zone, wall + DAY);
    const fits = [before, after].map((o) => wall - o).filter((t) => toWall(zone, t) === wall);
    return fits.length ? Math.min(...fits) : wall - before;
  });
}

/** '18:00' as minutes after midnight, or null. */
export function minutesOf(clock) {
  const m = typeof clock === 'string' && clock.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
/** A number for the calendar day in this zone, one higher every midnight. */
export const dayOf = (zone, at) => Math.floor(toWall(zone, timeOf(at)) / DAY);
/** The same time on the clock, so many days later. That can be an hour more or less than so many times 24 hours. */
export const daysLater = (zone, at, days) => fromWall(zone, toWall(zone, timeOf(at)) + days * DAY);

/** The next of the club's times after this moment, never the moment itself. @param {string[]} beats like ['8:00', '18:00'], rising */
export function nextBeat(zone, beats, at) {
  const today = dayOf(zone, at);
  for (let day = today; day < today + 3; day++) for (const beat of beats) { const t = fromWall(zone, day * DAY + minutesOf(beat) * MINUTE); if (t > at) return t; }
  throw new RangeError('A club needs at least one time of the day at which turns appear.');
}
/** This moment, when it is one of the club's times, else the next one. */
export const beatFrom = (zone, beats, at) => nextBeat(zone, beats, at - 1);

/** The first live hour that is not over yet, as the moment at which it begins. @param {{day:string, from:string}} live */
function liveFrom(zone, live, at) {
  for (let day = dayOf(zone, at) - 1; ; day++) if (WEEKDAYS[(((day + 4) % 7) + 7) % 7] === live.day) { const t = fromWall(zone, day * DAY + minutesOf(live.from) * MINUTE); if (t + HOUR > at) return t; }
}
/** When a turn written now can be seen: at once in the live hour, else at the next of the club's times or when the live hour begins. */
export function appearsAt(zone, { beats, live }, at) {
  const beat = nextBeat(zone, beats, at);
  return live ? Math.min(beat, Math.max(at, liveFrom(zone, live, at))) : beat;
}

/** "Wednesday, December 30, 18:00" on the clock of the club. */
export function clockWords(zone, at) {
  const d = new Date(toWall(zone, timeOf(at)));
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}
/** "New York time" */
export const zoneWords = (zone) => (/^(UTC|GMT|Etc\/)/.test(zone) ? 'universal time' : `${zone.split('/').at(-1).replaceAll('_', ' ')} time`);
