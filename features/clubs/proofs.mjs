// What somebody can show by themselves at this computer, and what an official register says. Here the visitor tries it for themselves; the
// computer of a host looks once more (claims.mjs) and does not ask what this one has seen. The vault keeps that it was so, how, when and
// until when, and of a mail the lines that its signature covers, without the text: a host has to see them. A page and the entry of a
// register are read once and thrown away.
import { randomBytes } from 'node:crypto';
import { CHECKS } from './checks.mjs';
import { codeOf } from './claims.mjs';
import { PROOFS } from './door.js';
import { mailProof } from './mailProof.mjs';
import { titleOf } from './sayings.js';
import { refuse } from './shelf.mjs';

const DAY = 86_400_000, MAIL = 'dkim-mail';
const codeId = (method) => `clubs-code:${method}`;
const checkOf = (method) => (Object.hasOwn(CHECKS, String(method)) ? CHECKS[method] : null);

export function createProofs({ safeFetch, fetchJson, resolveTxt }) {
  const nameOf = (method, text) => {
    const check = checkOf(method), about = check?.about(String(text ?? '').trim().slice(0, 300));
    if (!check) throw refuse('This city cannot check that.');
    if (!about) throw refuse(check.wrong);
    return about;
  };
  function keep(shelf, method, about, { what, how, receipt, facts, ...more }, until = shelf.now + PROOFS[method].days * DAY) {
    const value = { what, with: method, how, at: shelf.now, until, receipt, about, facts, ...more };
    if (!shelf.vault.put({ kind: 'proof', id: `${method} ${about}`, source: 'clubs', value, at: shelf.now })) throw refuse('You have switched off your clubs in the vault, so this cannot be written down.', 'clubs_off');
    shelf.vault.remove('note', codeId(method));
    return { what, until };
  }
  const why = (method) => `You wanted to prove: ${titleOf(method)}`; // every question that leaves this computer is noted, whatever the answer will be
  async function ofMail(shelf, raw, { code, word }) {
    const seen = await mailProof({ raw, code, now: shelf.now, resolveTxt: (name) => { shelf.noteSent('The name service of your network', `The question for the key of ${name}`, why(MAIL)); return resolveTxt(name); } });
    if (!seen.ok) throw refuse(seen.unanswered ? `${seen.why} Nothing was checked; try again later.` : seen.why, seen.unanswered ? 'not_checked' : 'club');
    const { domain, domains, selector, head } = seen, until = Math.min(seen.sent + PROOFS[MAIL].days * DAY, seen.ends);
    return keep(shelf, MAIL, nameOf(MAIL, seen.address), { what: `You have a mail account at ${domain}`, how: `A mail with the code carried the signature of ${domain}`, receipt: `signature ${selector} of ${domain}`, facts: { domains }, word, head }, until);
  }
  return {
    /** The code to put into one's own page or profile, always the same one for the same place. A mail gets a fresh one, since nobody knows yet from where it will come. */
    async code(shelf, { method, about }) {
      if (!checkOf(method)?.code) throw refuse('This needs no code.');
      const mail = method === MAIL, name = mail ? '' : nameOf(method, about), word = mail ? randomBytes(16).toString('base64url') : null, code = codeOf(shelf.keyOf(method, word ?? name).id);
      shelf.keepNote(codeId(method), { method, about: name, code, at: shelf.now, ...(mail && { word }) });
      return { code };
    },
    async check(shelf, { method, about, mail }) {
      const check = checkOf(method), given = check?.code ? shelf.note(codeId(method)) : null;
      if (check?.code && !given) throw refuse('Take a code first.', 'no_code');
      if (method === MAIL) return ofMail(shelf, mail, given);
      const name = given?.about ?? nameOf(method, about), code = given?.code;
      shelf.noteSent(...check.goes(name), why(method));
      return keep(shelf, method, name, { ...(await check.look({ about: name, code, safeFetch, fetchJson, now: shelf.now })), one: undefined, ...(code && { code }) });
    },
    async forgetProof(shelf, { id }) { shelf.vault.remove('proof', String(id)); return {}; },
  };
}
