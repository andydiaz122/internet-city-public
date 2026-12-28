// Where the city looks: for the visitor at the Registry, and for the host of a club when somebody at the door claims something. Each check
// gets what was typed or claimed, asks one public address and answers with what it has seen there. Its sentences are read by both.
// A place that does not answer has said nothing: that is "not checked", never "no".
import { mailProof } from './mailProof.mjs';
import { refuse } from './shelf.mjs';

const DAY = 86_400_000, PAGE = 400_000;
const silent = (who) => refuse(`${who} does not answer just now. Nothing was checked and nothing was changed; try again later.`, 'not_checked');
const busy = (who) => refuse(`${who} answers no more questions from this computer for now. Nothing was checked; try again in an hour.`, 'not_checked');
/** Asks for JSON. null when there is nothing by this name. */
async function ask(fetchJson, who, url, options) {
  try { return await fetchJson(url, options); } catch (error) {
    if (error.status === 404) return null;
    throw [403, 429].includes(error.status) ? busy(who) : silent(who);
  }
}
/** ISO 7064 mod 11-2, the last character of an ORCID iD. */
export function isOrcid(id) {
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(id)) return false;
  const digits = id.replaceAll('-', ''), sum = [...digits.slice(0, 15)].reduce((s, d) => (s + Number(d)) * 2, 0), last = (12 - (sum % 11)) % 11;
  return digits[15] === (last === 10 ? 'X' : String(last));
}
/** Luhn over 80840 and the number, as the register of clinicians asks. */
export function isNpi(number) {
  if (!/^[12]\d{9}$/.test(number)) return false;
  return [...`80840${number}`].reverse().reduce((s, d, i) => { const n = Number(d) * (i % 2 ? 2 : 1); return s + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
}
const metaHas = (html, code) => (html.match(/<meta\b[^>]{0,400}>/gi) ?? []).some((tag) => /\bname\s*=\s*["']?city-door["'\s]/i.test(tag) && new RegExp(`\\bcontent\\s*=\\s*["']?${code}["'\\s/>]`).test(tag));

/** about(text): what was typed, in one form, or null. goes(about): where to, and what of the visitor goes there. code: something has to stand there.
 *  look(): { what, how, receipt, facts, one }, or a refusal in words. one: what can stand for one person only, when it is not `about` itself. */
export const CHECKS = {
  'code-own-website': {
    code: true,
    about(text) { try { const { hostname } = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); return /^[^.]+(\.[^.]+)+$/.test(hostname) && !/^[\d.]+$/.test(hostname) ? hostname : null; } catch { return null; } },
    wrong: 'Type the address of your website, such as robin.example.',
    goes: (about) => [about, 'A request for two of its pages'],
    async look({ about, code, safeFetch }) {
      let shut = false; // a page that this computer is not shown has said nothing about the code. A missing file is often "forbidden"
      const sentOn = [];
      const read = async (path) => {
        let page;
        try { page = await safeFetch(`https://${about}${path}`, { maxBytes: PAGE, firstPart: true, redirects: 0 }); } catch (error) { // no redirects: it was said that this address is asked, and nobody else
          if (error.code !== 'redirects') throw silent(about);
          sentOn.push(path);
          return ''; // many send everybody on who asks for a file that is not there. Then the first page decides
        }
        if (page.status >= 500 || page.status === 429 || (page.status === 403 && path === '/')) shut = true;
        return page.status === 200 ? page.body.toString('utf8') : '';
      };
      if ((await read('/.well-known/city-door.txt')).split(/\s+/).includes(code)) return { what: `The website ${about} is yours`, how: 'The code stood in a file of the website', receipt: `${about}/.well-known/city-door.txt`, facts: { host: about }, one: about.replace(/^www\./, '') };
      if (metaHas(await read('/'), code)) return { what: `The website ${about} is yours`, how: 'The code stood in the first page of the website', receipt: about, facts: { host: about }, one: about.replace(/^www\./, '') };
      if (shut) throw busy(about);
      if (sentOn.includes('/')) throw refuse(`The first page of ${about} sends everybody on, and the city does not follow. Put the code into the file, or name the address at which a browser arrives.`);
      throw refuse(`The code does not stand on ${about}, neither in the file nor in the first page.${sentOn.length ? ' Whoever asks for the file is sent on to another address, and the city does not follow.' : ''}`);
    },
  },
  'code-github': {
    code: true,
    about: (text) => text.replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/^@/, '').replace(/\/+$/, '').match(/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i)?.[0].toLowerCase() ?? null,
    wrong: 'Type the name of your profile, as it stands after github.com/.',
    goes: (about) => ['api.github.com', `The name of the profile, ${about}`],
    async look({ about, code, fetchJson, now }) {
      const person = await ask(fetchJson, 'GitHub', `https://api.github.com/users/${about}`);
      if (!person) throw refuse('GitHub knows no profile by this name.');
      if (!String(person.bio ?? '').includes(code)) throw refuse('The code does not stand in the field Bio of this profile.');
      return { what: `The profile ${about} on GitHub is yours`, how: 'The code stood in the field Bio', receipt: `github.com/${about}`, facts: { accountOlderThanDays: Math.max(0, Math.floor((now - Date.parse(person.created_at)) / DAY)) || 0 }, one: Number.isInteger(person.id) ? `number ${person.id}` : about }; // a profile can take another name, its number stays
    },
  },
  'code-orcid': {
    code: true,
    about(text) { const id = text.replace(/^(https?:\/\/)?orcid\.org\//i, '').toUpperCase(); return isOrcid(id) ? id : null; },
    wrong: 'This is not an ORCID iD. It has sixteen characters, such as 0000-0000-0000-001X, and the last one is a check on the others.',
    goes: (about) => ['pub.orcid.org', `The iD ${about}`],
    async look({ about, code, fetchJson }) {
      const person = await ask(fetchJson, 'ORCID', `https://pub.orcid.org/v3.0/${about}/person`, { headers: { accept: 'application/json' } });
      if (!person) throw refuse('ORCID knows no record with this iD.');
      const links = person['researcher-urls']?.['researcher-url'] ?? [], places = [person.biography?.content, ...links.flatMap((l) => [l?.['url-name'], l?.url?.value])];
      if (!places.some((p) => String(p ?? '').includes(code))) throw refuse('The code does not stand in the biography or among the links of this record, or it is not public there.');
      return { what: `The ORCID record ${about} is yours`, how: 'The code stood in the public record', receipt: `orcid.org/${about}`, facts: {} };
    },
  },
  'dkim-mail': {
    code: true, head: true,
    about: (text) => text.trim().toLowerCase().match(/^[\x21\x23-\x2b\x2d-\x3b\x3d\x3f\x41-\x7e]{1,64}@[a-z\d-]{1,63}(\.[a-z\d-]{1,63})+$/)?.[0] ?? null,
    wrong: 'The city cannot read the address from which this mail was sent.',
    async look({ about, code, head, resolveTxt, now }) {
      const seen = await mailProof({ raw: head, code, resolveTxt, now, claimed: about });
      if (!seen.ok) throw refuse(seen.unanswered ? `${seen.why} Nothing was checked; try again later.` : seen.why, seen.unanswered ? 'not_checked' : 'club');
      const [user, host] = about.split('@');
      return { what: `You have a mail account at ${seen.domain}`, how: `A mail with the code carries the signature of ${seen.domain}`, receipt: `signature ${seen.selector} of ${seen.domain}`, facts: { domains: seen.domains }, one: `${user.split('+')[0] || user}@${host}` }; // ada+1@ and ada+2@ are one mailbox
    },
  },
  'npi-registry': {
    about: (text) => (isNpi(text.replace(/[\s-]/g, '')) ? text.replace(/[\s-]/g, '') : null),
    wrong: 'This is not an NPI. It has ten digits, and the last one is a check on the others.',
    goes: (about) => ['npiregistry.cms.hhs.gov', `The number ${about}`],
    async look({ about, fetchJson }) {
      const answer = await ask(fetchJson, 'The register', `https://npiregistry.cms.hhs.gov/api/?version=2.1&number=${about}`);
      if (!Array.isArray(answer?.results)) throw silent('The register');
      const [one] = answer.results;
      if (answer.results.length !== 1) throw refuse('The register has no entry with this number.');
      if (one.enumeration_type !== 'NPI-1') throw refuse('This number belongs to an organisation, not to a person.');
      if (one.basic?.status !== 'A') throw refuse('The register says that this entry is no longer valid.');
      return { what: `There is a clinician with the number ${about} in the US register`, how: 'The register has this entry. Whose it is, it cannot say', receipt: 'npiregistry.cms.hhs.gov', facts: { fields: (one.taxonomies ?? []).map((t) => t.code).filter(Boolean) } };
    },
  },
  'bar-register': {
    about: (text) => text.trim().match(/^\d{5,8}$/)?.[0] ?? null,
    wrong: 'Type the registration number, five to eight digits.',
    goes: (about) => ['data.ny.gov', `The number ${about}`],
    async look({ about, fetchJson }) {
      const answer = await ask(fetchJson, 'The register', `https://data.ny.gov/resource/eqw2-r5nb.json?registration_number=${about}`);
      if (!Array.isArray(answer)) throw silent('The register');
      if (answer.length !== 1) throw refuse('The register has no entry with this number.');
      const status = String(answer[0].status ?? '');
      if (!['Currently registered', 'Due to reregister within 30 days of birthday'].includes(status)) throw refuse(`The register gives this entry as “${status.slice(0, 60) || 'unknown'}”. That is not a valid registration.`);
      return { what: `There is an attorney with the number ${about} in the New York register`, how: 'The register has this entry. Whose it is, it cannot say', receipt: 'data.ny.gov', facts: { state: 'NY', status } };
    },
  },
};
