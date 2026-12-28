// How an address is printed. The host is the only part of an address that says who you are dealing with, so it is black
// and never loses its end; everything around it is in the second ink. Names in other scripts are also shown the way
// machines write them (xn--...), because a letter from another alphabet can look exactly like one of ours.
import { el } from './dom.js';
import { plain } from './words.js';

const LONGEST_HOST = 46, LONGEST_CODE = 60, LONGEST_REST = 220;

/** The letters behind one label of a host name (RFC 3492), or the label itself when it is not written that way. */
export function fromPunycode(label) {
  if (!/^xn--/i.test(label)) return label;
  const code = label.slice(4).toLowerCase(), dash = code.lastIndexOf('-');
  if (!code) return label;
  const out = dash > 0 ? [...code.slice(0, dash)].map((c) => c.codePointAt(0)) : [];
  let n = 128, i = 0, bias = 72;
  for (let at = dash > 0 ? dash + 1 : 0; at < code.length;) {
    const before = i;
    for (let weight = 1, k = 36; ; k += 36) {
      if (at >= code.length) return label;
      const c = code.charCodeAt(at++), digit = c >= 97 && c <= 122 ? c - 97 : c >= 48 && c <= 57 ? c - 22 : 36;
      if (digit > 35) return label;
      i += digit * weight;
      const limit = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
      if (digit < limit) break;
      weight *= 36 - limit;
      if (weight > 2 ** 40) return label;
    }
    const size = out.length + 1;
    let delta = before === 0 ? Math.floor((i - before) / 700) : (i - before) >> 1;
    delta += Math.floor(delta / size);
    let k = 0;
    for (; delta > 455; k += 36) delta = Math.floor(delta / 35);
    bias = k + Math.floor((36 * delta) / (delta + 38));
    n += Math.floor(i / size);
    i %= size;
    if (n > 0x10ffff) return label;
    out.splice(i++, 0, n);
  }
  const text = String.fromCodePoint(...out);
  return plain(text, 64) === text && !/[\s./?#@:\\]/u.test(text) ? text : label;
}

/** Percent signs back into letters, but only letters: a decoded slash, space or arrow could rearrange what you read. */
function readable(path) {
  return path.replace(/(?:%[0-9a-f]{2})+/gi, (run) => {
    let text;
    try { text = decodeURIComponent(run); } catch { return run; }
    return [...text].map((c) => (/[\p{L}\p{M}\p{N}]/u.test(c) ? c : encodeURIComponent(c))).join('');
  });
}

/** @returns {{scheme:string, host:string, code:string, rest:string}} `code` is the xn-- form when the host has one */
export function addressParts(address) {
  const text = plain(address, 4000);
  const own = /^internet:\/\/([^/?#]*)(.*)$/i.exec(text);
  if (own) return { scheme: 'internet://', host: own[1], code: '', rest: own[2] };
  let url = null;
  try { url = new URL(text); } catch { /* not a full address: print what we were given */ }
  if (!url || !url.hostname) return { scheme: '', host: url ? '' : text, code: '', rest: url ? text : '' };
  const machine = url.hostname, human = machine.split('.').map(fromPunycode).join('.');
  const path = readable(`${url.pathname}${url.search}${url.hash}`);
  return { scheme: `${url.protocol}//`, host: human, code: human === machine ? '' : machine, rest: `${url.port ? `:${url.port}` : ''}${path === '/' ? '' : path}` };
}

/** A long host loses its beginning, never its end: "paypal.com.signin.example" must not be cut to "paypal.com...". */
function endOf(host, longest = LONGEST_HOST) {
  if (host.length <= longest) return host;
  const tail = host.slice(-longest), dot = tail.indexOf('.');
  return `…${dot >= 0 && dot < tail.length - 12 ? tail.slice(dot) : tail}`;
}

// Each part between two dots or slashes keeps to itself, so that letters written from right to left cannot change the order of the parts.
const apart = (text, mark) => text.split(mark).flatMap((part, i) => [i ? mark : null, part && el('bdi', {}, part)]);

/** @param {{brief?:boolean, only?:boolean}} o brief: for lines of prose, without https:// and www.; only: nothing but the host */
export function printAddress(address, { brief = false, only = false } = {}) {
  const { scheme, host, code, rest: path } = addressParts(address), rest = only ? '' : path;
  const lead = brief && (scheme === 'https://' || scheme === 'internet://') ? '' : scheme;
  const name = brief ? host.replace(/^www\.(?=[^.]+\.)/i, '') : host;
  return el('span', { class: 'address', dir: 'ltr', translate: 'no' },
    lead && el('span', { class: 'second' }, lead),
    name && el('span', { class: 'host' }, apart(endOf(name), '.')),
    code && el('span', { class: 'code' }, el('bdi', {}, endOf(brief ? code.replace(/^www\./, '') : code, LONGEST_CODE))),
    rest && el('span', { class: 'second rest' }, apart(plain(rest, LONGEST_REST), '/')));
}

/** Every line that prints an address and may be too short for it carries the class `fits`. Where the host would not be there whole,
 *  first everything around it goes (`lean`). If that is not enough, of a host with two forms the one machines write stays, because
 *  the other could be a look-alike, and it loses its beginning (`squeezed`). */
export function fitHost(line) {
  line.classList.remove('lean', 'squeezed');
  if (!line.clientWidth || whole(line)) return;
  line.classList.add('lean');
  if (!whole(line)) line.classList.replace('lean', 'squeezed');
}
export function fitHosts(root) { for (const line of root.querySelectorAll('.fits')) fitHost(line); }

function whole(line) {
  const { paddingRight, fontSize } = getComputedStyle(line), end = line.getBoundingClientRect().right - parseFloat(paddingRight) + 0.5;
  const all = document.createRange();
  all.selectNodeContents(line);
  const dots = all.getBoundingClientRect().right > end ? parseFloat(fontSize) : 0; // "..." takes its place from what stands before it
  // A part that has a line of its own takes care of itself.
  return [...line.querySelectorAll('.host, .code')].every((n) => !n.getClientRects().length || getComputedStyle(n).display === 'block' || n.getBoundingClientRect().right <= end - dots);
}

/** The same as plain text, for labels that are read aloud. */
export function sayAddress(address) {
  const { host, code, rest } = addressParts(address);
  return `${host.replace(/^www\./, '')}${code ? ` (${code})` : ''}${plain(rest, 60)}`;
}
