// Closing something for one person so that only they can open it: HPKE in its base mode (RFC 9180) with X25519, HKDF-SHA256 and
// ChaCha20-Poly1305, made of what Node brings along. The tests hold it against the values printed in the RFC, section A.2.1.
import { createCipheriv, createDecipheriv, createHmac, createPrivateKey, createPublicKey, diffieHellman, randomBytes } from 'node:crypto';

const RAW = 32, NONCE = 12, TAG = 16, VERSION = Buffer.from('HPKE-v1'), NOTHING = Buffer.alloc(0), CIPHER = 'chacha20-poly1305';
const two = (n) => Buffer.from([n >> 8, n & 255]);
const KEM = Buffer.concat([Buffer.from('KEM'), two(0x20)]), SUITE = Buffer.concat([Buffer.from('HPKE'), two(0x20), two(1), two(3)]);
const WRAP = [Buffer.from('302e020100300506032b656e04220420', 'hex'), Buffer.from('302a300506032b656e032100', 'hex')]; // what stands before the 32 bytes of a key, RFC 8410
const secretKey = (raw) => createPrivateKey({ key: Buffer.concat([WRAP[0], raw]), format: 'der', type: 'pkcs8' });
const publicKey = (raw) => createPublicKey({ key: Buffer.concat([WRAP[1], raw]), format: 'der', type: 'spki' });
const publicOf = (secret) => createPublicKey(secretKey(secret)).export({ format: 'der', type: 'spki' }).subarray(-RAW);

const hmac = (key, ...parts) => createHmac('sha256', key).update(Buffer.concat(parts)).digest();
function expand(prk, info, length) {
  const blocks = [];
  for (let i = 1, last = NOTHING; blocks.length * RAW < length; i++) blocks.push((last = hmac(prk, last, info, Buffer.from([i]))));
  return Buffer.concat(blocks).subarray(0, length);
}
const labelled = (suite) => ({
  extract: (salt, label, ikm) => hmac(salt.length ? salt : Buffer.alloc(RAW), VERSION, suite, Buffer.from(label), ikm),
  expand: (prk, label, info, length) => expand(prk, Buffer.concat([two(length), VERSION, suite, Buffer.from(label), info]), length),
});
const kem = labelled(KEM), suite = labelled(SUITE);

/** The pair of keys that belongs to these secret bytes, always the same.  @returns {{secret:Buffer, open:Buffer}} open: the half that others may know */
export function pairFrom(seed) {
  const secret = kem.expand(kem.extract(NOTHING, 'dkp_prk', seed), 'sk', NOTHING, RAW);
  return { secret, open: publicOf(secret) };
}
const sharedOf = (dh, context) => kem.expand(kem.extract(NOTHING, 'eae_prk', dh), 'shared_secret', context, RAW);
function schedule(shared, info) {
  const context = Buffer.concat([Buffer.from([0]), suite.extract(NOTHING, 'psk_id_hash', NOTHING), suite.extract(NOTHING, 'info_hash', info)]);
  const secret = suite.extract(shared, 'secret', NOTHING);
  return { key: suite.expand(secret, 'key', context, RAW), nonce: suite.expand(secret, 'base_nonce', context, NONCE) };
}

/** @param {Buffer} to the open key of the one who may read  @param {{info:Buffer, about?:Buffer, once?:{secret:Buffer, open:Buffer}}} o  about: is not hidden, but cannot be changed
 *    either; once: the pair for this one letter, given only by the test with the values of the RFC  @returns {Buffer} 32 bytes, then the closed text */
export function closeFor(to, text, { info, about = NOTHING, once = pairFrom(randomBytes(RAW)) }) {
  const dh = diffieHellman({ privateKey: secretKey(once.secret), publicKey: publicKey(to) });
  const { key, nonce } = schedule(sharedOf(dh, Buffer.concat([once.open, to])), info), cipher = createCipheriv(CIPHER, key, nonce, { authTagLength: TAG });
  cipher.setAAD(about, { plaintextLength: text.length });
  return Buffer.concat([once.open, cipher.update(text), cipher.final(), cipher.getAuthTag()]);
}
/** Throws when it was closed for somebody else, or changed on the way. */
export function openWith(mine, letter, { info, about = NOTHING }) {
  if (letter.length < RAW + TAG) throw new Error('This letter is too short.');
  const once = letter.subarray(0, RAW), dh = diffieHellman({ privateKey: secretKey(mine.secret), publicKey: publicKey(once) });
  const { key, nonce } = schedule(sharedOf(dh, Buffer.concat([once, mine.open])), info), text = letter.subarray(RAW, -TAG), cipher = createDecipheriv(CIPHER, key, nonce, { authTagLength: TAG });
  cipher.setAAD(about, { plaintextLength: text.length });
  cipher.setAuthTag(letter.subarray(-TAG));
  return Buffer.concat([cipher.update(text), cipher.final()]);
}
