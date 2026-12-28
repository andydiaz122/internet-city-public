// Clubs: from the invitation to the first exchange between people with vaults of their own, and what must not be possible on the way.
import test from 'node:test';
import { createPost } from '../post.mjs';
import assert from 'node:assert/strict';
import { boxOf, closeAnswer, closeKnock, closeLetter, makeDeed, newSecret, readInvitation, secretOf } from '../lock.mjs';
import { demo } from '../demo.mjs';
import { sealClub } from '../shelf.mjs';
import { look } from '../table.js';
import { cleanClaims, codeOf } from '../claims.mjs';
import { holderOf } from '../door.js';
import { fields, resolver, sign } from './mails.mjs';
import { BOOK, createMailbox, createPerson, createWeb, DAY, HOUR, NOON, WORLD } from './town.mjs';

const refused = (words) => (error) => { assert.match(error.message, words); return true; };
const sees = (person, club, clock) => look(person.table(club), person.club(club).me, clock.now);
/** Ada has founded a club, and `guests` have come in through the door. */
async function town(guests = ['Ben Invented'], more = {}) {
  const clock = { now: NOON }, mailbox = createMailbox(), ada = await createPerson(clock, mailbox), { club } = await ada.do('found', { ...BOOK, ...more }), others = [];
  for (const [i, name] of guests.entries()) {
    if (i && i % 3 === 0) clock.now += DAY; // a host answers three people a day
    const one = await createPerson(clock, mailbox), { text } = await ada.do('invite', { club });
    await one.do('paste', { text });
    await one.do('knock', { club, called: name, words: 'She marries an idea of learning.', fine: true });
    await ada.hear();
    await ada.do('answer', { club, who: ada.club(club).door[0].id, yes: true, heard: ['written-answer'] });
    await one.hear();
    await ada.hear();
    for (const other of others) await other.hear();
    others.push(one);
  }
  return { clock, mailbox, ada, club, others, all: [ada, ...others] };
}

test('one alone: the club stands, its table waits for a second person, and says so', async () => {
  const clock = { now: NOON }, ada = await createPerson(clock), { club } = await ada.do('found', BOOK), seen = sees(ada, club, clock);
  assert.match(club, /^one-book-slowly-[0-9a-f]{6}$/);
  assert.deepEqual([seen.phase, seen.question, seen.seats.length, ada.club(club).role], ['waiting', BOOK.question, 1, 'founder']);
  await assert.rejects(ada.do('say', { club, text: 'Is anybody here?' }), refused(/opens when a second person sits down/));
  assert.equal(ada.vault.all('sent').length, 0, 'nothing has left this computer');
});
test('two vaults, two people, one table: from the invitation to the first exchange', async () => {
  const clock = { now: NOON }, mailbox = createMailbox(), ada = await createPerson(clock, mailbox), ben = await createPerson(clock, mailbox), { club } = await ada.do('found', BOOK);
  const { text, world } = await ada.do('invite', { club });
  assert.equal(world, 'wss://world.example');
  await ben.do('paste', { text: `Hello Ben,\n\n${text}\n\nAda` });
  assert.equal(ben.way(club).invitation.question, BOOK.question);
  assert.deepEqual(await ben.do('knock', { club, called: 'Ben Invented', words: 'She marries an idea of learning.', fine: true }), { sent: true });
  assert.equal(ben.way(club).state, 'asked');
  await ada.hear();
  const [knocks] = ada.club(club).door;
  assert.deepEqual([knocks.name, knocks.words], ['Ben Invented', 'She marries an idea of learning.']);
  await assert.rejects(ada.do('answer', { club, who: knocks.id, yes: true }), refused(/not met yet\. Missing: A short text/));
  await ada.do('answer', { club, who: knocks.id, yes: true, heard: ['written-answer'] });
  await ben.hear(); await ada.hear();
  assert.deepEqual([ben.club(club).role, ben.way(club), ada.club(club).members.length, ben.club(club).members.length], ['member', null, 2, 2]);
  assert.deepEqual(ada.club(club).wordsRead.name, 'Ben Invented', 'a second person has read the words that the founder typed');
  const { appears } = await ben.do('say', { club, text: 'An idea of learning, I think.' });
  clock.now += 60_000;
  await ada.do('say', { club, text: 'And a father.' });
  await ada.hear(); await ben.hear();
  assert.deepEqual([sees(ada, club, clock).turns.length, sees(ben, club, clock).waiting.length], [0, 1], 'nobody reads before the hour, only the writer');
  clock.now = appears;
  const read = [ada, ben].map((one) => sees(one, club, clock).turns.map((t) => `${t.name}: ${t.text}`));
  assert.deepEqual(read[0], ['Ben Invented: An idea of learning, I think.', 'Ada Invented: And a father.']);
  assert.deepEqual(read[0], read[1]);
  const letters = [...mailbox.boxes.values()].flat();
  assert.ok(letters.length >= 5 && mailbox.said.length === letters.length && mailbox.said.every(([what, why]) => /, closed$/.test(what) && /“One Book, Slowly”$/.test(why)), 'every letter goes with words for whoever sends it');
  for (const { bytes } of letters) for (const secret of ['Invented', 'learning', 'Slowly', club]) assert.ok(!bytes.includes(secret), `the world reads “${secret}”`);
});
test('the secret of a club never lies open in the vault', async () => {
  const { ada, others: [ben], club } = await town();
  for (const one of [ada, ben]) {
    const secret = secretOf(one.shelf().table(club).deeds[0], one.shelf().self(club)), all = JSON.stringify([...one.vault.all('club'), ...one.vault.all('table'), ...one.vault.all('note')]);
    assert.equal(secret.length, 32);
    for (const form of ['hex', 'base64', 'base64url']) assert.ok(!all.includes(secret.toString(form)));
  }
});

test('at the door: a reason for every no, three answers a day, and the person can read why', async () => {
  const clock = { now: NOON }, mailbox = createMailbox(), ada = await createPerson(clock, mailbox), { club } = await ada.do('found', BOOK), people = [];
  for (const name of ['One', 'Two', 'Three', 'Four']) { const one = await createPerson(clock, mailbox), { text } = await ada.do('invite', { club }); await one.do('paste', { text }); clock.now += 60_000; await one.do('knock', { club, called: `${name} Invented`, words: 'A text.', fine: true }); people.push(one); }
  await ada.hear(); await ada.hear();
  const door = ada.club(club).door;
  assert.deepEqual(door.map((d) => d.name), ['One Invented', 'Two Invented', 'Three Invented', 'Four Invented'], 'whoever came first stands in front');
  await assert.rejects(ada.do('answer', { club, who: door[0].id, yes: false, reason: ' ' }), refused(/needs a reason/));
  for (const { id } of door.slice(0, 3)) await ada.do('answer', { club, who: id, yes: false, reason: 'The text is about another book.' });
  await assert.rejects(ada.do('answer', { club, who: door[3].id, yes: true, heard: ['written-answer'] }), refused(/three|3 people today/));
  await people[0].hear();
  assert.deepEqual([people[0].way(club).state, people[0].way(club).reason, people[0].club(club)], ['no', 'The text is about another book.', null]);
  clock.now += DAY;
  await ada.do('answer', { club, who: door[3].id, yes: true, heard: ['written-answer'] });
  await people[3].hear();
  assert.equal(people[3].club(club).role, 'member');
});
test('an invitation is for one person, ends, and cannot be used by somebody who only has the address', async () => {
  const { clock, mailbox, ada, club } = await town([]), { text } = await ada.do('invite', { club }), [ben, eve] = [await createPerson(clock, mailbox), await createPerson(clock, mailbox)];
  for (const wrong of [`internet://gardens/${club}`, '', undefined, text.slice(0, 90)]) await assert.rejects(eve.do('paste', { text: wrong }), refused(/not an invitation/));
  await assert.rejects(eve.do('knock', { club, called: 'Eve Invented', words: 'x' }), refused(/need an invitation/));
  for (const one of [ben, eve]) { await one.do('paste', { text }); await one.do('knock', { club, called: 'Somebody Invented', words: 'x', fine: true }); }
  await ada.hear();
  await ada.do('answer', { club, who: ada.club(club).door[0].id, yes: true, heard: ['written-answer'] });
  assert.equal(ada.club(club).invitations.length, 0);
  clock.now += 15 * DAY;
  await assert.rejects((await createPerson(clock, mailbox)).do('paste', { text }), refused(/has ended/));
  await assert.rejects(ada.do('paste', { text: (await ada.do('invite', { club })).text }), refused(/belong to this club already/));
});
test('without a world the club is a notebook on this computer, and it says why nobody can be invited', async () => {
  const clock = { now: NOON }, ada = await createPerson(clock), { club } = await ada.do('found', BOOK);
  await assert.rejects(ada.do('invite', { club }), refused(/same world/));
  assert.deepEqual([ada.club(club).world, ada.club(club).invitations, ada.shelf().table(club).deeds], [null, [], []]);
  await ada.do('write', { club, text: ' Chapter 1. She gives away the jewels and keeps the emeralds. ' });
  clock.now += DAY;
  await ada.do('write', { club, text: 'Chapter 2.' });
  await assert.rejects(ada.do('write', { club, text: '   ' }), refused(/no words/));
  await assert.rejects(ada.do('write', { club, text: 'a'.repeat(2001) }), refused(/two of it/));
  const { pages } = ada.shelf().table(club);
  assert.deepEqual(pages.map((p) => [p.at, p.by, p.text]), [[NOON, 'Ada Invented', 'Chapter 1. She gives away the jewels and keeps the emeralds.'], [NOON + DAY, 'Ada Invented', 'Chapter 2.']]);
  await ada.do('tear', { club, page: pages[0].id });
  assert.deepEqual(ada.shelf().table(club).pages.map((p) => p.text), ['Chapter 2.']);
});
test('a world that does not answer: the turn is kept, and goes out when it does', async () => {
  const { clock, mailbox, ada, club, others: [ben] } = await town();
  mailbox.down = true;
  const { appears } = await ben.do('say', { club, text: 'Written on a train.' });
  await ada.hear();
  assert.equal(ben.shelf().table(club).unsent.length, 1);
  mailbox.down = false;
  await ben.hear(); await ada.hear();
  clock.now = appears;
  assert.deepEqual([ben.shelf().table(club).unsent.length, sees(ada, club, clock).turns.map((t) => t.text)], [0, ['Written on a train.']]);
});

/** Somebody who belongs to the club and has a program of their own. */
async function letterFrom(person, club, mailbox, says) {
  const shelf = person.shelf(), self = shelf.self(club), deed = shelf.table(club).deeds.find((d) => secretOf(d, self)), secret = secretOf(deed, self), { epoch } = JSON.parse(deed.body); // the last one they can open
  await mailbox.post({ world: 'wss://world.example', box: boxOf(secret, 'table') }, closeLetter(secret, { club, epoch }, self, says), {});
}
test('a member with a program of their own cannot speak for others, nor from the future, nor change the deed', async () => {
  const { clock, mailbox, ada, club, others: [ben, eve] } = await town(['Ben Invented', 'Eve Invented']), me = eve.club(club).me, ada0 = ada.club(club);
  const event = (by, more) => ({ id: `x-${Math.abs(more.at ?? 1)}-${more.text}`, at: clock.now, n: 50, by, do: 'say', words: 1, parts: [more.text], ...more });
  await letterFrom(eve, club, mailbox, { do: 'events', events: [event(ben.club(club).me, { text: 'forged' }), event(me, { text: 'tomorrow', at: clock.now + 25 * HOUR }), event(me, { text: 'fair' })] });
  await letterFrom(eve, club, mailbox, { do: 'events', events: [{ nonsense: true, by: me }] });
  await letterFrom(eve, club, mailbox, { do: 'events', events: 'nonsense' });
  await letterFrom(eve, club, mailbox, { do: 'end', words: 'closed by a thief' });
  await letterFrom(eve, club, mailbox, { do: 'deed', deed: { ...eve.shelf().table(club).deeds[0], by: me } });
  await letterFrom(eve, club, mailbox, null);
  await ada.hear(); await ben.hear();
  clock.now += 44 * HOUR; // by then the turn from the future would be allowed: another day, and more than 24 hours later
  assert.deepEqual(sees(ada, club, clock).turns.map((t) => t.text), ['fair']);
  assert.deepEqual([ada.club(club).ended, ada.club(club).host, ada.club(club).members.length], [undefined, ada0.host, 3]);
});
/** What a deputy or a host with a program of their own writes: the deed that holds, with other contents. */
function deedFrom(person, club, more, before = person.shelf().table(club).deeds[0]) {
  const { v, envelopes, before: _, ...was } = JSON.parse(before.body);
  return makeDeed(person.shelf().self(club), { ...was, number: was.number + 1, epoch: was.epoch + 1, ...(typeof more === 'function' ? more(was) : more) }, newSecret(), before);
}
const state = (person, club) => { const { host, deputy, name, rule, members, out } = person.club(club); return { host, deputy, name, rule, members: members.map((m) => m.name).sort(), out: Boolean(out) }; };
test('a deputy with a program of their own cannot take the club, whatever they sign: every computer keeps what the host has signed', async () => {
  const { mailbox, ada, club, others: [ben, cy] } = await town(['Ben Deputy', 'Cy Member']), me = ben.club(club).me;
  await ada.do('deputy', { club, person: me }); await ben.hear(); await cy.hear();
  const was = state(cy, club), send = (deed) => letterFrom(ben, club, mailbox, { do: 'deed', deed });
  assert.deepEqual([was.host, was.deputy], [ada.club(club).me, me]);
  for (const more of [(d) => ({ host: me, deputy: null, rule: { proof: 'founder-judgement' }, members: d.members.filter((m) => m.id !== d.host) }), { host: me, deputy: null }, { deputy: null }, { name: 'The club of Ben' }, { rule: { proof: 'founder-judgement' } }, { world: 'wss://of-ben.example' }, (d) => ({ members: d.members.map((m) => (m.id === d.host ? { ...m, name: 'Nobody' } : m)) })]) {
    await send(deedFrom(ben, club, more));
    for (const one of [ada, cy]) { await one.hear(); assert.deepEqual(state(one, club), was, JSON.stringify(more)); }
  }
  // The city of the deputy itself says why.
  const shelf = ben.shelf(), { club: mine, table } = shelf.mine(club);
  assert.throws(() => sealClub(shelf, { ...mine, host: me, deputy: null }, table), refused(/Everything else in a club only its host can change/));
  assert.throws(() => sealClub(shelf, { ...mine, members: mine.members.filter((m) => m.id !== mine.host) }, table), refused(/only its host can change/));
  await send(deedFrom(ben, club, (d) => ({ members: d.members.filter((m) => m.name !== 'Cy Member') })));
  await ada.hear(); await cy.hear();
  assert.deepEqual([state(ada, club).members, state(cy, club).out], [['Ada Invented', 'Ben Deputy'], true], 'showing somebody out is what a deputy may do');
});
test('a deputy cannot shut the host out with a secret that does not open', async () => {
  const { mailbox, ada, club, others: [ben, cy] } = await town(['Ben Deputy', 'Cy Member']), me = ben.club(club).me;
  await ada.do('deputy', { club, person: me }); await ben.hear(); await cy.hear();
  const deed = deedFrom(ben, club, {}), body = JSON.parse(deed.body), i = body.members.findIndex((m) => m.id === body.host);
  body.envelopes[i] = body.envelopes[(i + 1) % body.envelopes.length];
  const bent = JSON.stringify(body);
  await letterFrom(ben, club, mailbox, { do: 'deed', deed: { body: bent, by: me, signature: ben.shelf().self(club).sign('the deed of a club', Buffer.from(bent)) } });
  await ada.hear(); await cy.hear();
  await ada.do('deputy', { club, person: null }); await cy.hear();
  assert.deepEqual([state(cy, club).deputy, state(ada, club).deputy], [null, null], 'the host still reaches everybody');
  await cy.do('say', { club, text: 'Still here.' }); await ada.hear();
  assert.ok(JSON.stringify(ada.table(club)).includes('Still here.'));
});
for (const many of [2, 7]) test(`a deputy who has just been dismissed cannot outrun the host with ${many} deeds in a row`, async () => {
  const { mailbox, ada, club, others: [ben, cy, dora] } = await town(['Ben Deputy', 'Cy Member', 'Dora Member']), me = ben.club(club).me;
  await ada.do('deputy', { club, person: me }); for (const one of [ben, cy, dora]) await one.hear();
  const without = (name) => (d) => ({ members: d.members.filter((m) => m.name !== name) }), one = deedFrom(ben, club, without('Dora Member')), chain = [one];
  while (chain.length < many) chain.push(deedFrom(ben, club, {}, chain.at(-1)));
  await letterFrom(ben, club, mailbox, { do: 'deed', deed: one });
  for (const [i, deed] of chain.slice(1).entries()) { const secret = secretOf(chain[i], ben.shelf().self(club)); await mailbox.post({ world: WORLD, box: boxOf(secret, 'table') }, closeLetter(secret, { club, epoch: JSON.parse(chain[i].body).epoch }, ben.shelf().self(club), { do: 'deed', deed }), {}); }
  await cy.hear();
  assert.deepEqual(state(cy, club).members, ['Ada Invented', 'Ben Deputy', 'Cy Member']);
  await ada.do('deputy', { club, person: null }); // she has heard nothing of it yet
  await cy.hear(); await ada.hear();
  for (const who of [ada, cy]) assert.deepEqual([state(who, club).deputy, state(who, club).members.length], [null, 4]);
  await letterFrom(ben, club, mailbox, { do: 'deed', deed: deedFrom(ben, club, without('Cy Member'), one) });
  await ada.do('say', { club, text: 'All four of us.' }); await cy.hear(); await ada.hear();
  for (const who of [ada, cy]) assert.deepEqual([state(who, club).members.length, JSON.stringify(who.table(club)).includes('All four')], [4, true]);
});
test('nobody can bring back an older list of members, though the host has signed it', async () => {
  const { mailbox, ada, club, others: [ben, cy] } = await town(['Ben Invented', 'Cy Invented']), old = ada.shelf().table(club).deeds[0], me = ben.club(club).me;
  await ada.do('deputy', { club, person: me }); await ben.hear(); await cy.hear();
  for (const one of [old, deedFrom(ada, club, { deputy: null }, ada.shelf().table(club).deeds[1])]) await letterFrom(cy, club, mailbox, { do: 'deed', deed: one });
  await ada.hear(); await ben.hear();
  for (const who of [ada, ben]) assert.equal(who.club(club).deputy, me);
});
test('a club that has members stays in its world: whoever has left that world is told to join it again', async () => {
  const { ada, club, others: [ben] } = await town(), other = 'wss://another.example', put = (person, address, left) => person.vault.put({ kind: 'world', source: 'others', id: address, value: { address, left } });
  await ada.do('deputy', { club, person: ben.club(club).me }); await ben.hear();
  for (const person of [ada, ben]) { put(person, WORLD, true); put(person, other); await assert.rejects(person.do('invite', { club }), refused(/through the world wss:\/\/world\.example, and you have left it\. Join it again/)); assert.equal(person.club(club).world, WORLD); }
  put(ada, WORLD); await ada.do('invite', { club });
  const alone = await ada.do('found', BOOK); put(ada, WORLD, true);
  assert.equal((await ada.do('invite', { club: alone.club })).world, other, 'a club that nobody else belongs to may choose');
});
test('out: the host gives reasons in steps, the person reads them, and what comes later stays closed to them', async () => {
  const { clock, mailbox, ada, club, others: [ben, eve] } = await town(['Ben Invented', 'Eve Invented']), who = eve.club(club).me;
  await assert.rejects(ada.do('quiet', { club, person: who, days: 1, reason: '' }), refused(/needs a reason/));
  await assert.rejects(ada.do('quiet', { club, person: who, days: 'out', reason: 'at once' }), refused(/next step/));
  await assert.rejects(ben.do('quiet', { club, person: who, days: 1, reason: 'Shouting.' }), refused(/Only the host/));
  await ada.do('quiet', { club, person: who, days: 1, reason: 'You shouted.' });
  await eve.hear();
  assert.equal(sees(eve, club, clock).silence.reason, 'You shouted.');
  clock.now += 2 * DAY; await ben.do('say', { club, text: 'Still here.' }); await ada.hear(); await eve.hear();
  await ada.do('quiet', { club, person: who, days: 7, reason: 'Again.' });
  await ada.do('quiet', { club, person: who, days: 'out', reason: 'Three times.' });
  await eve.hear(); await ben.hear();
  assert.deepEqual([eve.club(club).out.reason, ben.club(club).members.length, ada.club(club).members.length], ['Three times.', 2, 2]);
  await ada.do('say', { club, text: 'Between us two.' });
  await ben.hear(); await eve.hear();
  clock.now += 20 * HOUR;
  assert.ok(sees(ben, club, clock).turns.some((t) => t.text === 'Between us two.'));
  assert.ok(!JSON.stringify(eve.table(club)).includes('Between us two.'));
  await letterFrom(eve, club, mailbox, { do: 'events', events: [{ id: 'late', at: clock.now, n: 900, by: who, do: 'say', words: 1, parts: ['revenge'] }] });
  await ada.hear();
  assert.ok(!JSON.stringify(ada.table(club)).includes('revenge'));
});
test('leaving: the words stay under no name or go everywhere, the key goes, and the club closes itself to whoever has left', async () => {
  const { clock, ada, club, others: [ben, eve] } = await town(['Ben Invented', 'Eve Invented']);
  await ben.do('say', { club, text: 'Remember me.' }); await eve.do('say', { club, text: 'Forget me.' });
  clock.now += 2 * HOUR; await ada.hear();
  await assert.rejects(ada.do('leave', { club, words: 'stay' }), refused(/You are the host/));
  await assert.rejects(ben.do('leave', { club }), refused(/what is to happen to your words/));
  const known = ben.club(club).me;
  await ben.do('leave', { club, words: 'stay' }); await eve.do('leave', { club, words: 'go' });
  await ada.hear(); await ada.hear();
  assert.deepEqual([ben.club(club), ben.table(club), ben.vault.all('table').length], [null, undefined, 0]);
  assert.notEqual(ben.shelf().self(club).id, known, 'whoever leaves comes back as a stranger');
  const seen = sees(ada, club, clock);
  assert.deepEqual([seen.turns.find((t) => t.text === 'Remember me.').name, JSON.stringify(ada.table(club)).includes('Forget me.'), ada.club(club).members.length], ['a former member', false, 1]);
});
test('handing over: the new host leads at every computer, and both copies of the table still fit together', async () => {
  const { clock, ada, club, others: [ben, eve] } = await town(['Ben Invented', 'Eve Invented']);
  await assert.rejects(ben.do('hand', { club, person: ben.club(club).me }), refused(/Only the host/));
  await ada.do('deputy', { club, person: eve.club(club).me }); await ben.hear(); await eve.hear();
  assert.equal(ben.club(club).deputy, eve.club(club).me);
  await ada.do('hand', { club, person: ben.club(club).me }); await ben.hear(); await eve.hear();
  for (const one of [ada, ben, eve]) assert.equal(one.club(club).host, ben.club(club).me);
  assert.deepEqual([ada.club(club).role, ben.club(club).role, ada.club(club).door], ['member', 'founder', []]);
  await eve.do('say', { club, text: 'To the new host.' }); await ben.hear(); await ada.hear();
  clock.now += 2 * HOUR;
  for (const one of [ada, ben]) assert.deepEqual(sees(one, club, clock).turns.map((t) => t.text), ['To the new host.']);
  await assert.rejects(ada.do('quiet', { club, person: eve.club(club).me, days: 1, reason: 'Shouting.' }), refused(/Only the host/));
  await ben.do('end', { club, words: 'We have read it.' }); await ada.hear();
  assert.equal(ada.club(club).ended.words, 'We have read it.');
  await assert.rejects(ada.do('say', { club, text: 'One more' }), refused(/has closed this club/));
});
test('the next table is laid only when the last one has ended, and reaches the others', async () => {
  const { clock, ada, club, others: [ben] } = await town();
  await assert.rejects(ada.do('nextTable', { club, question: 'And then?' }), refused(/has not ended yet/));
  clock.now += 9 * DAY;
  await assert.rejects(ben.do('nextTable', { club, question: 'And then?' }), refused(/Only the host/));
  await ada.do('nextTable', { club, question: 'And then?' }); await ben.hear();
  assert.equal(sees(ben, club, clock).question, 'And then?');
  await ben.do('sit', { club }); await ada.hear();
  assert.deepEqual([sees(ada, club, clock).phase, sees(ada, club, clock).seats.length], ['open', 2]);
});

test('a rule that may not be, a name that is none, nonsense in every field: a sentence and no club', async () => {
  const ada = await createPerson({ now: NOON });
  for (const [more, words] of [[{ rule: { proof: 'religion' } }, /cannot be used.*knows no proof/], [{ rule: { proof: 'npi-registry' } }, /shows only that such a person exists/], [{ rule: null }, /cannot be used/], [{ name: '\u0000 ' }, /needs a name/], [{ question: '' }, /needs a question/], [{ about: 7 }, /what the club is about/], [{ zone: 'Mars/Olympus' }, /time zone/], [{ called: '' }, /shall call you/], [{ times: 'constructor' }, /when turns appear/]]) await assert.rejects(ada.do('found', { ...BOOK, ...more }), refused(words));
  assert.equal(ada.vault.all('club').length, 0);
  const { club } = await ada.do('found', { ...BOOK, name: '東京の読書会', called: 'x'.repeat(4000) });
  assert.match(club, /^club-[0-9a-f]{8}x$/);
  assert.equal(ada.club(club).members[0].name.length, 40);
});
test('somebody who reads the founder’s words and finds them wrong keeps the door shut', async () => {
  const clock = { now: NOON }, mailbox = createMailbox(), [ada, ben] = [await createPerson(clock, mailbox), await createPerson(clock, mailbox)], { club } = await ada.do('found', { ...BOOK, rule: { proof: 'written-answer', with: { yes: 1, about: 'which church you go to' } } });
  await ben.do('paste', { text: (await ada.do('invite', { club })).text });
  await assert.rejects(ben.do('knock', { club, called: 'Ben Invented', words: 'x' }), refused(/own words in the rule/));
  await ben.do('knock', { club, called: 'Ben Invented', words: 'x', fine: false });
  await ada.hear();
  await assert.rejects(ada.do('answer', { club, who: ada.club(club).door[0].id, yes: true, heard: ['written-answer'] }), refused(/may not ask for/));
});
test('the vault was just emptied, or the clubs are switched off: a sentence, and nothing comes back', async () => {
  const { ada, club } = await town();
  await ada.vault.erase();
  await assert.rejects(ada.do('say', { club, text: 'Hello?' }), refused(/no longer in your vault/));
  await ada.hear();
  assert.equal(ada.vault.all('club').length, 0);
  await ada.vault.pause('clubs', true);
  await assert.rejects(ada.do('found', BOOK), refused(/switched off your clubs/));
});
test('a newcomer finds the notebook of the founder on the table, and from then on nobody writes into it', async () => {
  const clock = { now: NOON }, mailbox = createMailbox(), ada = await createPerson(clock, mailbox), ben = await createPerson(clock, mailbox), { club } = await ada.do('found', BOOK);
  await ada.do('write', { club, text: 'Chapter 1. The jewels.' });
  await ben.do('paste', { text: (await ada.do('invite', { club })).text });
  await ben.do('knock', { club, called: 'Ben Invented', words: 'A text.', fine: true });
  await ada.hear(); await ada.do('answer', { club, who: ada.club(club).door[0].id, yes: true, heard: ['written-answer'] }); await ben.hear();
  assert.deepEqual(ben.shelf().table(club).pages.map((p) => [p.by, p.text]), [['Ada Invented', 'Chapter 1. The jewels.']]);
  for (const person of [ada, ben]) await assert.rejects(person.do('write', { club, text: 'One more.' }), refused(/Now there is the table/));
});
test('a long talk fits into the one letter that a newcomer gets: the oldest words stay behind, the newest come along', () => {
  const { fitting } = createPost({ mail: async () => null, soon() {} }), turn = (i) => ({ id: `e${i}`, do: 'say', by: 'a', at: i, parts: [`${i} ${'ü'.repeat(600)}`] });
  const state = { id: 't', events: [{ id: 'e', do: 'open' }, ...Array.from({ length: 90 }, (_, i) => turn(i))] }, pages = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, at: i, by: 'a', text: 'x'.repeat(2000) })), fits = fitting({ deed: { body: 'd'.repeat(9000) }, state, pages });
  assert.ok(Buffer.byteLength(JSON.stringify(fits)) < 63_000);
  const words = fits.state.events.filter((e) => e.do === 'say').map((e) => Boolean(e.parts));
  assert.deepEqual([words[0], words.at(-1), words.length], [false, true, 90]);
  assert.deepEqual(words, [...words].sort(), 'nothing is missing in the middle');
  const small = fitting({ deed: {}, state: { ...state, events: state.events.slice(0, 3) }, pages });
  assert.ok(small.state.events.every((e) => e.do === 'open' || e.parts));
  assert.ok(small.pages.length > 10 && small.pages.at(-1).id === '29');
});
test('a world that has gone does not hold up the letters to another one, and after two weeks its letters go', async () => {
  const sent = [], shelf = { now: NOON }, waiting = [], post = createPost({ mail: async () => ({ post: async ({ world }) => { if (world === 'gone') throw new Error('you have left it'); return sent.push(world); } }), soon() {} });
  await post.send(shelf, waiting, 'gone', 'a', Buffer.from('one'), 'w', 'y');
  await post.send(shelf, waiting, 'here', 'a', Buffer.from('two'), 'w', 'y');
  assert.deepEqual([sent, waiting.map((l) => l.world)], [['here'], ['gone']]);
  await post.send({ ...shelf, now: NOON + 15 * DAY }, waiting, 'here', 'a', Buffer.from('three'), 'w', 'y');
  assert.deepEqual([sent, waiting.length], [['here', 'here'], 0]);
  await assert.rejects(post.send(shelf, waiting, 'here', 'a', Buffer.alloc(70_000), 'w', 'y'), refused(/too much for one letter/));
});
test('at the end of a table: the talk goes after thirty days, unless all who wrote want to keep it', async () => {
  for (const [bens, stays] of [[true, true], [false, false]]) {
    const { clock, ada, club, others: [ben] } = await town();
    await ada.do('say', { club, text: 'One.' }); await ben.do('say', { club, text: 'Two.' });
    clock.now += 9 * DAY; await ada.hear(); await ben.hear();
    assert.equal(sees(ada, club, clock).phase, 'ended');
    await ada.do('keep', { club, yes: true }); await ben.do('keep', { club, yes: bens });
    await ada.hear(); await ben.hear();
    clock.now += 40 * DAY; await ada.do('tidy');
    assert.equal(JSON.stringify(ada.table(club)).includes('Two.'), stays);
  }
});
test('somebody who knocks twice stands at the door once, and nobody has knocked tomorrow', async () => {
  const clock = { now: NOON }, mailbox = createMailbox(), ada = await createPerson(clock, mailbox), eve = await createPerson(clock, mailbox), { club } = await ada.do('found', BOOK), invitation = readInvitation((await ada.do('invite', { club })).text);
  const knock = (name) => mailbox.post({ world: WORLD, box: boxOf(Buffer.from(invitation.secret, 'base64url'), 'door') }, closeKnock(eve.shelf().self(club), invitation, { name, words: 'A text.', at: NOON + 9 * DAY, claims: 'nonsense' }), {});
  await knock('Eve Invented'); await knock('Eve Again');
  await ada.hear();
  assert.deepEqual(ada.club(club).door.map((d) => [d.name, d.at, d.claims]), [['Eve Invented', NOON, []]]);
});
test('no invitation goes out through a world that was left, or from a club whose members are invented', async () => {
  const clock = { now: NOON }, mailbox = createMailbox(), ada = await createPerson(clock, mailbox), { club } = await ada.do('found', BOOK);
  for (const e of demo(NOON)) ada.vault.put(e);
  await assert.rejects(ada.do('invite', { club: 'one-book-slowly-d3m001' }), refused(/invented members/));
  ada.vault.put({ kind: 'world', source: 'others', id: WORLD, value: { address: WORLD, left: true } });
  await assert.rejects(ada.do('invite', { club }), refused(/joined the same world/));
});
test('a host has only so many invitations out at once, and room again when their time is over', async () => {
  const clock = { now: NOON }, ada = await createPerson(clock, createMailbox()), { club } = await ada.do('found', BOOK), invite = () => ada.do('invite', { club });
  let out = 0;
  await assert.rejects(async () => { for (; out < 100; out++) await invite(); }, refused(/invitations are out already/));
  assert.ok(out > 2 && out < 50, String(out));
  clock.now += 15 * DAY;
  await invite();
  assert.equal(ada.club(club).invitations.length, 1);
});
test('the deputy invites, hears the knock and lets somebody in, and everybody sees the same club', async () => {
  const { clock, mailbox, ada, club, others: [ben] } = await town(), eve = await createPerson(clock, mailbox);
  await ada.do('deputy', { club, person: ben.club(club).me }); await ben.hear();
  await eve.do('paste', { text: (await ben.do('invite', { club })).text });
  await eve.do('knock', { club, called: 'Eve Invented', words: 'A text.', fine: true });
  await ada.hear(); await ben.hear();
  assert.deepEqual([ada.club(club).door.length, ben.club(club).door.map((d) => d.name)], [0, ['Eve Invented']], 'the letter is closed for whoever has invited');
  await ben.do('answer', { club, who: ben.club(club).door[0].id, yes: true, heard: ['written-answer'] });
  await eve.hear(); await ada.hear();
  assert.deepEqual([ada, ben, eve].map((p) => p.club(club).members.length), [3, 3, 3]);
  await eve.do('say', { club, text: 'Good evening.' }); await ada.hear();
  clock.now += 20 * HOUR;
  assert.ok(sees(ada, club, clock).turns.some((t) => t.text === 'Good evening.'));
});

// ---- what somebody claims, and what the computer at the door has seen of it ----
const GITHUB = { proof: 'code-github', with: { accountOlderThanDays: 365 } }, URL_OF = (name) => `https://api.github.com/users/${name}`;
const profile = (code, more = {}) => ({ id: 7, bio: `gardener ${code}`, created_at: '2020-01-01T00:00:00Z', ...more });
/** Ada's club with a rule, and somebody who can come with an invitation. `web` is the internet of everybody. */
async function vetted(rule = GITHUB, { web = createWeb(), patience } = {}) {
  const clock = { now: NOON }, mailbox = createMailbox(), person = () => createPerson(clock, mailbox, { web, patience }), ada = await person(), { club } = await ada.do('found', { ...BOOK, rule });
  const comes = async (one, name, host = ada, at = club, more = {}) => { await one.do('paste', { text: (await host.do('invite', { club: at })).text }); await one.do('knock', { club: at, called: name, words: 'A text.', fine: true, ...more }); await host.hear(); return host.club(at).door.find((d) => d.name === name); };
  return { clock, mailbox, web, ada, club, person, comes, yes: (who, more = {}, host = ada) => host.do('answer', { club, who, yes: true, ...more }), look: (who, host = ada) => host.do('look', { club, who }) };
}
/** Puts the code of this person into the profile and checks it at the Registry, as anybody would. */
async function proves(one, web, name, more = {}) { const { code } = await one.do('code', { method: 'code-github', about: name }); web.pages[URL_OF(name)] = profile(code, more); await one.do('check', { method: 'code-github' }); return code; }

test('a knock carries claims and no verdicts: what the program of the visitor calls proved counts for nothing', async () => {
  const { mailbox, web, ada, club, person, comes, yes, look: lookAt } = await vetted(), eve = await person();
  web.pages[URL_OF('octocat')] = profile('not her code');
  eve.vault.put({ kind: 'proof', source: 'clubs', id: 'code-github octocat', at: NOON, value: { what: 'The profile octocat on GitHub is yours', with: 'code-github', how: 'x', at: NOON, until: NOON + 300 * DAY, receipt: 'x', about: 'octocat', facts: { accountOlderThanDays: 5000 } } });
  const at = await comes(eve, 'Eve Invented');
  assert.deepEqual(Object.keys(at.claims[0]).sort(), ['about', 'key', 'proof', 'seen', 'signature']);
  assert.deepEqual([at.claims[0].about, at.claims[0].seen, web.asked], ['octocat', null, []], 'nothing is asked before the host wants it');
  await assert.rejects(yes(at.id), refused(/^The rule is not met yet\. Missing: A profile on GitHub\. Claimed, but not seen by this computer today: the profile octocat on GitHub\. Let it look first\.$/));
  await lookAt(at.id);
  assert.deepEqual(web.asked, [URL_OF('octocat')]);
  const { seen } = ada.club(club).door[0].claims[0];
  assert.deepEqual([seen.ok, seen.at, seen.why], [false, NOON, 'The code does not stand in the field Bio of this profile.']);
  await assert.rejects(yes(at.id), refused(/^The rule is not met yet\. Missing: A profile on GitHub\.$/));
  // Another program may write whatever it likes into its knock.
  const mal = await person(), invitation = readInvitation((await ada.do('invite', { club })).text), lie = { proof: 'code-github', ok: true, at: NOON, until: NOON + DAY, about: 'octocat', facts: { accountOlderThanDays: 5000 } };
  const claims = [lie, { ...at.claims[0], ok: true, facts: lie.facts, seen: { ok: true, at: NOON, how: 'x', facts: lie.facts, mark: 'x' } }];
  await mailbox.post({ world: WORLD, box: boxOf(Buffer.from(invitation.secret, 'base64url'), 'door') }, closeKnock(mal.shelf().self(club), invitation, { name: 'Mal Invented', words: '', at: NOON, answers: [lie], ok: true, claims }), {});
  await ada.hear();
  const wrote = ada.club(club).door.find((d) => d.name === 'Mal Invented');
  assert.deepEqual([wrote.claims.length, wrote.claims[0].seen, wrote.claims[0].facts, wrote.claims[0].ok, wrote.answers], [1, null, undefined, undefined, undefined]);
  await assert.rejects(yes(wrote.id), refused(/not met yet/));
  await lookAt(wrote.id);
  assert.match(ada.club(club).door.find((d) => d.name === 'Mal Invented').claims[0].seen.why, /not signed it for this door/);
  assert.equal(web.asked.length, 1, 'nobody was asked about a claim that is somebody else’s');
});
test('the computer at the door looks for itself, says to whom it goes, and then the yes is possible', async () => {
  const { clock, web, ada, club, person, comes, yes, look: lookAt } = await vetted(), ben = await person(), code = await proves(ben, web, 'octocat');
  assert.match(code, /^[A-Z2-7]{16}$/);
  assert.equal((await ben.do('code', { method: 'code-github', about: 'octocat' })).code, code, 'the code of a place is always the same');
  const { id } = await comes(ben, 'Ben Invented'), before = web.asked.length;
  assert.deepEqual(ada.vault.all('sent').filter((e) => e.source === 'walking'), []);
  assert.deepEqual(await lookAt(id), { silent: [] });
  assert.equal(web.asked.length, before + 1);
  assert.deepEqual(ada.vault.all('sent').filter((e) => e.source === 'walking').map((e) => [e.value.to, e.value.what, /door of “One Book, Slowly”/.test(e.value.why)]), [['api.github.com', 'The name of the profile, octocat', true]]);
  const [{ claims: [claim] }] = ada.club(club).door;
  assert.equal(codeOf(claim.key), code);
  assert.deepEqual([claim.seen.ok, claim.seen.at, claim.seen.facts], [true, NOON, { accountOlderThanDays: 2548 }]);
  // A look counts for a day.
  clock.now += DAY + 1;
  await assert.rejects(yes(id), refused(/not seen by this computer today.*Let it look first/));
  web.pages[URL_OF('octocat')] = profile('the code is gone');
  await lookAt(id);
  await assert.rejects(yes(id), refused(/not met yet/));
  web.pages[URL_OF('octocat')] = profile(code);
  await lookAt(id);
  assert.deepEqual(await yes(id), { name: 'Ben Invented', yes: true });
  await ben.hear();
  assert.equal(ben.club(club).members.length, 2);
  assert.doesNotMatch(JSON.stringify([ada.shelf().table(club).deeds, ben.vault.all('club'), ada.shelf().used(club)]), /octocat/, 'no deed and no list says by what somebody came in');
});
test('a profile that was seen and is less than the rule asks for: the refusal says so, and an answer that nobody can read is no verdict', async () => {
  const { web, ada, club, person, comes, yes, look: lookAt } = await vetted({ all: [{ any: [GITHUB, { proof: 'code-orcid' }] }, { proof: 'member-vouching', with: { vouchers: 1 } }] }), ben = await person(), code = await proves(ben, web, 'octocat'), orcid = 'https://pub.orcid.org/v3.0/0000-0002-1825-0097/person';
  const record = { biography: { content: (await ben.do('code', { method: 'code-orcid', about: '0000-0002-1825-0097' })).code } }; web.pages[orcid] = record; await ben.do('check', { method: 'code-orcid' });
  const { id } = await comes(ben, 'Ben Invented');
  web.pages[URL_OF('octocat')] = profile(code, { created_at: '2026-12-01T00:00:00Z' }); web.pages[orcid] = { 'researcher-urls': { 'researcher-url': 'not a list' } }; await lookAt(id);
  assert.deepEqual(ada.club(club).door[0].claims.map((c) => [c.seen.ok, c.seen.why]), [[true, undefined], [null, 'What came back from there cannot be read. Nothing was checked; try again later.']]);
  await assert.rejects(yes(id), refused(/^The rule is not met yet\. Missing: A profile on GitHub; An ORCID record; Somebody who vouches for you\. The profile octocat on GitHub was seen, but it is less than the rule asks for\. Claimed, but not seen by this computer today: the ORCID record 0000-0002-1825-0097\. Let it look first\.$/));
  web.pages[orcid] = record; await lookAt(id);
  await assert.rejects(yes(id), refused(/^The rule is not met yet\. Missing: Somebody who vouches for you\.$/), 'the record is enough, so nothing has to be said of the profile');
});
test('a source that is silent has said nothing: no yes, no no, and what was seen today stays', async (t) => {
  const alive = setInterval(() => {}, 1000); t.after(() => clearInterval(alive)); // the city itself keeps the program running, a test does not
  const { clock, web, ada, club, person, comes, yes, look: lookAt } = await vetted(GITHUB, { patience: 30 }), ben = await person(), code = await proves(ben, web, 'octocat'), { id } = await comes(ben, 'Ben Invented'), seen = () => ada.club(club).door[0].claims[0].seen;
  for (const [answer, words] of [[Object.assign(new Error('limit'), { status: 403 }), /no more questions/], [new Error('nobody home'), /does not answer/], [new Promise(() => {}), /takes too long/]]) {
    web.pages[URL_OF('octocat')] = answer;
    const { silent } = await lookAt(id);
    assert.equal(silent.length, 1); assert.match(silent[0], words); assert.equal(seen().ok, null);
    await assert.rejects(yes(id), refused(/Let it look first/));
  }
  web.pages[URL_OF('octocat')] = profile(code); await lookAt(id);
  clock.now += HOUR; web.pages[URL_OF('octocat')] = new Error('nobody home');
  assert.equal((await lookAt(id)).silent.length, 1);
  assert.deepEqual([seen().ok, seen().at], [true, NOON]);
  assert.equal((await yes(id)).yes, true);
});
test('a claim is signed for one club and one person: no host and no reader of the code can use it elsewhere', async () => {
  const { clock, mailbox, web, ada, club, person, comes, look: lookAt } = await vetted(), ben = await person(), mal = await person(), other = await mal.do('found', { ...BOOK, name: 'A Trap', rule: GITHUB });
  await proves(ben, web, 'octocat');
  const theirs = (await comes(ben, 'Ben Invented', mal, other.club)).claims[0];
  const says = readInvitation((await ada.do('invite', { club })).text), knock = (claims, name) => mailbox.post({ world: WORLD, box: boxOf(Buffer.from(says.secret, 'base64url'), 'door') }, closeKnock(mal.shelf().self(club), says, { name, words: '', at: clock.now, claims }), {});
  const own = mal.identity.at('proof:code-github octocat'), self = mal.shelf().self(club).id, signed = (key, who, at) => key.sign('a claim at the door of a club', Buffer.from(JSON.stringify([at, who, 'code-github', 'octocat'])));
  const before = web.asked.length;
  for (const claim of [theirs, { ...theirs, signature: signed(own, self, club) }, { ...theirs, key: own.id, signature: signed(own, self, other.club) }, { ...theirs, key: own.id, signature: signed(own, theirs.key, club) }]) {
    await knock([claim], 'Mal Invented'); await ada.hear();
    const { id } = ada.club(club).door[0]; await lookAt(id);
    assert.match(ada.club(club).door[0].claims[0].seen.why, /not signed it for this door/);
    await ada.shelf().keepClub({ ...ada.club(club), door: [] });
  }
  assert.equal(web.asked.length, before);
  // Signed with a key of their own it is asked, and the code of that key does not stand there.
  await knock([{ ...theirs, key: own.id, signature: signed(own, self, club) }], 'Mal Invented'); await ada.hear(); await lookAt(ada.club(club).door[0].id);
  assert.match(ada.club(club).door[0].claims[0].seen.why, /code does not stand/);
  // Two clubs see two people.
  const website = await ben.do('code', { method: 'code-own-website', about: 'octocat.example' });
  assert.notEqual(website.code, codeOf(theirs.key));
});
test('one profile, one member: the next one with it is refused, also under another name, and who was put out is known again', async () => {
  const { clock, web, ada, club, person, comes, yes, look: lookAt } = await vetted(), ben = await person(), eve = await person();
  await proves(ben, web, 'octocat'); const first = await comes(ben, 'Ben Invented'); await lookAt(first.id); await yes(first.id); await ben.hear(); await ada.hear();
  await proves(eve, web, 'octocat-two'); const second = await comes(eve, 'Eve Invented'); await lookAt(second.id); // the same number 7: the profile was given another name
  await assert.rejects(yes(second.id), refused(/The profile octocat-two on GitHub already belongs to Ben Invented here\.$/));
  const claim = () => ada.club(club).door[0].claims[0], holder = () => holderOf(claim(), ada.shelf().used(club), ada.club(club).members);
  assert.deepEqual([holder().name, holder().here], ['Ben Invented', true]);
  for (const days of [1, 7, 'out']) { await ada.do('quiet', { club, person: first.id, days, reason: 'An example.' }); clock.now += 8 * DAY; }
  assert.deepEqual([holder().name, holder().here], ['Ben Invented', false], 'the host is told whom this let in before');
  await lookAt(second.id); await yes(second.id);
  assert.deepEqual([holderOf({ seen: { mark: ada.shelf().used(club)[0].marks[0] } }, ada.shelf().used(club), ada.club(club).members).name, ada.shelf().used(club).length], ['Eve Invented', 2]);
  await ada.do('hand', { club, person: second.id });
  assert.deepEqual([ada.shelf().used(club), ada.vault.all('note').filter((e) => /^clubs-(used|door)/.test(e.id))], [[], []], 'whoever is no longer the host keeps nothing of it');
});
test('whoever comes in stands for everything that was seen of them, and is known by it as long as they belong, also in a full club', async () => {
  const { web, ada, club, person, comes, yes, look: lookAt } = await vetted({ any: [GITHUB, { proof: 'code-own-website' }] }), ben = await person(), eve = await person(), file = 'https://home.example/.well-known/city-door.txt';
  const site = async (one) => { web.pages[file] = { body: (await one.do('code', { method: 'code-own-website', about: 'home.example' })).code }; await one.do('check', { method: 'code-own-website' }); };
  await proves(ben, web, 'octocat'); await site(ben); const first = await comes(ben, 'Ben Invented'); await lookAt(first.id); await yes(first.id);
  assert.deepEqual(ada.shelf().used(club).map((u) => [u.who, u.name, u.marks.length]), [[first.id, 'Ben Invented', 2]]);
  await site(eve); const second = await comes(eve, 'Eve Invented'); await lookAt(second.id);
  await assert.rejects(yes(second.id), refused(/The website home\.example already belongs to Ben Invented here\.$/));
  // As many have left as a club can have members, each with as many claims as a knock can carry and the longest name. Then somebody comes in.
  const shelf = ada.shelf(), came = (letter) => Array.from({ length: 150 }, (_, n) => ({ who: `${letter}${n}`.padEnd(43, 'x'), name: '"'.repeat(40), at: NOON, marks: Array.from({ length: 8 }, (_, i) => `${letter}${n} ${i} `.padEnd(22, 'x')) })), gone = came('gone');
  shelf.keepUsed(club, [...shelf.used(club), ...gone], ada.club(club).members);
  const dee = await person(); await proves(dee, web, 'octocat-three', { id: 9 }); const third = await comes(dee, 'Dee Invented'); await lookAt(third.id); await yes(third.id);
  assert.deepEqual([shelf.used(club)[0].name, shelf.used(club).at(-1).name, shelf.used(club).length], ['Ben Invented', 'Dee Invented', 102]);
  // A full club.
  const here = came('here'), members = here.map((u) => ({ id: u.who }));
  shelf.keepUsed(club, [...here.slice(0, 75), ...gone, ...here.slice(75)], members);
  const known = (mark) => holderOf({ seen: { mark } }, shelf.used(club), members)?.here;
  assert.deepEqual(here.flatMap((u) => u.marks).filter((mark) => known(mark) !== true), [], 'nobody who belongs to the club is forgotten');
  assert.deepEqual([known(gone[0].marks[0]), known(gone[149].marks[7])], [undefined, false], 'of those who have left the oldest are');
});
test('any of three: what is not there does not help, and one that is seen is enough', async () => {
  const rule = { any: [GITHUB, { proof: 'code-own-website' }, { proof: 'dkim-mail', with: { domains: ['uni.example'] } }] }, { web, ada, club, person, comes, yes, look: lookAt } = await vetted(rule), ben = await person();
  await proves(ben, web, 'octocat');
  const { code } = await ben.do('code', { method: 'code-own-website', about: 'ben.example' }), file = 'https://ben.example/.well-known/city-door.txt';
  web.pages[file] = { body: code }; await ben.do('check', { method: 'code-own-website' });
  const { id, claims } = await comes(ben, 'Ben Invented');
  assert.deepEqual(claims.map((c) => c.proof), ['code-github', 'code-own-website']);
  delete web.pages[URL_OF('octocat')]; delete web.pages[file]; await lookAt(id);
  await assert.rejects(yes(id), refused(/not met yet/));
  web.pages[file] = { body: code }; await lookAt(id);
  assert.deepEqual(ada.club(club).door[0].claims.map((c) => c.seen.ok), [false, true]);
  await yes(id);
});
test('a register is asked by the host, for a number that a member then ties to the person', async () => {
  const rule = { all: [{ proof: 'npi-registry' }, { proof: 'member-vouching', with: { vouchers: 1 } }] }, { web, ada, club, person, comes, yes, look: lookAt } = await vetted(rule), ben = await person(), url = 'https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1234567893';
  web.pages[url] = { results: [{ enumeration_type: 'NPI-1', basic: { status: 'A' }, taxonomies: [{ code: '207R00000X' }] }] };
  await ben.do('check', { method: 'npi-registry', about: '1234567893' });
  const { id, claims } = await comes(ben, 'Ben Invented', ada, club, { knows: 'Ada' });
  assert.deepEqual(claims, [{ proof: 'npi-registry', about: '1234567893', seen: null }]);
  await assert.rejects(yes(id, { heard: ['member-vouching'] }), refused(/not met yet/));
  await lookAt(id);
  await assert.rejects(yes(id), refused(/not met yet/), 'nobody has said that the number is theirs');
  assert.equal((await yes(id, { heard: ['member-vouching'] })).yes, true);
});
test('a mail: only its signed lines go along, and the host’s computer checks them itself', async () => {
  const rule = { proof: 'dkim-mail', with: { domains: ['uni.example'] } }, web = createWeb({}, resolver()), { clock, ada, club, person, comes, yes, look: lookAt } = await vetted(rule, { web }), ben = await person();
  clock.now = Date.parse('2026-12-23T17:30:00Z');
  const { code } = await ben.do('code', { method: 'dkim-mail' }), raw = `Received: from the-computer-of-ben.example (10.1.2.3)\r\n${sign(fields({ subject: code }), { body: 'What nobody else has to read.\r\n' })}`;
  await ben.do('check', { method: 'dkim-mail', mail: raw });
  const proof = ben.vault.all('proof')[0].value;
  assert.doesNotMatch(JSON.stringify(proof), /nobody else has to read|Received|10\.1\.2\.3/);
  assert.equal(proof.until, Date.parse('2026-12-23T17:20:00Z') + 180 * DAY, 'counted from the day of the mail');
  clock.now += 100 * DAY;
  const { id, claims: [claim] } = await comes(ben, 'Ben Invented');
  assert.deepEqual([claim.about, claim.head], ['ada@uni.example', proof.head]);
  await assert.rejects(yes(id), refused(/the mail address ada@uni\.example\. Let it look first/));
  const before = web.asked.length; await lookAt(id);
  assert.deepEqual(web.asked.slice(before), ['k1._domainkey.uni.example']);
  assert.deepEqual([ada.club(club).door[0].claims[0].seen.ok, ada.club(club).door[0].claims[0].seen.facts], [true, { domains: ['uni.example', 'example'] }]);
  clock.now += 81 * DAY; await lookAt(id);
  assert.match(ada.club(club).door[0].claims[0].seen.why, /younger than 180 days/);
  clock.now -= 81 * DAY; await lookAt(id); await yes(id);
});
test('a mail stands for the address from which it was sent, and for no other', async () => {
  const web = createWeb({}, resolver()), { clock, ada, club, person, comes, yes, look: lookAt } = await vetted({ proof: 'dkim-mail', with: { domains: ['uni.example'] } }, { web }), eve = await person();
  clock.now = Date.parse('2026-12-23T17:30:00Z');
  const { code } = await eve.do('code', { method: 'dkim-mail' }); await eve.do('check', { method: 'dkim-mail', mail: sign(fields({ subject: code })) });
  const [{ id: entry, value }] = eve.vault.all('proof'); eve.vault.put({ kind: 'proof', source: 'clubs', id: entry, at: clock.now, value: { ...value, about: 'dean@uni.example' } });
  const { id } = await comes(eve, 'Eve Invented'), before = web.asked.length; await lookAt(id);
  assert.deepEqual([ada.club(club).door[0].claims[0].seen.ok, ada.club(club).door[0].claims[0].seen.why, web.asked.length - before], [false, 'The mail was sent from another address.', 0]);
  await assert.rejects(yes(id), refused(/The rule is not met yet/));
});
test('what a stranger claims is cleaned: only what the rule asks for, in the form the city gives it', () => {
  const key = 'k'.repeat(43), signature = 's'.repeat(86), claim = (proof, about, more = {}) => ({ proof, about, key, signature, ...more }), kept = (given, rule = GITHUB) => cleanClaims(given, rule).map((c) => c.about);
  assert.deepEqual(cleanClaims([{ ...claim('code-github', 'octocat'), ok: true, facts: { a: 1 }, seen: { ok: true }, head: 'x' }], GITHUB), [{ ...claim('code-github', 'octocat'), seen: null }]);
  for (const about of ['Octocat', ' octocat', 'octocat/', '@octocat', 'octo cat', 'octo\u202ecat', 'octocat?x=1', '../user', 'x'.repeat(400), '', null, 7, {}, ['octocat']]) assert.deepEqual(kept([claim('code-github', about)]), [], JSON.stringify(about));
  for (const about of ['https://robin.example', 'robin.example/x', 'ROBIN.example', 'user@robin.example', 'robin.example:8080', '127.0.0.1', 'localhost', '[::1]', 'röbin.example', 'robin.example.']) assert.deepEqual(kept([claim('code-own-website', about)], { proof: 'code-own-website' }), [], about);
  for (const more of [{ key: undefined }, { key: 'short' }, { key: ['k'.repeat(43)] }, { signature: null }, { signature: 'x' }]) assert.deepEqual(kept([claim('code-github', 'octocat', more)]), []);
  assert.deepEqual(kept([claim('code-orcid', '0000-0002-1825-0097'), claim('__proto__', 'x'), claim('written-answer', 'x'), claim('constructor', 'x'), null, 7]), [], 'nobody has asked for it');
  assert.deepEqual(kept([claim('code-github', 'one'), claim('code-github', 'one'), claim('code-github', 'two')]), ['one'], 'one condition, one claim');
  assert.deepEqual(kept([claim('code-github', 'one'), claim('code-github', 'one'), claim('code-github', 'two')], { any: [GITHUB, GITHUB] }), ['one', 'two']);
  const mail = { proof: 'dkim-mail', with: { domains: ['uni.example'] } }, head = 'Subject: x';
  assert.deepEqual(kept([claim('dkim-mail', 'ada@math.uni.example', { head })], mail), ['ada@math.uni.example']);
  for (const [about, more] of [['ada@uni.example.evil.example', { head }], ['ada@evil.example', { head }], ['Ada@uni.example', { head }], ['ada@uni.example', {}], ['ada@uni.example', { head: 'x'.repeat(6000) }], ['ada@uni.example', { head: ['x'] }], ['a"b@uni.example', { head }], ['ädä@uni.example', { head }]]) assert.deepEqual(kept([claim('dkim-mail', about, more)], mail), [], about);
  for (const given of [undefined, null, 'nonsense', {}, 7]) assert.deepEqual(cleanClaims(given, GITHUB), []);
  assert.equal(kept(Array.from({ length: 60 }, (_, i) => claim('code-github', `name-${i}`)), { any: Array.from({ length: 30 }, () => GITHUB) }).length, 8);
});
test('a crowd with long texts at the door cannot stop the club: who finds no room waits outside', async () => {
  const { clock, mailbox, ada, club, others: [ben] } = await town(), crowd = await createPerson(clock, mailbox), texts = [];
  for (let i = 0; i < 8; i++) texts.push(readInvitation((await ada.do('invite', { club })).text));
  for (const [i, invitation] of texts.entries()) for (let n = 0; n < 5; n++) await mailbox.post({ world: WORLD, box: boxOf(Buffer.from(invitation.secret, 'base64url'), 'door') }, closeKnock(crowd.shelf().self(`crowd-${i}-${n}-aaaa`), invitation, { name: `Nobody ${i} ${n}`, words: '\u0001'.repeat(1500), at: clock.now }), {});
  await ben.do('say', { club, text: 'I am still heard.' });
  await ada.hear();
  assert.ok(JSON.stringify(ada.table(club)).includes('I am still heard.'));
  const { door } = ada.club(club);
  assert.ok(door.length > 5 && door.length < 24, String(door.length));
  assert.ok(texts.every((t) => door.filter((d) => d.secret === t.secret).length <= 3), 'an invitation is for one person');
  await ada.do('answer', { club, who: door[0].id, yes: false, reason: 'An example.' }); await ada.hear();
  assert.equal(ada.club(club).door.length, door.length, 'now the next one has room');
});
test('the deputy who has invited looks for themselves; a member cannot', async () => {
  const web = createWeb(), { ada, club, person, comes, yes, look: lookAt } = await vetted(GITHUB, { web }), ben = await person(), cy = await person();
  await proves(ben, web, 'octocat'); const first = await comes(ben, 'Ben Invented'); await lookAt(first.id); await yes(first.id); await ben.hear(); await ada.hear();
  await assert.rejects(lookAt(first.id, ben), refused(/Only the host and the deputy/));
  await ada.do('deputy', { club, person: first.id }); await ben.hear();
  await proves(cy, web, 'cy-invented', { id: 8 }); const { id } = await comes(cy, 'Cy Invented', ben);
  await assert.rejects(yes(id, {}, ben), refused(/Let it look first/));
  await lookAt(id, ben); assert.equal((await yes(id, {}, ben)).yes, true);
  await ada.hear(); assert.equal(ada.club(club).members.length, 3);
  await assert.rejects(ada.do('look', { club, who: 'nobody' }), refused(/Nobody by this name/));
});

test('a rule that nobody could read at a gate is refused before the club stands', async () => {
  const ada = await createPerson({ now: NOON });
  await assert.rejects(ada.do('found', { ...BOOK, rule: { any: Array.from({ length: 60 }, () => BOOK.rule) } }), refused(/too long to be read/));
  assert.equal(ada.vault.all('club').length, 0);
});
// ---- what a member with a program of their own could do to the others at the table ----
const eventsFrom = (person, club, mailbox, ...events) => letterFrom(person, club, mailbox, { do: 'events', events });
test('nobody can take away or replace what somebody else has said, not even the question', async () => {
  const { clock, mailbox, ada, club, others: [ben, cy] } = await town(['Ben Invented', 'Cy Invented']);
  await cy.do('say', { club, text: 'What I have said stays.' }); await ada.hear(); await ben.hear();
  const { events } = ada.table(club), turn = events.find((e) => e.do === 'say'), me = ben.club(club).me, was = JSON.stringify(ada.table(club).events);
  for (const wrong of [{ ...turn, by: me, parts: null }, { ...turn, by: me, parts: ['Something else.'], words: 2 }, { id: events[0].id, at: events[0].at, n: 0, by: me, do: 'say', words: 1, parts: null }, { ...turn, parts: null }, { ...events[0], by: me }]) {
    await eventsFrom(ben, club, mailbox, wrong); await ada.hear(); await cy.hear();
    for (const one of [ada, cy]) assert.equal(JSON.stringify(one.table(club).events), was, JSON.stringify(wrong));
  }
  clock.now += HOUR;
  for (const one of [ada, cy]) assert.deepEqual([sees(one, club, clock).question, sees(one, club, clock).turns.map((t) => t.text)], [BOOK.question, ['What I have said stays.']]);
});
test('an event from before the table, with an endless number or a name that is not theirs, does no harm', async () => {
  const { clock, mailbox, ada, club, others: [ben, cy] } = await town(['Ben Invented', 'Cy Invented']), me = ben.club(club).me, open = ada.table(club).events[0], event = (more) => ({ id: `x${JSON.stringify(more).length}-${Object.keys(more)}`, at: clock.now, n: 9, by: me, do: 'keep', yes: true, ...more });
  await eventsFrom(ben, club, mailbox, event({ at: open.at - DAY })); await eventsFrom(ben, club, mailbox, event({ at: 0 })); await eventsFrom(ben, club, mailbox, event({ n: 1e308 })); await eventsFrom(ben, club, mailbox, event({ n: -1 }));
  await ada.hear(); await cy.hear();
  assert.ok(ada.table(club).events.every((e) => !e.id.startsWith('x')) && ada.table(club).events[0].do === 'open');
  await eventsFrom(ben, club, mailbox, event({ n: 1_000_000 }), event({ do: 'sit', name: 'Ada Invented', guestSince: null })); await ada.hear(); await cy.hear();
  await cy.do('say', { club, text: 'I can still speak.' }); await ada.hear(); clock.now += HOUR;
  assert.deepEqual(sees(ada, club, clock).turns.map((t) => [t.name, t.text]), [['Cy Invented', 'I can still speak.']]);
  assert.ok(!ada.table(club).events.some((e) => e.by === me && e.name === 'Ada Invented'), 'the name comes from the list of members');
});
test('a flood of words cannot fill the vault of the others: they go on', async () => {
  const { clock, mailbox, ada, club, others: [ben, cy] } = await town(['Ben Invented', 'Cy Invented']), me = ben.club(club).me;
  for (let i = 0; i < 40; i++) await eventsFrom(ben, club, mailbox, ...Array.from({ length: 3 }, (_, k) => ({ id: `flood-${i}-${k}`, at: clock.now, n: 5, by: me, do: 'say', words: 100, parts: [`${i} ${k} ${'word '.repeat(2000)}`] })));
  await cy.do('say', { club, text: 'Still here.' }); await ada.hear();
  assert.ok(JSON.stringify(ada.table(club)).includes('Still here.')); assert.ok(JSON.stringify(ada.table(club)).length < 70_000, String(JSON.stringify(ada.table(club)).length));
});
test('six floods together do not fill it either', async () => {
  const { clock, mailbox, ada, club, others } = await town(Array.from({ length: 6 }, (_, i) => `Flood ${i} Invented`));
  for (const one of others) for (let i = 0; i < 4; i++) await eventsFrom(one, club, mailbox, { id: `${one.club(club).me.slice(0, 6)}-${i}`, at: clock.now, n: 5, by: one.club(club).me, do: 'say', words: 100, parts: ['x'.repeat(14_000)] });
  await ada.hear();
  const { length } = JSON.stringify(ada.shelf().table(club));
  assert.ok(length > 150_000 && length <= 250_000, String(length));
  await ada.do('say', { club, text: 'And yet I can speak.' });
});
test('a deputy cannot silence the host or put them out, and nobody themselves', async () => {
  const { clock, mailbox, ada, club, others: [ben, cy] } = await town(['Ben Deputy', 'Cy Invented']), me = ben.club(club).me, host = ada.club(club).me;
  await ada.do('deputy', { club, person: me }); await ben.hear(); await cy.hear();
  for (const person of [host, me]) await assert.rejects(ben.do('quiet', { club, person, days: 1, reason: 'An example.' }), refused(/against the host, nor against oneself/));
  const step = (id, person, days) => ({ id, at: clock.now, n: 50, by: me, do: 'quiet', person, days, step: null, words: 1, parts: ['No.'] });
  await eventsFrom(ben, club, mailbox, step('a', host, 1), step('b', host, 7), step('c', host, 'out')); await ada.hear(); await cy.hear();
  await ada.do('say', { club, text: 'The host still speaks.' }); await cy.hear(); clock.now += HOUR;
  assert.deepEqual([sees(cy, club, clock).turns.map((t) => t.text), ada.club(club).out], [['The host still speaks.'], undefined]);
});
test('the next table brings only its question: no words of others, no other rules, no number out of turn', async () => {
  const { clock, mailbox, ada, club, others: [ben, cy] } = await town(['Ben Deputy', 'Cy Invented'], { times: 'letters' }), me = ben.club(club).me, theirs = cy.club(club).me, rules = cy.table(club).rules;
  await ada.do('deputy', { club, person: me }); await ben.hear(); await cy.hear();
  clock.now += 9 * DAY;
  const { state } = ben.shelf().table(club), laid = { ...state, id: `${club}.2`, at: clock.now, rules: { ...state.rules, seats: 7 }, events: [{ ...state.events[0], by: me, at: clock.now, parts: ['What now?'] }] }, tell = (more) => letterFrom(ben, club, mailbox, { do: 'table', state: { ...laid, ...more } });
  for (const more of [{ events: [...laid.events, { id: 'x', at: clock.now, n: 1, by: theirs, do: 'say', words: 2, parts: ['I resign.'] }] }, { id: `${club}.52` }, { id: `${club}.1` }, { id: `${club}.0` }, { id: `${club}.2.5` }, { id: `${club}.1e1` }, { id: `another-club-aaaa.2` }, { id: null }, { events: [{ ...laid.events[0], by: theirs }] }, { events: [] }, { events: null }]) { await tell(more); await cy.hear(); assert.equal(cy.table(club).id, `${club}.1`, JSON.stringify(more).slice(0, 80)); }
  await letterFrom(cy, club, mailbox, { do: 'table', state: { ...laid, events: [{ ...laid.events[0], by: theirs }] } }); await ada.hear(); assert.equal(ada.table(club).id, `${club}.1`, 'only host and deputy lay a table');
  await tell({}); await cy.hear(); await ada.hear();
  for (const one of [ada, cy]) assert.deepEqual([one.table(club).id, sees(one, club, clock).question, one.table(club).rules, one.table(club).events.length], [`${club}.2`, 'What now?', rules, 1]);
});
test('a deputy who lays the next table by the page keeps the hours of the club, and everybody has the same one', async () => {
  const { clock, ada, club, others: [ben, cy] } = await town(['Ben Deputy', 'Cy Invented'], { times: 'letters' });
  await ada.do('deputy', { club, person: ben.club(club).me }); await ben.hear(); await cy.hear(); clock.now += 9 * DAY;
  await ben.do('nextTable', { club, question: 'What did we miss?' }); await ada.hear(); await cy.hear();
  assert.equal(ben.table(club).rules.turns, 3); for (const one of [ada, cy]) assert.deepEqual(one.table(club), ben.table(club));
});
test('somebody who has missed a table finds the one after it, and a clock that is a little slow loses none', async () => {
  const { clock, ada, club, others: [ben, cy] } = await town(['Ben Invented', 'Cy Invented']), number = (one) => one.table(club).id.split('.').at(-1);
  clock.now = sees(ada, club, clock).ends + 60_000; await ada.do('nextTable', { club, question: 'The second?' });
  clock.now -= 5 * 60_000; await ben.hear(); assert.equal(number(ben), '2', 'five minutes slow');
  clock.now -= DAY; await cy.hear(); assert.equal(number(cy), '1', 'a day slow, so this one is lost');
  clock.now += 10 * DAY; await ada.do('nextTable', { club, question: 'The third?' }); await ben.hear(); await cy.hear();
  for (const one of [ben, cy]) assert.deepEqual([number(one), sees(one, club, clock).question], ['3', 'The third?']);
});
test('a busy table: three turns a day for a week, each with all the words there are, and none of them is lost', async () => {
  const { clock, mailbox, ada, club, others } = await town(['Ben Invented', 'Cy Invented'], { times: 'letters' }), { rules } = ada.table(club), all = rules.turns * rules.days, long = (i) => Array.from({ length: rules.words }, (_, n) => `word-${i}-${n}-`.padEnd(19, 'x')).join(' ');
  for (const one of others) for (let i = 0; i < all; i++) await eventsFrom(one, club, mailbox, { id: `${one.club(club).me.slice(0, 5)}-${i}`, at: clock.now, n: 5 + i, by: one.club(club).me, do: 'say', words: rules.words, parts: [long(i)] });
  await ada.hear();
  assert.equal(ada.table(club).events.filter((e) => e.do === 'say' && e.parts).length, 2 * all);
});
test('a broken table in an answer stops nothing else', async () => {
  const { clock, mailbox, ada, club } = await town([]), eve = await createPerson(clock, mailbox), { text } = await ada.do('invite', { club });
  await eve.do('paste', { text }); await eve.do('knock', { club, called: 'Eve Invented', words: 'A text.', fine: true }); await ada.hear();
  const [knocks] = ada.club(club).door, { invitation } = eve.way(club), was = JSON.parse(ada.shelf().table(club).deeds[0].body), deed = makeDeed(ada.shelf().self(club), { ...was, envelopes: undefined, members: [...was.members, { id: knocks.id, key: knocks.key, name: 'Eve Invented' }] }, newSecret()), state = ada.table(club);
  for (const broken of [{ ...state, rules: { ...state.rules, silentDays: 'x' } }, { ...state, rules: {} }, { ...state, rules: null }, { ...state, club: { id: club } }, { ...state, events: [] }, { ...state, events: [{ ...state.events[0], parts: [{}] }] }]) await mailbox.post({ world: WORLD, box: boxOf(Buffer.from(invitation.secret, 'base64url'), 'answer') }, closeAnswer(ada.shelf().self(club), knocks, { club, yes: true, deed, state: broken, pages: [] }), {});
  await eve.hear(); assert.equal(eve.club(club), null); assert.equal(eve.way(club).state, 'asked');
});
test('whoever is let in believes the deed only of the one who has invited them, and only if that is the host or the deputy', async () => {
  const { clock, mailbox, ada, club, others: [ben] } = await town(), eve = await createPerson(clock, mailbox), { text } = await ada.do('invite', { club });
  await eve.do('paste', { text }); await eve.do('knock', { club, called: 'Eve Invented', words: 'A text.', fine: true }); await ada.hear();
  const [knocks] = ada.club(club).door, { invitation } = eve.way(club), was = JSON.parse(ada.shelf().table(club).deeds[0].body), says = { ...was, envelopes: undefined, members: [...was.members, { id: knocks.id, key: knocks.key, name: 'Eve Invented' }] }, answer = (deed) => mailbox.post({ world: WORLD, box: boxOf(Buffer.from(invitation.secret, 'base64url'), 'answer') }, closeAnswer(ada.shelf().self(club), knocks, { club, yes: true, deed, state: ada.table(club), pages: [] }), {});
  await answer(makeDeed(ben.shelf().self(club), says, newSecret())); await eve.hear(); assert.equal(eve.club(club), null, 'signed by a member');
  await answer(makeDeed(ada.shelf().self(club), { ...says, host: ben.club(club).me }, newSecret())); await eve.hear(); assert.equal(eve.club(club), null, 'the one who has signed is neither host nor deputy');
  await answer(makeDeed(ada.shelf().self(club), says, newSecret())); await eve.hear(); assert.equal(eve.club(club).members.length, 3);
});
