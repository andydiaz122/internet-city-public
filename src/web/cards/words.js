// Every word on a sheet that is not its author's.
const NAMES = { x: 'X', bluesky: 'Bluesky', hackernews: 'Hacker News', mastodon: 'Mastodon', github: 'GitHub' };
export const sourceName = (source) => (Object.hasOwn(NAMES, source) ? NAMES[source] : String(source || 'Somewhere'));

const NUMBER = new Intl.NumberFormat('en');
const WRITTEN = { day: { day: 'numeric', month: 'long', year: 'numeric' }, clock: { hour: 'numeric', minute: '2-digit' } }, formats = new Map();
function write(what, date, timeZone) {
  const key = `${what} ${timeZone}`; // a format is kept: to make one takes longer than to set a whole paragraph
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat('en', { ...WRITTEN[what], timeZone }));
  return formats.get(key).format(date);
}

/** "March 21, 2006", and the time of day where it is known, on the reader's own clock. */
export function dateOf(time, { clock = true, zone } = {}) {
  const date = new Date(time ?? NaN);
  if (Number.isNaN(date.getTime())) return '';
  if (/^\d{4}-\d\d-\d\d$/.test(time)) return write('day', date, 'UTC'); // a day is the same day everywhere
  const day = write('day', date, zone);
  return clock ? `${day}, ${write('clock', date, zone).replace(/\s/g, '\u00a0')}` : day;
}

const COUNTED = {
  points: ['point', 'points'], likes: ['like', 'likes'], reposts: ['repost', 'reposts'], replies: ['reply', 'replies'], stars: ['star', 'stars'], forks: ['fork', 'forks'],
  followers: ['follower', 'followers'], following: ['following', 'following'], posts: ['post', 'posts'],
};
const ELSEWHERE = { hackernews: { replies: ['comment', 'comments'] }, github: { posts: ['public repository', 'public repositories'] } };

/** @returns {{number:string, word:string}[]} only what the network told us, in the order of COUNTED */
export function countsOf(counts, source) {
  return Object.entries(COUNTED).flatMap(([name, usual]) => {
    const n = counts?.[name], words = ELSEWHERE[source]?.[name] ?? usual;
    return Number.isFinite(n) ? [{ number: NUMBER.format(n), word: words[n === 1 ? 0 : 1] }] : [];
  });
}

/** "@name" where people write it so. */
export const handleOf = ({ handle }, source) => (!handle ? '' : source === 'hackernews' || source === 'github' || handle.startsWith('@') ? handle : `@${handle}`);
export const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const isWebAddress = (url) => typeof url === 'string' && /^https?:\/\//i.test(url);

export const SAMPLE = 'Sample, not a real post', SAMPLE_PERSON = 'Sample, not a real person';
export const GOES_ON = 'It goes on below.';
export const latest = (source) => (source === 'github' ? 'Latest work' : 'Latest posts');
/** Where there are no posts to show. The network may count more than it gives us: answers, reposts, posts marked as sensitive. */
export const nothingHere = ({ source, counts }) => (counts?.posts > 0 ? 'None of the latest posts can be shown here.' : source === 'github' ? 'There are no public repositories here.' : 'Nothing has been posted here yet.');
export const CUT = 'Only the beginning of this post can be shown here.';
export const readOn = (source) => `Read the rest on ${sourceName(source)}`;
export const filmNote = (source) => `A still from a film. It plays on ${sourceName(source)}.`;
export const FROM_X = 'A picture or a film belongs to this post. Only X itself can show it.';
export const NO_PICTURE = 'This picture did not arrive.';
