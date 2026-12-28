// The rule of a gate: which rules there can be, how they are said, and when a gate opens.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PROOFS, confirmed, decide, freeWords, problems } from '../door.js';
import { SAYINGS, conditions, inPlainWords, sentence, titleOf } from '../sayings.js';

const NOW = Date.UTC(2026, 11, 23), DAY = 86_400_000, yes = (proof, more = {}) => ({ proof, ok: true, at: NOW - DAY, about: null, facts: {}, ...more });
const talk = { proof: 'live-exam', with: { yes: 2, about: 'a joint' } }, site = { proof: 'code-own-website' }, vouch = { proof: 'member-vouching', with: { vouchers: 1 } }, npi = { proof: 'npi-registry' };
const heard = [yes('live-exam', { facts: { yes: 2 } })], open = (rule, answers) => decide(rule, answers, NOW).open;

test('all, any, and at least two of three', () => {
  const has = [yes('code-own-website')];
  assert.deepEqual([open({ all: [site, talk] }, has), open({ any: [site, talk] }, has), open({ atLeast: 2, of: [site, talk, vouch] }, has)], [false, true, false]);
  assert.deepEqual([open({ all: [site, talk] }, [...has, ...heard]), open({ atLeast: 2, of: [site, talk, vouch] }, [...has, ...heard])], [true, true]);
  assert.deepEqual(decide({ all: [site, talk] }, has, NOW).missing, ['live-exam']);
});
test('a proof holds for its time, and one from tomorrow holds not at all', () => {
  const { days } = PROOFS['code-own-website'];
  assert.deepEqual([days * DAY, days * DAY + 1, -1].map((age) => open(site, [yes('code-own-website', { at: NOW - age })])), [true, false, false]);
  assert.equal(open(site, [yes('code-own-website', { ok: 'yes' })]), false);
});
test('less than the rule asks for is not enough', () => {
  assert.equal(open(talk, [yes('live-exam', { facts: { yes: 1 } })]), false);
  assert.equal(open({ proof: 'dkim-mail', with: { domains: ['uni.example'] } }, [yes('dkim-mail', { facts: { domains: ['home.example'] } })]), false);
  assert.equal(open({ proof: 'code-github', with: { accountOlderThanDays: 365 } }, [yes('code-github')]), false);
});
test('a register opens no gate alone, and a voucher must be about the same entry', () => {
  assert.match(problems(npi)[0], /shows only that such a person exists/);
  for (const rule of [{ any: [npi, vouch] }, { atLeast: 2, of: [npi, vouch, talk] }, { all: [npi, site] }]) assert.equal(problems(rule).length, 1, JSON.stringify(rule));
  const rule = { all: [npi, vouch] }, entry = yes('npi-registry', { about: '1' });
  assert.deepEqual(problems(rule), []);
  assert.equal(open(rule, [entry, yes('member-vouching', { about: '2', facts: { vouchers: 1 } })]), false);
  assert.equal(open(rule, [entry, ...confirmed(rule, ['member-vouching'], [entry], NOW)]), true);
  assert.deepEqual(confirmed(rule, ['code-own-website', 'constructor'], [entry, { proof: '__proto__' }], NOW), []);
});
test('no rule asks for what a club may not ask for, and nonsense is no rule', () => {
  const forbidden = /religio|origin|gender|sexual|skin|race|politic|health|disab|birth|citizen|ethnic/i;
  for (const [id, { ask }] of Object.entries(PROOFS)) assert.doesNotMatch(`${id} ${Object.keys(ask)}`, forbidden);
  for (const rule of [null, 7, [], {}, { all: [] }, { proof: 'religion' }, { proof: '__proto__' }, { proof: 'constructor' }, { proof: 'written-answer', with: { faith: 'x' } }, { atLeast: 4, of: [site, talk] }, { atLeast: 0, of: [site] }, { proof: 'live-exam', with: { yes: -1 } }, { proof: 'dkim-mail' }]) assert.ok(problems(rule).length > 0, JSON.stringify(rule));
});
test('of a mail only its address can be asked: a kind of place, or a name in a register, this city cannot check', () => {
  const mail = (more) => problems({ proof: 'dkim-mail', with: more }).map(inPlainWords), title = '“A mail account at a university, company or office”';
  assert.deepEqual(mail({ domains: ['uni.example'] }), []);
  assert.deepEqual(mail({ placeType: ['healthcare'] }), [`${title} cannot be asked for "placeType"`, `${title} needs at least one address that counts`]);
  assert.deepEqual(mail({ domains: ['uni.example'], sameSurnameAsRegister: true }), [`${title} cannot be asked for "sameSurnameAsRegister"`]);
  assert.equal(sentence({ proof: 'dkim-mail', with: { domains: ['uni.example', 'school.example'] } }), 'A mail account at uni.example or school.example.');
});
test('the words a founder types are read by somebody else: all of them are found', () => {
  assert.deepEqual(freeWords({ any: [talk, { all: [{ proof: 'dkim-mail', with: { domains: ['a.example', 'b.example'] } }, site] }] }), ['a joint', 'a.example', 'b.example']);
  assert.deepEqual(freeWords({ all: [site, vouch] }), []);
});
test('every ready club has a rule that works, and every rule can be said without a name from the program', () => {
  const { clubs } = JSON.parse(readFileSync(new URL('../data/clubs.json', import.meta.url), 'utf8'));
  assert.equal(clubs.length, 24);
  for (const { rule, name } of clubs) { assert.deepEqual(problems(rule), [], name); assert.match(sentence(rule), /^[A-Z0-9].*[^.]\.$/); assert.doesNotMatch(sentence(rule), /undefined|\[|-(register|exam|answer|mail|judgement)\b/); assert.ok(conditions(rule).every((c) => c.title && c.asks)); }
  // The file says each rule a second time, for whoever reads the file. Both have to be the same.
  const written = ({ proof, with: more = {}, all, any, of }, inside = '') => {
    if (proof) return `${proof}${Object.keys(more).length ? ` (${Object.entries(more).map(([key, value]) => `${key}: ${[].concat(value).join(' or ')}`).join('; ')})` : ''}`;
    const text = (all ?? any ?? of).map((part) => written(part, '[')).join(all ? ' AND ' : ' OR ');
    return inside ? `[${text}]` : text;
  };
  for (const { rule, ruleText, name } of clubs) assert.equal(ruleText, written(rule), name);
  assert.deepEqual(Object.keys(PROOFS).filter((id) => !SAYINGS[id]), []);
  assert.equal(titleOf('constructor').length > 5, true);
});
test('sentences on the plate', () => {
  assert.equal(sentence({ all: [site, vouch] }), 'A website of one’s own, and one member who knows you and will say so.');
  assert.equal(sentence({ all: [vouch, { any: [site, { proof: 'code-orcid' }] }] }), 'One member who knows you and will say so; and either a website of one’s own or an ORCID record.');
  assert.equal(sentence({ atLeast: 2, of: [site, vouch, { proof: 'founder-judgement' }] }), 'Two of these three: a website of one’s own; one member who knows you and will say so; the word of the host.');
  assert.equal(inPlainWords('rule.2: "npi-registry" shows only that such a person exists. Join it with one of: register-callback, member-vouching'), '“Clinicians in the United States” shows only that such a person exists. Join it with one of: “A call or a letter to the address in a register”, “Somebody who vouches for you”');
});
