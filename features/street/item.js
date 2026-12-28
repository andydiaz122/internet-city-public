// One thing from a shelf: { id, shelf, subject, kind, what, title, text, url, author, at, image }. All of it was written by strangers, so it is
// cut to what a poster can hold here, and whatever cannot be shown or opened is left out. Both halves of the part use this.
import { proper } from './proper.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], KINDS = ['post', 'video', 'link', 'product'];
/** A printed bill has letters only. */
const PICTURES = /(?![©®™])\p{Extended_Pictographic}[\u{1f3fb}-\u{1f3ff}\ufe0e\ufe0f\u200d]*|[\u{1f1e6}-\u{1f1ff}\ufe0f\u20e3]/gu;
export const cut = (value, most) => { const text = String(value ?? '').replace(PICTURES, '').replace(/\s+/g, ' ').trim(); return text.length > most ? `${text.slice(0, most - 1).trimEnd()}\u2026` : text; };
const web = (url) => { try { return /^https?:$/.test(new URL(url).protocol) && String(url).length <= 2000 ? String(url) : ''; } catch { return ''; } };

export function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } }
/** "22 December 2026", or nothing where a shelf does not say when. */
export function dateOf(at) { const d = new Date(typeof at === 'number' || at ? at : NaN); return Number.isNaN(d.getTime()) ? '' : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }
export const authorOf = (item) => (item.author && typeof item.author === 'object' ? item.author.name || item.author.handle : item.author) || '';
/** A film on YouTube, in any of the ways its address is written: those play in The Picture House. */
export function isFilm(url) {
  try { const { hostname, pathname } = new URL(url), host = hostname.replace(/^(www|m)\./, ''); return (host === 'youtube.com' && /^\/(watch|shorts\/|live\/)/.test(pathname)) || (host === 'youtu.be' && pathname.length > 1); } catch { return false; }
}

/** An item with only what a poster needs. Null when there is nothing to show, nothing to open, or when it is nothing for a street. */
export function tidy(item) {
  if (!item || typeof item !== 'object') return null;
  const title = cut(item.title, 600), url = web(item.url), at = Date.parse(item.at) ? new Date(item.at).toISOString() : null, person = item.author && typeof item.author === 'object' ? item.author : null;
  if (!title || !url || !item.id || !item.shelf) return null;
  const author = person ? { name: cut(person.name || person.handle, 120), handle: cut(person.handle, 200) } : cut(item.author, 120);
  if (!proper(hostOf(url), title, item.text, ...(person ? [author.name, author.handle] : [author]))) return null;
  return {
    id: String(item.id).slice(0, 200), shelf: String(item.shelf).slice(0, 80), subject: item.subject ? cut(item.subject, 60) : null, kind: KINDS.includes(item.kind) ? item.kind : 'link', what: cut(item.what || 'A page', 40), title, text: cut(item.text, 420), url,
    ...((person ? author.name : author) && { author }), ...(at && { at }), ...(web(item.image) && { image: web(item.image) }),
  };
}
/** What makes two items the same thing: the address, or the words of a title that is long enough to be one. */
export const marksOf = (item) => { const words = String(item.title ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return [item.url.replace(/^https?:\/\/(www\.)?/, '').replace(/[/#]+$/, ''), ...(words.length > 12 ? [words] : [])]; };
/** What lies on two shelves can hang only once. */
export function once(items) {
  const met = new Set();
  return items.filter((item) => { const marks = marksOf(item); if (marks.some((m) => met.has(m))) return false; for (const m of marks) met.add(m); return true; });
}
