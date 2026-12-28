// The lock of a club: the values printed in RFC 9180, and everybody who should not get in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openVault } from '../../../server/vault/vault.mjs';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { closeFor, openWith, pairFrom } from '../hpke.mjs';
import { boxOf, closeAnswer, closeKnock, closeLetter, deedAfter, isClubId, makeDeed, newSecret, openAnswer, openKnock, openLetter, readDeed, readInvitation, secretOf, selfAt, writeInvitation } from '../lock.mjs';

const hex = (text) => Buffer.from(text, 'hex'), CLUB = 'a-club-of-tests-1f', RULE = { proof: 'founder-judgement' };
const person = async (club = CLUB) => selfAt(createIdentity(await openVault({ folder: null })), club);
const people = (n) => Promise.all(Array.from({ length: n }, () => person()));
const card = (self, name = 'Somebody') => ({ id: self.id, key: self.key, name });
const says = (host, all, more = {}) => ({ club: CLUB, number: 1, epoch: 1, name: 'A club of tests', about: 'Whoever tests', zone: 'UTC', world: null, rule: RULE, host: host.id, deputy: null, members: all.map((p) => card(p)), ...more });

test('RFC 9180, A.2.1: the same keys, the same closed text', () => {
  const once = pairFrom(hex('909a9b35d3dc4713a5e72a4da274b55d3d3821a37e5d099e74a647db583a904b')), mine = pairFrom(hex('1ac01f181fdf9f352797655161c58b75c656a6cc2716dcb66372da835542e1df'));
  assert.equal(once.secret.toString('hex'), 'f4ec9b33b792c372c1d2c2063507b684ef925b8c75a42dbcbf57d63ccd381600');
  assert.equal(once.open.toString('hex'), '1afa08d3dec047a643885163f1180476fa7ddb54c6a8029ea33f95796bf2ac4a');
  assert.equal(mine.open.toString('hex'), '4310ee97d88cc1f088a5576c77ab0cf5c3ac797f3d95139c6c84b5429c59662a');
  const o = { info: hex('4f6465206f6e2061204772656369616e2055726e'), about: hex('436f756e742d30') }, plain = hex('4265617574792069732074727574682c20747275746820626561757479');
  const letter = closeFor(mine.open, plain, { ...o, once });
  assert.equal(letter.toString('hex'), '1afa08d3dec047a643885163f1180476fa7ddb54c6a8029ea33f95796bf2ac4a' + '1c5250d8034ec2b784ba2cfd69dbdb8af406cfe3ff938e131f0def8c8b60b4db21993c62ce81883d2dd1b51a28');
  assert.deepEqual(openWith(mine, letter, o), plain);
});
test('a closed text opens only for its reader, with what it was closed about, and unchanged', () => {
  const [mine, other] = [pairFrom(newSecret()), pairFrom(newSecret())], o = { info: Buffer.from('a'), about: Buffer.from('b') }, letter = closeFor(mine.open, Buffer.from('hello'), o), bent = Buffer.from(letter);
  bent[bent.length - 20] ^= 1;
  assert.equal(openWith(mine, letter, o).toString(), 'hello');
  for (const wrong of [() => openWith(other, letter, o), () => openWith(mine, letter, { ...o, info: Buffer.from('c') }), () => openWith(mine, letter, { ...o, about: Buffer.from('c') }), () => openWith(mine, bent, o), () => openWith(mine, letter.subarray(0, 40), o), () => closeFor(Buffer.alloc(32), Buffer.from('x'), o)]) assert.throws(wrong);
  assert.notDeepEqual(closeFor(mine.open, Buffer.from('hello'), o), letter, 'the same words never look the same');
});

test('every member opens the secret of the epoch, nobody else does, and it does not stand in the deed', async () => {
  const all = await people(4), [host] = all, stranger = await person(), secret = newSecret(), deed = makeDeed(host, says(host, all), secret);
  assert.equal(readDeed(deed).name, 'A club of tests');
  for (const one of all) assert.deepEqual(secretOf(deed, one), secret);
  assert.equal(secretOf(deed, stranger), null);
  assert.ok(![secret.toString('base64url'), secret.toString('hex'), secret.toString('base64')].some((s) => deed.body.includes(s)));
  assert.equal(readDeed({ ...deed, body: deed.body.replace('A club of tests', 'A club of thieves') }), null);
  assert.equal(readDeed({ ...deed, by: all[1].id }), null);
  for (const wrong of [null, {}, { body: '{', by: host.id, signature: host.sign('the deed of a club', Buffer.from('{')) }]) assert.equal(readDeed(wrong), null);
  assert.equal(readDeed(makeDeed(host, says(host, all, { rule: { proof: 'religion' } }), secret)), null, 'a rule that the door does not know');
  assert.equal(readDeed(makeDeed(host, says(host, [...all, host]), secret)), null, 'nobody has two seats');
});
test('whoever left reads nothing that comes later, whoever comes reads nothing from before', async () => {
  const [host, stays, goes] = await people(3), late = await person(), [one, two] = [newSecret(), newSecret()];
  const first = makeDeed(host, says(host, [host, stays, goes]), one), then = makeDeed(host, says(host, [host, stays, late], { number: 2, epoch: 2 }), two, first);
  assert.equal(deedAfter(first, [then]), then);
  assert.equal(secretOf(then, goes), null);
  const old = closeLetter(one, { club: CLUB, epoch: 1 }, stays, { hello: 'before' }), fresh = closeLetter(two, { club: CLUB, epoch: 2 }, stays, { hello: 'after' });
  assert.deepEqual(openLetter(secretOf(then, late), { club: CLUB, epoch: 2 }, fresh), { from: stays.id, says: { hello: 'after' } });
  assert.equal(openLetter(secretOf(then, late), { club: CLUB, epoch: 1 }, old), null);
  assert.equal(openLetter(secretOf(first, goes), { club: CLUB, epoch: 2 }, fresh), null);
  assert.notEqual(boxOf(one, 'table'), boxOf(two, 'table'));
  assert.match(boxOf(one, 'table'), /^[0-9a-f]{32}$/);
});
test('a letter that was changed, belongs elsewhere or is no letter opens as nothing', async () => {
  const [host] = await people(1), secret = newSecret(), at = { club: CLUB, epoch: 1 }, letter = closeLetter(secret, at, host, { do: 'events' });
  for (let i = 0; i < letter.length; i += 7) { const bent = Buffer.from(letter); bent[i] ^= 4; assert.equal(openLetter(secret, at, bent), null, `byte ${i}`); }
  assert.equal(openLetter(secret, { ...at, club: 'another-club' }, letter), null);
  for (const noise of [Buffer.alloc(0), Buffer.alloc(10), Buffer.alloc(200, 1)]) assert.equal(openLetter(secret, at, noise), null);
  assert.ok(!letter.includes(host.id), 'the world does not see who wrote');
});
test('host and deputy sign at once: everybody ends at the same deed, and somebody who may not sign changes nothing', async () => {
  const [host, deputy, member] = await people(3), all = [host, deputy, member], first = makeDeed(host, says(host, all, { deputy: deputy.id }), newSecret());
  const by = (who, more, before = first) => makeDeed(who, says(host, all, { number: 2, epoch: 2, deputy: deputy.id, ...more }), newSecret(), before);
  const [a, b, c, mine] = [by(deputy), by(deputy), by(member), by(host)];
  assert.equal(deedAfter(first, [a, b]), deedAfter(first, [b, a]));
  assert.equal(deedAfter(first, [a, mine, b]), mine);
  assert.equal(deedAfter(first, [c]), null);
  assert.equal(deedAfter(first, [by(host, { number: 3 }), by(host, {}, a), by(host, { club: 'another-club' })]), null);
});

test('a deputy lets people in and shows people out: a deed of theirs that changes anything else is no deed', async () => {
  const [host, deputy, member, friend] = await people(4), all = [host, deputy, member], first = makeDeed(host, says(host, all, { deputy: deputy.id }), newSecret()), as = (p, more) => ({ ...card(p), ...more });
  const by = (who, more, before = first) => makeDeed(who, says(host, all, { number: 2, epoch: 2, deputy: deputy.id, ...more }), newSecret(), before), fits = (deed) => deedAfter(first, [deed]) === deed;
  for (const members of [[...all, friend].map((p) => as(p)), [host, deputy].map((p) => as(p)), [host, deputy, friend].map((p) => as(p)), all.map((p) => as(p)).reverse()]) assert.equal(fits(by(deputy, { members })), true);
  const changes = { host: deputy.id, deputy: null, 'the deputy is another': { deputy: member.id }, name: 'Another club', about: 'Whoever pays', zone: 'Europe/Berlin', world: 'wss://elsewhere.example', rule: { proof: 'member-vouching' }, epoch: 9, 'something more': { more: true }, 'without the host': { members: [deputy, member].map((p) => as(p)) }, 'the host has another key': { members: [as(host, { key: friend.key }), as(deputy), as(member)] }, 'a member is called something else': { members: [as(host), as(deputy), as(member, { name: 'Somebody else' })] } };
  for (const [what, value] of Object.entries(changes)) assert.equal(fits(by(deputy, value && typeof value === 'object' && what !== 'rule' ? value : { [what]: value })), false, what);
  assert.equal(fits(by(host, { host: deputy.id, deputy: null, name: 'Another club', rule: { proof: 'member-vouching' } })), true, 'the host may change all of it');
  assert.equal(readDeed(makeDeed(host, says(host, all, { rule: { any: Array.from({ length: 200 }, () => RULE) } }), newSecret())), null, 'a rule that nobody can read is none');
});

test('the way in: an invitation in a pasted mail, a knock that only the host reads, an answer that only the visitor reads', async () => {
  const [host, visitor, world] = await people(3), secret = newSecret().toString('base64url');
  const invitation = writeInvitation(host, { club: CLUB, name: 'A club of tests', rule: RULE, secret, until: 5 }), read = readInvitation(`Dear friend,\nhere it is:\n${invitation}\nSee you.`);
  assert.deepEqual([read.club, read.host, read.secret], [CLUB, host.id, secret]);
  for (const wrong of ['', null, 'internet://gardens/a-club-of-tests-1f', invitation.replace(CLUB, 'another-club-2a'), invitation.slice(0, -30)]) assert.equal(readInvitation(wrong), null);
  const knock = closeKnock(visitor, read, { name: 'Ada Invented', words: 'Hello' });
  assert.equal(openKnock(host, CLUB, secret, knock).name, 'Ada Invented');
  assert.equal(openKnock(world, CLUB, secret, knock), null);
  const forged = closeKnock(world, { ...read, secret: newSecret().toString('base64url') }, { name: 'Ada Invented' });
  assert.equal(openKnock(host, CLUB, secret, forged), null, 'whoever has not seen the invitation cannot knock with it');
  const answer = closeAnswer(host, { id: visitor.id, key: visitor.key }, { club: CLUB, yes: true });
  assert.equal(openAnswer(visitor, read, answer).yes, true);
  assert.equal(openAnswer(world, read, answer), null);
  assert.equal(openAnswer(visitor, read, closeAnswer(world, { id: visitor.id, key: visitor.key }, { club: CLUB, yes: true })), null, 'only the host answers');
});
test('a club is not called by a number alone, which would be a gate', () => { assert.deepEqual(['3', '12', 'a', 'ok-7', 'Über', '../x', 'one-book-slowly-8f3a2c'].map(isClubId), [false, false, false, true, false, false, true]); });
test('a member cannot write in the name of another, and a small letter cannot unfold into a library', async () => {
  const [ada, eve] = await people(2), secret = newSecret(), at = { club: CLUB, epoch: 1 };
  assert.equal(openLetter(secret, at, closeLetter(secret, at, eve, { do: 'end' })).from, eve.id);
  assert.equal(openLetter(secret, at, closeLetter(secret, at, { ...eve, id: ada.id }, { do: 'end' })), null);
  const large = closeLetter(secret, at, eve, { words: 'x'.repeat(5_000_000) });
  assert.ok(large.length < 65_536);
  assert.equal(openLetter(secret, at, large), null);
});
test('the yes to one person is no yes for another one', async () => {
  const [host, ben, eve] = await people(3), way = { club: CLUB, host: host.id };
  assert.equal(openAnswer(ben, way, closeAnswer(host, card(ben), { club: CLUB, yes: true })).yes, true);
  assert.equal(openAnswer(ben, way, closeAnswer(host, { id: eve.id, key: ben.key }, { club: CLUB, yes: true })), null);
});
