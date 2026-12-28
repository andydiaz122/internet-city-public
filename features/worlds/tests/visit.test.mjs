import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import net from 'node:net';
import { mock } from 'node:test';
import { createIdentity, holds } from '../../../server/vault/identity.mjs';
import { dial } from '../city/dial.mjs';
import { LIMITS, goesAlong, signed } from '../protocol.js';
import { city, crooked, room, sleep, test, until, vault, world } from './smallWorld.mjs';

const card = (name, line = '') => ({ name, look: { top: '#112233' }, line });
const placeIn = (page, seat) => page.bundles.flatMap((b) => b.people).findLast((p) => p.seat === seat);

test('two cities in one world see each other come, walk, wave, speak and leave', async () => {
  const there = await world(), a = city().page(), b = city().page();
  await a.enter(there.address, card('Ada', 'Reads maps for fun'));
  const met = await b.enter(there.address, card('Bo'));
  assert.deepEqual(met.people.map(({ seat, card: c }) => [seat, c.name, c.line, c.look.top]), [[a.seat, 'Ada', 'Reads maps for fun', '#112233']]);
  const join = await a.wait('join');
  assert.equal(join.card.name, 'Bo');
  assert.notEqual(join.id, met.people[0].id);
  a.stand(1, 2); b.stand(4, 2, { wave: true });
  await until(() => placeIn(b, a.seat));
  assert.equal(placeIn(b, a.seat).x, 1);
  const seen = await until(() => placeIn(a, b.seat));
  assert.ok(seen.wave && Math.abs(seen.x - 4) < 0.01);
  a.do('say', { text: '  Is this   the way?\u202e ' });
  assert.equal((await b.wait('say')).text, 'Is this the way?');
  b.do('out');
  assert.equal((await a.wait('leave')).seat, b.seat);
});

test('what is said is heard within twelve metres and no further', async () => {
  const there = await world(), [a, b, c] = [city().page(), city().page(), city().page()];
  for (const p of [a, b, c]) await p.enter(there.address);
  a.stand(0, 0); b.stand(0, 11.9); c.stand(0, 12.2);
  await until(() => placeIn(a, c.seat) && placeIn(a, b.seat));
  a.do('say', { text: 'here' });
  await b.wait('say');
  await sleep(40);
  assert.equal(c.last('say'), undefined);
});

test('the door shut: the two are gone for each other, in both directions, also after coming back', async () => {
  const there = await world(), one = city(), a = one.page(), b = city().page();
  await a.enter(there.address); await b.enter(there.address, card('Bo'));
  const { id } = await a.wait('join');
  a.stand(0, 0); b.stand(1, 0);
  await until(() => placeIn(a, b.seat) && placeIn(b, a.seat));
  one.box.put({ kind: 'met', id, source: 'others', value: { name: 'Bo', world: there.address, shut: true } });
  a.do('shut', { id, on: true });
  await a.wait('leave'); await b.wait('leave');
  a.bundles.length = b.bundles.length = 0; a.heard.length = b.heard.length = 0;
  a.stand(0, 1); b.stand(1, 1); a.do('say', { text: 'x' }); b.do('say', { text: 'y' });
  await sleep(400);
  assert.deepEqual([placeIn(a, b.seat), placeIn(b, a.seat), a.last('say'), b.last('say')], [undefined, undefined, undefined, undefined]);
  const back = await a.enter(there.address);
  assert.deepEqual(back.people, []);
  await sleep(40);
  assert.equal(b.last('join'), undefined, 'and the other is told nothing of it');
  a.do('shut', { id, on: false });
  assert.equal((await a.wait('join')).id, id);
  await b.wait('join');
  a.stand(0, 1); b.stand(1, 1);
  await until(() => placeIn(b, a.seat));
});

test('without a card: shapes, no names, no words, and the others learn only how many look on', async () => {
  const there = await world(), a = city().page(), one = city(), looker = one.page();
  await a.enter(there.address, card('Ada', 'secret sentence'));
  a.stand(0, 0);
  const met = await looker.enter(there.address, null, 'look');
  assert.equal(met.seat, null);
  assert.deepEqual(met.people, [{ seat: a.seat, id: null, card: null }]);
  await until(() => placeIn(looker, a.seat));
  a.do('say', { text: 'hello?' }); looker.do('say', { text: 'boo' });
  assert.equal((await a.wait('unseen')).count, 1);
  await sleep(200);
  assert.ok(!JSON.stringify(looker.heard).includes('hello?') && !JSON.stringify(looker.heard).includes('Ada'));
  assert.ok(!a.last('join') && !a.last('say'));
  assert.match(one.box.all('sent')[0].value.what, /^No card/);
  looker.do('out');
  await a.wait('unseen', (m) => m.count === 0);
});

test('leaving for good: a signed receipt that is checked and kept, and a stranger ever after', async () => {
  const there = await world(), one = city(), a = one.page(), before = one.identity.at(`world:${there.address}`).id;
  await a.enter(there.address, card('Ada'));
  a.do('forget', { address: there.address });
  assert.equal((await a.wait('left')).receipt, true);
  const kept = one.box.all('world')[0].value, says = JSON.parse(kept.receipt.said);
  assert.ok(kept.left && holds(kept.key, 'world receipt', Buffer.from(kept.receipt.said), kept.receipt.sign));
  assert.equal(says.id, before);
  assert.notEqual(one.identity.at(`world:${there.address}`).id, before);
  assert.equal(there.streets.people, 0);
});

test('a program that poses as a world the visitor knows is found out, because it cannot sign like it', async () => {
  const real = await world(), poser = await crooked(() => {}, { poses: real.id }), one = city(), page = one.page();
  one.box.put({ kind: 'world', id: poser.address, source: 'others', value: { address: poser.address, name: 'The Corner', key: real.id } });
  page.do('enter', { address: poser.address, how: 'walk', card: card('Ada') });
  const { why, message } = await page.wait('state', ({ state }) => state === 'out');
  assert.equal(why, 'strange'); assert.match(message, /cannot prove that it is the one it says it is/);
  await assert.rejects(one.mail.post({ world: poser.address, box: 'ab'.repeat(16) }, new Uint8Array(3)), { code: 'strange' });
});

test('a receipt for somebody else, for something else, for another day or in another hand is none', async () => {
  let paper;
  const there = await crooked(({ type, claims }, say) => { if (type === 'forget') say({ type: 'receipt', ...paper(claims.id) }); }), one = city(), page = one.page();
  one.box.put({ kind: 'world', id: there.address, source: 'others', value: { address: there.address, name: 'The Crooked', key: there.id } });
  const right = (id) => ({ what: 'forgotten', world: there.id, name: 'The Crooked', id, nonce: there.nonce, at: Date.now(), days: 30 }), stranger = createIdentity(vault()).at('world');
  const ask = async (of) => { paper = of; page.heard.length = 0; page.do('forget', { address: there.address }); return page.wait('left'); };
  for (const lie of [
    (id) => signed(there.who, 'receipt', { ...right(id), id: stranger.id }), (id) => signed(there.who, 'receipt', { ...right(id), what: 'kept' }),
    (id) => signed(there.who, 'receipt', { ...right(id), nonce: 'o'.repeat(43) }), (id) => signed(stranger, 'receipt', right(id)), (id) => signed(there.who, 'proof', right(id)),
  ]) {
    const { receipt, message } = await ask(lie);
    assert.ok(!receipt && message, String(lie));
    assert.ok(!one.box.all('world')[0].value.left, 'the visitor has not left yet, and decides themselves whether to go without one');
  }
  assert.equal((await ask((id) => signed(there.who, 'receipt', right(id)))).receipt, true);
});

test('a world that sends nonsense: the walk goes on, and nothing of it reaches the page', async () => {
  const there = await crooked(({ type }, say) => {
    if (type !== 'hello') return;
    for (const words of ['{', 'null', '[]', '{"type":"join"}', '{"type":"join","seat":999,"id":"x"}', '{"type":"say","seat":"0","text":{}}', '{"type":"toString"}', '{"type":"leave","seat":-1}', { type: 'join', seat: 3, id: 'k'.repeat(43), card: { name: '<b>'.repeat(99), look: { top: 'red;' }, line: { a: 1 }, extra: 'more' } }]) say(words);
    say(new Uint8Array(3)); say({ type: 'unseen', count: 1e12 });
  }), page = city().page();
  await page.enter(there.address, card('Ada'));
  await page.wait('unseen');
  const joins = page.heard.filter(({ type }) => type === 'join');
  assert.equal(joins.length, 1);
  assert.deepEqual([joins[0].card.name.length <= 24, joins[0].card.look, joins[0].card.line, 'extra' in joins[0].card], [true, {}, '', false]);
  assert.deepEqual(page.heard.filter(({ type }) => ['say', 'leave', 'toString'].includes(type)), []);
  assert.equal(page.last('unseen').count, 0);
  assert.equal(page.last('state').state, 'in');
});

test('a world that is gone: the city says so, tries again and is back with the same card', async () => {
  const one = city(), a = one.page();
  let there = await world({ folder: room('gone') });
  const { port, address } = there;
  await a.enter(address, card('Ada', 'Still here'));
  await there.close();
  assert.match((await a.wait('state', (m) => m.state === 'lost')).message, /The Corner cannot be reached. Your city keeps trying/);
  a.heard.length = 0;
  there = await world({ port, folder: room('gone') });
  const watcher = city().page();
  await a.wait('welcome');
  assert.equal((await watcher.enter(address)).people[0].card.line, 'Still here');
  assert.equal(one.box.all('sent').length, 1, 'the same visit is written down once');
});

test('another world at the same address gets nothing, neither card nor signature', async () => {
  const one = city(), a = one.page(), there = await world(), { port, address } = there;
  await a.enter(address, card('Ada'));
  await there.close();
  const heard = [], other = await world({ port });
  const { attach } = other.door;
  other.door.attach = (ws, from) => attach({ ...ws, send: ws.send, close: ws.close, onClose: ws.onClose, onMessage: (fn) => ws.onMessage((...what) => { heard.push(what[0]); fn(...what); }) }, from);
  const end = await a.wait('state', (m) => m.state === 'out');
  assert.equal(end.why, 'changed');
  assert.match(end.message, /It got nothing of you but your internet address/);
  assert.deepEqual(heard, []);
  await until(() => one.box.all('sent').some(({ value }) => /The question who is there/.test(value.what)));
});

test('an address where nobody answers, one that is no world, and one inside the network', async () => {
  const a = city().page();
  a.do('enter', { address: 'ws://127.0.0.1:9', how: 'walk', card: card('Ada') });
  assert.match((await a.wait('state', (m) => m.state === 'out')).message, /^Nobody answers/);
  a.do('look', { address: '192.168.1.1' });
  assert.equal((await a.wait('looked')).name, undefined);
  a.do('look', { address: 'ws://city.example' });
  assert.match((await a.wait('looked', (m) => m.asked === 'ws://city.example')).message, /closed/);
});

test('a server that says yes to everything is no world: no card goes out', async () => {
  const heard = [], server = net.createServer((socket) => { socket.unref(); socket.on('error', () => {}); socket.on('data', (bytes) => { heard.push(String(bytes)); if (heard.length === 1) socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Accept: yes\r\n\r\n'); }); });
  await new Promise((ok) => server.unref().listen(0, '127.0.0.1', ok)); // unref: this file has to end even when the test fails
  const a = city().page();
  a.do('enter', { address: `ws://127.0.0.1:${server.address().port}`, how: 'walk', card: card('Ada') });
  assert.match((await a.wait('state', (m) => m.state === 'out')).message, /^There is no world at/);
  assert.equal(heard.length, 1);
});

test('what goes out is written down: the card, the walk and how much was said', async () => {
  const there = await world(), one = city(), a = one.page();
  await a.enter(there.address, card('Ada', 'Reads maps'));
  assert.equal(one.box.all('sent').length, 1);
  assert.match(one.box.all('sent')[0].value.what, /^Your internet address and your card: the name Ada, your figure and clothes, the sentence "Reads maps"\. Then where you walk/);
  a.stand(0, 0); a.do('say', { text: 'one' }); a.do('say', { text: 'two' });
  a.do('out');
  await until(() => /2 things you said/.test(one.box.all('sent')[0].value.what));
  assert.equal(one.box.all('sent').length, 1);
  assert.ok(!/one|two/.test(one.box.all('sent')[0].value.what.replace('one thing', '')), 'but not the words themselves');
});

test('the source "others" or the keys are switched off: no card goes out, and the reason is said', async () => {
  const there = await world();
  for (const [off, words] of [['others', /no door you shut would stay shut/], ['keys', /switched off the keys/]]) {
    const one = city({ box: vault(new Set([off])) }), a = one.page();
    a.do('enter', { address: there.address, how: 'walk', card: card('Ada') });
    assert.match((await a.wait('state', (m) => m.state === 'out')).message, words);
    assert.ok(!JSON.stringify(one.box.all('sent')).includes('card:'), 'but somebody there has seen where from');
    if (off === 'others') await until(() => one.box.all('sent').length === 1);
  }
  assert.equal(there.streets.people, 0);
});

test('the same visitor in a second window: the first is out, and does not fight for the place', async () => {
  const there = await world(), one = city(), a = one.page(), b = one.page();
  await a.enter(there.address, card('Ada'));
  await b.enter(there.address, card('Ada'));
  assert.equal((await a.wait('state', (m) => m.state === 'out')).why, 'elsewhere');
  await sleep(100);
  assert.equal(there.streets.people, 1);
  assert.equal(b.last('state').state, 'in');
});

test('more look on from one address than a world lets in there: the first is out and told why, and nobody fights for a place', async () => {
  const there = await world({ perAddress: 2 }), pages = [];
  for (let i = 0; i < 3; i++) { const page = city({ pauses: [10] }).page(); await page.enter(there.address, null, 'look'); pages.push(page); }
  const { why, message } = await pages[0].wait('state', ({ state }) => state === 'out');
  assert.equal(why, 'room');
  assert.match(message, /you had looked longest\. You can go in again/);
  await sleep(150); // a city that came back by itself would put out the next one, and so on
  assert.deepEqual(pages.map((page) => page.heard.filter(({ type }) => type === 'state').map(({ state }) => state)), [['connecting', 'in', 'out'], ['connecting', 'in'], ['connecting', 'in']]);
});

test('as many with a card from one address as a world lets in: the next is told so, and can look on', async () => {
  const there = await world({ perAddress: 1 }), a = city().page(), b = city().page();
  await a.enter(there.address, card('Ada'));
  b.do('enter', { address: there.address, how: 'walk', card: card('Bo') });
  const { why, message } = await b.wait('state', ({ state }) => state === 'out');
  assert.equal(why, 'crowd');
  assert.match(message, /with a card as it lets in from one place\. Try again later, or go in without a card\.$/);
  assert.deepEqual((await b.enter(there.address, null, 'look')).people.length, 1);
  assert.equal(a.last('state').state, 'in');
});

test('to go out and in again faster than a world takes people from one address: the visitor is told to wait a moment, and then gets in', async () => {
  let t = 0;
  const there = await world({ perAddress: 1, now: () => t }), a = city().page();
  await a.enter(there.address); a.do('out'); await until(() => there.streets.people === 0);
  a.heard.length = 0; a.do('enter', { address: there.address, how: 'walk', card: card('Ada') });
  const { why, message } = await a.wait('state', ({ state }) => state === 'out');
  assert.deepEqual([why, message], ['later', 'This world has too much to do just now. Try again in a moment.']);
  t += 1000;
  await a.enter(there.address);
  assert.equal(there.streets.people, 1);
});

test('the page goes away: so does the figure', async () => {
  const there = await world(), a = city().page(), b = city().page();
  await a.enter(there.address); await b.enter(there.address);
  b.leave();
  await a.wait('leave');
  assert.equal(there.streets.people, 1);
});

test('a card is changed: the others see the new one, and the vault knows what was sent', async () => {
  const there = await world(), one = city(), a = one.page(), b = city().page();
  await a.enter(there.address, card('Ada')); await b.enter(there.address, card('Bo'));
  a.do('card', { card: { name: 'Ada', look: { top: '#445566' }, line: 'x'.repeat(200), secret: 'goal' } });
  const got = await b.wait('card');
  assert.equal(got.card.look.top, '#445566');
  assert.equal(got.card.line.length, 60);
  assert.ok(!JSON.stringify(b.heard).includes('goal'));
  await until(() => one.box.all('world')[0].value.card.look.top === '#445566');
});

test('friends come into the same street, also when another one is fuller', async () => {
  const there = await world({ size: 4, keep: 1, perAddress: 50 }), first = [];
  for (let i = 0; i < 4; i++) { const p = city().page(); await p.enter(there.address, card(`P${i}`)); first.push(p); }
  assert.equal(there.streets.streets, 2);
  const id = first[0].last('state').me, one = city(), stranger = city().page(), meets = (welcome) => welcome.people.some((p) => p.id === id); // three are in P0's street, and the last seat is not for strangers
  one.box.put({ kind: 'met', id, source: 'others', value: { name: 'P0', world: there.address, friend: true } });
  assert.ok(!meets(await stranger.enter(there.address, card('Late'))));
  assert.ok(meets(await one.page().enter(there.address, undefined, 'walk', [id])));
  assert.match(one.box.all('sent')[0].value.what, /Also that you know one person there\. Then/);
});

test('leaving a world that does not answer: no receipt is claimed, and one can go without', async () => {
  const there = await world(), one = city(), a = one.page();
  await a.enter(there.address); a.do('out');
  await there.close();
  a.do('forget', { address: there.address });
  const failed = await a.wait('left');
  assert.ok(!failed.receipt && /Nobody answers/.test(failed.message));
  assert.ok(!one.box.all('world')[0].value.left, 'and nothing has changed');
  const before = one.identity.at(`world:${there.address}`).id;
  a.heard.length = 0;
  a.do('forget', { address: there.address, without: true });
  assert.equal((await a.wait('left')).receipt, false);
  assert.ok(one.box.all('world')[0].value.left);
  assert.equal(one.box.all('world')[0].value.receipt, null);
  assert.notEqual(one.identity.at(`world:${there.address}`).id, before);
});

test('a world that shouts, or babbles, is hung up on, and the city does not go back by itself', async () => {
  for (const [times, words] of [[3000, '{"type":"unseen","count":1}'], [300, '{"type":"what"}']]) {
    let went = 0;
    const there = await crooked(({ type }, say) => { if (type !== 'hello') return; went += 1; setTimeout(() => { for (let i = 0; i < times; i++) say(words); }, 60); }), one = city({ pauses: [10] }), page = one.page();
    page.do('enter', { address: there.address, how: 'walk', card: card('Ada') });
    const { why, message } = await page.wait('state', ({ state }) => state === 'out');
    assert.equal(why, 'nonsense'); assert.ok(message);
    await sleep(80); assert.equal(went, 1);
  }
});

test('nonsense from the page does nothing, and the line stays', async () => {
  const there = await world(), a = city().page();
  await a.enter(there.address);
  for (const words of ['', '{', '[]', 'null', '{"do":"constructor"}', '{"do":"shut","id":5}', '{"do":"say"}', '{"do":"look"}', '{"do":"enter","address":{},"how":"fly"}'].slice(0, 8)) a.raw(words);
  a.raw(Buffer.alloc(500), true);
  await sleep(60);
  assert.equal(there.streets.people, 1);
});

/** Whom somebody has met: keys that say who is meant. */
const key = (name) => name.padEnd(43, '_'), people = (box, address, all) => { for (const [name, what] of Object.entries(all)) box.put({ kind: 'met', id: key(name), source: 'others', value: { name, world: address, muted: false, shut: false, friend: false, [what]: true } }); };
/** What a world hears, word for word. */
async function listening() { const heard = [], at = await crooked((message) => { if (message.type !== 'here') heard.push(message); }); return Object.assign(at, { heard }); }

test('whom the visitor knows there: only what was agreed goes along, and the note about the visit counts it', async () => {
  const there = await listening(), one = city(), a = one.page(), hello = () => there.heard.findLast(({ type }) => type === 'hello').claims;
  people(one.box, there.address, { Bo: 'friend', Cy: 'friend', Di: 'shut', Ed: 'muted' });
  people(one.box, 'wss://elsewhere.example', { Fay: 'friend', Gus: 'shut' });
  await a.enter(there.address);
  assert.deepEqual([hello().friends, hello().shut], [[], [key('Di')]], 'without a yes no friend; a shut door always');
  assert.match(one.box.all('sent')[0].value.what, /Also that you have shut the door on one person there\. Then/);
  await a.enter(there.address, card('Ada'), 'walk', [key('Bo'), key('Cy'), key('Fay'), key('Nobody')]);
  assert.deepEqual([hello().friends.sort(), hello().shut], [[key('Bo'), key('Cy')], [key('Di')]], 'nobody from elsewhere, and nobody whom the vault does not know');
  const note = () => one.box.all('sent').find(({ value }) => /2 people/.test(value.what)).value.what;
  assert.match(note(), /Also that you know 2 people there and have shut the door on one\. Then/);
  for (const name of ['Ed', 'Fay', 'Gus']) assert.ok(!JSON.stringify(there.heard).includes(key(name)), name);
  a.do('shut', { id: key('Bo'), on: true });
  await until(() => there.heard.some(({ type }) => type === 'shut'));
  assert.match(note(), /know 2 people there and have shut the door on 2\./, 'a door shut on the way is in it');
  await a.enter(there.address, null, 'look');
  assert.deepEqual([hello().friends, hello().shut, hello().id], [undefined, undefined, null]);
});

test('the note is written before anything goes out, also when the world never answers', async () => {
  let there; const one = city({ patience: 60 }), a = one.page(), before = [];
  there = await crooked(({ type }) => { if (type === 'hello') before.push(one.box.all('sent')[0]?.value.what); });
  await a.enter(there.address, card('Ada'));
  assert.match(before[0], /the name Ada/);
  const { put } = one.box;
  one.box.put = (entry) => { if (entry.kind === 'sent') throw new Error('the disk is full'); return put(entry); };
  a.do('enter', { address: there.address, how: 'walk', card: card('Ada') });
  await a.wait('state', ({ state }) => state === 'out');
  assert.equal(before.length, 1, 'what cannot be written down does not go');
});

test('the longest note fits into the vault, and into the page that shows it', async () => {
  const there = await world({ name: 'W'.repeat(40) }), one = city(), a = one.page(), many = (what, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${what}${i}`, what]));
  people(one.box, there.address, { ...many('friend', LIMITS.list), ...many('shut', 400) });
  await a.enter(there.address, card('N'.repeat(24), 's'.repeat(60)), 'walk', goesAlong(one.box.all('met'), there.address).friends);
  for (let i = 0; i < 1000; i++) a.do('say', { text: 'x' });
  a.do('out');
  const { value } = await until(() => one.box.all('sent').find(({ value: v }) => /1000 things/.test(v.what)));
  assert.match(value.what, /know 200 people there and have shut the door on 400/);
  assert.ok(value.what.length <= 300, `${value.what.length}: the page cuts there`);
  assert.ok(JSON.stringify({ ...value, to: `${'W'.repeat(40)} (${'a'.repeat(200)})` }).length <= 1000);
});

test('to look at a world, to be turned away and to ask to be forgotten: each is written down, once a day and place', async () => {
  const there = await world(), one = city(), a = one.page(), notes = () => one.box.all('sent').map(({ value }) => value);
  a.do('look', { address: 'ws://127.0.0.1:9' }); await a.wait('looked');
  a.do('look', { address: '192.168.1.1' }); await a.wait('looked', ({ asked }) => asked === '192.168.1.1');
  assert.deepEqual(notes(), [], 'nobody was there to see anything');
  for (let i = 0; i < 2; i++) { a.heard.length = 0; a.do('look', { address: there.address }); await a.wait('looked'); }
  assert.deepEqual(notes().map(({ to }) => to), [`The Corner (${there.address})`]);
  assert.match(notes()[0].what, /^The question who is there.*your internet address/);
  await a.enter(there.address, card('Ada'));
  a.do('forget', { address: there.address }); await a.wait('left');
  assert.equal(notes().filter(({ what }) => /signed "forget me"/.test(what)).length, 1);
  const silent = net.createServer((socket) => { socket.unref(); socket.on('error', () => {}); }); // takes the line and says nothing
  await new Promise((ok) => silent.unref().listen(0, '127.0.0.1', ok));
  const two = city({ patience: 80 }), b = two.page(), address = `ws://127.0.0.1:${silent.address().port}`;
  b.do('enter', { address, how: 'walk', card: card('Ada') }); await b.wait('state', ({ state }) => state === 'out');
  await until(() => two.box.all('sent').length === 1);
  assert.deepEqual([two.box.all('sent')[0].value.to, /card and no name/.test(two.box.all('sent')[0].value.what)], [address, true]);
});

test('a receipt that no vault could keep is none, and the day on it is our own', async () => {
  let more = {};
  const there = await crooked(({ type, claims }, say) => { if (type === 'forget') say({ type: 'receipt', ...signed(there.who, 'receipt', { what: 'forgotten', world: there.id, id: claims.id, nonce: there.nonce, ...more }) }); }), one = city(), page = one.page();
  one.box.put({ kind: 'world', id: there.address, source: 'others', value: { address: there.address, name: 'The Crooked', key: there.id } });
  const ask = async (words) => { more = words; page.heard.length = 0; page.do('forget', { address: there.address }); return page.wait('left'); };
  assert.ok(!(await ask({ filler: 'x'.repeat(20_000) })).receipt);
  assert.ok(!one.box.all('world')[0].value.left);
  assert.equal((await ask({ at: 1e300, days: { a: 1 } })).receipt, true, 'a strange time does not keep the visitor in');
  const { receipt } = one.box.all('world')[0].value;
  assert.ok(Math.abs(new Date(receipt.at) - Date.now()) < 60_000);
  assert.equal(receipt.days, 30);
});

test('a few heavy messages weigh as much as many light ones', async () => {
  const there = await crooked(({ type }, say) => { if (type === 'hello') setTimeout(() => { for (let i = 0; i < 60; i++) say({ type: 'unseen', count: 1, filler: 'x'.repeat(200_000) }); }, 40); }), page = city({ pauses: [10] }).page();
  page.do('enter', { address: there.address, how: 'walk', card: card('Ada') });
  assert.equal((await page.wait('state', ({ state }) => state === 'out')).why, 'nonsense');
});

/** Something that speaks the websocket by hand: `then` gets the bare line after the greeting has been asked for. */
async function byHand(then) {
  const lines = [], server = net.createServer((socket) => { lines.push(socket); socket.unref(); socket.on('error', () => {}); socket.once('data', (bytes) => { const key = /sec-websocket-key: (.+)\r/i.exec(String(bytes))[1]; socket.write(`HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Accept: ${createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')}\r\n\r\n`); then(socket); }); });
  await new Promise((ok) => server.unref().listen(0, '127.0.0.1', ok));
  return `ws://127.0.0.1:${server.address().port}`;
}
test('a world that asks "are you there?" without end is hung up on, and one that is gone is noticed at once', async () => {
  const many = Buffer.concat(Array.from({ length: 500 }, () => Buffer.from([0x89, 0]))), ends = [];
  const loud = await dial(await byHand((socket) => socket.write(many)), {}), quiet = await dial(await byHand((socket) => setTimeout(() => socket.end(), 30)), {});
  for (const line of [loud, quiet]) { line.onMessage(() => {}); line.onClose((code) => ends.push(code)); }
  await until(() => ends.length === 2);
  assert.deepEqual(ends, [1006, 1006]);
});
test('a big message in small pieces is put together once and not again for every piece', async () => {
  const size = 1_200_000, head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(size), 2);
  let copied = 0;
  const { concat } = Buffer, line = await dial(await byHand(async (socket) => { socket.write(head); for (let i = 0; i < size; i += 6000) { socket.write(Buffer.alloc(6000, 'x')); if (i % 60_000 === 0) await sleep(1); } }), {}), got = [];
  Buffer.concat = (list, ...more) => { const whole = concat(list, ...more); if (whole.length > 50_000) copied += whole.length; return whole; };
  try { line.onMessage((text) => got.push(text.length)); await until(() => got.length); } finally { Buffer.concat = concat; }
  assert.deepEqual(got, [size]);
  assert.ok(copied <= 4 * size, `${copied} bytes were moved for ${size}`);
  line.close();
});
test('a world that answers for hours keeps its visitor', async () => {
  mock.timers.enable({ apis: ['setInterval'] });
  try {
    const line = await dial(await byHand((socket) => socket.on('data', () => socket.write(Buffer.from([0x8a, 0])))), {}), ends = [];
    line.onMessage(() => {}); line.onClose((code) => ends.push(code));
    for (let i = 0; i < 150; i++) { const { received } = line; mock.timers.tick(20_000); await until(() => ends.length || line.received > received); }
    assert.deepEqual(ends, []);
    line.close();
  } finally { mock.timers.reset(); }
});
