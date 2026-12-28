// The lock of a club whose members sit at different computers. The world between them passes on closed letters and can read none.
//
// deed     says who belongs to the club and by which rule, signed by the host or the deputy. Each names the one before it. What a deputy
//          signs may differ from it only in who has come and who has gone: every computer looks, whatever the page of the deputy allows.
// epoch    one secret of 32 bytes for all members. A new one whenever somebody comes or goes, so whoever left cannot read on.
//          It stands in the deed, closed once for every member, and is never written down open.
// letter   closed with a key of its own that comes from the secret of the epoch, signed inside by its writer.
//
// Nobody from outside has examined this lock. The pages of the clubs say so, too.
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { holds } from '../../server/vault/identity.mjs';
import { problems } from './door.js';
import { closeFor, openWith, pairFrom } from './hpke.mjs';

export const MEMBERS = 150;
const DEED = 'the deed of a club', LETTER = 'a letter in a club', INVITATION = 'an invitation to a club', KNOCK = 'a knock at the door of a club', ANSWER = 'the answer at the door of a club';
const SECRET = 32, SALT = 32, TAG = 16, NONE = Buffer.alloc(12), VERSION = 1, CIPHER = 'chacha20-poly1305'; // NONE: every key below closes one text only
const LARGEST = 4_000_000; // bytes of a letter once it is unfolded: a small letter may claim to hold a whole library
const text = (bytes) => Buffer.from(bytes).toString('base64url'), bytes = (words) => Buffer.from(String(words), 'base64url');
const fold = (value) => deflateRawSync(Buffer.from(JSON.stringify(value))), unfold = (folded) => JSON.parse(inflateRawSync(folded, { maxOutputLength: LARGEST }).toString('utf8'));
const isKey = (v) => typeof v === 'string' && /^[\w-]{43}$/.test(v), isText = (v, most) => typeof v === 'string' && v.length <= most;
export const RULE = 4000; // letters of a whole rule, as it is written down
const isRule = (rule) => problems(rule).length === 0 && JSON.stringify(rule).length <= RULE;
export const isClubId = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{2,60}$/.test(v) && /[a-z]/.test(v); // a number alone would be the number of a gate

/** Who the visitor is in one club. The key for closed letters grows from the visitor's own keys, so it need not be written down anywhere. */
export function selfAt(identity, club) {
  const mine = identity.at(`club:${club}`), pair = pairFrom(mine.agree(mine.box, 'the letters of a club'));
  return { id: mine.id, key: text(pair.open), pair, sign: mine.sign };
}
/** The name of a box at a world: nobody can tell from it to which club it belongs. */
export const boxOf = (secret, use) => Buffer.from(hkdfSync('sha256', secret, 'internet city club box', use, 16)).toString('hex');
export const newSecret = () => randomBytes(SECRET);

// ---- the deed ----
const about = (club, epoch) => Buffer.from(`${club} ${epoch}`);
export const hashOf = (deed) => createHash('sha256').update(deed.body).digest('base64url');
/** @param {{club:string, number:number, epoch:number, name:string, rule:object, host:string, deputy:string|null, members:{id:string, key:string, name:string}[]}} says  before: the deed that this one follows */
export function makeDeed(self, says, secret, before = null) {
  const envelopes = says.members.map((m) => text(closeFor(bytes(m.key), secret, { info: about(says.club, says.epoch), about: Buffer.from(m.id) })));
  const body = JSON.stringify({ v: VERSION, ...says, before: before && hashOf(before), envelopes });
  return { body, by: self.id, signature: self.sign(DEED, Buffer.from(body)) };
}
/** What a deed says, or null when it is none, or not signed by the one it names. */
export function readDeed(deed) {
  if (!isText(deed?.body, 200_000) || !holds(deed.by, DEED, Buffer.from(deed.body), deed.signature)) return null;
  let says;
  try { says = JSON.parse(deed.body); } catch { return null; }
  const { v, club, number, epoch, name, about: line, rule, zone, world, host, deputy, members, envelopes } = says ?? {};
  const sound = v === VERSION && isClubId(club) && [number, epoch].every((n) => Number.isInteger(n) && n > 0) && isText(name, 80) && isText(line, 200) && isText(zone, 60) && (world === null || isText(world, 300)) && isRule(rule)
    && Array.isArray(members) && members.length > 0 && members.length <= MEMBERS && members.every((m) => isKey(m?.id) && isKey(m.key) && isText(m.name, 60)) && new Set(members.map((m) => m.id)).size === members.length
    && Array.isArray(envelopes) && envelopes.length === members.length && members.some((m) => m.id === host) && (deputy === null || members.some((m) => m.id === deputy));
  return sound ? says : null;
}
/** The secret of the epoch, for a member; null for everybody else. */
export function secretOf(deed, self) {
  const { club, epoch, members, envelopes } = JSON.parse(deed.body), i = members.findIndex((m) => m.id === self.id);
  if (i < 0) return null;
  try { return openWith(self.pair, bytes(envelopes[i]), { info: about(club, epoch), about: Buffer.from(self.id) }); } catch { return null; }
}
const PEOPLE = ['members', 'number', 'epoch', 'envelopes', 'before'];
const theRest = (says) => JSON.stringify(Object.entries(says).filter(([name]) => !PEOPLE.includes(name)).sort(([a], [b]) => (a < b ? -1 : 1)));
/** Has nothing changed between two deeds but who has come and who has gone? Whoever stays, stays as they are. (That the host is among them asks readDeed.) */
function onlyPeople(was, says) {
  const stood = new Map(was.members.map((m) => [m.id, JSON.stringify(m)]));
  return theRest(was) === theRest(says) && says.members.every((m) => !stood.has(m.id) || stood.get(m.id) === JSON.stringify(m));
}
/** Host and deputy may sign at the same time. Everybody who knows the same deeds ends at the same one: the host goes before the deputy, then the smaller hash.
 *  @param {object} now the deed that holds  @param {object[]} heard others, in any order */
export function deedAfter(now, heard) {
  const was = JSON.parse(now.body), { club, number, epoch, host, deputy } = was, before = hashOf(now);
  return heard.filter((deed) => { const says = readDeed(deed); return says?.club === club && says.number === number + 1 && says.epoch === epoch + 1 && says.before === before && (deed.by === host || (deputy !== null && deed.by === deputy && onlyPeople(was, says))); })
    .sort((a, b) => (b.by === host) - (a.by === host) || (hashOf(a) < hashOf(b) ? -1 : 1))[0] ?? null;
}

// ---- letters among members ----
const keyOf = (secret, salt, club) => Buffer.from(hkdfSync('sha256', secret, salt, `internet city club letter ${club}`, 32));
const signed = (club, epoch, words) => Buffer.from(`${club}\n${epoch}\n${words}`);
export function closeLetter(secret, { club, epoch }, self, says) {
  const words = JSON.stringify(says), inside = fold({ from: self.id, words, signature: self.sign(LETTER, signed(club, epoch, words)) }), head = Buffer.concat([Buffer.from([VERSION]), randomBytes(SALT)]);
  const cipher = createCipheriv(CIPHER, keyOf(secret, head.subarray(1), club), NONE, { authTagLength: TAG });
  cipher.setAAD(Buffer.concat([head, about(club, epoch)]), { plaintextLength: inside.length });
  return Buffer.concat([head, cipher.update(inside), cipher.final(), cipher.getAuthTag()]);
}
/** @returns {{from:string, says:object}|null} null for anything that is not a letter of this club, or not by the one it names */
export function openLetter(secret, { club, epoch }, letter) {
  try {
    const head = letter.subarray(0, 1 + SALT), closed = letter.subarray(1 + SALT, -TAG);
    if (head[0] !== VERSION) return null;
    const cipher = createDecipheriv(CIPHER, keyOf(secret, head.subarray(1), club), NONE, { authTagLength: TAG });
    cipher.setAAD(Buffer.concat([head, about(club, epoch)]), { plaintextLength: closed.length });
    cipher.setAuthTag(letter.subarray(-TAG));
    const { from, words, signature } = unfold(Buffer.concat([cipher.update(closed), cipher.final()]));
    return holds(from, LETTER, signed(club, epoch, words), signature) ? { from, says: JSON.parse(words) } : null;
  } catch { return null; }
}

// ---- the way in: an invitation, a knock, an answer ----
const pack = (self, purpose, says) => { const words = JSON.stringify(says); return { words, signature: self.sign(purpose, Buffer.from(words)) }; };
const unpack = ({ words, signature }, purpose, by) => { const says = JSON.parse(words); return holds(by(says), purpose, Buffer.from(words), signature) ? says : null; };

/** A text for one person, to be handed over by a way that does not lead through the world: it holds what ties the knock to this invitation. */
export const writeInvitation = (self, says) => `internet://gardens/${says.club}#${text(fold(pack(self, INVITATION, { v: VERSION, ...says, host: self.id, key: self.key })))}`;
/** Finds the invitation in whatever was pasted, a whole mail for example.  @returns {object|null} */
export function readInvitation(pasted) {
  const found = /internet:\/\/gardens\/([a-z0-9-]+)#([\w-]{40,8000})/.exec(String(pasted ?? '').replace(/=\r?\n|\s+(?=[\w-]{20,}$)/g, ''));
  if (!found) return null;
  try {
    const says = unpack(unfold(bytes(found[2])), INVITATION, (s) => s.host);
    return says?.v === VERSION && says.club === found[1] && isClubId(says.club) && isKey(says.key) && isKey(says.secret) && isRule(says.rule) && Number.isFinite(says.until) ? says : null;
  } catch { return null; }
}
const tieOf = (invitation, words) => createHmac('sha256', bytes(invitation)).update(words).digest();
/** Closed for the host. The tie shows that it comes from somebody who holds the invitation: a world that put a key of its own into the letter would be found out. */
export function closeKnock(self, invitation, says) {
  const { words, signature } = pack(self, KNOCK, { ...says, club: invitation.club, id: self.id, key: self.key });
  return closeFor(bytes(invitation.key), fold({ words, signature, tie: text(tieOf(invitation.secret, words)) }), { info: Buffer.from(`${KNOCK} ${invitation.club}`) });
}
export function openKnock(self, club, secret, letter) {
  try {
    const { words, signature, tie } = unfold(openWith(self.pair, letter, { info: Buffer.from(`${KNOCK} ${club}`) }));
    if (!timingSafeEqual(bytes(tie), tieOf(secret, words))) return null;
    const says = unpack({ words, signature }, KNOCK, (s) => s.id);
    return says?.club === club && isKey(says.key) ? says : null;
  } catch { return null; }
}
export const closeAnswer = (self, to, says) => closeFor(bytes(to.key), fold(pack(self, ANSWER, { ...says, to: to.id })), { info: Buffer.from(`${ANSWER} ${says.club}`) });
/** @param {string} host who may answer: the one who signed the invitation */
export function openAnswer(self, { club, host }, letter) {
  try {
    const says = unpack(unfold(openWith(self.pair, letter, { info: Buffer.from(`${ANSWER} ${club}`) })), ANSWER, () => host);
    return says?.club === club && says.to === self.id ? says : null;
  } catch { return null; }
}
