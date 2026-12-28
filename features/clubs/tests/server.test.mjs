// The line between the page and the server half: one thing after the other, each click once, and a sentence for whatever goes wrong.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { openVault } from '../../../server/vault/vault.mjs';
import { demo } from '../demo.mjs';
import { create } from '../server.mjs';
import { BOOK, NOON, WORLD, createMailbox } from './town.mjs';

async function part(t, { mailbox = null, web = {}, now = NOON } = {}) {
  const vault = await openVault({ folder: null }), identity = createIdentity(vault), clock = { now }, log = [], said = [];
  const half = create({ safeFetch: async (url) => (web.fetch ? web.fetch(url) : Promise.reject(new Error('no network'))), fetchJson: async () => { throw new Error('no network'); }, vault: async () => vault, identity: async () => identity, feature: async () => { if (!mailbox) throw new Error('no such part'); return { mail: mailbox }; }, log: (text) => log.push(text), now: () => clock.now, resolveTxt: async () => { throw new Error('no network'); } });
  t.after(() => half.close());
  let hear = null, n = 0;
  const waiting = new Map();
  half.attach({ onMessage: (fn) => { hear = fn; }, onClose() {}, send: (text) => { const answer = JSON.parse(text); said.push(answer); waiting.get(answer.n)?.(answer); } });
  const ask = (act, given = {}, id = `c${n + 1}`) => new Promise((ok) => { waiting.set(++n, ok); hear(JSON.stringify({ ...given, act, id, n }), false); });
  return { vault, clock, log, said, ask, hear: (text, binary = false) => hear(text, binary) };
}
test('a club is founded over the line, and the vault has it', async (t) => {
  const { ask, vault, log } = await part(t), { ok } = await ask('found', BOOK);
  assert.equal(vault.all('club')[0].id, ok.club);
  assert.equal(vault.all('table')[0].value.club, ok.club);
  assert.deepEqual(log, []);
});
test('a double click founds one club, a second click later another one', async (t) => {
  const { ask, vault } = await part(t), [a, b] = await Promise.all([ask('found', BOOK, 'same'), ask('found', BOOK, 'same')]);
  assert.equal(a.ok.club, b.ok.club);
  assert.equal(vault.all('club').length, 1);
  await ask('found', BOOK);
  assert.equal(vault.all('club').length, 2);
});
test('what was refused may be tried again with the same click', async (t) => {
  const { ask, vault } = await part(t);
  assert.match((await ask('found', { ...BOOK, called: '' }, 'again')).error.message, /call you/);
  assert.ok((await ask('found', BOOK, 'again')).ok.club);
  assert.equal(vault.all('club').length, 1);
});
test('nonsense on the line: nothing is done, and nothing breaks', async (t) => {
  const { ask, hear, said, vault, log } = await part(t);
  for (const text of ['', '{', 'null', '[]', '7', 'a'.repeat(1_600_000)]) await hear(text);
  await hear('{"act":"found"}', true);
  for (const act of ['tidy', 'constructor', '__proto__', undefined, 7, 'erase']) assert.equal((await ask(act)).error.code, 'word', String(act));
  for (const given of [{ ...BOOK, rule: null }, { ...BOOK, rule: { proof: '__proto__' } }, { ...BOOK, zone: 'Moon/Crater' }, { ...BOOK, times: 'constructor' }, { ...BOOK, name: { toString: 1 } }, {}]) assert.ok((await ask('found', given)).error.message.length > 10);
  assert.equal(vault.all('club').length, 0);
  assert.ok(said.every((s) => !s.error || !/undefined|TypeError|at /.test(s.error.message)));
  assert.ok(log.every((line) => !line.includes('SECRET')));
});
test('the vault was emptied while the page is open: a sentence, and no club comes back', async (t) => {
  const { ask, vault } = await part(t), { ok: { club } } = await ask('found', BOOK);
  await vault.erase();
  for (const act of ['write', 'say', 'invite', 'end', 'leave', 'nextTable']) assert.match((await ask(act, { club, text: 'Hello.', words: 'stay' })).error.message, /no longer in your vault/, act);
  assert.equal((await ask('seen', { club })).ok !== undefined, true);
  assert.deepEqual([vault.all('club').length, vault.all('table').length], [0, 0]);
});
test('the clubs are switched off in the vault: nothing is written, and it says where to switch them on', async (t) => {
  const { ask, vault } = await part(t);
  await vault.pause('clubs', true);
  assert.match((await ask('found', BOOK)).error.message, /switched off your clubs/);
  assert.equal(vault.all('club').length, 0);
});
test('a website that never answers does not hold up the table', async (t) => {
  let answer = null;
  const { ask } = await part(t, { web: { fetch: () => new Promise((_, no) => { answer = no; }) } });
  await ask('code', { method: 'code-own-website', about: 'slow.example' });
  const check = ask('check', { method: 'code-own-website' }), founded = await ask('found', BOOK);
  assert.ok(founded.ok.club);
  answer(new Error('late'));
  assert.match((await check).error.message, /does not answer just now/);
});
test('a look at a slow website does not hold up the table either, and what happened meanwhile is not lost', async (t) => {
  const mailbox = createMailbox(), answers = [], ada = await part(t, { mailbox, web: { fetch: () => new Promise((_, no) => { answers.push(no); }) } }), ben = await part(t, { mailbox }), rule = { proof: 'code-own-website' }, door = () => ada.vault.all('note').find((e) => e.id.startsWith('clubs-door:'))?.value.door ?? [];
  for (const p of [ada, ben]) p.vault.put({ kind: 'world', source: 'others', id: WORLD, value: { address: WORLD } });
  const { ok: { club } } = await ada.ask('found', { ...BOOK, rule }), { ok: { text } } = await ada.ask('invite', { club });
  ben.vault.put({ kind: 'proof', source: 'clubs', id: 'p', at: NOON, value: { what: 'w', with: 'code-own-website', at: NOON, until: NOON + 1e9, about: 'slow.example', facts: {} } });
  await ben.ask('paste', { text }); await ben.ask('knock', { club, called: 'Ben Invented', words: '', fine: true });
  for (let i = 0; i < 100 && !door().length; i++) await new Promise((r) => setTimeout(r, 20));
  const looks = ada.ask('look', { club, who: door()[0].id });
  assert.ok((await ada.ask('place', { club, garden: 4 })).ok, 'the table goes on');
  for (let i = 0; i < 100 && !answers.length; i++) await new Promise((r) => setTimeout(r, 5));
  answers[0](new Error('late'));
  assert.deepEqual((await looks).ok.silent, ['slow.example does not answer just now. Nothing was checked and nothing was changed; try again later.']);
  assert.deepEqual([ada.vault.all('club')[0].value.garden, door()[0].claims[0].seen.ok], [4, null]);
  assert.deepEqual(ada.log, []);
});
test('without a network: a proof is not checked, a club is founded all the same', async (t) => {
  const { ask } = await part(t);
  await ask('code', { method: 'code-github', about: 'robin-vale' });
  assert.deepEqual((await ask('check', { method: 'code-github' })).error, { code: 'not_checked', message: 'GitHub does not answer just now. Nothing was checked and nothing was changed; try again later.' });
  assert.ok((await ask('found', BOOK)).ok.club);
});
test('two computers over their lines: an invitation, a knock, a yes, a turn', async (t) => {
  const mailbox = createMailbox(), ada = await part(t, { mailbox }), ben = await part(t, { mailbox });
  for (const p of [ada, ben]) p.vault.put({ kind: 'world', source: 'others', id: WORLD, value: { address: WORLD } });
  const { ok: { club } } = await ada.ask('found', BOOK), { ok: { text } } = await ada.ask('invite', { club });
  await ben.ask('paste', { text }); await ben.ask('knock', { club, called: 'Ben Invented', words: 'A text.', fine: true });
  const door = () => ada.vault.all('note').find((e) => e.id === `clubs-door:${club}`)?.value.door ?? [];
  const until = async (is, who) => { for (let i = 0; i < 100 && !is(); i++) { who.hear('{'); await new Promise((r) => setTimeout(r, 20)); } assert.ok(is()); };
  await until(() => door().length === 1, ada); // the letter itself wakes the other side: nobody has to ask
  await ada.ask('answer', { club, who: door()[0].id, yes: true, heard: ['written-answer'] });
  await until(() => ben.vault.all('club').length === 1, ben);
  assert.ok((await ben.ask('say', { club, text: 'Here I am.' })).ok.appears > NOON);
});
test('once a day the words whose time is over go, without anybody asking for it', async (t) => {
  const { ask, vault } = await part(t), words = () => JSON.stringify(vault.all('table').map((e) => e.value.state)).includes('measures of traffic safety');
  for (const e of demo(NOON - 60 * 86_400_000)) vault.put(e);
  assert.equal(words(), true);
  await ask('place', { club: 'item-seven-on-the-agenda-d3m002', garden: 3 });
  for (let i = 0; i < 40 && words(); i++) await new Promise((r) => setTimeout(r, 25));
  assert.equal(words(), false);
});
