// Words that come from outside (titles, names, what people say) before they are printed.

// Invisible characters that can turn the order of a line around, hide in it or break it. The two joiners that Persian,
// Hindi and others need between letters (200C, 200D) stay.
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff9-\ufffb\u{e0000}-\u{e007f}]/gu;
const PILED_UP = /(\p{M}{3})\p{M}+/gu; // marks stacked over a letter until they cover the next line
const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** One clean line of text, at most `longest` letters. */
export function plain(value, longest = 160) {
  if (value === null || value === undefined) return '';
  // No screen shows more than a few hundred letters, so a book in a title is not worth reading to the end.
  const text = String(value).slice(0, longest * 12).replace(/\s+/g, ' ').replace(UNSEEN, '').replace(PILED_UP, '$1').trim();
  return shorten(text, longest);
}

export function shorten(text, longest) {
  if (text.length <= longest) return text;
  let out = '', n = 0;
  for (const { segment } of letters.segment(text)) {
    if (++n > longest) return `${out.slice(0, out.length - lastLength(out)).trimEnd()}…`;
    out += segment;
  }
  return out;
}
const lastLength = (text) => [...letters.segment(text.slice(-24))].at(-1)?.segment.length || 1;

/** Lower case, without accents, words separated by one space: what people type compares best with this. */
export const simple = (value) => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
