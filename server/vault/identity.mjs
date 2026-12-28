// One person, as many names as there are places: every world and every club knows the visitor by a key of its own, so two of them
// cannot find out that they know the same person. All of these keys grow from one secret seed, which lies in the vault and never
// leaves it. Whoever leaves a place for good comes back as a stranger.
import { createPrivateKey, createPublicKey, diffieHellman, hkdfSync, randomBytes, sign as signWith, verify } from 'node:crypto';
import { CityError } from '../lookups.mjs';

const MARK = 'internet city place 1', RAW = 32;
// What stands before the 32 bytes of a key in the usual wrapping, RFC 8410.
const WRAP = Object.fromEntries(Object.entries({ signing: ['302e020100300506032b657004220420', '302a300506032b6570032100'], agreeing: ['302e020100300506032b656e04220420', '302a300506032b656e032100'] }).map(([use, wraps]) => [use, wraps.map((hex) => Buffer.from(hex, 'hex'))]));
export const secretKey = (use, bytes) => createPrivateKey({ key: Buffer.concat([WRAP[use][0], bytes]), format: 'der', type: 'pkcs8' });
/** Throws when the text is not a key. */
export function publicKey(use, text) {
  const bytes = Buffer.from(String(text), 'base64url');
  if (bytes.length !== RAW || bytes.toString('base64url') !== text) throw new CityError(400, 'key', 'That is not a key.');
  return createPublicKey({ key: Buffer.concat([WRAP[use][1], bytes]), format: 'der', type: 'spki' });
}
/** The half that others may know, as a word. */
export const written = (key) => createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-RAW).toString('base64url');
/** What is signed says what it is for, so that nobody can pass it off as something else. */
const about = (purpose, bytes) => Buffer.concat([Buffer.from(`internet city, ${purpose}\n`), Buffer.from(bytes)]);

/** Did the holder of this name sign these bytes, for this purpose? Never throws. */
export function holds(id, purpose, bytes, signature) {
  try { return verify(null, about(purpose, bytes), publicKey('signing', id), Buffer.from(String(signature), 'base64url')); } catch { return false; }
}

/** @param {{one:Function, put:Function}} vault */
export function createIdentity(vault) {
  /** The seed, and for each place how often it has been left. Always read anew: the vault may have been emptied in between. */
  function known() {
    const kept = vault.one('key');
    if (kept?.seed) return kept;
    const fresh = { seed: randomBytes(RAW).toString('base64url'), left: {} };
    if (!vault.put({ kind: 'key', source: 'keys', value: fresh })) throw new CityError(422, 'keys_off', 'You have switched off the keys by which worlds and clubs know you. Without them you cannot join one.');
    return fresh;
  }
  /** Who the visitor is in a place, such as "world:wss://city.example" or "club:8f3a…".
   *  @returns {{id:string, box:string, sign(purpose:string, bytes):string, agree(theirBox:string, purpose:string):Buffer}}
   *    id: the name others know, also the key to check signatures with; box: the key to agree on a secret with; both may be told to that place */
  function at(place) {
    const { seed, left } = known(), grow = (use) => secretKey(use, Buffer.from(hkdfSync('sha256', Buffer.from(seed, 'base64url'), MARK, `${use} ${left[place] ?? 0} ${place}`, RAW)));
    const signing = grow('signing'), agreeing = grow('agreeing'), box = written(agreeing);
    return {
      id: written(signing), box,
      sign: (purpose, bytes) => signWith(null, about(purpose, bytes), signing).toString('base64url'),
      /** 32 bytes only these two know. Both get the same ones, whoever asks. */
      agree(theirBox, purpose) {
        const shared = diffieHellman({ privateKey: agreeing, publicKey: publicKey('agreeing', theirBox) });
        return Buffer.from(hkdfSync('sha256', shared, [box, theirBox].sort().join(' '), `internet city, ${purpose}`, RAW));
      },
    };
  }
  /** From now on that place meets a stranger. */
  function leave(place) {
    const { seed, left } = known();
    vault.put({ kind: 'key', source: 'keys', value: { seed, left: { ...left, [place]: (left[place] ?? 0) + 1 } } });
  }
  return { at, leave };
}
