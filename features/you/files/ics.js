// A calendar. The title of an entry becomes one word while it is read and is then gone; who was invited, where, and what was written about it is never taken out of the file.
import { DAY, WEEKDAYS, dayName, daysInWords, weekOf, weekday } from './dates.js';
import { wordOf } from './topics.js';

const WEEKS = 5; // so many weeks a calendar has to cover before anything is said about a usual week
const MANY = 3; // of the last five weeks: from then on the same hour is a habit
const CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const clock = (minutes) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "20260312T180000" as it stands, "…Z" turned into the visitor's own time. A zone that is named is taken as the visitor's own: what matters is the hour somebody wrote down. */
export function when(value) {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = [m[1], m[2] - 1, m[3], m[4] ?? 0, m[5] ?? 0].map(Number), at = m[7] ? Date.UTC(y, mo, d, h, mi) : new Date(y, mo, d, h, mi).getTime();
  return Number.isFinite(at) ? { at, allDay: m[4] === undefined } : null;
}
const lasting = (value) => { const m = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/.exec(value.trim()); return m ? ((+m[1] || 0) * 7 + (+m[2] || 0)) * 1440 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };

/** @returns {{word:string, at:number, minutes:number, allDay:boolean, rule:object|null, alone:boolean}[]} alone: nobody else was invited */
export function readEvents(text) {
  const events = [];
  let event = null, depth = 0;
  for (const line of text.replace(/^\uFEFF/, '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    const cut = line.indexOf(':'), [name, ...about] = line.slice(0, cut).toUpperCase().split(';'), value = line.slice(cut + 1);
    if (cut < 0) continue;
    if (name === 'BEGIN') { if (value === 'VEVENT') event = { word: 'busy', at: null, end: null, minutes: 0, allDay: false, rule: null, alone: true, off: false }; else if (event) depth++; continue; } // an alarm inside an entry
    if (name === 'END') { if (value !== 'VEVENT') { if (event) depth--; continue; } if (event && event.at !== null && !event.off) events.push(finished(event)); event = null; depth = 0; continue; }
    if (!event || depth) continue;
    if (name === 'DTSTART') { const t = when(value); if (t) Object.assign(event, { at: t.at, allDay: t.allDay || about.includes('VALUE=DATE') }); }
    else if (name === 'DTEND') event.end = when(value)?.at ?? null;
    else if (name === 'DURATION') event.minutes = lasting(value);
    else if (name === 'RRULE') event.rule = Object.fromEntries(value.split(';').map((p) => p.split('=')));
    else if (name === 'SUMMARY') event.word = wordOf(value.replace(/\\([,;nN\\])/g, ' '));
    else if (name === 'STATUS') event.off = value.trim() === 'CANCELLED';
    else if (name === 'ATTENDEE') event.alone = false; // only that there was somebody
  }
  return events;
}
const finished = ({ word, at, end, minutes, allDay, rule, alone }) => ({ word, at, minutes: end === null ? minutes : Math.max(0, Math.round((end - at) / 60_000)), allDay, rule, alone });

/** On which weekdays a rule still brings the entry back every week; none when it has ended or comes more rarely. */
function weeklyDays({ at, rule }, now) {
  if (!rule || Number(rule.INTERVAL ?? 1) !== 1 || !['WEEKLY', 'DAILY'].includes(rule.FREQ)) return [];
  const named = (rule.BYDAY ?? '').split(',').map((c) => CODES.indexOf(c)).filter((i) => i >= 0), days = named.length ? named : rule.FREQ === 'DAILY' ? [0, 1, 2, 3, 4, 5, 6] : [weekday(at)];
  const until = rule.UNTIL ? when(rule.UNTIL)?.at ?? Infinity : rule.COUNT ? at + (Number(rule.COUNT) / days.length) * 7 * DAY : Infinity;
  return until < now || at > now + 7 * DAY ? [] : days;
}
/** The hours that are taken every week: by a rule, or because the same hour came up in three of the last five weeks. Same hours on several days become one line. */
export function weekly(events, now) {
  const slots = new Map(), current = weekOf(now);
  for (const e of events.filter((x) => !x.allDay && x.minutes > 0 && x.minutes <= 960)) {
    const start = new Date(e.at).getHours() * 60 + new Date(e.at).getMinutes(), ruled = weeklyDays(e, now), back = current - weekOf(e.at);
    for (const day of ruled.length ? ruled : !e.rule && back >= 0 && back < WEEKS && e.at <= now ? [weekday(e.at)] : []) {
      const key = `${day} ${start} ${e.minutes} ${e.word}`, slot = slots.get(key) ?? { day, start, minutes: e.minutes, word: e.word, ruled: false, weeks: new Set() };
      if (ruled.length) slot.ruled = true; else slot.weeks.add(back);
      slots.set(key, slot);
    }
  }
  const lines = new Map();
  for (const s of [...slots.values()].filter((x) => x.ruled || x.weeks.size >= MANY)) { const key = `${s.start} ${s.minutes} ${s.word}`; lines.set(key, { ...s, days: [...(lines.get(key)?.days ?? []), s.day] }); }
  return [...lines.values()].map(({ start, minutes, word, days }) => ({ start, minutes, word, days })).sort((a, b) => b.days.length * b.minutes - a.days.length * a.minutes);
}
const EVERY = { DAILY: 1, WEEKLY: 7, MONTHLY: 30.4, YEARLY: 365 }; // days
/** How often a rule has brought an entry back until now. */
const came = ({ at, rule }, now) => Math.min(Number(rule.COUNT ?? Infinity), Math.floor((Math.min(now, when(rule.UNTIL ?? '')?.at ?? now) - at) / (DAY * (EVERY[rule.FREQ] ?? 365) * Number(rule.INTERVAL ?? 1))) + 1);
/** Appointments with oneself that came back at least four times: the visitor is asked whether they were kept. */
export function withOneself(events, now) {
  const slots = new Map();
  for (const e of events.filter((x) => x.alone && !x.allDay && !['work', 'busy', 'travel'].includes(x.word) && x.at < now)) {
    const times = e.rule ? came(e, now) : 1, key = `${weekday(e.at)} ${e.word}`;
    slots.set(key, { day: weekday(e.at), word: e.word, times: (slots.get(key)?.times ?? 0) + times });
  }
  return [...slots.values()].filter((s) => s.times >= 4).sort((a, b) => b.times - a.times).slice(0, 5);
}

export function readCalendar(text, { now }) {
  const events = readEvents(text);
  if (!events.length) return null;
  const counts = {}, times = events.map((e) => e.at);
  for (const e of events) counts[e.word] = (counts[e.word] ?? 0) + 1;
  const past = times.filter((t) => t <= now), first = Math.min(...times), covers = Math.floor((now - first) / (7 * DAY)), enough = covers >= WEEKS;
  const facts = !enough ? [] : [
    ...weekly(events, now).slice(0, 12).map(({ start, minutes, word, days }) => ({ kind: ['sport', 'club'].includes(word) ? 'habit' : 'limit', what: `${daysInWords(days)} ${clock(start)} to ${clock(start + minutes)}: ${word}`, when: 'every week', how_often: days.length })),
    ...withOneself(events, now).map(({ day, word, times: n }) => ({ kind: 'habit', what: `${word[0].toUpperCase()}${word.slice(1)} on ${WEEKDAYS[day]}, ${n} times in the calendar`, when: 'by the calendar', ask: 'Did you really do it?' })),
  ];
  const named = Object.entries(counts).filter(([w]) => w !== 'busy').sort((a, b) => b[1] - a[1]).map(([w, n]) => `${n} of them ${w}`);
  return {
    items: events.length, of: 'event', counts, first: dayName(first), last: dayName(times.reduce((a, b) => Math.max(a, b))), facts,
    says: `${plural(events.length, 'event')}${named.length ? `, ${named.join(', ')}` : ''}. ${!counts.busy ? '' : counts.busy === 1 ? 'One fits no word on the list, or is nobody’s business, and counts only as “busy”.' : `${counts.busy === events.length ? 'All of them' : counts.busy} fit no word on the list, or are nobody’s business, and count only as “busy”.`}${events.some((e) => e.rule) ? ' An entry that repeats counts once.' : ''}`.trim(),
    limits: enough ? 'An hour in which nothing is written is not a free hour; the city does not take it for one.' : `It covers ${past.length ? plural(Math.max(0, covers), 'week') : 'no week'} up to today. A usual week is only worked out from five weeks on.`,
  };
}
