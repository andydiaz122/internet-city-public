// The door of a club: reads a rule, refuses bad rules, decides with checked answers. Pure functions, no network. How a rule is said in words: sayings.js.
// A rule is a tree: { all: [...] } | { any: [...] } | { atLeast: n, of: [...] } | { proof: 'id', with: { ... } }.
// The founder can only choose from this list: there is no setting for religion, origin or health.
// Three settings still hold words that the founder types: about, subjectWords, domains. freeWords() lists them for a human reader.

const text = v => typeof v === 'string' && v.length > 0 && v.length <= 80;
const texts = v => Array.isArray(v) && v.length > 0 && v.length <= 20 && v.every(text);
const count = v => Number.isInteger(v) && v >= 0 && v <= 100000;
const has = (list, seen) => [].concat(seen ?? []).some(s => list.some(x => String(s).toLowerCase() === x.toLowerCase()));
const words = (list, seen) => list.some(x => String(seen ?? '').toLowerCase().includes(x.toLowerCase()));
const least = (n, seen) => Number(seen) >= n;
const oneOf = (...allowed) => v => texts(v) && v.every(x => allowed.includes(x));
const FREE = ['about', 'subjectWords', 'domains'];

// How well a binding ties the visitor to a record in a register.
export const STRENGTH = { record: 3, person: 2, name: 1, skill: 1 };
export const SAYS = { record: 'the same record', person: 'a member knows this person', name: 'only the name fits', skill: 'only the skill was heard, nobody checked the name' };
const byAccount = (...ids) => () => Object.fromEntries(ids.map(id => [id, 'record']));
const contact = { 'register-callback': 'record', 'member-vouching': 'person', 'dkim-mail': 'name' }; // the register gives a telephone or a street
// Of the state registers only Connecticut gives a street. The others (CO, DE, WA, ACT) give a town or nothing.
const licence = w => ({ ...((w?.register || []).every(r => r === 'CT') && w?.register ? { 'register-callback': 'record' } : {}), 'member-vouching': 'person', 'dkim-mail': 'name', 'live-exam': 'skill' });

// For each proof: how long it holds, what may be asked, and what a fact must be joined with.
export const PROOFS = {
  'code-github': { days: 365, ask: { accountOlderThanDays: [count, least] } },
  'ssh-key-signature': { days: 365, ask: { accountOlderThanDays: [count, least] } },
  'code-orcid': { days: 365, ask: {} },
  'code-own-website': { days: 180, ask: {} },
  'domain-dns-txt': { days: 365, ask: { domainOlderThanDays: [count, least] } },
  'code-lichess': { days: 180, ask: { ratingAtLeast: [count, least], games: [count, least], accountOlderThanDays: [count, least] } },
  'code-wikipedia': { days: 365, ask: { edits: [count, least], accountOlderThanDays: [count, least] } },
  'code-inaturalist': { days: 365, ask: { observations: [count, least] } },
  'dkim-mail': { days: 180, needs: ['domains'], ask: { domains: [texts, has] } },
  'register-callback': { days: 365, ask: {} },
  'npi-registry': { days: 90, fact: () => contact, ask: { fields: [v => texts(v) && v.every(x => /^\d{3}[0-9A-Z]{6}X$/.test(x)), has] } },
  'bar-register': { days: 90, fact: () => contact, ask: { state: [oneOf('NY'), has], status: [texts, has] } },
  'state-licence-open-data': { days: 90, fact: licence, needs: ['register'], ask: { register: [oneOf('CO', 'CT', 'DE', 'WA', 'ACT'), has], licences: [texts, has], status: [texts, has] } },
  'faa-airmen': { days: 365, fact: () => ({ 'member-vouching': 'person', 'live-exam': 'skill' }), ask: {} },
  'github-work-in-project': { days: 365, fact: byAccount('code-github', 'ssh-key-signature'), ask: { commits: [count, least], firstOlderThanDays: [count, least] } },
  'orcid-institution-asserted': { days: 365, fact: byAccount('code-orcid'), ask: { level: [oneOf('doctorate', 'master', 'bachelor'), has], subjectWords: [texts, words] } },
  'authorship-crossref': { days: 1000, fact: byAccount('code-orcid'), ask: { works: [count, least], subjectWords: [texts, words] } },
  'dissertation-doi': { days: 3650, fact: byAccount('code-orcid'), ask: { subjectWords: [texts, words] } },
  'member-vouching': { days: 365, ask: { vouchers: [count, least] } },
  'live-exam': { days: 3650, ask: { yes: [count, least], about: [text, () => true] } },
  'written-answer': { days: 3650, ask: { yes: [count, least], about: [text, () => true] } },
  'paper-code-in-town': { days: 180, ask: {} },
  'founder-judgement': { days: 3650, ask: {} },
};

export const branches = rule => rule.all || rule.any || rule.of;
export const leaves = rule => (rule.proof ? [rule] : (branches(rule) || []).flatMap(leaves));

/** True when every way through this part holds one of the wanted proofs. */
function holds(part, wanted) {
  if (part?.proof) return wanted.includes(part.proof);
  const list = branches(part || {});
  if (!Array.isArray(list) || !list.length) return false;
  const without = list.filter(x => !holds(x, wanted)).length;
  if (part.all) return without < list.length;
  return part.of ? without < part.atLeast : without === 0;
}

/** Problems of a rule in plain words. An empty list means that the rule may be used. */
export function problems(rule, path = 'rule', beside = []) {
  if (!rule || typeof rule !== 'object') return [`${path}: not a rule`];
  if (rule.proof) {
    const kind = Object.hasOwn(PROOFS, rule.proof) ? PROOFS[rule.proof] : null;
    if (!kind) return [`${path}: the door knows no proof called "${rule.proof}"`];
    const settings = Object.entries(rule.with || {}).flatMap(([key, value]) => {
      if (!Object.hasOwn(kind.ask, key)) return [`${path}: "${rule.proof}" cannot be asked for "${key}"`];
      return kind.ask[key][0](value) ? [] : [`${path}: "${key}" has a value that does not fit`];
    });
    const ties = kind.fact ? Object.keys(kind.fact(rule.with)) : [];
    const alone = kind.fact && !beside.some(part => holds(part, ties))
      ? [`${path}: "${rule.proof}" shows only that such a person exists. Join it with one of: ${ties.join(', ')}`] : [];
    const vague = kind.needs && !kind.needs.some(key => rule.with?.[key]) ? [`${path}: "${rule.proof}" needs one of: ${kind.needs.join(', ')}`] : [];
    return [...settings, ...alone, ...vague];
  }
  const list = branches(rule);
  if (!Array.isArray(list) || !list.length) return [`${path}: empty`];
  if (rule.of && !(Number.isInteger(rule.atLeast) && rule.atLeast >= 1 && rule.atLeast <= list.length)) return [`${path}: atLeast does not fit`];
  return list.flatMap((part, i) => problems(part, `${path}.${i + 1}`, rule.all ? [...beside, ...list.filter((_, j) => j !== i)] : beside));
}

/** Do these facts give what a condition asks for? */
export const meets = (leaf, facts) => Object.entries(leaf.with || {}).every(([key, value]) => PROOFS[leaf.proof].ask[key][1](value, facts?.[key]));

const DAY = 86400000;
const fresh = (a, now) => a.ok === true && now - a.at >= 0 && now - a.at <= PROOFS[a.proof].days * DAY;

/** Decision with the answers that the door itself has checked, never with what somebody claims: [{ proof, ok, at, about, facts }]; about = the record or account that the answer is about.
 *  tie = the weakest link between the visitor and a register on the best open way (null when no register is used). */
export function decide(rule, answers, now) {
  if (rule.proof) {
    const kind = PROOFS[rule.proof], ties = kind.fact ? kind.fact(rule.with) : null;
    const good = answers.filter(a => a.proof === rule.proof && fresh(a, now) && meets(rule, a.facts));
    if (!ties) return { open: good.length > 0, missing: good.length ? [] : [rule.proof], tie: null };
    // A fact counts only with a binding about the very same record. Whether it IS the same record, only the check itself can know.
    const found = good.flatMap(a => answers.filter(b => ties[b.proof] && fresh(b, now) && a.about && a.about === b.about).map(b => ties[b.proof]));
    const tie = found.sort((x, y) => STRENGTH[y] - STRENGTH[x])[0] ?? null;
    return { open: Boolean(tie), missing: tie ? [] : [rule.proof], tie };
  }
  const parts = branches(rule).map(r => decide(r, answers, now)), opened = parts.filter(p => p.open);
  const open = opened.length >= (rule.all ? parts.length : rule.of ? rule.atLeast : 1);
  const tied = opened.map(p => p.tie).filter(Boolean).sort((x, y) => STRENGTH[x] - STRENGTH[y]);
  return { open, missing: open ? [] : [...new Set(parts.filter(p => !p.open).flatMap(p => p.missing))], tie: open ? (rule.any ? tied.at(-1) : tied[0]) ?? null : null };
}

/** What somebody takes along to a door: for each condition the newest proof that gives what it asks for. Nothing else leaves their computer. */
export function toShow(rule, proofs, now) {
  const good = proofs.filter(p => typeof p?.about === 'string' && p.until > now && Object.hasOwn(PROOFS, p.with) && (p.with !== 'dkim-mail' || typeof p.head === 'string')).sort((a, b) => b.at - a.at);
  return [...new Set(leaves(rule).map(leaf => good.find(p => p.with === leaf.proof && meets(leaf, p.facts))).filter(Boolean))];
}
/** Whom this profile, website, address or number has let into the club before, as far as this computer knows. here: they still belong to it.
 *  @param {{marks:string[], who:string, name:string}[]} used  @returns {{name:string, at:number, here:boolean}|null} */
export function holderOf(claim, used, members) {
  const all = claim.seen?.mark ? used.filter(u => u.marks.includes(claim.seen.mark)) : [], here = all.find(u => members.some(m => m.id === u.who)), one = here ?? all.at(-1);
  return one ? { name: one.name, at: one.at, here: Boolean(here) } : null;
}
/** Has this computer seen it, and not too long ago? A look counts for a day. */
export const isSeen = (claim, now) => claim.seen?.ok === true && now - claim.seen.at < DAY;
/** The claims of somebody at the door as answers for decide(): only what this computer has seen itself, and nothing that stands for another member already. */
export const answersOf = (claims, used, members, now) => claims.filter(c => isSeen(c, now) && !holderOf(c, used, members)?.here).map(({ proof, about, seen }) => ({ proof, ok: true, at: seen.at, about, facts: seen.facts }));

/** Words that the founder typed. The program cannot judge them; a second person must read them before the door opens. */
export const freeWords = rule => leaves(rule).flatMap(l => Object.entries(l.with || {}).filter(([k]) => FREE.includes(k)).flatMap(([, v]) => v));

/** What people have confirmed, as answers. Whoever vouches for somebody with an entry in a register also says that the entry is theirs. */
export function confirmed(rule, heard, answers, now) {
  const records = [null, ...answers.filter(a => PROOFS[a.proof]?.fact && a.about).map(a => a.about)];
  return leaves(rule).filter(l => heard.includes(l.proof)).flatMap(l => records.map(about => ({ proof: l.proof, ok: true, at: now, about, facts: { ...l.with } })));
}
