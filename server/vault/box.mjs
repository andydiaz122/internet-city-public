// Closed boxes: bytes that only the holder of the key can read, and that nobody can change or swap without being noticed.
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';

const MARK = Buffer.from('ICV1'), CIPHER = 'aes-256-gcm', NONCE = 12, TAG = 16, SALT = 16;
const WORK = { N: 2 ** 17, r: 8, p: 1, maxmem: 2 ** 28 }; // about a third of a second for every guess at a password
const stretch = (password, salt) => promisify(scrypt)(password.normalize('NFKC'), salt, 32, WORK);

export const newKey = () => randomBytes(32);
/** A key for one purpose only, so that no two boxes share one. */
const keyFor = (key, label) => Buffer.from(hkdfSync('sha256', key, MARK, label, 32));

/** @param {Buffer} key 32 bytes  @param {string} label what the box is: opened under any other name it stays shut */
export function close(key, label, bytes) {
  const nonce = randomBytes(NONCE), cipher = createCipheriv(CIPHER, keyFor(key, label), nonce).setAAD(Buffer.from(label));
  const inside = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([MARK, nonce, cipher.getAuthTag(), inside]);
}

/** Throws when the key is another one, or when a single byte is not as it was. */
export function open(key, label, box) {
  if (box.length < MARK.length + NONCE + TAG || !box.subarray(0, MARK.length).equals(MARK)) throw new Error('not one of our boxes');
  const at = MARK.length, nonce = box.subarray(at, at + NONCE), tag = box.subarray(at + NONCE, at + NONCE + TAG);
  const decipher = createDecipheriv(CIPHER, keyFor(key, label), nonce, { authTagLength: TAG }).setAAD(Buffer.from(label)).setAuthTag(tag);
  return Buffer.concat([decipher.update(box.subarray(at + NONCE + TAG)), decipher.final()]);
}

/** A file name that tells a stranger nothing, not even which sources somebody has plugged in. */
export const nameOf = (key, label) => `${createHmac('sha256', keyFor(key, 'names')).update(label).digest('hex').slice(0, 32)}.box`;

/** For taking along: a box that opens with a password instead of a key. */
export async function closeWith(password, label, bytes) {
  const salt = randomBytes(SALT);
  return Buffer.concat([salt, close(await stretch(password, salt), label, bytes)]);
}
export const openWith = async (password, label, box) => open(await stretch(password, box.subarray(0, SALT)), label, box.subarray(SALT));
