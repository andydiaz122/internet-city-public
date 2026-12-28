// Which reader a file belongs to. Seen by the names of the files, or, for a file without a telling name, by how its text begins. Only the files named here are ever opened;
// whatever else is in an archive stays shut, and new files of a platform stay shut too until somebody has decided about them.
import { readCalendar } from './ics.js';
import { readCv, readLinkedIn } from './career.js';
import { readGit, readGoodreads, readLetterboxd, readNetflix, readSpotify, readX, readYouTube } from './lists.js';

const LINKEDIN = /(?:^|\/)(positions|education|skills|certifications|languages|projects|courses|learning)\.csv$/i, LETTERBOXD = /^(?:[^/]*\/)?(ratings|watched|watchlist|diary)\.csv$/i;
const byName = (files, like) => Object.fromEntries(files.map((f) => [like.exec(f.name)[1].toLowerCase(), f.text])), texts = (files) => files.map((f) => f.text);

/** opens: the names that are read. begins: how the text of such a file starts, when its name says nothing. how: where the visitor gets it. */
export const SOURCES = Object.freeze([
  { id: 'calendar', name: 'Calendar', kind: 'An .ics file', opens: /\.ics$/i, begins: /^\s*BEGIN:VCALENDAR/i, how: 'Your calendar program can export a calendar as .ics.', read: ([f], o) => readCalendar(f.text, o), each: true },
  { id: 'linkedin', name: 'LinkedIn', kind: 'The ZIP, or the tables Positions, Education and Skills', opens: LINKEDIN, how: 'Settings, Data privacy, “Get a copy of your data”. The single tables are ready within minutes.', read: (files, o) => readLinkedIn(byName(files, LINKEDIN), o) },
  { id: 'goodreads', name: 'Goodreads', kind: 'goodreads_library_export.csv', opens: /goodreads[^/]*\.csv$/i, begins: /^\uFEFF?"?Book Id"?,"?Title/i, how: 'My Books, Import and export, “Export library”.', read: ([f], o) => readGoodreads(f.text, o) },
  { id: 'letterboxd', name: 'Letterboxd', kind: 'The ZIP, or ratings.csv, watched.csv, watchlist.csv, diary.csv', opens: LETTERBOXD, how: 'Settings, Data, “Export your data”.', read: (files) => readLetterboxd(byName(files, LETTERBOXD)) },
  { id: 'youtube', name: 'YouTube', kind: 'watch-history.json, or the ZIP', opens: /(?:^|\/)watch-history\.json$/i, how: 'takeout.google.com: choose only YouTube and in it only “history”, and set its format to JSON.', read: ([f]) => readYouTube(f.text) },
  { id: 'spotify', name: 'Spotify', kind: 'StreamingHistory_music_0.json and so on, or the ZIP', opens: /(?:^|\/)StreamingHistory(?:_music)?_?\d*\.json$/i, how: 'Account, Privacy, “Download your data”: the account data is enough.', read: (files) => readSpotify(texts(files)) },
  { id: 'x', name: 'X', kind: 'The ZIP of the archive, or data/tweets.js', opens: /(?:^|\/)(?:tweets?|tweets-part\d+)\.js$/i, how: 'Settings, Your account, “Download an archive of your data”.', read: (files) => readX(texts(files)) },
  { id: 'netflix', name: 'Netflix', kind: 'NetflixViewingHistory.csv', opens: /(?:netflix[^/]*|viewingactivity)\.csv$/i, begins: /^\uFEFF?"?Title"?,"?Date"?\s*$/im, how: 'Account, Profiles, your profile, “Viewing activity”, “Download all”.', read: ([f]) => readNetflix(f.text) },
  { id: 'github', name: 'Work on code', kind: 'The text of git log, one file for each project', opens: /git-?log[^/]*\.(?:txt|log|tsv)$/i, begins: /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\S*\t[0-9a-f]{7,40}\s*$/m, how: 'In your project: git log --author=YOU --date=iso-strict --pretty=%ad%x09%h > git-log.txt', read: (files) => readGit(texts(files)) },
  { id: 'cv', name: 'Curriculum vitae', kind: 'A .docx or a .txt', opens: /\.(?:docx|txt|md)$/i, how: 'A PDF cannot be read here: save it as .docx, or copy its text into the field below.', read: ([f], o) => readCv(f.text, o), each: true },
]);
const TELLING = SOURCES.filter((s) => s.begins);
/** @param {string} name  @param {string} [start] the first few hundred characters */
export const sourceOf = (name, start = '') => TELLING.find((s) => s.begins.test(start)) ?? SOURCES.find((s) => s.opens.test(name)) ?? null;
/** Whether a file inside an archive may be opened at all: by its name alone, and never something that only looks like a text. */
export const mayOpen = (name) => SOURCES.find((s) => s.id !== 'cv' && s.opens.test(name)) ?? null;
