// Reads the little bit of HTML that networks send inside their answers and gives back plain text and the links in it.
// Nothing of the HTML itself survives. It runs once from front to back and stops when there is more text than any post has,
// so no answer can keep it busy.
import { decodeEntities } from '../entities.mjs';

const ENOUGH = 25_000; // characters; shape.mjs shows at most 20 000 and says so

const BLOCKS = new Set(['p', 'div', 'blockquote', 'ul', 'ol', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const UNSEEN = new Set(['script', 'style', 'template', 'title']);
const NAME = /<\/?([a-z][a-z0-9-]*)/iy;

function* pieces(html) {
  let i = 0;
  while (i < html.length) {
    const open = html.indexOf('<', i);
    if (open !== i) yield { words: html.slice(i, open < 0 ? html.length : open) };
    if (open < 0) return;
    if (html.startsWith('<!--', open)) { const end = html.indexOf('-->', open + 4); if (end < 0) return; i = end + 3; continue; }
    NAME.lastIndex = open;
    const name = NAME.exec(html)?.[1].toLowerCase();
    if (!name) { yield { words: '<' }; i = open + 1; continue; }
    const end = endOfTag(html, NAME.lastIndex);
    if (end < 0) return; // a tag that never ends hides the rest, as in a browser
    yield { name, closes: html[open + 1] === '/', inside: html.slice(NAME.lastIndex, end) };
    i = end + 1;
  }
}

function endOfTag(html, from) {
  let quote = '';
  for (let i = from; i < html.length; i++) {
    const c = html[i];
    if (quote) { if (c === quote) quote = ''; } else if (c === '>') return i; else if (c === '"' || c === "'") quote = c;
  }
  return -1;
}

function attributes(inside) {
  const found = {};
  for (const [, name, a, b, c] of inside.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>=]+)))?/g)) found[name.toLowerCase()] ??= decodeEntities(a ?? b ?? c ?? '', { attribute: true });
  return found;
}

/** @param {string} html
 *  @param {{link?:(anchor:{href:string, text:string, classes:string[]})=>({url:string|null, text?:string}|null)}} o
 *    link: what becomes of an anchor. null: only its words stay.  @returns {{text:string, links:{url:string, text:string, at:number}[]}} */
export function plainText(html, { link = ({ href, text }) => ({ url: href, text }) } = {}) {
  let text = '', owed = 0, unseen = 0, typed = 0, anchor = null;
  const links = [], open = [];

  function say(words) {
    if (!words || unseen) return;
    if (!typed) words = words.replace(/[ \t\r\n\f]+/g, ' ');
    if (!typed && (owed || !text || text.endsWith('\n') || text.endsWith(' '))) words = words.replace(/^ /, '');
    if (!words) return;
    pay();
    text += words;
  }
  const breakLine = (lines) => { owed = Math.max(owed, lines); };
  function pay() { // line ends are only written once something follows them
    if (owed && text) text = `${withoutEnd(text, ' \n')}${'\n'.repeat(owed)}`;
    owed = 0;
  }
  function endAnchor() {
    if (!anchor) return;
    const { at, href, classes } = anchor, words = text.slice(at);
    anchor = null;
    if (!words.trim()) return;
    const kept = link({ href, text: words, classes });
    if (!kept) return;
    const label = kept.text ?? words;
    text = text.slice(0, at) + label;
    if (kept.url) links.push({ url: kept.url, text: label, at });
  }

  for (const piece of pieces(html)) {
    if (text.length > ENOUGH) break;
    if (piece.words !== undefined) { say(decodeEntities(piece.words)); continue; }
    const { name, closes, inside } = piece;
    if (name === 'br') { if (!unseen && text) { pay(); text = `${withoutEnd(text, ' ')}\n`; } continue; }
    if (name === 'a') { endAnchor(); if (!closes) { const { href = '', class: c = '' } = attributes(inside); pay(); anchor = { at: text.length, href, classes: c.split(/\s+/) }; } continue; }
    if (name === 'li' && !closes) { breakLine(1); say('\u2022 '); continue; }
    if (BLOCKS.has(name)) { breakLine(2); if (name === 'pre') typed = Math.max(0, typed + (closes ? -1 : 1)); continue; }
    if (UNSEEN.has(name)) { unseen = Math.max(0, unseen + (closes ? -1 : 1)); continue; }
    if (name !== 'span') continue;
    // Mastodon wraps the parts of an address nobody needs to read, and marks where it was shortened.
    if (!closes) { const classes = (attributes(inside).class || '').split(/\s+/); const hides = classes.includes('invisible'); open.push({ hides, shortened: classes.includes('ellipsis') }); if (hides) unseen++; continue; }
    const span = open.pop();
    if (span?.hides) unseen--;
    if (span?.shortened) say('\u2026');
  }
  endAnchor();
  return { text: withoutEnd(text, ' \n'), links };
}

function withoutEnd(text, signs) {
  let end = text.length;
  while (end && signs.includes(text[end - 1])) end--;
  return text.slice(0, end);
}
