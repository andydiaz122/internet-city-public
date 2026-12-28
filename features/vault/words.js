// Numbers, days and sources in words, for the page of the vault.
import { KINDS, SOURCES } from '../../src/app/me/kinds.js';

export const number = (n) => Math.round(n).toLocaleString('en-US');
export const many = (n, one, more = `${one}s`) => `${number(n)} ${n === 1 ? one : more}`;
/** "3.4 MB". Never "0 kB" for something that is there. */
export const size = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${number(Math.max(1, bytes / 1e3))} kB`);
/** What comes from elsewhere may be anything, and of any length. */
export const cut = (text, most) => { const whole = [...(typeof text === 'string' ? text : text === undefined || text === null ? '' : JSON.stringify(text))]; return whole.length > most ? `${whole.slice(0, most - 1).join('').trimEnd()}…` : whole.join(''); };

const midnight = (at) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** "today", "yesterday", "3 December", "3 December 2025": the visitor's own days. */
export function day(at, now = Date.now()) {
  if (!Number.isFinite(at)) return 'unknown';
  const ago = Math.round((midnight(now) - midnight(at)) / 864e5), then = new Date(at);
  if (ago === 0 || ago === 1) return ago ? 'yesterday' : 'today';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(then.getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' }) }).format(then);
}
export const clock = (at) => (Number.isFinite(at) ? new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(at)) : '');
/** The day in the name of a file, so that a list of them stands in order. */
export const stamp = (now = Date.now()) => { const d = new Date(now), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

const counted = ({ kinds = {}, files = [] }) => Object.values(kinds).reduce((sum, n) => sum + n, 0) + files.length;
/** How much a source holds. The keys are counted as one, because the vault shows nobody how many there are. */
export const holds = (source) => counted(source) || (source.since ? 1 : 0);
/** Not every fact is in the visitor's own words, as the vault calls them: a calendar brings its own. */
const says = (kind) => (kind === 'fact' ? 'Facts about you' : KINDS[kind]?.says ?? cut(kind, 40));
/** What a source holds, the most of it first: "Doors you have used: 12". Of some things there is only one, and then "1" would say something wrong. */
export function contents(source) {
  if (!counted(source) && source.since) return ['Keys that are never shown, not even here'];
  const kinds = Object.entries(source.kinds || {}).sort(([, a], [, b]) => b - a).map(([kind, n]) => (KINDS[kind]?.one ? says(kind) : `${says(kind)}: ${number(n)}`));
  return [...kinds, ...(source.files?.length ? [`Pictures and other files: ${number(source.files.length)}`] : [])];
}
export const titleOf = (source) => source.title ?? SOURCES[source.source]?.title ?? cut(source.source, 40);

/** What else goes with a source, when somebody would not expect it. */
export const alsoGone = ({ source, kinds = {} }) => ({
  you: 'Your name, your clothes and your settings are among it, and your key to a language model if you have put one in.',
  walking: kinds.sent ? 'The list of what has left this computer goes with it.' : '',
  clubs: 'The clubs themselves keep what they know about you.',
  keys: 'Worlds and clubs will take you for somebody they have never met.',
})[source] ?? '';

/** Everything together. */
export function sum(sources) {
  const files = sources.reduce((n, s) => n + (s.files?.length || 0), 0), since = sources.map((s) => s.since).filter(Number.isFinite);
  return { entries: sources.reduce((n, s) => n + holds(s), 0) - files, files, sources: sources.filter((s) => holds(s)).length, since: since.length ? Math.min(...since) : null };
}
export const sumInWords = ({ entries, files }) => [entries && many(entries, 'entry', 'entries'), files && many(files, 'file')].filter(Boolean).join(' and ') || 'nothing';
