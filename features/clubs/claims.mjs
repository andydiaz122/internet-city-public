// What somebody claims at the door of a club, and how the computer behind the door looks for itself.
//
// place   where somebody shows something: a website, a profile, a mail. For each the visitor has a key of its own, so two clubs that ask for
//         different things cannot find out that they know the same person.
// code    a short hash of the public half of that key. It stands in the page, the profile or the subject, and is always the same.
// claim   { proof, about, key, signature }, for a mail also its signed lines: what and where, never whether it is so. The key signs for
//         one club and one person at its door, so neither a host nor somebody who has read the code can use it anywhere else.
//
// The program of whoever knocks is not believed. The computer at the door works out the code from the key and looks whether it stands there.
import { createHash } from 'node:crypto';
import { CityError, within } from '../../server/lookups.mjs';
import { holds } from '../../server/vault/identity.mjs';
import { CHECKS } from './checks.mjs';
import { leaves, meets, toShow } from './door.js';
import { HEAD, parents } from './mailProof.mjs';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', PURPOSE = 'a claim at the door of a club';
const PATIENCE = 20_000, LONGEST = 300, MOST = 8; // ms that one source may take; letters of a name; claims in one knock
const isKey = (v) => typeof v === 'string' && /^[\w-]{43}$/.test(v), isSignature = (v) => typeof v === 'string' && /^[\w-]{86}$/.test(v);
const short = (words) => createHash('sha256').update(words).digest();
/** 16 letters, 80 bits. */
export const codeOf = (key) => [...short(`internet city, the code of a place\n${key}`).subarray(0, 16)].map((b) => LETTERS[b % 32]).join('');
/** What the computer at a door remembers of a claim that has let somebody in: enough to know it again, no list of names and addresses. */
const markOf = (club, proof, one) => short(JSON.stringify([club, proof, one])).toString('base64url').slice(0, 22);
const signedWords = (club, who, proof, about) => Buffer.from(JSON.stringify([club, who, proof, about]));

/** The claims that a knock takes along. @param {string} who  the id under which the visitor knocks at this club */
export function claimsFrom(shelf, club, who, rule) {
  return toShow(rule, shelf.vault.all('proof').map((e) => e.value), shelf.now).filter((p) => Object.hasOwn(CHECKS, p.with)).map(({ with: proof, about, word, head }) => {
    if (!CHECKS[proof].code) return { proof, about };
    const key = shelf.keyOf(proof, word ?? about);
    return { proof, about, key: key.id, signature: key.sign(PURPOSE, signedWords(club, who, proof, about)), ...(CHECKS[proof].head && { head }) };
  });
}
/** What a stranger has sent, as it may stand at the door: only what the rule asks for, no more claims of one kind than it has conditions of
 *  that kind, and only names in the one form that the city itself gives them. The rest is dropped, and with it whatever it says of itself. */
export function cleanClaims(given, rule) {
  const kept = [];
  for (const one of Array.isArray(given) ? given.slice(0, 5 * MOST) : []) {
    const { proof, about, key, signature, head } = one ?? {}, check = typeof proof === 'string' && Object.hasOwn(CHECKS, proof) ? CHECKS[proof] : null, wanted = leaves(rule).filter((l) => l.proof === proof);
    if (!check || typeof about !== 'string' || about.length > LONGEST || check.about(about) !== about) continue;
    if (kept.length >= MOST || kept.some((c) => c.proof === proof && c.about === about) || kept.filter((c) => c.proof === proof).length >= wanted.length) continue;
    if (check.code && !(isKey(key) && isSignature(signature))) continue;
    // Whose key is asked for stands in the mail. An address that the rule does not mean is no reason to ask anybody.
    if (check.head && !(typeof head === 'string' && JSON.stringify(head).length <= HEAD && wanted.some((l) => meets(l, { domains: parents(about.split('@')[1]) })))) continue;
    kept.push({ proof, about, ...(check.code && { key, signature }), ...(check.head && { head }), seen: null });
  }
  return kept;
}

/** @param {{safeFetch, fetchJson, resolveTxt, log?:Function, patience?:number}} o  who is asked; in the tests a stand-in
 *  @returns what this computer sees of one claim: { at, ok, how, facts, mark } or { at, ok, why }. ok is null when the source has said nothing: that is no verdict */
export function createLook({ safeFetch, fetchJson, resolveTxt, log = () => {}, patience = PATIENCE }) {
  return async function look(shelf, { club, name, who, claim: { proof, about, key, signature, head } }) {
    const check = CHECKS[proof], reason = `Somebody at the door of “${name}” says that this is theirs, and you looked for yourself`, seen = (more) => ({ at: shelf.now, ...more });
    if (check.code && !holds(key, PURPOSE, signedWords(club, who, proof, about), signature)) return seen({ ok: false, why: 'Whoever knocks here has not signed it for this door, so it may be somebody else’s. Nobody was asked.' });
    if (check.goes) shelf.noteSent(...check.goes(about), reason);
    const ask = (host) => { shelf.noteSent('The name service of your network', `The question for the key of ${host}`, reason); return resolveTxt(host); };
    try {
      const work = check.look({ about, code: check.code && codeOf(key), head, safeFetch, fetchJson, resolveTxt: ask, now: shelf.now });
      const { how, facts, one = about } = await within(patience, work, 'The answer takes too long. Nothing was checked; try again later.');
      return seen({ ok: true, how, facts, mark: markOf(club, proof, one) });
    } catch (error) {
      if (!(error instanceof CityError)) log(`clubs, a look at ${proof}: ${error.stack}`);
      return seen(error.code === 'club' ? { ok: false, why: error.message } : { ok: null, why: error instanceof CityError ? error.message : 'What came back from there cannot be read. Nothing was checked; try again later.' });
    }
  };
}
