// Whether a page lets another page show it in a frame, read from its answer the way Chrome reads it.
// X-Frame-Options: https://html.spec.whatwg.org/multipage/document-lifecycle.html#the-x-frame-options-header
// frame-ancestors: https://www.w3.org/TR/CSP3/#directive-frame-ancestors
// Rules in a <meta> tag and in Content-Security-Policy-Report-Only do not count in browsers, so they do not count here.
const SCHEME_SOURCE = /^([a-z][a-z0-9+.-]*):$/i;
const HOST_SOURCE = /^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*|(?:\*\.)?[a-z0-9_-]+(?:\.[a-z0-9_-]+)*)(?::(\d+|\*))?(\/.*)?$/i;
const DEFAULT_PORT = { http: '80', https: '443' };

/** @param {Record<string, string|undefined>} headers as Node gives them: several headers of one name joined with commas
 *  @param {{page:string, ancestor:string}} o page: the address that answered; ancestor: origin of the page around the frame
 *  @returns {{allowed:boolean, rule:'frame-ancestors'|'x-frame-options'|null}} rule: what decided, null when the page says nothing */
export function framing(headers, { page, ancestor }) {
  const around = parts(ancestor), framed = parts(page);
  const lists = ancestorLists(headers['content-security-policy']);
  // Where frame-ancestors is present the older header is ignored, even a stricter one. Every policy has to agree.
  if (lists.length) return { allowed: lists.every((list) => list.some((source) => admits(source, around, framed))), rule: 'frame-ancestors' };
  const wishes = new Set(split(headers['x-frame-options']));
  if (!wishes.size) return { allowed: true, rule: null };
  // Contradicting values refuse everybody; a value browsers do not know (such as ALLOW-FROM) refuses nobody.
  const known = ['deny', 'sameorigin', 'allowall'].filter((w) => wishes.has(w));
  const forbids = wishes.size > 1 ? known.length > 0 : known[0] === 'deny' || (known[0] === 'sameorigin' && !sameOrigin(around, framed));
  return { allowed: !forbids, rule: 'x-frame-options' };
}

const split = (header) => (header === undefined ? [] : String(header).split(',').map((v) => v.trim().toLowerCase()));

/** The frame-ancestors list of every policy that has one. Within a policy the first directive of a name counts. */
function ancestorLists(header) {
  return String(header ?? '').split(',').flatMap((policy) => {
    const words = policy.split(';').map((d) => d.trim().split(/[\t\n\f\r ]+/)).find(([name]) => name.toLowerCase() === 'frame-ancestors');
    return words ? [words.slice(1)] : [];
  });
}

function parts(address) {
  const url = new URL(address), scheme = url.protocol.slice(0, -1);
  return { scheme, host: url.hostname.toLowerCase(), port: url.port || DEFAULT_PORT[scheme] };
}
const sameOrigin = (a, b) => a.scheme === b.scheme && a.host === b.host && a.port === b.port;
const schemeFits = (wanted, got) => wanted === got || (wanted === 'http' && got === 'https');

function admits(source, around, framed) {
  if (source === '*') return true;
  if (source.toLowerCase() === "'self'") return sameOrigin(around, framed);
  const scheme = source.match(SCHEME_SOURCE);
  if (scheme) return schemeFits(scheme[1].toLowerCase(), around.scheme);
  const match = source.match(HOST_SOURCE);
  if (!match) return false;
  const [, wanted, host, port, path] = match;
  if (path && path !== '/') return false; // an origin has no path, so a source with one never fits
  // Without a scheme the framed page's own scheme is meant, so an https page that lists a bare host does not admit an http page.
  if (!schemeFits((wanted || framed.scheme).toLowerCase(), around.scheme)) return false;
  const name = host.toLowerCase();
  if (name !== '*' && name !== around.host && !(name.startsWith('*.') && around.host.endsWith(name.slice(1)))) return false;
  if (port === '*' || port === around.port) return true;
  return !port && around.port === DEFAULT_PORT[around.scheme];
}
