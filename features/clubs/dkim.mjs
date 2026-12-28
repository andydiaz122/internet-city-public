// Checks the signature that a mail server has put on a mail (DKIM, RFC 6376: relaxed and simple, rsa-sha256 and ed25519-sha256).
// Who asks for the public key is given from outside, so that a test never asks the internet.
// The signature covers the head of the mail and a hash of its text. So the lines it covers can be checked without the text, somewhere else.
import crypto from 'node:crypto';

const MOST = 6, SHORTEST_KEY = 1024; // signatures looked at in one mail; bits, RFC 8301
const HOST = /^(?=.{1,253}$)[a-z0-9_]([a-z0-9_-]{0,62})(\.[a-z0-9_]([a-z0-9_-]{0,62}))*$/i;
const bodyEnd = (b) => { let end = b.length; while (end >= 2 && b[end - 2] === '\r' && b[end - 1] === '\n') end -= 2; return b.slice(0, end); };
const relaxedHeader = (raw) => { const i = raw.indexOf(':'); return `${raw.slice(0, i).trim().toLowerCase()}:${raw.slice(i + 1).replace(/\r\n(?=[ \t])/g, '').replace(/[ \t]+/g, ' ').trim()}`; };
const relaxedBody = (b) => { const t = bodyEnd(b.replace(/[ \t]+/g, ' ').replace(/ (?=\r\n)/g, '')); return t ? `${t}\r\n` : ''; };
const simpleBody = (b) => `${bodyEnd(b)}\r\n`;
const tags = (v) => Object.fromEntries(v.replace(/\r\n[ \t]+/g, ' ').split(';').map((p) => p.trim()).filter(Boolean).map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).replace(/\s+/g, '')]; }));
export const under = (host, domain) => host === domain || host.endsWith(`.${domain}`);

function keyOf(record, algorithm) {
  const der = Buffer.from(record.p, 'base64'), ed = algorithm === 'ed25519-sha256';
  const key = crypto.createPublicKey(ed ? { key: { kty: 'OKP', crv: 'Ed25519', x: der.toString('base64url') }, format: 'jwk' } : { key: der, format: 'der', type: 'spki' });
  if (!ed && (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < SHORTEST_KEY)) throw new Error('too short');
  return key;
}
const nameOf = (field) => field.slice(0, field.indexOf(':')).trim().toLowerCase();
async function check(field, fields, body, resolveTxt, seconds, wants) {
  const t = tags(field.slice(field.indexOf(':') + 1)), [ch, cb = 'simple'] = (t.c || 'simple/simple').toLowerCase().split('/');
  const r = { domain: String(t.d ?? '').toLowerCase(), selector: t.s ?? '', covers: String(t.h ?? '').toLowerCase().split(':').map((name) => name.trim()), ends: t.x ? Number(t.x) * 1000 : Infinity, head: '', ok: false, unanswered: false, why: '' }, no = (why, more) => Object.assign(r, { why }, more);
  if (t.v !== '1' || !t.b || !t.bh || !HOST.test(r.domain) || !HOST.test(r.selector)) return no('The signature is damaged.');
  if (!wants(r.domain)) return no('It is the signature of somebody else.'); // and nobody is asked for a key that does not matter
  if (!['rsa-sha256', 'ed25519-sha256'].includes(t.a)) return no('The signature is of a kind that is no longer safe.');
  if (!['simple', 'relaxed'].includes(ch) || !['simple', 'relaxed'].includes(cb)) return no('The signature is damaged.');
  if (t.i && !under(t.i.toLowerCase().split('@').at(-1), r.domain)) return no('The signature names somebody else than its domain.');
  if ('l' in t) return no('Only a part of the mail is signed, so anybody could have added to it.');
  if (t.x && !(seconds <= Number(t.x))) return no('The signature has run out.');
  if (body !== null && crypto.createHash('sha256').update((cb === 'relaxed' ? relaxedBody : simpleBody)(body), 'latin1').digest('base64') !== t.bh) return no('The text of the mail was changed after it was signed, or a part of it is missing.');
  const left = fields.map((_, i) => i).reverse(), signed = []; // each name takes the last one that is not used yet
  for (const name of r.covers) { const i = left.findIndex((n) => nameOf(fields[n]) === name); if (i >= 0) signed.push(...left.splice(i, 1)); }
  r.head = fields.filter((f, i) => f === field || signed.includes(i)).join('\r\n');
  const canon = ch === 'relaxed' ? relaxedHeader : (x) => x, data = Buffer.from([...signed.map((i) => fields[i]), field.replace(/([;\s]b=)[^;]*/, '$1')].map(canon).join('\r\n'), 'latin1');
  let record;
  try { record = (await resolveTxt(`${r.selector}._domainkey.${r.domain}`)).map((x) => tags(x.join(''))).find((x) => 'p' in x); } catch (error) {
    if (!['ENOTFOUND', 'ENODATA'].includes(error.code)) return no(`The key of ${r.domain} could not be asked for just now.`, { unanswered: true });
  }
  if (!record?.p) return no(`${r.domain} does not publish the key to this signature, or has taken it back.`);
  if (record.t?.split(':').includes('y')) return no(`${r.domain} says itself that it is only trying its signatures.`);
  let key;
  try { key = keyOf(record, t.a); } catch { return no(`The key that ${r.domain} publishes cannot be used or is too short to be safe.`); }
  const sign = Buffer.from(t.b, 'base64');
  r.ok = t.a === 'ed25519-sha256' ? crypto.verify(null, crypto.createHash('sha256').update(data).digest(), key, sign) : crypto.verify('sha256', data, key, sign);
  return r.ok ? r : no('The signature does not fit. Something in the mail was changed after it was signed.');
}
/** @param {string} raw the whole mail, one character for each byte; with headOnly only its head, and then nothing is said about its text
 *  @param {{resolveTxt:Function, now?:number, headOnly?:boolean, wants?:(domain:string)=>boolean}} o  wants: whose signature matters
 *  @returns {Promise<{domain, selector, covers, ends, head, ok, unanswered, why}[]>} head: the signature and the lines it covers, nothing else; ends: when it runs out */
export async function checkDkim(raw, { resolveTxt, now = Date.now(), headOnly = false, wants = () => true }) {
  const mail = raw.replace(/\r?\n/g, '\r\n') + (headOnly ? '\r\n\r\n' : ''), cut = mail.indexOf('\r\n\r\n');
  if (cut < 0) return [];
  const fields = mail.slice(0, cut).split(/\r\n(?![ \t])/), found = [];
  for (const field of fields.filter((f) => /^dkim-signature[ \t]*:/i.test(f)).slice(0, MOST)) found.push(await check(field, fields, headOnly ? null : mail.slice(cut + 4), resolveTxt, now / 1000, wants));
  return found;
}
