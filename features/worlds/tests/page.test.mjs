// What a visitor reads, clicks and hears: the page of this part against its real server half and a real world.
import assert from 'node:assert/strict';
import { createVaultPart } from '../../../server/vault/index.mjs';
import { clothesIn, lookOn, sameLook } from '../card.js';
import { demo } from '../demo.mjs';
import { visitor } from './paperCity.mjs';
import { room, sleep, test, until, vault, world } from './smallWorld.mjs';

const here = (there) => there.address.replace('ws://', '');
/** Two visitors who stand before each other. */
async function meeting(there, { a = visitor(), b = visitor() } = {}) {
  await a.goIn(here(there), 'Ada', { sentence: 'Counts paving stones' }); await b.goIn(here(there), 'Bo');
  a.stand(0, 0); b.stand(0, 2);
  await until(() => a.before('Bo') && b.before('Ada'));
  return [a, b];
}

test('nobody there: the page says what a world is, and nothing has gone out', () => {
  const a = visitor();
  assert.match(a.read(), /Nobody else is in your city/);
  assert.match(a.read(), /There is no list of worlds/);
  a.click('a house for your website');
  assert.deepEqual(a.opened, ['internet://home/worlds/house']);
  assert.equal(a.lines.length, 0, 'no line is opened before it is needed');
  assert.equal(a.place.home.note, 'You are alone in this city');
  assert.equal(a.paper.uses.say('hello'), null, 'talk goes where it went before');
  assert.equal(a.paper.uses.wave(), null);
  assert.deepEqual(a.told, []);
});

test('exactly what the preview shows goes out, and only after yes', async () => {
  const there = await world(), a = visitor();
  Object.assign(a.memory, { name: 'Ada', look: { topStyle: 'coat', hair: 'curls' } });
  a.type('Address', here(there)); a.click('Look who is there');
  await a.sees('What this world gets');
  assert.match(a.read(), /Nobody is there just now/);
  assert.match(a.read(), /Overcoat, jeans, curls\. Your figure: its shape, height and build, and its colours\./);
  assert.ok(!/whom you know there|\[x\]/i.test(a.read()), 'nothing about friends or doors where there are none');
  for (const words of ['your internet address', 'a key that your city has made for this world', 'when you wave', 'fetches closed envelopes there by itself']) assert.ok(a.read().includes(words), words);
  assert.equal(there.streets.people + a.box.all('world').length, 0, 'only looked');
  assert.match(a.box.all('sent')[0].value.what, /^The question who is there/);
  a.type('One sentence', 'x'.repeat(500));
  assert.ok(a.read().includes('x'.repeat(60)) && !a.read().includes('x'.repeat(61)));
  a.click('Send this card and go in');
  await a.sees('You are in The Corner, as Ada.');
  assert.deepEqual(a.box.all('world')[0].value.card, { name: 'Ada', look: a.box.all('world')[0].value.card.look, line: 'x'.repeat(60) });
  assert.equal(a.box.all('world')[0].value.card.look.topStyle, 'coat');
  assert.equal(a.place.home.note, 'You are in The Corner');
});

test('a double click goes in once', async () => {
  const there = await world(), a = visitor();
  a.type('Address', here(there)); a.click('Look who is there'); a.click('Look who is there');
  await a.sees('What this world gets');
  const go = a.click.bind(a, 'Send this card and go in');
  go(); assert.throws(go, /no link/);
  await a.sees('You are in The Corner');
  await sleep(50);
  assert.equal(there.streets.people, 1);
  assert.equal(a.box.all('sent').filter(({ id }) => id.startsWith('world/')).length, 1);
});

test('whoever wants little movement gets figures whose slips keep still', async () => {
  const there = await world();
  for (const calm of [true, false]) { const a = visitor({ calm }); await a.goIn(here(there), 'Ada'); assert.equal(a.drawn.calm, calm); }
});

test('two people meet: they turn to each other, talk within twelve metres, wave', async () => {
  const there = await world(), [a, b] = await meeting(there);
  assert.deepEqual({ ...b.before('Ada').about(true), links: undefined }, { kind: 'person', verb: 'Talk to', title: 'Ada', line: 'Counts paving stones', links: undefined });
  assert.deepEqual(b.before('Ada').about(true).links.map(({ act }) => act), ['muted', 'shut', 'friend']);
  assert.deepEqual(b.before('Ada').about(false).links, []);
  await a.told_('Bo has come into your street.');
  assert.deepEqual(a.paper.uses.say('  good   morning '), { ok: true, text: 'good morning' });
  await until(() => b.heard.length);
  assert.deepEqual(b.heard, [{ name: 'Ada', text: 'good morning', mine: false }]);
  assert.deepEqual(a.paper.uses.people().map(({ name }) => name), ['Bo']);
  assert.deepEqual(a.paper.uses.wave(), { ok: true });
  assert.equal(a.paper.uses.say('   ').ok, false);
  b.stand(0, -60);
  await until(() => a.paper.uses.people().some(({ z }) => z < -50));
  assert.match(a.paper.uses.say('are you there').message, /within 12 metres/);
  b.stand(0, 5000); await sleep(250);
  assert.ok(a.before('Bo'), 'whoever is where no street is stays where they were last seen, and is not put out for it');
  assert.equal(there.streets.people, 2);
});

test('hear no more of somebody, and undo it; the other one does not notice', async () => {
  const there = await world(), [a, b] = await meeting(there);
  b.before('Ada').act('muted');
  await b.told_('You hear no more of Ada');
  assert.equal(b.before('Ada').about(true).line, 'You hear nothing of them');
  a.paper.uses.say('psst'); await sleep(80);
  assert.deepEqual(b.heard, []);
  assert.ok(a.before('Bo'), 'still there');
  await b.told.at(-1).action.run();
  await sleep(1400); a.paper.uses.say('again');
  await until(() => b.heard.length);
  assert.equal(b.box.all('met').length, 0, 'nothing is kept about somebody of whom there is nothing to keep');
});

test('the door is shut for both, stays shut, and can be opened on the page', async () => {
  const there = await world(), [a, b] = await meeting(there);
  b.before('Ada').act('shut');
  await until(() => !b.before('Ada') && !a.before('Bo'));
  await sleep(20);
  assert.deepEqual(a.told.map(({ text }) => text).filter((text) => !/^You are in |has come into your street/.test(text)), [], 'Ada is not told');
  assert.match(b.read(), /Ada The Corner The door is shut, for both of you. Open it/);
  assert.match(b.read(), /Whoever comes back as a stranger, or looks on without a card, is not recognised/);
  b.click('Step out for now'); await b.sees('Nobody else is in your city');
  b.click('Go in'); await b.sees('What this world gets'); b.click('Send this card and go in'); await b.sees('You are in');
  b.stand(0, 2); a.stand(0, 0); await sleep(150);
  assert.ok(!b.before('Ada') && !a.before('Bo'), 'also after coming back');
  b.click('Open it');
  a.stand(0, 0.5); b.stand(0, 1.5);
  await until(() => { a.stand(0, 0.5 + Math.random()); b.stand(0, 2.5 + Math.random()); return b.before('Ada') && a.before('Bo'); });
});

test('the world is gone for a moment: a door can be shut all the same, and whoever stood there is gone', async () => {
  const folder = room('door-shut'), there = await world({ folder }), [a, b] = await meeting(there);
  await there.close(); await b.sees('cannot be reached');
  assert.ok(b.before('Ada'), 'during a short break the others stay where they were');
  await b.before('Ada').act('shut');
  assert.ok(!b.before('Ada'));
  await world({ folder, port: there.port });
  await until(() => a.part.going.at.state === 'in' && b.part.going.at.state === 'in');
  for (let i = 0; i < 5; i++) { a.stand(0, i / 10); b.stand(0, 2 + i / 10); await sleep(60); }
  assert.ok(!b.before('Ada') && !a.before('Bo'), 'the world has heard of it with the greeting');
});

test('two questions one after the other: the late answer to the first does not take the place of the second', async () => {
  const there = await world(), a = visitor(), old = { type: 'looked', address: 'wss://old.example', name: 'The Old One', people: 0, unseen: 0, days: 30 };
  a.type('Address', 'old.example'); a.click('Look who is there');
  a.type('Address', here(there)); a.click('Look who is there');
  a.part.page.tell(old);
  assert.ok(!a.read().includes('The Old One'));
  await a.sees('What this world gets');
  a.part.page.tell(old);
  assert.ok(a.read().includes('The Corner at') && !a.read().includes('The Old One'));
});

test('a friend is kept, named when they come, and is one no more after a second click', async () => {
  const there = await world(), [a, b] = await meeting(there);
  b.click('Keep as a friend');
  await until(() => b.box.all('met')[0]?.value.friend);
  assert.match(b.read(), /A friend: you come into the same street/);
  a.click('Step out for now'); await until(() => !b.before('Ada'));
  await a.goIn(here(there), 'Ada'); a.stand(0, 1);
  await b.told_('A friend has come into your street: Ada.');
  b.click('Not any more');
  assert.equal(b.box.all('met').length, 0);
  await b.before('Ada').act('muted'); await b.before('Ada').act('friend');
  assert.equal(b.before('Ada').about(true).line, 'A friend', 'one hears one\'s friends');
});

test('without a card: grey shapes one cannot turn to, and nobody hears', async () => {
  const there = await world(), a = visitor(), b = visitor();
  await a.goIn(here(there), 'Ada'); await b.goIn(here(there), undefined, { card: false });
  const [ofA, ofB] = [a, b].map(({ lines: [line] }) => { const { send } = line, steps = []; line.send = (data) => { if (typeof data !== 'string') steps.push(data); send(data); }; return steps; });
  a.stand(0, 0); b.stand(3, 3);
  await b.sees('One person is in your street, as a grey shape');
  await until(() => b.paper.uses.people().length);
  assert.deepEqual([ofA.length > 0, ofB.length], [true, 0], 'where they walk does not even reach their own server');
  assert.deepEqual([...b.things].map(({ name }) => name), ['the visitors\' book']);
  assert.match(b.paper.uses.say('hello').message, /without a card/);
  await a.sees('Somebody looks on without a card.');
  assert.deepEqual(b.box.all('world')[0].value.card, null);
  b.click('Show a card'); await b.sees('What this world gets');
});

test('other clothes than on the card: the others see the old ones until the visitor sends the new ones', async () => {
  const there = await world(), [a, b] = await meeting(there);
  a.memory.look = { topStyle: 'puffer' };
  assert.match(a.read(), /You wear other clothes than on your card/);
  a.click('Send the new card');
  await until(() => [...b.part.people.people.values()][0].look.topStyle === 'puffer');
  await until(() => !a.read().includes('You wear other clothes'));
  a.click('Change your card'); a.type('Your name', 'Ada the Second'); a.click('Send this card');
  await until(() => b.before('Ada') === undefined || b.read().includes('Ada the Second'));
  assert.match(b.read(), /Ada the Second/);
  await a.sees('as Ada the Second.');
});

test('leaving for good: the receipt stands on the page, and the world is gone from the list', async () => {
  const there = await world(), a = visitor();
  await a.goIn(here(there), 'Ada');
  a.click('Leave for good'); assert.match(a.read(), /signed "forget me"/);
  a.click('Leave for good', true);
  await a.sees('It has signed on');
  assert.match(a.read(), /"what":"forgotten"/);
  assert.ok(!a.read().includes('Worlds you have been in'));
  assert.match(a.read(), /Closed envelopes of clubs go after 30 days\. It cannot open them; whoever runs it could note from which internet address they came\./);
  a.click('Take this out of your city');
  assert.ok(!a.read().includes('Left for good'));
});

test('a world that does not answer: the answer stands where the question was, and one can go without a receipt', async () => {
  const there = await world(), a = visitor();
  await a.goIn(here(there), 'Ada'); a.click('Step out for now');
  await there.close(); await sleep(30);
  a.click('Go in'); await a.sees('Nobody answers at');
  const read = a.read();
  assert.ok(read.indexOf('Nobody answers at') > read.indexOf('Worlds you have been in'));
  a.click('Leave for good'); a.click('Leave for good', true);
  await a.sees('Leave without a receipt');
  a.click('Leave without a receipt');
  await a.sees('whether it has forgotten you nobody can say');
  a.click('127.0.0.1:8790'); // nobody has opened one there in a test, or somebody has: both get an answer
  for (const wrong of ['', 'ftp://x', 'http://a b', 'x'.repeat(5000), '<b>']) { a.type('Address', wrong); a.click('Look who is there'); assert.ok(!a.read().includes('Asking x'), wrong); }
});

test('the city\'s own program ends and comes back: so does the visit, with the same card and nothing else', async () => {
  const there = await world(), a = visitor();
  await a.goIn(here(there), 'Ada', { sentence: 'Here again' });
  a.click('Change your card'); a.type('Your name', 'Ada the Second'); a.click('Send this card'); await a.sees('The others see your new card');
  a.halt();
  await a.sees('Your own city does not answer just now');
  assert.match(a.paper.uses.say('hello').message, /cannot be reached just now/);
  a.startAgain();
  await until(() => a.part.going.at.state === 'in');
  assert.equal(there.streets.people, 1);
  await until(() => a.box.all('world')[0].value.last);
  assert.deepEqual([a.box.all('world')[0].value.card.name, a.box.all('world')[0].value.card.line], ['Ada the Second', 'Here again']);
});

test('the vault is emptied while the visitor is in a world: they are out of it, and stay out', async () => {
  const there = await world(), a = visitor();
  await a.goIn(here(there), 'Ada');
  const id = there.address;
  a.box.empty(); a.box.remove('world', id); // the page is told
  await until(() => there.streets.people === 0);
  await a.sees('Nobody else is in your city');
  a.halt(); a.startAgain(); await sleep(900);
  assert.equal(there.streets.people, 0);
});

test('the vault is emptied while the city\'s own program is away: the page does not go back in with the old card', async () => {
  const there = await world(), a = visitor();
  await a.goIn(here(there), 'Ada');
  a.halt(); a.box.empty();
  await until(() => there.streets.people === 0);
  a.startAgain(); await sleep(900);
  assert.deepEqual([there.streets.people, a.part.going.at.state], [0, 'out']);
});

test('nothing is kept when the source is switched off, and the city says so', async () => {
  const there = await world(), [, b] = await meeting(there);
  const { put } = b.box;
  b.box.put = (entry) => (entry.kind === 'met' ? null : put(entry));
  b.before('Ada').act('shut');
  await b.told_('your vault does not keep it');
});

test('a second look: the last world is named, but the city goes nowhere by itself', async () => {
  const there = await world(), box = vault(), a = visitor({ box });
  await a.goIn(here(there), 'Ada'); a.click('Step out for now'); await sleep(30);
  const b = visitor({ box });
  assert.match(b.told[0].text, /Last time you were in The Corner/);
  assert.equal(b.lines.length, 0);
  assert.equal(b.place.home.note, 'You are in no world just now');
  b.told[0].action.run(); await b.sees('What this world gets');
  assert.match(b.read(), /\[Your name there: Ada\]/);
  assert.equal(there.streets.people, 0);
});

test('the invented visitor: the real vault takes every entry, and the page shows them', async () => {
  const part = await createVaultPart({ demo: true, log: (text) => { throw new Error(text); } }), real = part.vault ?? part;
  const all = typeof real.all === 'function' ? real : await real, named = ({ value }) => value.name ?? value.to;
  for (const entry of demo(Date.now())) assert.ok(all.all(entry.kind).some((kept) => named(kept) === named(entry)), `${entry.kind}: ${named(entry)}`); // other parts add theirs
  const box = vault(); for (const entry of demo(Date.now())) box.put(entry);
  const a = visitor({ box }), read = a.read();
  for (const words of ['The Invented Corner', 'Invented Juno', 'Invented Moss', 'Invented Tilda', 'It has signed on']) assert.ok(read.includes(words), words);
  await part.close?.();
});

test('clothes and numbers in words', () => {
  assert.equal(clothesIn({}), 'Hoodie, jeans, short hair');
  assert.equal(clothesIn({ hair: 'part', beard: 'short', glasses: 'round', hat: 'cap', topStyle: 'puffer', bottomStyle: 'chinos' }), 'Quilted jacket, chinos, side parting, short beard, round glasses, cap');
  assert.equal(clothesIn({ hair: 'none' }), 'Hoodie, jeans, no hair');
  assert.equal(clothesIn({ hair: 'sweep' }), 'Hoodie, jeans, swept back hair');
  assert.ok(sameLook({}, null) && !sameLook({ top: '#112233' }, {}));
  assert.equal(lookOn(1), 'One more looks on without a card.');
  assert.equal(lookOn(3, false), 'Three look on without a card.');
});

test('whom the visitor knows there: the page counts them, says why, and one tick leaves the friends out for this visit', async () => {
  const there = await world({ perAddress: 50 }), [, b] = await meeting(there);
  const c = visitor(); await c.goIn(here(there), 'Cy'); c.stand(0, 1); b.stand(0, 2);
  await until(() => b.before('Cy') && b.before('Ada'));
  await b.before('Ada').act('friend');
  await b.told_('Ada is kept as a friend. When both of you come here again, you come into the same street: for that The Corner is told that you know Ada, the next time you go in.');
  await b.before('Cy').act('shut');
  await b.told_('Cy is not told why. The Corner is told, because it has to keep you apart.');
  b.click('Step out for now'); b.click('Go in'); await b.sees('What this world gets');
  assert.match(b.read(), /And whom you know there: that you know one person there, so that it puts you in the same street, and that you have shut the door on one, so that it keeps you apart\./);
  assert.match(b.read(), /\[x\] Tell it whom I keep as a friend there/);
  assert.match(b.read(), /The doors you have shut always go along: otherwise they would stand open/);
  b.tick('Tell it whom I keep as a friend there', false);
  assert.match(b.read(), /And whom you know there: that you have shut the door on one person there, so that it keeps you apart\./);
  b.click('Send this card and go in'); await b.sees('You are in ');
  const visits = () => b.box.all('sent').filter(({ id }) => id.startsWith('world/')).map(({ value }) => value.what);
  assert.equal(visits().length, 2);
  assert.match(visits()[0], /Also that you have shut the door on one person there\./, 'and that is what went out');
  b.click('Step out for now'); b.click('Go in'); await b.sees('What this world gets');
  assert.match(b.read(), /\[x\] Tell it whom/, 'the tick was for that visit');
  b.click('Send this card and go in'); await b.sees('You are in ');
  assert.equal(visits().length, 3);
  assert.match(visits()[0], /Also that you know one person there and have shut the door on one\./);
});

test('on the page as in the street: the sentence after it says what the world learns, and only that world learns it', async () => {
  const there = await world(), other = await world({ name: 'The Other' }), [, b] = await meeting(there), sent = [];
  const { ask } = b.part.going; b.part.going.ask = (what, more) => { if (what === 'shut') sent.push(more); return ask(what, more); };
  b.click('Keep as a friend');
  await b.sees('for that The Corner is told that you know Ada, the next time you go in');
  assert.deepEqual(sent, [], 'and not a moment earlier');
  const { key, name, line } = [...b.part.people.people.values()][0];
  await b.before('Ada').act('shut');
  assert.equal(sent.length, 1);
  b.click('Step out for now');
  await b.goIn(here(other), 'Bo');
  assert.ok(!/whom you know there/i.test(b.read()));
  b.click('Open it');
  await b.sees('The door between you and Ada is open again.');
  assert.deepEqual([sent.length, name, key.length, line], [1, 'Ada', 43, 'Counts paving stones'], 'the world the visitor is in now hears nothing of somebody from another one');
});

test('a stranger who calls themselves a friend is not announced as one', async () => {
  const there = await world(), a = visitor(), b = visitor();
  await a.goIn(here(there), 'Ada'); await b.goIn(here(there), 'your friend Bo');
  a.stand(0, 0); b.stand(0, 2);
  await a.told_('your friend Bo has come into your street.');
  assert.ok(!a.told.some(({ text }) => /^(A|Your) friend/.test(text)));
});
