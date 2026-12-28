// What is asked of a mail beyond a signature that fits: everything that is read has to be covered by the signature. The Registry gets the
// whole mail. The host of a club gets only the lines that the signature covers, asks the same of them, and cannot know anything of the text.
import { checkDkim, under } from './dkim.mjs';
import { PROOFS } from './door.js';

export const HOURS = 48, HEAD = 5000; // how old a mail may be at the Registry; letters of its signed lines, as they are written down and sent
const LARGEST = 1_000_000, MACHINE = /^(no-?reply|do-?not-?reply|postmaster|mailer-daemon|support|help(desk)?|info|contact|library|service|notifications?)([+._-]|$)/i;
const no = (why, more = {}) => ({ ok: false, why, ...more });
export const parents = (domain) => domain.split('.').map((_, i, all) => all.slice(i).join('.'));

/** @param {{raw:string, code:string, resolveTxt:Function, now?:number, claimed?:string|null}} o  claimed: the address that somebody at a door says is theirs. Then raw is only the signed lines, and the mail may be as old as a proof can be
 *  @returns {Promise<{ok:true, address:string, domain:string, domains:string[], selector:string, sent:number, ends:number, head:string} | {ok:false, why:string, unanswered?:boolean}>}
 *  domains: the one that has signed and those above it, so that a club may ask for "university.example" or for all of its departments; sent: its Date; ends: when its signature runs out; head: the signed lines */
export async function mailProof({ raw, code, resolveTxt, now = Date.now(), claimed = null }) {
  const atDoor = claimed !== null;
  if (typeof raw !== 'string' || !raw.trim()) return no('There is no mail yet.');
  if (raw.length > LARGEST) return no('This is too large. Send a mail with the code as its subject and nothing in it.');
  const head = raw.trimStart().replace(/\r?\n/g, '\r\n').split('\r\n\r\n')[0].split(/\r\n(?![ \t])/);
  const each = (name) => head.filter((f) => f.slice(0, f.indexOf(':')).trim().toLowerCase() === name).map((f) => f.slice(f.indexOf(':') + 1).replace(/\r\n(?=[ \t])/g, '').trim());
  const from = each('from'), subject = each('subject'), date = each('date');
  if (from.length !== 1 || subject.length !== 1 || date.length !== 1) return no('From, Subject and Date must each stand in it exactly once. Take the original of the mail with all its headers, not a copy of what is shown.');
  const address = from[0].match(/^(?:"(?:[^"\\]|\\.)*"|[^<>",@]*)\s*<([^<>\s,]+@[^<>\s,]+)>$/)?.[1] ?? from[0].match(/^[^<>\s,"]+@[^<>\s,"]+$/)?.[0];
  if (!address) return no('There must be exactly one address in From.');
  const at = address.lastIndexOf('@'), user = address.slice(0, at), host = address.slice(at + 1).toLowerCase();
  if (atDoor && `${user}@${host}`.toLowerCase() !== claimed) return no('The mail was sent from another address.'); // before a key is asked for: whose key that is stands in the mail
  if (subject[0] !== code) return no('The subject must be the code and nothing else.');
  if (MACHINE.test(user)) return no('This address belongs to a machine or an office, not to a person.');
  const sent = Date.parse(date[0]), age = now - sent, days = PROOFS['dkim-mail'].days;
  if (age <= -3_600_000) return no('The date of this mail lies in the future. Check the clock of the computer that sent it, and your own.');
  if (!(age < (atDoor ? days * 24 : HOURS) * 3_600_000)) return no(`The mail must be younger than ${atDoor ? `${days} days` : `${HOURS} hours`}.`);
  const all = await checkDkim(raw.trimStart(), { resolveTxt, now, headOnly: atDoor, wants: (domain) => under(host, domain) }), own = all.filter((s) => s.domain && under(host, s.domain));
  const fits = own.find((s) => s.ok && ['from', 'subject', 'date'].every((h) => s.covers.includes(h)));
  if (fits && JSON.stringify(fits.head).length > HEAD) return no('The signed lines at the head of this mail are too long. Send one with the code as its subject and nothing else.');
  if (fits) return { ok: true, address: `${user}@${host}`.toLowerCase(), domain: fits.domain, domains: parents(fits.domain), selector: fits.selector, sent, ends: fits.ends, head: fits.head };
  if (!all.length) return no('The mail carries no signature. Some offices do not sign their mails; then this way is closed.');
  if (!own.length) return no(`The mail is signed only by ${all.map((s) => s.domain || 'somebody unknown').join(', ')}, not by the domain of its sender.`);
  const late = own.find((s) => s.unanswered);
  return late ? no(late.why, { unanswered: true }) : no(own.find((s) => !s.ok)?.why ?? 'The signature does not cover sender, subject and date.');
}
