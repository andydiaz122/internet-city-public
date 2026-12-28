// How a rule and what has been proved are said to people: on the brass plate, at the gate, in the Registry. The program writes these
// sentences from the settings, so that whoever founds a club cannot add a hidden condition.
import { branches, leaves } from './door.js';

const HIGHEST_WRITTEN = 12, NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const numberWord = (n) => (n <= HIGHEST_WRITTEN ? NUMBERS[n] : String(n));
const members = (n = 1) => `${numberWord(n)} member${n === 1 ? '' : 's'}`;
const or = (list) => [].concat(list ?? []).join(' or ');
const STATES = { CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', WA: 'Washington', ACT: 'the Australian Capital Territory' };
const aged = (w) => (w.accountOlderThanDays ? `, older than ${w.accountOlderThanDays} days` : '');

/** title: what it is called in a list; asks: what stands on the plate; by: who finds out (people, you at this computer, or an official register) */
export const SAYINGS = {
  'written-answer': { by: 'people', title: 'A short text that a member reads', asks: (w) => `a short text (${w.about ?? 'on a question of the club'}), read by ${members(w.yes)}` },
  'live-exam': { by: 'people', title: 'A talk about the subject', asks: (w) => `a talk of ten minutes with ${members(w.yes ?? 2)}${w.about ? ` about ${w.about}` : ''}` },
  'member-vouching': { by: 'people', title: 'Somebody who vouches for you', asks: (w) => `${members(w.vouchers)} who ${(w.vouchers ?? 1) === 1 ? 'knows' : 'know'} you and will say so` },
  'paper-code-in-town': { by: 'people', title: 'A paper seen in town', asks: () => 'the code from the paper that hangs in town' },
  'founder-judgement': { by: 'people', title: 'The word of the host', asks: () => 'the word of the host' },
  'register-callback': { by: 'people', title: 'A call or a letter to the address in a register', asks: () => 'an answer at the telephone or address that the register names' },
  'code-own-website': { by: 'you', title: 'A website of your own', asks: () => 'a website of one’s own' },
  'code-github': { by: 'you', title: 'A profile on GitHub', asks: (w) => `a profile on GitHub${aged(w)}` },
  'code-orcid': { by: 'you', title: 'An ORCID record', asks: () => 'an ORCID record' },
  'dkim-mail': { by: 'you', title: 'A mail account at a university, company or office', asks: (w) => `a mail account at ${w.domains ? or(w.domains) : 'an organisation'}` },
  'npi-registry': { by: 'register', title: 'Clinicians in the United States', asks: () => 'an entry in the US register of clinicians' },
  'bar-register': { by: 'register', title: 'Attorneys in New York', asks: () => 'an entry in the register of New York attorneys' },
  'state-licence-open-data': { by: 'register', title: 'A licence in an open state register', asks: (w) => `a valid licence in the register of ${or([].concat(w.register ?? []).map((r) => STATES[r] ?? r))}` },
  'faa-airmen': { by: 'register', title: 'Pilots in the United States', asks: () => 'an entry in the US register of pilots' },
  'ssh-key-signature': { by: 'you', title: 'A key that signs', asks: () => 'a signature with one’s own key' },
  'domain-dns-txt': { by: 'you', title: 'A domain of your own', asks: (w) => `a domain of one’s own${w.domainOlderThanDays ? `, older than ${w.domainOlderThanDays} days` : ''}` },
  'github-work-in-project': { by: 'register', title: 'Work in an open project', asks: (w) => `${w.commits ?? 'some'} contributions to an open project` },
  'orcid-institution-asserted': { by: 'register', title: 'A degree confirmed by a university', asks: () => 'a degree that a university has entered in the ORCID record' },
  'authorship-crossref': { by: 'register', title: 'Published works', asks: (w) => `${numberWord(w.works ?? 1)} published work${(w.works ?? 1) === 1 ? '' : 's'}` },
  'dissertation-doi': { by: 'register', title: 'A doctoral thesis', asks: () => 'a doctoral thesis in the register of a university' },
  'code-lichess': { by: 'you', title: 'A profile on Lichess', asks: (w) => `a profile on Lichess${w.ratingAtLeast ? ` with a rating of ${w.ratingAtLeast} or more` : ''}` },
  'code-wikipedia': { by: 'you', title: 'A profile on Wikipedia', asks: (w) => `a profile on Wikipedia${w.edits ? ` with ${w.edits} edits or more` : ''}` },
  'code-inaturalist': { by: 'you', title: 'A profile on iNaturalist', asks: (w) => `a profile on iNaturalist${w.observations ? ` with ${w.observations} observations or more` : ''}` },
};
export const titleOf = (id) => SAYINGS[id]?.title ?? 'Something this city does not know';
export const byPeople = (id) => SAYINGS[id]?.by === 'people';

/** A claim in words: what somebody says is theirs, and whom a computer asks that looks for itself. */
const PLACE = {
  'code-own-website': [(a) => `the website ${a}`, (a) => `opens two pages of ${a}`],
  'code-github': [(a) => `the profile ${a} on GitHub`, (a) => `asks api.github.com for the profile ${a}`],
  'code-orcid': [(a) => `the ORCID record ${a}`, (a) => `asks pub.orcid.org for the record ${a}`],
  'dkim-mail': [(a) => `the mail address ${a}`, (a) => `asks the name service of your network for the key with which the mails of ${a.split('@').at(-1)} are signed`],
  'npi-registry': [(a) => `the number ${a} in the US register of clinicians`, (a) => `asks npiregistry.cms.hhs.gov for the number ${a}`],
  'bar-register': [(a) => `the number ${a} in the register of New York attorneys`, (a) => `asks data.ny.gov for the number ${a}`],
};
export const placeOf = ({ proof, about }) => PLACE[proof]?.[0](about) ?? titleOf(proof);
export const askingFor = ({ proof, about }) => PLACE[proof]?.[1](about) ?? 'asks nobody';
/** What goes along of a mail, line by line. */
const LINES = { from: 'sender', to: 'recipient', cc: 'further recipients', date: 'date', subject: 'subject', 'dkim-signature': 'signature' };
export const linesOf = (head) => listed([...new Set(String(head).split(/\r\n(?![ \t])/).map((line) => line.slice(0, line.indexOf(':')).trim().toLowerCase()))].map((name) => LINES[name] ?? `“${name}”`));
/** What a claim takes along when somebody knocks, in words. @param {{with:string, about:string, head?:string}} proof */
export const leaving = ({ with: proof, about, head }) => (proof === 'dkim-mail' ? `the head of your mail from ${about.split('@').at(-1)} without its text (${linesOf(head)})` : `that ${placeOf({ proof, about })} is yours`);
export const listed = (list, last = 'and') => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${last} ${list.at(-1)}`);

/** What is wrong with a rule, for somebody who has never seen the names of the proofs. */
export const inPlainWords = (problem) => problem.replace(/^rule(\.\d+)*: /, '').replace('needs one of: domains', 'needs at least one address that counts').replace(/"?([a-z]+(?:-[a-z]+)+)"?/g, (all, id) => (Object.hasOwn(SAYINGS, id) ? `“${titleOf(id)}”` : all));

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** One condition, small letter first: "a short text (…), read by one member". */
export const asks = (leaf) => SAYINGS[leaf.proof]?.asks(leaf.with ?? {}) ?? 'something this city does not know';
function phrase(rule, inside) {
  if (rule.proof) return asks(rule);
  const parts = branches(rule).map((part) => phrase(part, true));
  if (parts.length === 1) return parts[0];
  if (rule.of) return `${numberWord(rule.atLeast)} of these ${numberWord(parts.length)}: ${parts.join('; ')}`;
  if (rule.all) return parts.join(branches(rule).some((part) => !part.proof) ? '; and ' : ', and '); // with an "either" among them a comma would not say where it ends
  return `${inside ? 'either ' : ''}${parts.join(inside ? ' or ' : ', or ')}`;
}
/** The whole rule in one sentence, as it stands on the plate. */
export const sentence = (rule) => `${capital(phrase(rule, false))}.`;

/** What somebody at the gate still has to do, condition by condition, with what is there already.
 *  @param {{proof:string, ok:boolean, at:number}[]} answers */
export const conditions = (rule) => leaves(rule).map((leaf) => ({ id: leaf.proof, with: leaf.with ?? {}, title: titleOf(leaf.proof), asks: capital(asks(leaf)), by: SAYINGS[leaf.proof]?.by ?? 'people' }));
