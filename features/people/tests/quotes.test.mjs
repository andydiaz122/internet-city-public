import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chooseQuote, factsOf, against, QUOTING } from '../quotes.js';

const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const NOW = Date.parse('2026-12-23T12:00:00Z'), DAY = 864e5; let count = 0;
const post = (text, more = {}) => { count += 1; return { id: `p${count}`, source: 'test', url: `https://example.org/${count}`, author: { name: 'Harbour Museum' }, text, time: new Date(NOW - 5 * DAY).toISOString(), counts: {}, links: [], images: [], ...more }; };
const GOOD = 'Many old harbours are round because the ships had to turn in them without the wind.';
const say = (list, options = {}) => chooseQuote(list, { now: NOW, ...options });

test('a whole own post is shown as it is', () => {
  const p = post(GOOD), r = say([p]);
  assert.equal(r.post, p);
  assert.match(r.why, /^[^!\u2014\u2013]+\.$/);
  assert.equal(say([]), null);
});

test('no reply, no repost, nothing with a label, a warning, a note or a cut', () => {
  for (const more of [{ reply: true }, { repost: true }, { labels: ['graphic-media'] }, { sensitive: true }, { note: 'This post has a warning.' }, { cut: true }, { visibility: 'private' }, { quote: post(GOOD) }, { url: '' }, { time: '' }, { time: 'some day' }]) assert.equal(say([post(GOOD, more)]), null, JSON.stringify(Object.keys(more)));
  for (const text of [`@friend ${GOOD}`, `RT ${GOOD}`]) assert.equal(say([post(text)]), null, text);
});

test('nothing sensitive', () => {
  for (const text of ['The hospital has treated many people with cancer in this town for years.', 'He died in the house where he was born, and the garden is still there.', 'The war has destroyed most of the old harbour and its many houses.', 'The church has had the same bells for more than two hundred years.', 'The president has said that the election is the most important one for us.', 'Many refugees have come to this harbour from the other side of the sea.', 'The police have found the painting that was stolen from the museum.', 'The cops closed the street, and nobody was told why.', 'The earthquake has changed the way that people build houses in this town.', 'Bitcoin is one of the ways in which people have lost their savings.', 'Sex is one of the things that the old books are never open about.', 'Racism is a part of the history of this harbour that many have forgotten.']) { assert.equal(say([post(text)]), null, text); assert.equal(against(factsOf(post(text)), QUOTING), 'sensitive', text); }
});

test('nothing that needs a picture, a thread, a link, a day or an account', () => {
  for (const text of [`${GOOD} \u{1F447}`, `1/5 ${GOOD}`, `${GOOD} More in the thread.`, `Look at this photo. ${GOOD}`, `https://example.org/harbour ${GOOD}`, `${GOOD} It is open today.`, `${GOOD} It is on Sunday.`, `${GOOD} It was found by @someone.`]) assert.equal(say([post(text)]), null, text);
  for (const more of [{ card: { url: 'https://example.org/a', title: 'Harbours' } }, { links: [{ url: 'https://example.org/a', text: 'harbours' }] }]) assert.equal(say([post(GOOD, more)], { tuning: { link: 'none' } }), null);
});

test('a short line in plain English is a line, with or without the mark of the network', () => {
  for (const text of ['She never told them what she saw there.', 'He built the first one out of wood.', 'My grandmother kept her recipes in a shoe box.', 'They left before the ice came.', 'If he had wings, she had nets.']) for (const lang of [undefined, 'en']) assert.equal(against(factsOf(post(text, { lang })), QUOTING), null, text);
  for (const text of ['Der Hafen war in alten Zeiten rund und tief.', 'El puerto era redondo en los tiempos antiguos.', 'Le port est rond depuis des siècles.', 'Il porto era rotondo nei tempi antichi.', 'De haven is in de oude tijd rond gebouwd.', 'Havnen var rund for at have plads til skibene.']) assert.equal(against(factsOf(post(text)), QUOTING), 'not English', text);
});

test('no scraps, no other language, nothing too long', () => {
  for (const text of ['Harbour, 1852', 'Wow.', 'Viele alte Häfen sind rund, weil die Schiffe darin ohne Wind wenden mussten.', `${GOOD} `.repeat(12)]) assert.equal(say([post(text)]), null, text.slice(0, 40));
});

test('never the same twice, by id, by address or by words', () => {
  const a = post(GOOD), again = post(`${GOOD} #harbour`.replace(' #harbour', '')), b = post('Every rope in the harbour has a name, and most of them are older than the ships.');
  assert.equal(say([a], { shown: [a.id] }), null);
  assert.equal(say([a], { shown: new Set([a.url]) }), null);
  assert.equal(say([a, again], { shown: [a.id] }), null);
  assert.equal(say([a, b], { shown: [a.id] }).post, b);
});

test('rather the timeless than the newest; among equals the newest', () => {
  const news = post('We have released version 4.2 of the harbour map, and it has all the new boats.', { time: new Date(NOW - DAY).toISOString() }), old = post(GOOD, { time: new Date(NOW - 300 * DAY).toISOString() }), older = post('Every rope in the harbour has a name, and most of them are older than the ships.', { time: new Date(NOW - 400 * DAY).toISOString() });
  assert.equal(say([news, older, old]).post, old);
  assert.equal(say([news, older, old], { tuning: { order: 'newest' } }).post, news);
});

test('a post from the future is not there yet', () => {
  const p = post(GOOD, { time: new Date(NOW + DAY).toISOString() });
  assert.equal(say([p]), null);
  assert.equal(say([p], { now: new Date(NOW + 2 * DAY) }).post, p);
});

test('about only orders, it never opens the mouth', () => {
  const rope = post('Every rope in the harbour has a name, and most of them are older than the ships.', { time: new Date(NOW - 400 * DAY).toISOString() }), a = post(GOOD), bad = post('The new rope shop is open today.');
  assert.equal(say([a, rope]).post, a);
  assert.equal(say([a, rope], { about: 'rope making' }).post, rope);
  assert.equal(say([bad], { about: 'rope shop' }), null);
});

test('a link after the last word may stay, one inside may not, and nothing that wants something from the reader', () => {
  const linked = post(`${GOOD} https://example.org/harbour`), inside = post('Many old harbours are round, as https://example.org/harbour has shown for the ships.'), call = post('Join us and see why many old harbours are round, because it is the best tour.');
  assert.equal(say([linked]).post, linked);
  assert.equal(say([inside]), null);
  assert.equal(say([call]), null);
  assert.equal(say([call], { tuning: { calls: false } }).post, call);
  assert.equal(say([linked], { tuning: { link: 'none' } }), null);
  assert.match(say([linked]).why, /needs no picture, belongs to no particular day and asks for nothing\.$/);
  assert.match(say([linked], { tuning: { calls: false } }).why, /no particular day\.$/);
});

test('nothing handed in is changed and the order of the list does not matter', () => {
  const list = freeze([post('We have released version 4.2 of the harbour map, and it has all the new boats.'), post(GOOD), post('Every rope in the harbour has a name, and most of them are older than the ships.', { time: '2026-01-01T00:00:00Z' })]), shown = freeze([]), before = JSON.stringify(list);
  const r = say(list, { shown, tuning: freeze({ most: 400 }) });
  assert.equal(JSON.stringify(list), before);
  assert.equal(say([...list].reverse(), { shown }).post, r.post);
});

test('wrong input is an error', () => {
  for (const list of [undefined, null, {}, 'post']) assert.throws(() => say(list), TypeError);
  assert.throws(() => say([{ id: 'x' }]), TypeError);
  assert.throws(() => chooseQuote([post(GOOD)], {}), TypeError);
  assert.throws(() => chooseQuote([post(GOOD)], { now: 'some day' }), TypeError);
  assert.throws(() => say([], { tuning: { longest: 1 } }), RangeError);
  assert.throws(() => say([], { tuning: { order: 'loudest' } }), RangeError);
  assert.throws(() => say([], { tuning: { link: 'yes' } }), RangeError);
});

test('the module imports nothing and needs no page, no clock and no chance', () => {
  const code = readFileSync(new URL('../quotes.js', import.meta.url), 'utf8');
  assert.doesNotMatch(code, /^import |\bimport\(|Date\.now|Math\.random|\bdocument\.|\bwindow\.|localStorage|fetch\(/m);
});

test('what the lists did not know before they met real posts: health, politics, countdowns, and lines that point at something', () => {
  const kept = (text) => { const facts = factsOf(post(text)); assert.ok(against(facts, QUOTING), `would be said: ${text}`); assert.equal(say([post(text)]), null, text); };
  for (const text of ['The museum lends its lamps to everybody, also to persons with disabilities.', 'The keeper had the flu for a month and nobody lit the lamp.', 'A clinical study of the lamp was made by the people of the harbour.', 'Two midwives lived in the tower and they knew every ship.',
    'A bipartisan group has found a home for the old lamp of the harbour.', 'The mayor lit the lamp and then he went home by boat.', 'The lamp was lost, and a man was charged with theft in the end.', 'Under the Lamp Act of 1923 every tower must have two keepers.',
    'There are 12 days on the clock and then it is Day 14 for the lamp.', 'Only 9days are left until the old lamp is lit once more.', 'The forecast for the harbour has wind from the west and a high sea.', 'The lamp burns longest on Christmas Eve, and the keeper stays up for it.']) kept(text);
  for (const text of ['The result, which the keeper wrote down, is older than the tower.', 'It is a satellite image of the harbour with all of its lamps.', 'If you want to see the lamp, avoid these ships and their smoke.']) kept(text);
});
test('the new words do not silence what is harmless', () => {
  for (const text of ['Every tower has a lamp of its own, and sailors know them by their rhythm.', 'The keepers wrote down the weather every hour for a hundred and six years.', 'A foghorn can be heard twenty miles away when the air is still and cold.']) assert.ok(say([post(text)]), text);
});
