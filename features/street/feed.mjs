// Reads RSS 2.0, RSS 1.0 and Atom. It walks once from the first character to the last and keeps a list of the tags that are open, so
// nothing nested, unclosed or endless can fool it or keep it busy. Entities a document declares for itself are never followed.
import { decodeEntities } from '../../server/entities.mjs';
import { plainText } from '../../server/feeds/html.mjs';

const MOST = { items: 300, text: 20_000 };
const NAME = /[^\s/>=]{1,80}/y, SPACE = /\s/;

/** The pieces of a document: { text }, { open, attributes, alone } or { close }. */
function* pieces(xml) {
  for (let i = 0; i < xml.length;) {
    const at = xml.indexOf('<', i);
    if (at !== i) yield { text: decodeEntities(xml.slice(i, at < 0 ? xml.length : at)) };
    if (at < 0) return;
    const skip = (start, end) => { if (!xml.startsWith(start, at)) return false; const stop = xml.indexOf(end, at + start.length); i = stop < 0 ? xml.length : stop + end.length; return true; };
    if (xml.startsWith('<![CDATA[', at)) { const end = xml.indexOf(']]>', at + 9); yield { text: xml.slice(at + 9, end < 0 ? xml.length : end) }; i = end < 0 ? xml.length : end + 3; continue; }
    if (skip('<!--', '-->') || skip('<?', '?>')) continue;
    if (xml.startsWith('<!', at)) { i = endOfDoctype(xml, at); continue; }
    const closes = xml[at + 1] === '/';
    NAME.lastIndex = at + (closes ? 2 : 1);
    const name = NAME.exec(xml)?.[0];
    if (!name) { i = at + 1; continue; }
    const { attributes, end, alone } = tagFrom(xml, NAME.lastIndex);
    if (end < 0) return;
    yield closes ? { close: local(name) } : { open: local(name), attributes, alone };
    i = end + 1;
  }
}
const local = (name) => name.slice(name.lastIndexOf(':') + 1).toLowerCase();
/** <!DOCTYPE … [ … ]> with whatever it declares: skipped, not read. */
function endOfDoctype(xml, at) {
  const shut = xml.indexOf('>', at), inner = xml.indexOf('[', at);
  if (inner < 0 || (shut >= 0 && shut < inner)) return shut < 0 ? xml.length : shut + 1;
  const end = xml.indexOf(']', inner), after = end < 0 ? -1 : xml.indexOf('>', end);
  return after < 0 ? xml.length : after + 1;
}
function tagFrom(xml, from) {
  const attributes = {};
  for (let i = from; i < xml.length;) {
    const c = xml[i];
    if (c === '>') return { attributes, end: i, alone: xml[i - 1] === '/' };
    if (SPACE.test(c) || c === '/' || c === '=') { i++; continue; }
    NAME.lastIndex = i;
    const name = NAME.exec(xml)?.[0];
    if (!name) { i++; continue; }
    i = NAME.lastIndex;
    while (SPACE.test(xml[i] ?? '')) i++;
    if (xml[i] !== '=') continue;
    i++;
    while (SPACE.test(xml[i] ?? '')) i++;
    const quote = xml[i];
    if (quote !== '"' && quote !== "'") continue;
    const end = xml.indexOf(quote, i + 1);
    if (end < 0) break;
    attributes[local(name)] ??= decodeEntities(xml.slice(i + 1, end), { attribute: true });
    i = end + 1;
  }
  return { attributes, end: -1, alone: false };
}

/** Every item or entry as what lies directly in it: name -> [{ text, attributes, within: name -> text }]. */
function entries(xml, most) {
  const open = [], found = [];
  let item = null, depth = 0, field = null;
  for (const piece of pieces(xml)) {
    if (piece.text !== undefined) {
      if (!field) continue;
      field.text += piece.text.slice(0, MOST.text - field.text.length);
      const inner = open[depth + 1];
      if (inner) field.within[inner] = `${field.within[inner] ?? ''}${piece.text}`.slice(0, 500);
    } else if (piece.open) {
      const { open: name, attributes, alone } = piece;
      if (!item && (name === 'item' || name === 'entry')) { if (alone) continue; item = new Map(); open.push(name); depth = open.length; continue; }
      if (item && open.length === depth) { const one = { text: '', attributes, within: {} }; item.set(name, [...(item.get(name) ?? []), one]); field = alone ? null : one; } else if (item && field) field.inner = [...(field.inner ?? []), { name, attributes }].slice(0, 40);
      if (!alone && open.length < 5000) open.push(name);
    } else {
      const at = open.lastIndexOf(piece.close);
      if (at < 0) continue; // closes what was never opened
      open.length = at;
      if (item && at < depth) { found.push(item); item = field = null; if (found.length >= most) return found; } else if (item && at === depth) field = null;
    }
  }
  return found;
}

const isWeb = (url) => /^https?:\/\//i.test(url ?? '');
/** The first picture in a piece of HTML that is meant to be seen. */
function pictureIn(html) {
  for (const { open, attributes } of pieces(html.slice(0, MOST.text))) if (open === 'img' && isWeb(attributes.src) && !(Number(attributes.width) < 80) && !(Number(attributes.height) < 80)) return attributes.src;
  return null;
}
/** "jane@example.com (Jane)" is Jane; an address for letters is nobody's name. */
const nameIn = (text) => { const words = text.replace(/\s+/g, ' ').trim(), inside = /^\S+@\S+\s*\((.{1,100})\)$/.exec(words)?.[1]; return inside ?? (/\S+@\S+\.\S+/.test(words) ? words.replace(/<?\S+@\S+\.\S+>?/g, '').trim() : words); };
const dateIn = (text) => { const at = Date.parse(text.trim()); return Number.isFinite(at) ? new Date(at).toISOString() : null; };

/** @returns {{title:string, url:string, at:string|null, author:string, text:string, image:string|null, id:string}[]} plain words only */
export function readFeed(xml, { most = MOST.items } = {}) {
  return entries(xml, Math.min(most, MOST.items)).map((item) => {
    const all = (name) => item.get(name) ?? [], first = (...names) => names.flatMap(all).map((f) => f.text.trim()).find(Boolean) ?? '';
    const words = (html) => plainText(html).text.replace(/\s+/g, ' ').trim();
    const links = all('link'), atom = links.find((l) => isWeb(l.attributes.href) && (l.attributes.rel ?? 'alternate') === 'alternate'), guid = all('guid')[0];
    const url = [atom?.attributes.href, ...links.map((l) => l.text.trim()), guid?.attributes.ispermalink !== 'false' && guid?.text.trim(), first('url')].find(isWeb) ?? '';
    const pictures = [...['content', 'thumbnail', 'enclosure'].flatMap(all).filter((f) => isWeb(f.attributes.url) && (/^image/.test(f.attributes.type ?? f.attributes.medium ?? '') || (!f.attributes.type && !f.attributes.medium && !f.text.trim()))).map((f) => f.attributes.url), first('imageurl')];
    const body = first('encoded', 'content', 'description', 'summary');
    const author = all('author').map((f) => f.within.name?.trim() || f.text).concat(all('creator').map((f) => f.text)).map((t) => nameIn(words(t))).find(Boolean) ?? '';
    return { title: words(first('plaintitle', 'title')), url, at: ['pubdate', 'published', 'date', 'updated', 'createdate'].map((n) => dateIn(first(n))).find(Boolean) ?? null, author, text: words(first('description', 'summary', 'encoded', 'content')).slice(0, 600), image: pictures.find(isWeb) ?? pictureIn(body), id: first('guid', 'id') || url };
  }).filter((item) => item.title && item.url);
}
