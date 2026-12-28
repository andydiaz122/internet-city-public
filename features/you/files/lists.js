// Books, films, music, posts and work on code: what other platforms have counted. Titles and names are read to be counted and then forgotten; what is kept are numbers.
import { DAY, busiestHours, clock, daysInWords, spanOf, weekOf, weekday } from './dates.js';
import { table } from './csv.js';
import { HOW_TO, topicOf } from './topics.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const count = (list) => { const n = new Map(); for (const x of list) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]); };
const day = (s) => { const m = /^(\d{4})[-/](\d\d?)[-/](\d\d?)/.exec(s ?? ''); if (m) return new Date(+m[1], m[2] - 1, +m[3]).getTime(); const t = Date.parse(s ?? ''); return Number.isFinite(t) ? t : NaN; };
const hours = (times, least, what) => { const h = times.length >= least ? busiestHours(times) : null; return h ? [{ kind: 'habit', what: `${what} mostly between ${clock(h.from)} and ${clock(h.to)}, ${Math.round(100 * h.share)} of 100 times`, when: 'by the export' }] : []; };
/** On which weekdays something happens clearly more often than a seventh of the time. */
const evenings = (times, least, what) => { if (times.length < least) return []; const best = count(times.map(weekday)).filter(([, n]) => n / times.length > 1.4 / 7).map(([d]) => d); return best.length ? [{ kind: 'habit', what: `${what} most often on ${daysInWords(best)}`, when: 'by the export' }] : []; };
const few = (n, least, of) => (n < least ? ` From ${least} ${of} on more can be said.` : '');

export function readGoodreads(text, { now }) {
  const { rows, has } = table(text, { mine: /^my rating$/i, others: /^average rating$/i, pages: /^number of pages$/i, read: /^date read$/i, added: /^date added$/i, shelf: /^exclusive shelf$/i });
  if (!has.has('shelf') || !rows.length) return null;
  const read = rows.filter((r) => r.shelf === 'read'), rated = read.filter((r) => +r.mine > 0 && +r.others > 0), old = rows.filter((r) => now - day(r.added) > 365 * DAY), kept = old.filter((r) => r.shelf === 'read').length, dated = read.filter((r) => Number.isFinite(day(r.read)) && +r.pages > 0);
  const months = new Map(); for (const r of dated) { const key = r.read.slice(0, 7); months.set(key, (months.get(key) ?? 0) + +r.pages); }
  const times = dated.map((r) => day(r.read)), span = times.length ? Math.max(1, Math.round((Math.max(...times) - Math.min(...times)) / (30.4 * DAY)) + 1) : 0, lead = rated.length ? mean(rated.map((r) => r.mine - r.others)) : 0;
  return {
    items: rows.length, of: 'book', ...spanOf(rows.map((r) => day(r.added))), says: `${plural(rows.length, 'book')}, ${read.length} of them read, ${rated.length} rated by you.${few(rated.length, 15, 'rated books')}`, limits: 'Titles and authors are not kept, and nothing is concluded from them. Your reviews and notes were not opened.',
    facts: [
      ...(read.length ? [{ kind: 'habit', what: `Has read ${plural(read.length, 'book')}`, when: 'by the export' }] : []),
      ...(dated.length >= 10 ? [{ kind: 'habit', what: `Reads about ${Math.round([...months.values()].reduce((a, b) => a + b, 0) / span / 10) * 10} pages a month`, when: 'by the export' }] : []),
      ...(old.length >= 20 ? [{ kind: 'habit', what: `Of ${old.length} books put on the list more than a year ago ${kept} are read`, when: 'by the export' }] : []),
      ...(rated.length >= 15 ? [{ kind: 'habit', what: Math.abs(lead) < 0.15 ? 'Rates books about like everybody else' : `Rates books ${Math.abs(lead).toFixed(1)} stars ${lead > 0 ? 'higher' : 'lower'} than others, over ${rated.length} books`, when: 'by the export' }] : []),
    ],
  };
}
export function readLetterboxd(texts) {
  const read = (name, columns) => (texts[name] === undefined ? [] : table(texts[name], columns).rows), film = { name: /^name$/i, year: /^year$/i }, id = (r) => `${r.name} ${r.year}`;
  const watched = read('watched', film), ratings = read('ratings', { rating: /^rating$/i }).map((r) => +r.rating).filter((x) => x > 0), wanted = read('watchlist', film), diary = read('diary', { on: /^watched date$/i }).map((r) => day(r.on)).filter(Number.isFinite), seen = new Set(watched.map(id));
  if (!watched.length && !ratings.length && !diary.length) return null;
  const items = Math.max(watched.length, ratings.length, diary.length), high = ratings.filter((x) => x >= 4).length;
  return {
    items, of: 'film', ...spanOf(diary), says: `${plural(items, 'film')}, ${ratings.length} of them rated, ${wanted.length} on the list of films to see.${few(ratings.length, 20, 'ratings')}`, limits: 'The export has no genres, so the city knows nothing about your taste from it. Titles are not kept, reviews and comments were not opened.',
    facts: [
      ...(ratings.length >= 20 ? [{ kind: 'habit', what: `Gives films ${mean(ratings).toFixed(1)} of 5 stars on average, four or more to ${Math.round((100 * high) / ratings.length)} of 100`, when: 'by the export' }] : []),
      ...(wanted.length >= 20 ? [{ kind: 'habit', what: `Of ${wanted.length} films on the list ${wanted.filter((r) => seen.has(id(r))).length} have been seen`, when: 'by the export' }] : []),
      ...evenings(diary, 20, 'Watches films'),
    ],
  };
}
export function readYouTube(text) {
  const rows = JSON.parse(text).filter((r) => !(r.details ?? []).some((d) => d.name === 'From Google Ads') && r.time), times = rows.map((r) => Date.parse(r.time)).filter(Number.isFinite), followed = new Map(), learned = [];
  if (!rows.length) return null;
  for (const r of rows) {
    const title = String(r.title ?? '').replace(/^Watched /, ''), who = r.subtitles?.[0]?.name ?? '', at = Date.parse(r.time), topic = topicOf(`${who} ${title}`);
    if (!who || !topic) continue;
    if (HOW_TO.test(title)) learned.push(topic);
    const c = followed.get(who) ?? { days: new Set(), weeks: new Set(), topics: [] };
    c.days.add(Math.floor(at / DAY)); c.weeks.add(weekOf(at)); c.topics.push(topic); followed.set(who, c);
  }
  const topics = count([...followed.values()].filter((c) => c.days.size >= 5 && c.weeks.size >= 3).map((c) => count(c.topics)[0][0]));
  return {
    items: rows.length, of: 'video', ...spanOf(times), says: `${plural(rows.length, 'video')}, advertisements left out.${few(rows.length, 200, 'videos')}`, limits: 'Titles and channels were counted under a short list of subjects and then forgotten. That something was played does not mean that you liked it.',
    facts: [
      ...(rows.length >= 200 ? topics.slice(0, 5).map(([topic, n]) => ({ kind: 'habit', what: `Comes back to videos about ${topic}, ${plural(n, 'channel')}`, when: 'by the export' })) : []),
      ...count(learned).filter(([, n]) => n >= 10).slice(0, 3).map(([topic, n]) => ({ kind: 'habit', what: `Watched ${n} videos that teach ${topic}`, when: 'by the export', ask: 'Is this something you want to learn?' })),
      ...hours(times, 200, 'Watches videos'),
    ],
  };
}
export function readSpotify(texts) {
  const rows = texts.flatMap((t) => JSON.parse(t)).filter((r) => +r.msPlayed >= 30_000 && r.artistName), times = rows.map((r) => Date.parse(`${String(r.endTime).replace(' ', 'T')}Z`)).filter(Number.isFinite), artists = new Map();
  if (!rows.length) return null;
  for (const r of rows) artists.set(r.artistName, (artists.get(r.artistName) ?? 0) + +r.msPlayed);
  const top = [...artists].sort((a, b) => b[1] - a[1]), total = top.reduce((n, [, ms]) => n + ms, 0);
  return {
    items: rows.length, of: 'song', ...spanOf(times), says: `${plural(rows.length, 'song')} heard for at least half a minute, ${plural(artists.size, 'artist')}, ${Math.round(total / 3.6e6)} hours.${few(rows.length, 300, 'songs')}`, limits: 'Nothing is concluded about your mood. Spotify’s own guesses about you are in the export too and were not opened.',
    facts: rows.length < 300 ? [] : [...top.slice(0, 5).map(([name, ms]) => ({ kind: 'habit', what: `Hears ${name}`, when: `${Math.max(1, Math.round(ms / 3.6e6))} hours in the export` })), ...hours(times, 300, 'Hears music')],
  };
}
export function readX(texts) {
  const rows = texts.flatMap((t) => JSON.parse(t.slice(t.indexOf('[')))).map((r) => r.tweet ?? r).filter((r) => r.full_text && !r.full_text.startsWith('RT @') && !r.in_reply_to_status_id && !r.in_reply_to_status_id_str), times = rows.map((r) => Date.parse(r.created_at)).filter(Number.isFinite);
  if (!rows.length) return null;
  const topics = count(rows.map((r) => topicOf(r.full_text.replace(/@\w+/g, ''))).filter(Boolean)).filter(([, n]) => n >= 5);
  return {
    items: rows.length, of: 'post', ...spanOf(times), says: `${plural(rows.length, 'post')} of your own, without answers and reposts.${few(rows.length, 100, 'posts of your own')}`, limits: 'Messages, followers, likes and what X guesses about you are in the archive too. They were not opened, and the text of your posts is not kept.',
    facts: rows.length < 100 ? [] : [...topics.slice(0, 5).map(([topic, n]) => ({ kind: 'habit', what: `Writes about ${topic}, ${plural(n, 'post')}`, when: 'by the archive' })), ...hours(times, 100, 'Posts')],
  };
}
/** Date in the file is that of the country of the account: with a day above 12 in the first place it is day/month, otherwise month/day. */
/** Netflix writes dates as the country of the profile does: a day above 12 tells which number is the day. Where none does, the month comes first as in the United States. */
function daysOf(dates) {
  const parts = dates.map((d) => (d ?? '').split(/[/.-]/).map(Number)), dayFirst = parts.some(([a]) => a > 12 && a < 32);
  return parts.map(([a, b, c]) => (a > 31 ? new Date(a, b - 1, c) : new Date(c < 100 ? 2000 + c : c, (dayFirst ? b : a) - 1, dayFirst ? a : b)).getTime()).filter(Number.isFinite);
}
export function readNetflix(text) {
  const { rows, has } = table(text, { title: /^title$/i, date: /^date$/i });
  if (!has.has('date') || !rows.length) return null;
  const times = daysOf(rows.map((r) => r.date));
  const series = count(rows.filter((r) => /: (?:season|series|part|volume|chapter|limited series|staffel|episode)\b/i.test(r.title)).map((r) => r.title.split(':')[0])), alone = 'Is this profile yours alone?';
  return {
    items: rows.length, of: 'title', ...spanOf(times), says: `${plural(rows.length, 'title')} watched, ${plural(series.length, 'series', 'series')}.${few(rows.length, 30, 'titles')}`, limits: 'Titles are not kept, and nothing is concluded from them.',
    facts: [
      ...(rows.length >= 30 && series.length >= 3 ? [{ kind: 'habit', what: `Of ${series.length} series begun ${series.filter(([, n]) => n >= 6).length} went on for six episodes or more, ${series.filter(([, n]) => n <= 2).length} ended after one or two`, when: 'by the export', ask: alone }] : []),
      ...evenings(times, 60, 'Watches films or series').map((f) => ({ ...f, ask: alone })),
    ],
  };
}
/** The text of: git log --author=<you> --date=iso-strict --pretty=%ad%x09%h  One file for every project. */
export function readGit(texts) {
  const projects = texts.map((t) => t.split(/\r?\n/).map((l) => /^(\d{4}-\d\d-\d\dT(\d\d):\d\d:\d\d(?:Z|[+-]\d\d:?\d\d))\t[0-9a-f]{4,40}$/.exec(l.trim())).filter(Boolean).map((m) => Date.parse(m[1]))).filter((p) => p.length), times = projects.flat();
  if (!times.length) return null;
  const carried = projects.filter((p) => new Set(p.map((t) => Math.floor(t / DAY))).size >= 5 && Math.max(...p) - Math.min(...p) >= 30 * DAY).length;
  return {
    items: times.length, of: 'commit', ...spanOf(times), says: `${plural(times.length, 'commit')} in ${plural(projects.length, 'project')}.${few(times.length, 50, 'commits')}`, limits: 'How often somebody commits says nothing about how good the work is. Only times were read.',
    facts: [...hours(times, 50, 'Works on code'), ...(projects.length >= 5 ? [{ kind: 'habit', what: `Of ${projects.length} projects ${carried} were carried on for a month or longer`, when: 'by the logs' }] : [])],
  };
}
