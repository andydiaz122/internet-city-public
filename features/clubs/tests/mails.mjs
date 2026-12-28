// Mails for the tests, signed with a key that is made here and lives only as long as the test. The university does not exist.
import crypto from 'node:crypto';

export const CODE = 'K7QM2XNP4RTB6WYC', AT = Date.parse('2026-12-23T17:30:00Z');
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), short = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 }), ed = crypto.generateKeyPairSync('ed25519');
const spki = (key) => key.export({ type: 'spki', format: 'der' }).toString('base64');
export const KEYS = { k1: `v=DKIM1; k=rsa; p=${spki(publicKey)}`, short: `v=DKIM1; p=${spki(short.publicKey)}`, ed: `v=DKIM1; k=ed25519; p=${Buffer.from(ed.publicKey.export({ format: 'jwk' }).x, 'base64url').toString('base64')}`, gone: 'v=DKIM1; p=', trying: `v=DKIM1; t=y; p=${spki(publicKey)}`, junk: 'v=DKIM1; p=AAAA' };
/** What the names of the keys lead to. Every other name does not exist. */
export function resolver({ silent = false } = {}) {
  const asked = [];
  return Object.assign(async (name) => {
    asked.push(name);
    const [selector, mark, ...host] = name.split('.');
    if (silent) throw Object.assign(new Error('timeout'), { code: 'ETIMEOUT' });
    if (mark !== '_domainkey' || !['uni.example', 'mailer.example', 'uni-exams.example', 'evil.uni.example'].includes(host.join('.')) || !KEYS[selector]) throw Object.assign(new Error('none'), { code: 'ENOTFOUND' });
    const text = KEYS[selector]; // long ones come in pieces of 255 letters
    return [['some other note'], text.match(/.{1,255}/g)];
  }, { asked });
}
const relax = (f) => { const i = f.indexOf(':'); return `${f.slice(0, i).toLowerCase()}:${f.slice(i + 1).replace(/[ \t]+/g, ' ').trim()}`; };
export function sign(fields, { d = 'uni.example', s = 'k1', h = ['from', 'to', 'subject', 'date'], body = '\r\n', extra = '', a = 'rsa-sha256', simple = false } = {}) {
  const canon = simple ? (x) => x : relax, text = simple ? `${body.replace(/(\r\n)*$/, '')}\r\n` : body.trim() ? body : '';
  const bare = `DKIM-Signature: v=1; a=${a}; c=${simple ? 'simple/simple' : 'relaxed/relaxed'}; d=${d}; s=${s};${extra} h=${h.join(':')}; bh=${crypto.createHash('sha256').update(text).digest('base64')}; b=`;
  const data = Buffer.from([...h.map((n) => fields.find((f) => f.toLowerCase().startsWith(`${n}:`))).filter(Boolean).map(canon), canon(bare)].join('\r\n'), 'latin1');
  const signature = s === 'ed' ? crypto.sign(null, crypto.createHash('sha256').update(data).digest(), ed.privateKey) : crypto.sign('sha256', data, s === 'short' ? short.privateKey : privateKey);
  return `${[bare + signature.toString('base64'), ...fields].join('\r\n')}\r\n\r\n${body}`;
}
export const fields = (x = {}) => [`From: ${x.from ?? 'Ada Invented <ada@uni.example>'}`, 'To: ada@home.example', `Subject: ${x.subject ?? CODE}`, `Date: ${x.date ?? 'Wed, 23 Dec 2026 12:20:00 -0500'}`];
export { short };
