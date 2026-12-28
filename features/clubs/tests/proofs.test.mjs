// What the Registry believes, and above all what it does not. No test here asks the internet: pages, registers and the names of keys are made up.
import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { safeFetch } from '../../../server/fetch.mjs';
import { CityError } from '../../../server/lookups.mjs';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { openVault } from '../../../server/vault/vault.mjs';
import { CHECKS, isNpi, isOrcid } from '../checks.mjs';
import { PROOFS, confirmed, decide } from '../door.js';
import { mailProof } from '../mailProof.mjs';
import { createProofs } from '../proofs.mjs';
import { openShelf } from '../shelf.mjs';
import { AT, CODE, fields, resolver, sign } from './mails.mjs';
import { createWeb } from './town.mjs';

const refused = (words) => (error) => { assert.ok(error instanceof CityError, error.stack); assert.match(error.message, words); return true; };
const good = sign(fields());
const cases = [
  ['a genuine mail', good, true],
  ['from a department', sign(fields({ from: 'ada@math.uni.example' })), true],
  ['with the newer kind of key', sign(fields(), { s: 'ed', a: 'ed25519-sha256' }), true],
  ['signed letter by letter (simple)', sign(fields(), { simple: true, body: 'Hello\r\n' }), true],
  ['with the line ends of another system', good.replace(/\r\n/g, '\n'), true],
  ['from a computer whose clock is half an hour fast', sign(fields({ date: 'Wed, 23 Dec 2026 13:00:00 -0500' })), true],
  ['the subject was changed after signing', sign(fields({ subject: 'lunch' })).replace('Subject: lunch', `Subject: ${CODE}`), /does not fit/],
  ['the sender was changed after signing', good.replace('ada@uni.example', 'dean@uni.example'), /does not fit/],
  ['the text was changed after signing', sign(fields(), { body: 'Hello\r\n' }).replace('Hello', 'Hollo'), /text of the mail was changed/],
  ['the subject is not covered', sign(fields({ subject: 'lunch' }), { h: ['from', 'date'] }).replace('Subject: lunch', `Subject: ${CODE}`), /does not cover/],
  ['the date is not covered', sign(fields(), { h: ['from', 'subject'] }), /does not cover/],
  ['a second sender on top', `From: dean@uni.example\r\n${good}`, /exactly once/],
  ['a second subject on top', `Subject: ${CODE}\r\n${sign(fields({ subject: 'lunch' }))}`, /exactly once/],
  ['signed by a mailing service only', sign(fields(), { d: 'mailer.example' }), /signed only by mailer\.example/],
  ['only a part is signed', sign(fields(), { extra: ' l=0;' }), /Only a part/],
  ['three days old', sign(fields({ date: 'Sun, 20 Dec 2026 12:20:00 -0500' })), /younger than 48 hours/],
  ['from next week', sign(fields({ date: 'Wed, 30 Dec 2026 12:20:00 -0500' })), /lies in the future/], ['without a real date', sign(fields({ date: 'soon' })), /younger than 48 hours/],
  ['the code of somebody else', sign(fields({ subject: 'AAAAAAAAAAAAAAAA' })), /subject must be the code/],
  ['an automatic reply', sign(fields({ subject: `Automatic reply: ${CODE}` })), /subject must be the code/],
  ['a form that sends mails', sign(fields({ from: 'Library <noreply@uni.example>' })), /machine or an office/],
  ['two senders', sign(fields({ from: 'ada@uni.example, x@mailer.example' })), /exactly one address/],
  ['the address only in the name', sign(fields({ from: '"dean@uni.example" <x@mailer.example>' })), /signed only by uni\.example/],
  ['no signature', `${fields().join('\r\n')}\r\n\r\nhello`, /carries no signature/],
  ['a key that nobody publishes', good.replace('s=k1', 's=k9'), /does not publish the key/],
  ['a key that was taken back', sign(fields(), { s: 'gone' }), /taken it back/],
  ['a key that is only being tried', sign(fields(), { s: 'trying' }), /only trying/],
  ['a key that is no key', sign(fields(), { s: 'junk' }), /cannot be used/],
  ['an old kind of signature', sign(fields(), { a: 'rsa-sha1' }), /no longer safe/],
  ['a signature that has run out', sign(fields(), { extra: ' x=1700000000;' }), /run out/],
  ['only a department signs for all', sign(fields(), { d: 'evil.uni.example' }), /signed only by evil\.uni\.example/],
  ['a signature without its parts', `DKIM-Signature: v=1; a=rsa-sha256\r\n${fields().join('\r\n')}\r\n\r\n`, /signed only by somebody unknown/],
  ['nothing', '   ', /no mail yet/], ['nonsense', '\u0000\u0001 { "a": 1 }', /exactly once/], ['a book', 'a'.repeat(1_000_001), /too large/],
];
for (const [name, raw, want] of cases) {
  test(`a mail: ${name}`, async () => {
    const seen = await mailProof({ raw, code: CODE, resolveTxt: resolver(), now: AT });
    if (want === true) assert.deepEqual([seen.ok, seen.domain, seen.domains], [true, 'uni.example', ['uni.example', 'example']], seen.why);
    else { assert.equal(seen.ok, false); assert.match(seen.why, want); assert.equal(seen.unanswered, undefined); }
  });
}
test('a look-alike proves only the look-alike', async () => {
  const seen = await mailProof({ raw: sign(fields({ from: 'ada@uni-exams.example' }), { d: 'uni-exams.example' }), code: CODE, resolveTxt: resolver(), now: AT }), rule = (domain) => ({ proof: 'dkim-mail', with: { domains: [domain] } }), answer = { proof: 'dkim-mail', ok: true, at: AT, facts: { domains: seen.domains } };
  assert.equal(decide(rule('uni.example'), [answer], AT).open, false);
  assert.equal(decide(rule('uni-exams.example'), [answer], AT).open, true);
});
test('names that do not answer are no verdict on the mail', async () => {
  const seen = await mailProof({ raw: good, code: CODE, resolveTxt: resolver({ silent: true }), now: AT });
  assert.deepEqual([seen.ok, seen.unanswered], [false, true]);
  assert.match(seen.why, /could not be asked/);
});
test('a mail made to keep the check busy is read in a moment', async () => {
  const began = performance.now();
  await mailProof({ raw: sign(fields(), { body: `${' '.repeat(400_000)}x${'\r\n'.repeat(150_000)}y\r\n` }), code: CODE, resolveTxt: resolver(), now: AT });
  assert.ok(performance.now() - began < 1500, `${performance.now() - began} ms`);
});

// ---- the same mail at the door of a club: only the signed lines, and later ----
const atDoor = (raw, more = {}) => mailProof({ raw, code: CODE, resolveTxt: resolver(), now: AT, claimed: 'ada@uni.example', ...more });
test('the signed lines of a mail are enough to check it again, for as long as such a proof holds', async () => {
  for (const [name, raw, want] of cases.filter(([, , want]) => want === true)) {
    const { head, address } = await mailProof({ raw, code: CODE, resolveTxt: resolver(), now: AT }), again = await atDoor(head, { claimed: address });
    assert.deepEqual([again.ok, again.domain, again.head], [want, 'uni.example', head], `${name}: ${again.why}`);
    assert.doesNotMatch(head, /Hello|\r\n\r\n/);
  }
  const { head } = await mailProof({ raw: good, code: CODE, resolveTxt: resolver(), now: AT }), day = 86_400_000;
  assert.equal((await atDoor(head, { now: AT + 179 * day })).ok, true);
  assert.match((await atDoor(head, { now: AT + 181 * day })).why, /younger than 180 days/);
  assert.match((await atDoor(head, { now: AT - day })).why, /lies in the future/);
  for (const [raw, words, claimed = 'ada@uni.example'] of [
    [head.replace('ada@uni.example', 'dean@uni.example'), /does not fit/, 'dean@uni.example'], [head.replace(CODE, 'AAAAAAAAAAAAAAAA'), /subject must be the code/], [`Subject: ${CODE}\r\n${head}`, /exactly once/], [`From: dean@uni.example\r\n${head}`, /exactly once/],
    [`${head}\r\n\r\nSubject: ${CODE}`, true], [head.replace(/^To: .*\r\n/m, ''), /does not fit/], [head.replace(/bh=[^;]*/, 'bh=AAAA'), /does not fit/], [head.replace('; h=', '; l=0; h='), /Only a part/], ['', /no mail yet/], ['Subject', /exactly once/],
  ]) { const seen = await atDoor(raw, { claimed }); if (words === true) assert.equal(seen.ok, true); else assert.match(seen.why, words, raw.slice(0, 60)); }
  const ends = sign(fields(), { extra: ` x=${Math.floor(AT / 1000) + 7 * 86_400};` }), runs = await mailProof({ raw: ends, code: CODE, resolveTxt: resolver(), now: AT });
  assert.equal(runs.ends, (Math.floor(AT / 1000) + 7 * 86_400) * 1000);
  assert.match((await atDoor(runs.head, { now: AT + 8 * day })).why, /run out/);
});
test('at a door the address comes first: whose key is asked for stands in the mail, and for a mail of somebody else nobody is asked', async () => {
  const ask = resolver(), head = sign(fields({ from: 'eve@mailer.example' }), { d: 'mailer.example' }), seen = await atDoor(head, { resolveTxt: ask });
  assert.deepEqual([seen.ok, seen.why, ask.asked], [false, 'The mail was sent from another address.', []]);
  assert.equal((await atDoor(head, { resolveTxt: ask, claimed: 'eve@mailer.example' })).ok, true);
  assert.deepEqual(ask.asked, ['k1._domainkey.mailer.example']);
  assert.equal((await atDoor(sign(fields({ from: 'Ada Invented <Ada@UNI.example>' })))).ok, true, 'large and small letters are one address');
});
test('nobody is asked for the key of a signature that does not matter, and too many signed lines are refused', async () => {
  const ask = resolver(), raw = `${sign(fields(), { d: 'mailer.example' }).split('\r\n')[0]}\r\n${good}`;
  assert.equal((await mailProof({ raw, code: CODE, resolveTxt: ask, now: AT })).ok, true);
  assert.deepEqual(ask.asked, ['k1._domainkey.uni.example']);
  const many = fields(); many[1] = `To: ${'ada@home.example, '.repeat(400)}ada@home.example`;
  assert.match((await mailProof({ raw: sign(many), code: CODE, resolveTxt: resolver(), now: AT })).why, /too long/);
});

// ---- the Registry itself, with a vault ----
async function registry(web = {}, now = AT) {
  const vault = await openVault({ folder: null }), clock = { now }, town = createWeb(web, resolver()), acts = createProofs(town);
  const shelf = () => openShelf(vault, createIdentity(vault), clock.now);
  return { vault, clock, asked: town.asked, web, do: (act, given) => acts[act](shelf(), given), proofs: () => vault.all('proof').map((e) => e.value) };
}
test('a website: the code in the file or in the first page, and the vault keeps the answer but not the page', async () => {
  for (const place of ['file', 'page']) {
    const r = await registry(), { code } = await r.do('code', { method: 'code-own-website', about: ' https://Robin.example/about ' });
    assert.match(code, /^[A-Z2-7]{16}$/); r.clock.now += 90 * 86_400_000; assert.equal((await r.do('code', { method: 'code-own-website', about: 'robin.example' })).code, code, 'always the same one, it may stay where it is'); r.clock.now = AT;
    assert.notEqual((await r.do('code', { method: 'code-own-website', about: 'www.robin.example' })).code, code); await r.do('code', { method: 'code-own-website', about: 'robin.example' });
    await assert.rejects(r.do('check', { method: 'code-own-website' }), refused(/does not stand on robin\.example, neither in the file nor in the first page\.$/));
    assert.deepEqual(r.asked, ['https://robin.example/.well-known/city-door.txt', 'https://robin.example/']);
    if (place === 'file') r.web['https://robin.example/.well-known/city-door.txt'] = { body: `my note\n${code}\n` };
    else r.web['https://robin.example/'] = { body: `<html><META content='${code}' name="city-door"><p>secret page</p>` };
    await r.do('check', { method: 'code-own-website' });
    const [proof] = r.proofs();
    assert.deepEqual([proof.with, proof.about, proof.at, proof.until], ['code-own-website', 'robin.example', AT, AT + 180 * 86_400_000]);
    assert.doesNotMatch(JSON.stringify(r.vault.all('proof')), /secret page/);
    assert.equal(proof.code, code, 'the page says which code has to stay there');
    assert.equal(r.vault.all('note').length, 0);
    await assert.rejects(r.do('check', { method: 'code-own-website' }), refused(/Take a code first/));
  }
});
test('a website that is silent, and a code that stands there only in passing', async () => {
  const r = await registry(), file = 'https://robin.example/.well-known/city-door.txt', { code } = await r.do('code', { method: 'code-own-website', about: 'robin.example' });
  r.web[file] = new Error('nobody home');
  await assert.rejects(r.do('check', { method: 'code-own-website' }), (e) => refused(/does not answer just now/)(e) && e.code === 'not_checked');
  delete r.web[file];
  for (const body of [`<p>${code}</p>`, `<meta name="description" content="${code}">`, `<meta name="city-door" content="x${code}">`]) { r.web['https://robin.example/'] = { body }; await assert.rejects(r.do('check', { method: 'code-own-website' }), refused(/does not stand/)); }
  // What this computer is not shown says nothing about the code. A file that is not there is often "forbidden", and then the first page decides.
  const page = 'https://robin.example/', check = () => r.do('check', { method: 'code-own-website' }), silent = (e) => refused(/answers no more questions/)(e) && e.code === 'not_checked';
  for (const status of [500, 503, 429]) { r.web[file] = { status }; r.web[page] = { body: 'nothing' }; await assert.rejects(check(), silent, String(status)); }
  r.web[file] = { status: 403 }; await assert.rejects(check(), refused(/does not stand/));
  r.web[page] = { status: 403 }; await assert.rejects(check(), silent);
  assert.equal(r.proofs().length, 0);
  r.web[page] = { body: `<meta name="city-door" content="${code}">` }; await check();
  assert.equal(r.proofs().length, 1);
});
test('a website that sends everybody on is not followed: only the address that was named is asked', async () => {
  const r = await registry(), file = 'https://robin.example/.well-known/city-door.txt', page = 'https://robin.example/', { code } = await r.do('code', { method: 'code-own-website', about: 'robin.example' }), check = () => r.do('check', { method: 'code-own-website' });
  Object.assign(r.web, { [file]: { to: 'https://other.example/file' }, [page]: { to: 'https://other.example/' }, 'https://other.example/file': { body: code }, 'https://other.example/': { body: `<meta name="city-door" content="${code}">` } });
  await assert.rejects(check(), (e) => refused(/^The first page of robin\.example sends everybody on, .* Put the code into the file, or name the address at which a browser arrives\.$/)(e) && e.code === 'club');
  assert.deepEqual(r.asked, [file, page]);
  r.web[file] = { status: 503 }; await assert.rejects(check(), (e) => refused(/answers no more questions/)(e) && e.code === 'not_checked', 'the file has said nothing, so this is no verdict');
  // A file that is not there is often answered by sending everybody on. Then the first page decides.
  r.web[file] = { to: page }; r.web[page] = { body: 'nothing' }; await assert.rejects(check(), refused(/^The code does not stand on robin\.example, neither in the file nor in the first page\. Whoever asks for the file is sent on to another address, and the city does not follow\.$/));
  r.web[page] = { body: `<meta name="city-door" content="${code}">` }; await check();
  assert.equal(r.proofs().length, 1); assert.equal(r.asked.some((url) => url.includes('other')), false);
});
test('the same with the fetcher that the city really uses', async (t) => {
  const pages = { '/.well-known/city-door.txt': 302, '/': 302 }, hosts = [], server = http.createServer((req, res) => { res.writeHead(pages[req.url], { location: 'https://other.example/' }); res.end(CODE); });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); t.after(() => { server.closeAllConnections(); server.close(); });
  const policy = { checkUrl: (text) => new URL(`http://${new URL(text).hostname}:${server.address().port}${new URL(text).pathname}`), async resolvePublic(host) { hosts.push(host); return { address: '127.0.0.1', family: 4 }; } };
  const look = () => CHECKS['code-own-website'].look({ about: 'robin.example', code: CODE, safeFetch: (url, options) => safeFetch(url, { ...options, policy }) });
  await assert.rejects(look(), refused(/sends everybody on/));
  assert.deepEqual(hosts, ['robin.example', 'robin.example']);
  pages['/.well-known/city-door.txt'] = 200; assert.deepEqual((await look()).facts, { host: 'robin.example' });
});
test('a rule can ask of a place only what a look at it gives', async () => {
  const web = createWeb({
    'https://robin.example/.well-known/city-door.txt': { body: CODE }, 'https://api.github.com/users/robin-vale': { id: 7, bio: CODE, created_at: '2020-01-01T00:00:00Z' }, 'https://pub.orcid.org/v3.0/0000-0002-1825-0097/person': { biography: { content: CODE } },
    'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1234567893': { results: [{ enumeration_type: 'NPI-1', basic: { status: 'A' }, taxonomies: [{ code: '207R00000X' }] }] }, 'https://data.ny.gov/resource/eqw2-r5nb.json?registration_number=9999999': [{ status: 'Currently registered' }],
  }, resolver()), abouts = { 'code-own-website': 'robin.example', 'code-github': 'robin-vale', 'code-orcid': '0000-0002-1825-0097', 'dkim-mail': 'ada@uni.example', 'npi-registry': '1234567893', 'bar-register': '9999999' };
  for (const [proof, check] of Object.entries(CHECKS)) {
    const { facts } = await check.look({ ...web, about: abouts[proof], code: CODE, head: good, now: AT });
    assert.deepEqual(Object.keys(PROOFS[proof].ask).filter((asked) => !Object.hasOwn(facts, asked)), [], `${proof} could never be met`);
  }
});
test('GitHub: the field Bio, the age of the profile, and a limit that is no answer', async () => {
  const url = 'https://api.github.com/users/robin-vale', r = await registry(), { code } = await r.do('code', { method: 'code-github', about: '@Robin-Vale' });
  await assert.rejects(r.do('check', { method: 'code-github' }), refused(/knows no profile/));
  r.web[url] = { bio: 'gardener', created_at: '2020-01-01T00:00:00Z' };
  await assert.rejects(r.do('check', { method: 'code-github' }), refused(/field Bio/));
  r.web[url] = Object.assign(new Error('limit'), { status: 403 });
  await assert.rejects(r.do('check', { method: 'code-github' }), (e) => refused(/no more questions/)(e) && e.code === 'not_checked');
  r.web[url] = { bio: `gardener ${code}`, created_at: '2020-01-01T00:00:00Z', id: 7, email: 'private@home.example' };
  await r.do('check', { method: 'code-github' });
  const [proof] = r.proofs();
  assert.deepEqual(proof.facts, { accountOlderThanDays: 2548 });
  assert.doesNotMatch(JSON.stringify(proof), /private/);
  for (const [years, open] of [[2000, true], [3000, false]]) assert.equal(decide({ proof: 'code-github', with: { accountOlderThanDays: years } }, [{ proof: 'code-github', ok: true, at: AT, facts: proof.facts }], AT).open, open);
});
test('ORCID: the check on the last character, and the code in a link or in the biography', async () => {
  assert.deepEqual(['0000-0002-1825-0097', '0000-0000-0000-001X', '0000-0002-1825-0098', '0000-0000-0000-0010', ''].map(isOrcid), [true, true, false, false, false]);
  const url = 'https://pub.orcid.org/v3.0/0000-0002-1825-0097/person', r = await registry();
  await assert.rejects(r.do('code', { method: 'code-orcid', about: '0000-0002-1825-0098' }), refused(/not an ORCID iD/));
  const { code } = await r.do('code', { method: 'code-orcid', about: 'https://orcid.org/0000-0002-1825-0097' });
  for (const empty of [{}, { biography: null, 'researcher-urls': { 'researcher-url': [null] } }]) { r.web[url] = empty; await assert.rejects(r.do('check', { method: 'code-orcid' }), refused(/does not stand/)); }
  r.web[url] = { 'researcher-urls': { 'researcher-url': [{ 'url-name': code, url: { value: 'https://robin.example' } }] } };
  await r.do('check', { method: 'code-orcid' });
  assert.equal(r.proofs()[0].about, '0000-0002-1825-0097');
});
test('the register of clinicians: a person, valid, and never the visitor by itself', async () => {
  assert.deepEqual(['1234567893', '1234567890', '3234567893', '123456789'].map(isNpi), [true, false, false, false]);
  const url = 'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1234567893', one = { enumeration_type: 'NPI-1', basic: { status: 'A', first_name: 'INVENTED', last_name: 'PERSON' }, taxonomies: [{ code: '207R00000X' }] }, r = await registry(), ask = (about = '1234567893') => r.do('check', { method: 'npi-registry', about });
  for (const [answer, words] of [[{ result_count: 0, results: [] }, /no entry/], [{ results: [{ ...one, enumeration_type: 'NPI-2' }] }, /organisation/], [{ results: [{ ...one, basic: { status: 'D' } }] }, /no longer valid/], [{ Errors: [{}] }, /does not answer/], ['<html>', /does not answer/]]) { r.web[url] = answer; await assert.rejects(ask(), refused(words)); }
  await assert.rejects(ask('1234567890'), refused(/not an NPI/));
  r.web[url] = { results: [one] };
  await ask('1234 567 893');
  const [proof] = r.proofs(), answer = { proof: 'npi-registry', ok: true, at: AT, facts: proof.facts };
  assert.doesNotMatch(JSON.stringify(proof), /INVENTED|PERSON/);
  const rule = { all: [{ proof: 'npi-registry', with: { fields: ['207R00000X'] } }, { proof: 'member-vouching', with: { vouchers: 1 } }] };
  assert.equal(decide(rule, [answer], AT).open, false);
  assert.equal(proof.about, '1234567893');
  assert.equal(decide(rule, [{ ...answer, about: proof.about }, { proof: 'member-vouching', ok: true, at: AT, about: '1234567802', facts: { vouchers: 1 } }], AT).open, false, 'somebody vouches for another entry');
  assert.equal(decide(rule, [{ ...answer, about: proof.about }, ...confirmed(rule, ['member-vouching'], [{ ...answer, about: proof.about }], AT)], AT).open, true);
});
test('the register of attorneys: only a valid registration', async () => {
  const url = 'https://data.ny.gov/resource/eqw2-r5nb.json?registration_number=9999999', r = await registry(), ask = () => r.do('check', { method: 'bar-register', about: '9999999' });
  for (const [answer, words] of [[[], /no entry/], [[{ status: 'Disbarred' }], /Disbarred/], [[{}], /unknown/], [{ error: true }, /does not answer/]]) { r.web[url] = answer; await assert.rejects(ask(), refused(words)); }
  for (const status of ['Deceased', 'Delinquent', 'Disbarred', 'Incapacitated', 'Resigned', 'Resigned from bar - disciplinary reason', 'Suspended, currently registered', 'Suspended, delinquent', 'Suspended, due to reregister']) { r.web[url] = [{ status }]; await assert.rejects(ask(), refused(/not a valid registration/), status); } // all other values that the register had in December 2026
  r.web[url] = [{ status: 'Currently registered', first_name: 'INVENTED' }];
  await ask();
  assert.deepEqual([r.proofs()[0].facts, JSON.stringify(r.proofs()).includes('INVENTED')], [{ state: 'NY', status: 'Currently registered' }, false]);
  await assert.rejects(r.do('check', { method: 'bar-register', about: '12 or 1=1' }), refused(/five to eight digits/));
});
test('a mail at the Registry: the code is made here, of the mail only the signed lines are kept, and a proof can be taken out', async () => {
  const r = await registry(), { code } = await r.do('code', { method: 'dkim-mail' });
  await assert.rejects(r.do('check', { method: 'dkim-mail', mail: good }), refused(/subject must be the code/));
  await r.do('check', { method: 'dkim-mail', mail: `Received: from somewhere.example\r\nX-Note: private\r\n${sign(fields({ subject: code }), { body: 'A private text.\r\n' })}` });
  const text = JSON.stringify(r.vault.all('proof')), [proof] = r.proofs();
  assert.match(text, /You have a mail account at uni\.example/);
  assert.doesNotMatch(text, /somewhere|private/);
  assert.deepEqual(proof.head.split('\r\n').map((line) => line.split(':')[0]), ['DKIM-Signature', 'From', 'To', 'Subject', 'Date']);
  assert.notEqual((await r.do('code', { method: 'dkim-mail' })).code, code, 'every mail has a code of its own');
  r.vault.remove('note', 'clubs-code:dkim-mail');
  await r.do('forgetProof', { id: r.vault.all('proof')[0].id });
  assert.equal(r.proofs().length, 0);
  for (const method of ['member-vouching', 'constructor', undefined]) { await assert.rejects(r.do('code', { method }), refused(/needs no code/)); await assert.rejects(r.do('check', { method, about: 'x' }), refused(/cannot check that/)); }
  assert.deepEqual(Object.keys(CHECKS).length, 6);
});
test('every question that leaves the computer is in the list of what was sent, also one without an answer', async () => {
  const r = await registry(), sent = () => r.vault.all('sent').map(({ source, value }) => [source, value.to, value.what]);
  await assert.rejects(r.do('check', { method: 'npi-registry', about: '12' }), refused(/not an NPI/));
  assert.deepEqual([sent(), r.asked], [[], []], 'nothing was asked, so nothing was sent');
  await assert.rejects(r.do('check', { method: 'npi-registry', about: '1234567893' }), refused(/does not answer/));
  assert.deepEqual(sent(), [['walking', 'npiregistry.cms.hhs.gov', 'The number 1234567893']]);
  for (const [method, about] of [['code-own-website', 'robin.example'], ['code-github', 'robin-vale-invented'], ['code-orcid', '0000-0000-0000-001X']]) { await r.do('code', { method, about }); await assert.rejects(r.do('check', { method }), refused(/./)); }
  await assert.rejects(r.do('check', { method: 'bar-register', about: '9999999' }), refused(/./));
  assert.deepEqual(new Set(sent().map(([, to]) => to)), new Set(['npiregistry.cms.hhs.gov', 'robin.example', 'api.github.com', 'pub.orcid.org', 'data.ny.gov']));
  assert.equal(r.vault.all('sent').every(({ value }) => /^You wanted to prove: /.test(value.why)), true);
  const { code } = await r.do('code', { method: 'dkim-mail' });
  await r.do('check', { method: 'dkim-mail', mail: sign(fields({ subject: code })) });
  assert.match(JSON.stringify(sent()), /The question for the key of k1\._domainkey\.uni\.example/);
});
