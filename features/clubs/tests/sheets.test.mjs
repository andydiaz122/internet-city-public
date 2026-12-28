// The pages as somebody reads them: what stands there, what a link does, and what happens when something is missing, damaged or very long.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { demo } from '../demo.mjs';
import { drawClubs } from '../sheets/clubs.js';
import { drawDoor } from '../sheets/door.js';
import { drawFound, ruleOf } from '../sheets/found.js';
import { drawKnock } from '../sheets/knock.js';
import { drawProofs, bytesToText } from '../sheets/proofs.js';
import { drawTable, stillFree } from '../sheets/table.js';
import { carry } from '../table.js';
import { atGates, clubsOf, heard, isOpen, plateOf, seenBy, waitingAt, waysOf } from '../state.js';
import { all, createDesk, createKit, one, press, textOf, type } from './desk.mjs';

const NOW = Date.UTC(2026, 11, 23, 12, 10), DAY = 86_400_000, BOOK = 'one-book-slowly-d3m001', COUNCIL = 'item-seven-on-the-agenda-d3m002', NIGHT = 'ward-at-night-d3m003';
const PAGES = [['clubs', drawClubs], ['found', drawFound], ['proofs', drawProofs], ['table', drawTable, BOOK], ['table', drawTable, COUNCIL], ['door', drawDoor, BOOK], ['knock', drawKnock, NIGHT]];
const draw = (fn, desk, id = '') => fn(createKit(), desk, id), settle = () => new Promise((r) => setTimeout(r, 5));
const good = (text) => { assert.doesNotMatch(text, /undefined|\[object|NaN|Invalid Date|\bnull\b|\bfalse\b|\btrue\b/, text.slice(0, 600)); return text; };
const visitor = (more = {}) => createDesk(demo(NOW), { now: NOW, ...more });
const doorOf = (desk) => desk.held.find((e) => e.id === `clubs-door:${BOOK}`).value;
const ready = JSON.parse(readFileSync(new URL('../data/clubs.json', import.meta.url), 'utf8')).clubs.filter((c) => ['one-book-slowly', 'second-start', 'item-seven'].includes(c.id));

test('every page can be drawn: with an empty vault, with the demo, without data', () => {
  for (const [name, fn, id] of PAGES) for (const desk of [createDesk([], { now: NOW }), visitor(), visitor({ ready })]) assert.ok(good(textOf(draw(fn, desk, id))).length > 40, name);
});
test('nonsense in the vault: the pages stay readable, and what is damaged says so', () => {
  const broken = [null, 7, 'x', [], {}, { id: 'a' }, { id: 'a', name: 'A', members: [], rule: { proof: '__proto__' } }, { id: 'a', name: 'A', members: 'no', rule: {} }, { id: 'b', name: 'B', role: 'member', me: 'x', host: 'y', zone: 'Moon/Crater', members: [{ id: 'x', name: 'X' }], rule: { proof: 'founder-judgement' } }, { id: 'c', name: 'C', role: 'member', me: 'x', host: 'x', zone: 'UTC', members: [{ id: 'x', name: 'X' }], rule: { proof: 'founder-judgement' } }];
  const entries = broken.flatMap((value, i) => ['club', 'table', 'proof', 'note'].map((kind) => ({ kind, id: kind === 'note' ? `clubs:${i}` : String(i), at: NOW, value })));
  const desk = createDesk(entries, { now: NOW });
  assert.deepEqual(clubsOf(desk.me).map((c) => c.id), ['c']);
  assert.equal(waysOf(desk.me).length, 0);
  for (const [name, fn] of PAGES) for (const id of ['c', 'b', 'a', '', '__proto__']) assert.ok(good(textOf(draw(fn, desk, id))).length > 30, `${name} ${id}`);
  assert.match(textOf(draw(drawTable, desk, 'c')), /cannot be read/);
  assert.match(textOf(draw(drawKnock, createDesk([...entries, ...demo(NOW).filter((e) => e.kind === 'note')], { now: NOW }), NIGHT)), /What the club asks for/);
});
test('the vault is emptied while the page is open: the next drawing says so', () => {
  const desk = visitor();
  draw(drawTable, desk, BOOK);
  desk.held.length = 0;
  assert.match(textOf(draw(drawTable, desk, BOOK)), /no longer in your vault/);
  assert.match(textOf(draw(drawDoor, desk, BOOK)), /no longer in your vault/);
  assert.match(textOf(draw(drawKnock, desk, NIGHT)), /need an invitation/);
  assert.match(textOf(draw(drawClubs, desk)), /do not belong to a club yet/);
});
test('the table: question, turns with their hour, whose turn is free, what is left, and when it will appear', async () => {
  const desk = visitor({ act: (name) => (name === 'say' ? { appears: NOW + 50 * 60_000 } : {}) }), tree = draw(drawTable, desk, BOOK), text = good(textOf(tree));
  for (const words of [/What does Dorothea think she is marrying/, /You are the host/, /you, Mara Made-Up and Ben Nobody/, /You have one turn left today/, /Put down now, it appears .*\d+:00/, /lives on this computer alone/]) assert.match(text, words);
  assert.doesNotMatch(text, /\d+ (likes?|views?|readers?|followers?)|has read this/i);
  type(tree, 'Your turn', 'She thinks she is marrying a task.');
  press(draw(drawTable, desk, BOOK), 'Put it on the table'); await settle();
  assert.deepEqual(desk.asked, [['say', { club: BOOK, text: 'She thinks she is marrying a task.' }]]);
  const after = draw(drawTable, desk, BOOK);
  assert.match(textOf(after), /It appears .*\d:00/);
  assert.equal(one(after, 'field', 'Your turn').args[0].value, '');
});
test('who has not spoken today: only what everybody can see counts', () => {
  const desk = visitor(), [club] = clubsOf(desk.me).filter((c) => c.id === BOOK), table = seenBy(desk.me, club, NOW), spoke = table.turns.filter((t) => new Date(t.at).toDateString() === new Date(NOW).toDateString()).map((t) => t.name);
  assert.deepEqual(stillFree(table, club.zone, NOW).sort(), ['Ben Nobody', 'Mara Made-Up'].filter((n) => !spoke.includes(n)).sort());
  assert.deepEqual(stillFree({ seats: [{ id: 'a', name: 'A' }], turns: [] }, 'UTC', NOW), ['A']);
});
test('no answer from the city: what was typed stays, and the page says what is wrong', async () => {
  const desk = visitor({ act: () => { throw new Error('The city does not answer. What you have typed stays here; try again in a moment.'); } });
  type(draw(drawTable, desk, BOOK), 'Your turn', 'Written with care.');
  press(draw(drawTable, desk, BOOK), 'Put it on the table'); await settle();
  const tree = draw(drawTable, desk, BOOK);
  assert.match(textOf(tree), /The city does not answer/);
  assert.equal(one(tree, 'field', 'Your turn').args[0].value, 'Written with care.');
});
test('while something is being done there is no second link for it', () => {
  const desk = visitor({ busy: (act) => ['say', 'found', 'knock', 'answer', 'paste'].includes(act) });
  assert.equal(all(draw(drawTable, desk, BOOK), 'link', 'Put it on').length, 0);
  assert.equal(all(draw(drawFound, desk), 'link', 'Found this club').length, 0);
  assert.equal(all(draw(drawKnock, desk, NIGHT), 'link', 'Knock').length, 0);
  assert.equal(all(draw(drawDoor, desk, BOOK), 'link', 'Let Ines').length, 0);
});
test('the door: no yes before the host has read the text, then the yes says what was read', async () => {
  const desk = visitor({ act: () => ({ name: 'Ines Invented', yes: true }) });
  assert.equal(all(draw(drawDoor, desk, BOOK), 'link', 'Let Ines').length, 0);
  one(draw(drawDoor, desk, BOOK), 'check', 'I have read the text').args[0].onChange(true);
  press(draw(drawDoor, desk, BOOK), 'Let Ines Invented in'); await settle();
  assert.deepEqual(desk.asked, [['answer', { club: BOOK, who: 'ines', yes: true, heard: ['written-answer'] }]]);
  assert.match(textOf(draw(drawDoor, desk, BOOK)), /Ines Invented belongs to the club now/);
});
test('the door: a claim that nobody has looked at, one that was seen, one that is not so', async () => {
  const desk = visitor({ act: () => ({ silent: [] }) }), box = (name) => all(draw(drawDoor, desk, BOOK), 'box').find((b) => textOf(b).trim().startsWith(name)), text = (name) => good(textOf(box(name)));
  assert.match(text('Karl'), /The website karl\.example: claimed, not looked at yet\./);
  assert.match(text('Karl'), /Look for yourself\s*\. Your computer then opens two pages of karl\.example\. Whoever is asked sees your internet address/);
  assert.match(text('Ines'), /The website ines\.example: seen by this computer today\. The code stood in the first page/);
  assert.match(text('Lena'), /The website lena\.example: not so\. The code does not stand on lena\.example/);
  assert.doesNotMatch(textOf(draw(drawDoor, desk, BOOK)), /checked by their own city|a changed program could claim/);
  const read = (name) => one(box(name), 'check', 'I have read the text').args[0].onChange(true);
  for (const name of ['Karl', 'Ines', 'Lena']) read(name);
  assert.deepEqual(['Karl', 'Ines', 'Lena'].map((name) => all(box(name), 'link', 'Let ').length), [0, 1, 0]);
  assert.deepEqual(desk.asked, [], 'nobody is asked by itself');
  press(box('Karl'), 'Look for yourself'); await settle();
  assert.deepEqual(desk.asked, [['look', { club: BOOK, who: 'karl' }]]);
  const [ines, karl] = doorOf(desk).door, seen = (more) => { ines.claims[0].seen = { ...ines.claims[0].seen, ...more }; return text('Ines'); };
  desk.held.push({ kind: 'note', id: `clubs-used:${BOOK}`, at: NOW, value: { club: BOOK, used: [{ who: 'mara', name: 'Mara Made-Up', at: NOW, marks: ['invented'] }] } });
  assert.match(text('Ines'), /already belongs to Mara Made-Up here/); assert.equal(all(box('Ines'), 'link', 'Let ').length, 0);
  desk.held.at(-1).value.used[0].who = 'gone';
  assert.match(text('Ines'), /It let Mara Made-Up in today, who no longer/); assert.match(text('Ines'), /no longer belongs to the club/); assert.equal(all(box('Ines'), 'link', 'Let ').length, 1);
  assert.match(seen({ at: NOW - DAY }), /so look again/); assert.equal(all(box('Ines'), 'link', 'Let ').length, 0);
  assert.match(seen({ ok: null, why: 'It does not answer.', at: NOW }), /claimed, not seen yet\. It does not answer/);
  karl.claims = []; assert.match(text('Karl'), /not claimed/); assert.equal(all(box('Karl'), 'link', 'Look').length, 0);
});
test('the door: three people a day, the fourth is there tomorrow', () => {
  const desk = visitor(), club = desk.held.find((e) => e.id === BOOK && e.kind === 'club').value, note = doorOf(desk), [ines] = note.door;
  note.door = ['One', 'Two', 'Three', 'Four'].map((name) => ({ ...ines, id: name, name: `${name} Invented` }));
  const headings = (tree) => all(tree, 'heading').map(textOf).filter((t) => t.endsWith('Invented'));
  assert.deepEqual(headings(draw(drawDoor, desk, BOOK)), ['One Invented', 'Two Invented', 'Three Invented']);
  club.answered = [1, 2, 3].map((n) => ({ at: NOW - n * 60_000, yes: false }));
  const tree = draw(drawDoor, desk, BOOK);
  assert.deepEqual(headings(tree), []);
  assert.match(textOf(tree), /answered 3 people today\. 4 more are there tomorrow/);
  assert.match(textOf(tree), /said no 3 times\. Only you see this number/);
});
test('a door is no page for members, and somebody who is out sees the reason and nothing else', () => {
  const desk = visitor(), club = desk.held.find((e) => e.id === COUNCIL && e.kind === 'club').value;
  assert.match(textOf(draw(drawDoor, desk, COUNCIL)), /Only the host and the deputy/);
  club.out = { reason: 'Three times shouting.' };
  const text = textOf(draw(drawTable, desk, COUNCIL));
  assert.match(text, /closed to you.*Three times shouting/);
  assert.doesNotMatch(text, /footbridge/);
  assert.equal(isOpen({ kind: 'club', club }), false);
});
test('inviting: whoever has left the world of a club with members reads which one to join again, and is not told that the club is alone', () => {
  const desk = visitor(), club = desk.held.find((e) => e.kind === 'club' && e.id === BOOK).value, join = (address) => desk.held.push({ kind: 'world', id: address, value: { address } });
  club.world = 'wss://world.example';
  const words = () => { const kit = draw(drawDoor, desk, BOOK); return good(textOf(kit)); };
  assert.match(words(), /write to each other through the world wss:\/\/world\.example, and you have left it\. Join it again/); assert.doesNotMatch(words(), /lives on this computer alone|Write an(other)? invitation/);
  join('wss://other.example'); assert.match(words(), /and you have left it/);
  join('wss://world.example'); assert.match(words(), /Write an(other)? invitation/); assert.doesNotMatch(words(), /you have left it/);
});
test('trouble: first one day, then seven, then out, and the page offers only the next step', () => {
  const desk = visitor(); press(draw(drawDoor, desk, BOOK), 'Something about this person');
  assert.match(textOf(draw(drawDoor, desk, BOOK)), /to be silent for one day/);
  assert.doesNotMatch(textOf(draw(drawDoor, desk, BOOK)), /seven days of|out of the club/);
});
test('at a closed gate: what is asked for, what is there, and exactly what leaves the computer', async () => {
  const desk = visitor(), before = textOf(draw(drawKnock, desk, NIGHT));
  for (const words of [/Olga Imaginary has invited you/, /A mail account at clinic\.example, and one member who knows you/, /not there yet/, /Prove it/, /clinic\.example”\. You are the second person/, /and nothing else/]) assert.match(before, words);
  desk.held.push({ kind: 'proof', id: 'p', at: NOW, value: { what: 'w', with: 'dkim-mail', at: NOW, until: NOW + DAY, about: 'robin@clinic.example', head: 'DKIM-Signature: v=1;\r\n b=x\r\nFrom: robin@clinic.example\r\nTo: robin@home.example\r\nSubject: X\r\nDate: today\r\nMessage-ID: <1>', facts: { domains: ['clinic.example'] } } });
  assert.match(textOf(draw(drawKnock, desk, NIGHT)), /what you have typed here,\s+the head of your mail from clinic\.example without its text \(signature, sender, recipient, subject, date and “message-id”\), so that their computer can look for itself\. Nothing else/);
  desk.held.at(-1).value.facts = { domains: ['other.example'] };
  assert.match(textOf(draw(drawKnock, desk, NIGHT)), /what you have is less than this.*and nothing else/, 'a mail that the rule does not mean stays here');
  const way = desk.held.find((e) => e.id === `clubs:${NIGHT}`).value; way.invitation = { ...way.invitation, rule: { proof: 'code-own-website' } };
  assert.match(textOf(draw(drawKnock, desk, NIGHT)), /closed so that only whoever has invited you can read it: this name, what you have typed here,\s+that the website robin\.example is yours, so that their computer can look for itself\. Nothing else.*That computer believes nothing that yours says: it looks whether your code stands there\. Leave it there until you have an answer/);
  way.state = 'asked'; way.asked = NOW;
  assert.match(textOf(draw(drawKnock, desk, NIGHT)), /leave your code where it stands until you have an answer/);
  way.state = 'invited';
  press(draw(drawKnock, desk, NIGHT), 'Knock'); await settle();
  assert.equal(desk.asked[0][1].fine, null, 'nobody has said yet whether the words are fine');
});
test('founding: a ready example, a register that brings its voucher, and a rule that cannot work', async () => {
  const desk = createDesk([], { now: NOW, ready, act: () => ({ club: 'x-1' }) });
  press(draw(drawFound, desk), 'Second Start');
  assert.equal(one(draw(drawFound, desk), 'field', 'Its name').args[0].value, 'Second Start');
  one(draw(drawFound, desk), 'check', 'A talk').args[0].onChange(true);
  one(draw(drawFound, desk), 'choice', 'How much of it').args[0].onPick('any');
  one(draw(drawFound, desk), 'check', 'Attorneys in New York').args[0].onChange(true);
  assert.equal(desk.drafts.get('found').join, 'all', 'an entry in a register is never enough by itself');
  one(draw(drawFound, desk), 'check', 'A talk').args[0].onChange(false);
  const text = textOf(draw(drawFound, desk));
  assert.match(text, /an entry in the register of New York attorneys, and one member who knows you and will say so/);
  one(draw(drawFound, desk), 'check', 'Somebody who vouches').args[0].onChange(false);
  const wrong = textOf(draw(drawFound, desk));
  assert.match(wrong, /This rule does not work yet: +“Attorneys in New York” shows only that such a person exists/);
  assert.doesNotMatch(wrong, /bar-register|member-vouching|dkim-mail/);
  one(draw(drawFound, desk), 'check', 'Attorneys in New York').args[0].onChange(false);
  press(draw(drawFound, desk), 'Found this club'); await settle();
  assert.deepEqual([desk.asked[0][0], desk.asked[0][1].rule, desk.went], ['found', { proof: 'written-answer', with: { yes: 1, about: ready.find((r) => r.id === 'second-start').rule.with.about } }, ['internet://gardens/x-1']]);
  assert.deepEqual(ruleOf({ parts: new Map(), join: 'all' }), { proof: 'founder-judgement' });
  const parts = new Map([['member-vouching', { vouchers: 1 }], ['code-github', {}], ['code-orcid', {}]]), of = [{ proof: 'member-vouching', with: { vouchers: 1 } }, { proof: 'code-github' }, { proof: 'code-orcid' }];
  assert.deepEqual(['all', 'any', 'two'].map((join) => ruleOf({ parts, join })), [{ all: of }, { any: of }, { atLeast: 2, of }]);
});
test('founding from a gate: the club gets the garden behind this gate', async () => {
  const desk = createDesk([], { now: NOW, ready, act: () => ({ club: 'x-1' }) });
  desk.drafts.set('found garden', 4);
  assert.match(textOf(draw(drawFound, desk)), /It will stand in garden 4/);
  press(draw(drawFound, desk), 'Second Start'); press(draw(drawFound, desk), 'Found this club'); await settle();
  assert.deepEqual([desk.asked[0][1].garden, desk.drafts.has('found garden')], [4, false]);
});
test('the page of the clubs: only an invitation, a club that is closed to somebody, and a pasted invitation', async () => {
  const desk = visitor({ act: () => ({ club: NIGHT }) }), club = desk.held.find((e) => e.kind === 'club' && e.value.id === COUNCIL);
  club.value = { ...club.value, out: { reason: 'An example.' } };
  assert.match(good(textOf(draw(drawClubs, desk))), /Item Seven on the Agenda\s+closed to you/);
  type(draw(drawClubs, desk), 'Paste it here', 'internet://gardens/a-very-long-one'); press(draw(drawClubs, desk), 'Read the invitation'); await settle();
  assert.deepEqual([desk.asked, desk.went], [[['paste', { text: 'internet://gardens/a-very-long-one' }]], [`internet://gardens/${NIGHT}`]]);
  assert.equal(one(draw(drawClubs, desk), 'field', 'Paste it here').args[0].value, '', 'what has been read does not stay in the field');
  const invited = textOf(draw(drawClubs, createDesk(demo(NOW).filter((e) => e.kind === 'note'), { now: NOW })));
  assert.match(invited, /Ward at Night\s+you are invited/); assert.doesNotMatch(invited, /do not belong to a club yet/);
});
test('the Registry: a mail is read byte for byte, a code stays the same, and the page says that it has to stay', async () => {
  assert.equal(Buffer.from(bytesToText(Uint8Array.from({ length: 20_000 }, (_, i) => i % 256)), 'latin1').compare(Buffer.from(Array.from({ length: 20_000 }, (_, i) => i % 256))), 0);
  const code = (method, about) => ({ kind: 'note', id: `clubs-code:${method}`, at: NOW - 90 * DAY, value: { method, about, code: 'K7QM2XNP4RTB6WYC' } }), open = (desk, title) => { press(draw(drawProofs, desk), title); return textOf(draw(drawProofs, desk)); };
  assert.match(open(createDesk([code('dkim-mail', '')], { now: NOW }), 'A mail account at'), /K7QM2XNP4RTB6WYC.*Take a new code/);
  const desk = createDesk([code('code-github', 'robin-vale')], { now: NOW }), text = open(desk, 'A profile on GitHub');
  assert.match(text, /K7QM2XNP4RTB6WYC.*Leave the code there for as long as you want to knock/); assert.doesNotMatch(text, /take the code away|It holds \d/);
  press(draw(drawProofs, desk), 'Another place'); type(draw(drawProofs, desk), 'The name of your profile', 'robin-two'); press(draw(drawProofs, desk), 'Give me a code'); await settle();
  assert.deepEqual(desk.asked, [['code', { method: 'code-github', about: 'robin-two' }]]);
  assert.match(textOf(draw(drawProofs, visitor())), /The website robin\.example is yours.*Your code there: QWERTZASDFGHJKLM.*believes nothing that yours says|believes nothing that yours says.*The website robin\.example is yours.*Your code there: QWERTZASDFGHJKLM/);
  assert.doesNotMatch(textOf(draw(drawProofs, visitor())) + text, /host’s computer|a host has to see|the host has answered/, 'a deputy invites and looks as well');
});
test('gates: a wish for a gate is kept, two wishes for one gate do not hide a club, and the plate says who may come in', () => {
  const desk = visitor(), clubs = clubsOf(desk.me), ways = waysOf(desk.me), gates = atGates(clubs, ways);
  assert.deepEqual([...gates].map(([n, g]) => [n, g.id]).sort(), [[2, BOOK], [3, COUNCIL], [5, NIGHT]]);
  assert.deepEqual([...atGates(clubs.map((c) => ({ ...c, garden: 4 })), ways.map((w) => ({ ...w, garden: 99 })))].map(([n, g]) => [n, g.id]).sort(), [[1, COUNCIL], [2, NIGHT], [4, BOOK]].sort());
  assert.equal(atGates(Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, garden: null })), []).size, 6);
  const plate = plateOf(gates.get(5), null, 5);
  assert.deepEqual([plate.open, plate.foot, plate.text], [false, 'You are invited', 'A mail account at clinic.example, and one member who knows you and will say so.']);
  assert.equal(plateOf(gates.get(2), seenBy(desk.me, clubs.find((c) => c.id === BOOK), NOW), 2).lit, false);
  assert.equal(plateOf(gates.get(3), seenBy(desk.me, clubs.find((c) => c.id === COUNCIL), NOW), 3).lit, true, 'somebody has spoken since the last visit');
  const council = clubs.find((c) => c.id === COUNCIL), table = seenBy(desk.me, council, NOW), mine = { ...table, turns: table.turns.map((t) => ({ ...t, you: true })) };
  assert.equal(plateOf(gates.get(3), mine, 3).lit, false, 'one’s own words are no news');
  assert.deepEqual([plateOf(gates.get(3), table, 3).names.length, plateOf({ ...gates.get(3), club: { ...council, out: { reason: 'An example.' } } }, table, 3).names], [3, []], 'whoever is out does not read who sits there');
  assert.deepEqual([plateOf(null, null, 6).open, plateOf(null, null, 6).free], [true, true]);
});
test('very long words are passed on whole, and the plate breaks them', async () => {
  const { wrap } = await import('../gates.js'), g = { measureText: (t) => ({ width: t.length }) };
  assert.deepEqual(wrap(g, 'Donaudampfschiffahrtsgesellschaft is long', 12), ['Donaudampfsc', 'hiffahrtsges', 'ellschaft is', 'long']);
  assert.deepEqual([wrap(g, '', 10), wrap(g, 'x', 0)], [[], ['x']]);
  const desk = visitor(); desk.held.find((e) => e.id === BOOK && e.kind === 'club').value.name = 'W'.repeat(60);
  good(textOf(draw(drawClubs, desk)));
});
test('telling something outside: whoever has asked once is not offered to ask again, and reads that it stays inside until the yes', () => {
  const entries = demo(NOW), held = entries.find((e) => e.kind === 'table' && e.value.club === COUNCIL), { me } = entries.find((e) => e.kind === 'club' && e.value.id === COUNCIL).value, offers = (desk) => all(draw(drawTable, desk, COUNCIL), 'link', 'Ask whether you may tell this outside').length;
  const before = createDesk(entries, { now: NOW }), turn = seenBy(before.me, clubsOf(before.me).find((c) => c.id === COUNCIL), NOW).turns.find((t) => !t.you), state = carry(held.value.state, turn.id, me, 'For the meeting.', NOW).table;
  const after = createDesk(entries.map((e) => (e === held ? { ...e, value: { ...e.value, state } } : e)), { now: NOW });
  assert.equal(offers(after), offers(before) - 1);
  assert.match(textOf(draw(drawTable, after, COUNCIL)), /You have asked whether you may tell this outside/);
});
test('the yes: the page at the gate says it and leads to the table, wherever the visitor has waited', async () => {
  const desk = visitor(), tree = draw(drawKnock, desk, COUNCIL);
  assert.match(textOf(tree), /^The host has said yes\. The gate is open to you\./);
  press(tree, 'Go to the table');
  assert.deepEqual(desk.went, [`internet://gardens/${COUNCIL}`]);
});
test('what happens at the gates is said once: a yes, a no with its reason at the gate, a knock at one’s own door, being out', () => {
  const { me } = visitor(), clubs = clubsOf(me), ways = waysOf(me), book = clubs.find((c) => c.id === BOOK), council = clubs.find((c) => c.id === COUNCIL), asked = { ...ways[0], state: 'asked' };
  assert.equal(waitingAt(book), 3); assert.equal(waitingAt({ ...council, door: [{}] }), 0, 'a guest is not told who knocks');
  assert.deepEqual(heard({ clubs, ways }, { clubs, ways }), []);
  assert.deepEqual(heard({ clubs: [], ways: [{ id: COUNCIL, state: 'asked' }] }, { clubs: [council], ways: [] }), ['Item Seven on the Agenda has let you in. Its gate is open.']);
  assert.deepEqual(heard({ clubs: [], ways: [] }, { clubs, ways }), [], 'a club that was founded or came with a file is no news');
  assert.deepEqual(heard({ clubs, ways: [asked] }, { clubs, ways: [{ ...asked, state: 'no' }] }), ['Ward at Night has said no. The reason stands at its gate.']);
  assert.deepEqual(heard({ clubs: [{ ...book, door: [] }], ways }, { clubs: [book], ways }), ['Somebody knocks at the door of One Book, Slowly.']);
  assert.deepEqual(heard({ clubs, ways }, { clubs: [book, { ...council, out: { reason: 'x' } }], ways }), ['Item Seven on the Agenda is closed to you now. The reason stands at its gate.']);
  assert.equal(plateOf({ kind: 'club', id: BOOK, club: book }, null, 2).foot, '3 people are at the door');
});
