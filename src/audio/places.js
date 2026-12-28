// What each part of the city sounds like. Gains in dB for what is always there; `every` is the average number of seconds between two
// things that happen by themselves (0: never here).
export const PLACES = {
  square: { hum: 0, wind: 0, leaves: -1, paper: -60, every: { sparrow: 13, pigeon: 34, bicycle: 170 } },
  timeline: { hum: -1.5, wind: -2, leaves: -2.5, paper: 0, every: { sparrow: 24, pigeon: 110, bicycle: 190, flap: 9 } },
  com: { hum: 1, wind: -1, leaves: -1, paper: -60, every: { sparrow: 26, pigeon: 120, bicycle: 140 } },
  org: { hum: -2.5, wind: -2, leaves: 0, paper: -60, every: { sparrow: 16, pigeon: 80, bicycle: 210 } },
  localhost: { hum: -4.5, wind: -4, leaves: -3, paper: -60, every: { sparrow: 30, pigeon: 130, bicycle: 260 } },
  rehearsal: { hum: -6, wind: -2.5, leaves: -9, paper: -60, every: { sparrow: 40, pigeon: 60, bicycle: 0 } },
  gardens: { hum: -7, wind: -5, leaves: 1, paper: -60, every: { sparrow: 9, pigeon: 60, bicycle: 0 } },
  registry: { hum: -6, wind: -3, leaves: -2, paper: -60, every: { sparrow: 18, pigeon: 24, bicycle: 0 } },
};
const NAMES = { 'x square': 'square', 'the timeline': 'timeline', 'localhost lane': 'localhost', '.com street': 'com', '.org street': 'org', 'the rehearsal': 'rehearsal', 'the walled gardens': 'gardens', 'the registry': 'registry' };

/** Accepts the ids of plan.js ('com') and the names on the street signs ('.com Street'). Anything else counts as the square. */
export function placeOf(place) {
  const text = String(place?.id ?? place ?? '').trim().toLowerCase();
  return PLACES[text] ? text : NAMES[text] || 'square';
}

/** Which of the four kinds of step a ground makes. Accepts the names of the materials the ground is built with. */
export function surfaceOf(surface) {
  const text = String(surface ?? '').toLowerCase();
  if (/leaf|leaves|litter|foliage/.test(text)) return 'leaves';
  if (/wood|plank|board|deck|parquet/.test(text)) return 'wood';
  if (/asphalt|road|tar|soil|grass|gravel|earth/.test(text)) return 'asphalt';
  return 'stone';
}
