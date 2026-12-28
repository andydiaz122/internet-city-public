import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { ELSE } from '../choose.js';
import { alike, chooseDay, closeDay, handful, openDay, remember } from '../day.js';
import { isFilm, once, tidy } from '../item.js';
import { CORNERS, placesOf } from '../places.js';
import { ruleAbout, whoOf, wishesFrom } from '../wishes.js';
import { inventedShelves } from './invented.mjs';

const { shelves } = JSON.parse(fs.readFileSync(new URL('../data/shelves.json', import.meta.url), 'utf8')), NOW = Date.UTC(2026, 11, 23, 12), DAY = '2026-12-23';
const items = inventedShelves(shelves, NOW).flatMap((s) => s.items).map(tidy), places = placesOf(CORNERS);
const wishes = (rules = [], more = {}) => wishesFrom({ rules: [...['space', 'history', 'projects'].map(ruleAbout.more), ...rules].map((value, i) => ({ id: `r${i}`, at: NOW, value })), ...more });
const first = (w = wishes(), o = {}) => chooseDay({ items, places, wishes: w, seen: [], day: DAY, seed: 'test', ...o });

test('fifteen places are filled, eleven with what was asked for and four by lot, and every one says why', () => {
  const { hung } = first();
  assert.equal(hung.length, 15);
  assert.equal(hung.filter((x) => x.share === ELSE).length, 4);
  for (const x of hung) assert.ok(x.share === ELSE ? !/You asked/.test(x.why) : x.why === `You asked for ${x.item.subject}.`, `${x.share}: ${x.why}`);
  assert.equal(new Set(hung.map((x) => x.item.id)).size, 15);
  assert.equal(new Set(hung.map((x) => whoOf(x.item).name)).size, 15);
});

test('on the stalls only what somebody has made', () => assert.ok(first().hung.filter((x) => x.place.kind === 'stall').every((x) => x.item.kind === 'product')));

test('asking again on the same day gives the same street', () => assert.deepEqual(closeDay(first()), closeDay(first())));

test('“less of this” changes that one poster and leaves the other fourteen where they are', () => {
  const before = first();
  for (const gone of before.hung) {
    const after = first(wishes([ruleAbout.author(gone.item)]), { before });
    const same = after.hung.filter((x) => before.hung.some((y) => y.place.id === x.place.id && y.item.id === x.item.id));
    assert.equal(same.length, 14, gone.place.id);
    const now = after.hung.find((x) => x.place.id === gone.place.id);
    assert.ok(now && now.item.id !== gone.item.id, gone.place.id);
    assert.notEqual(whoOf(now.item).name, whoOf(gone.item).name);
    assert.equal(now.share, gone.share, 'the place keeps its part in the street');
    assert.deepEqual(after.gone, [gone.item.id]);
  }
});

test('what was sent away does not come back on the same day, even after the rule is taken back', () => {
  let state = first();
  const away = [];
  for (let i = 0; i < 6; i++) { const x = state.hung[0]; away.push(x.item.id); state = first(wishes([ruleAbout.author(x.item)]), { before: state }); assert.ok(!away.includes(state.hung[0].item.id)); }
  assert.ok(!first(wishes(), { before: state }).hung.some((x) => away.includes(x.item.id)));
});

test('nothing about a subject any more: all its posters are filled with something else at once', () => {
  const before = first(), after = first(wishes([ruleAbout.subject('history', '2027-01-06')]), { before });
  assert.ok(before.hung.some((x) => x.item.subject === 'history'));
  assert.ok(!after.hung.some((x) => x.item.subject === 'history'));
  assert.equal(after.hung.length, 15);
});

test('when nothing fits, a place stays empty and is not filled with something else', () => {
  const few = items.filter((i) => i.subject === 'space').slice(0, 2), { hung } = chooseDay({ items: few, places, wishes: wishes(), seen: [], day: DAY, seed: 'test' });
  assert.ok(hung.length > 0 && hung.length <= 2, String(hung.length));
  assert.deepEqual(chooseDay({ items: [], places, wishes: wishes(), seen: [], day: DAY, seed: 'test' }).hung, []);
});

test('empty places are filled when more has come, and what hangs stays', () => {
  const few = items.filter((i) => i.subject === 'space').slice(0, 2), before = chooseDay({ items: few, places, wishes: wishes(), seen: [], day: DAY, seed: 'test' }), after = first(wishes(), { before });
  for (const x of before.hung) assert.ok(after.hung.some((y) => y.item.id === x.item.id && y.place.id === x.place.id));
  assert.ok(after.hung.length > before.hung.length);
});

test('a kept choice comes back as it was, and one from yesterday or full of nonsense does not', () => {
  const choice = first(), value = JSON.parse(JSON.stringify(closeDay(choice)));
  assert.deepEqual(closeDay(openDay(value, DAY, places)), value);
  assert.equal(openDay(value, '2026-12-24', places), null);
  assert.equal(openDay(undefined, DAY, places), null);
  assert.equal(openDay({ day: DAY, places: 'x' }, DAY, places), null);
  assert.equal(openDay({ day: DAY, places: [{ place: 'nowhere', item: 1 }, null] }, DAY, places), null);
  assert.deepEqual(openDay({ day: DAY, places: [] }, DAY, places), { day: DAY, hung: [], gone: [] });
});

test('items from outside are cut to what a poster can hold, and lose what is dangerous or missing', () => {
  const good = { id: '1', shelf: 's', title: '  Two\n words ', url: 'https://a.example/1', at: '2026-12-22', author: 'Ada' };
  assert.equal(tidy(good).title, 'Two words');
  assert.equal(tidy({ ...good, url: 'javascript:alert(1)' }), null);
  assert.equal(tidy({ ...good, title: '   ' }), null);
  assert.equal(tidy(null), null);
  assert.equal(tidy({ ...good, at: 'yesterday-ish' }).at, undefined);
  assert.equal(tidy({ ...good, image: 'data:image/png;base64,xx' }).image, undefined);
  assert.equal(tidy({ ...good, title: 'x'.repeat(5000) }).title.length, 600);
  assert.equal(tidy({ ...good, author: { name: '', handle: '' } }).author, undefined);
  assert.equal(tidy({ ...good, kind: 'virus' }).kind, 'link');
  assert.equal('likes' in tidy({ ...good, likes: 9000 }), false);
});

test('what nobody would want to meet unasked does not hang in a street, and who somebody is never keeps a poster away', () => {
  const good = { id: 'one', shelf: 'aeon', title: 'Two words', url: 'https://example.com/a' }, hangs = (more) => Boolean(tidy({ ...good, ...more }));
  // the first of these did hang there, on 23 December 2026
  for (const title of ['Is this a 125-year-old advertisement for dildos?', 'PORNOGRAPHY: a list', 'What the f*ck is this', 'Clusterfuck!', 'Holy sh\u00edt', 'bull-shit jobs', 'F\u200buck', 'The 10 best \uff44\uff49\uff4c\uff44\uff4f\uff53', 'You are all retarded']) assert.equal(hangs({ title }), false, title);
  assert.equal(hangs({ text: 'and then the bitches' }), false);
  assert.equal(hangs({ author: 'Shit Museum' }), false);
  assert.equal(hangs({ author: { name: 'Ada', handle: 'milf.example' } }), false);
  assert.equal(hangs({ url: 'https://de.pornhub.com/view' }), false);
  for (const title of ['Scunthorpe, Essex and Middlesex', 'Moby-Dick, by Herman Melville', 'Dick Van Dyke at 101', 'Hitchcock and the peacock', 'Shiitake for beginners', 'Class assets in assassin games', 'Cumulus over Cumbria', 'Snigger, dagger, and other words', 'Raccoons are flame retardant', 'Spice and spices',
    'Gay and lesbian couples since 2004', 'Queer history of Berlin', 'What trans people ask their doctor', 'Same-sex marriage', 'Sex differences in heart attacks', 'The Sex Disqualification (Removal) Act 1919', 'Breast cancer screening', 'HIV after 45 years', 'Suicide prevention: where to call', 'Naked mole-rats', 'Pussy Riot in court', 'A massacre and who remembers it']) assert.equal(hangs({ title }), true, title);
});

test('what has hung is remembered once each, for sixty days', () => {
  const { hung } = first(), list = remember([{ id: 'old', author: 'x', day: '2026-01-01' }, { id: 'recent', author: 'y', day: '2026-12-01' }, null], hung, DAY);
  assert.deepEqual(list.map((s) => s.id).slice(0, 2), ['recent', hung[0].item.id]);
  assert.equal(list.length, 16);
  assert.equal(remember(list, hung, DAY).length, 16);
  assert.equal(remember('nonsense', hung, DAY).length, 15);
});

test('tomorrow hangs something else', () => {
  const today = first(), tomorrow = chooseDay({ items, places, wishes: wishes(), seen: remember([], today.hung, DAY), day: '2026-12-24', seed: 'test' }), ids = new Set(today.hung.map((x) => x.item.id));
  assert.equal(tomorrow.hung.filter((x) => ids.has(x.item.id)).length, 0);
});

test('how many shelves a subject has is counted, not guessed', () => assert.equal(alike(shelves, 'space'), shelves.filter((s) => s.topic === 'space').length));

test('only addresses that really play on YouTube are films', () => {
  assert.deepEqual(['https://www.youtube.com/watch?v=abc', 'https://youtu.be/abc', 'https://m.youtube.com/shorts/abc'].map(isFilm), [true, true, true]);
  assert.deepEqual(['https://www.youtube.com/@somebody', 'https://youtube.com.evil.example/watch?v=1', 'https://youtu.be/', 'nonsense', ''].map(isFilm), [false, false, false, false, false]);
});

test('an address or a list that is too long for the vault is not kept', () => {
  assert.equal(tidy({ id: '1', shelf: 's', title: 'A', url: `https://a.example/${'x'.repeat(3000)}` }), null);
  const many = Array.from({ length: 3000 }, (_, i) => ({ id: `${'n'.repeat(80)}${i}`, author: 'somebody.example', day: '2026-12-20' })), list = remember(many, first().hung, DAY);
  assert.ok(JSON.stringify(list).length <= 150_000);
  assert.equal(list.at(-1).day, DAY, 'the newest stay');
  assert.ok(list.length > 500);
});

test('chosen is from everything about the visitor’s subjects and a dozen of each other one, first what has not hung yet', () => {
  const art = items.filter((i) => i.subject === 'art'), list = handful(items, wishes(), art.slice(0, art.length - 12), 'x'), of = (subject) => list.filter((i) => i.subject === subject);
  assert.equal(of('space').length, items.filter((i) => i.subject === 'space').length);
  assert.ok(art.length > 24);
  assert.deepEqual(new Set(of('art').filter((i) => i.kind !== 'product').map((i) => i.id)), new Set(art.slice(-12).filter((i) => i.kind !== 'product').map((i) => i.id)));
  for (const subject of new Set(items.map((i) => i.subject))) if (!['space', 'history', 'projects'].includes(subject)) assert.ok(of(subject).filter((i) => i.kind !== 'product').length <= 12, subject);
});

test('what lies on two shelves hangs once: the same address, or the same title', () => {
  const one = (id, title, url) => tidy({ id, shelf: id, title, url, author: `${id}.example` });
  const list = once([one('a', 'The village that prints its own news', 'https://news.example/1'), one('b', 'Our village', 'http://www.news.example/1/'), one('c', 'The Village that prints its own news.', 'https://other.example/2'), one('d', 'Snow', 'https://x.example/1'), one('e', 'Snow', 'https://x.example/2')]);
  assert.deepEqual(list.map((i) => i.id), ['a', 'd', 'e'], 'a short title is no proof');
});
test('a place that is filled again never gets what already hangs elsewhere, under whatever name', () => {
  const before = first(), kept = before.hung.slice(1), twins = kept.map((x) => ({ ...x.item, id: `twin ${x.item.id}`, author: { name: `Twin ${x.item.id}`, handle: `twin-${x.item.id}.example` } }));
  const next = chooseDay({ items: twins, places, wishes: wishes([ruleAbout.author(before.hung[0].item)]), seen: [], day: DAY, seed: 'test', before });
  assert.equal(next.hung.length, kept.length, 'rather an empty place than the same twice');
});

test('nobody hangs twice in one street, not even when a place is filled again', () => {
  const before = first(), somebody = before.hung[3].item.author, same = items.filter((i) => i.subject === 'space').map((i) => ({ ...i, author: somebody }));
  const next = chooseDay({ items: same, places, wishes: wishes([ruleAbout.author(before.hung[0].item)]), seen: [], day: DAY, seed: 'test', before });
  assert.deepEqual(next.hung.map((x) => x.item.id), before.hung.slice(1).map((x) => x.item.id));
});

test('what a rule forbids by now is not there when the day is opened again, and does not come back today', () => {
  const day = first(), refused = day.hung[2].item, again = openDay(JSON.parse(JSON.stringify(closeDay(day))), DAY, places, wishes([ruleAbout.author(refused)]).rules);
  assert.deepEqual(again.hung.map((x) => x.item.id), day.hung.filter((x) => x.item.id !== refused.id).map((x) => x.item.id));
  assert.deepEqual(again.gone, [refused.id]);
});
