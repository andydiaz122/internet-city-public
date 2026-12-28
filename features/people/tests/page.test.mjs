import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three/webgpu';
import { demo } from '../demo.mjs';
import { create } from '../page.js';
import { DAY, kit, links, pieces, post, press, profile, settle, vault, words } from './pretend.mjs';

const MUSEUM = 'invented:lantern.museum', now = () => Date.now();
/** The whole part in a city without a picture: papers that can be read and clicked, and a street that only remembers who is out. */
async function visit({ me = vault(demo(now())), organisations = [], answers = {}, ask, bodies = true } = {}) {
  const papers = [], told = [], went = [], places = new Map(), asked = []; let shown = null, street = null;
  const sheet = (o) => { const s = { ...o, drawn: 0, redraw() { s.drawn++; }, read: () => o.draw(kit()), card: { title: o.title }, content: { title: o.title } }; papers.push(s); return s; };
  const ui = { card(c) { const old = papers.find((p) => p.card === shown); shown = c; if (old && old.card !== c) old.closed?.(); }, tell: (text) => told.push(text), pages: (_, list) => places.set('pages', list) };
  const travel = { follow: (address) => went.push(address), inner: (name, fn) => places.set(name, fn), show: (door, content) => ({ door, content }), door: (name) => name };
  const city = { me, ui, travel, sheet, home: (line) => places.set('line', line), ask: async (what, query = {}) => { asked.push([what, query.of]); if (ask) return ask(what, query); if (what === 'list') return { organisations, persons: [], from: null }; const a = await answers[query.of]; if (a instanceof Error) throw a; return a ?? profile(query.of, { at: now(), until: now() + DAY }); } };
  const part = await create(city, { street: async (o) => { if (!bodies) throw new Error('planned by this test: no bodies'); street = { ...o, list: [], held: null, group: new Group(), set(list) { street.list = list; }, hold(key) { street.held = key; }, update() {} }; return street; } });
  await settle();
  const [slip, home] = papers;
  return { me, part, slip, home, told, went, places, asked, street: () => street, keys: () => street.list.map((c) => c.key), open: () => shown === slip.card, close: () => ui.card(null) };
}

test('one meets a figure, reads it, finds a post good, and the figure is told to say it', async () => {
  const c = await visit(); assert.equal(c.keys().length, 4); assert.equal(c.street().good(MUSEUM), null);
  c.street().open(MUSEUM); assert.equal(c.open(), true); assert.equal(c.street().held, MUSEUM); assert.match(c.slip.title(), /^Invented Museum .*… \(unclaimed\)$/); const first = words(pieces(c.slip.read(), 'quote')[0]);
  press(c.slip.read(), 'Good, let the figure say it'); await settle(); assert.equal(c.street().good(MUSEUM).text, first); assert.match(words(c.slip.read()), /You found this one good/);
  press(c.slip.read(), 'Take that back'); await settle(); assert.equal(c.street().good(MUSEUM), null);
  c.close(); assert.equal(c.street().held, null); c.street().open('invented:nobody'); assert.equal(c.open(), false);
});
test('"Not this one again" closes the paper, takes the figure away, and a second click does nothing', async () => {
  const c = await visit(); c.street().open(MUSEUM); const drawn = c.slip.read(); press(drawn, 'Not this one again'); press(drawn, 'Not this one again'); c.street().act(MUSEUM, 'never'); await settle();
  assert.equal(c.open(), false); assert.ok(!c.keys().includes(MUSEUM)); assert.equal(c.told.length, 1); assert.match(c.told[0], /does not come again\. You can take that back at internet:\/\/home\/people\./); assert.equal(c.me.all('rule').length, 1);
  const home = c.home.read(); assert.match(words(home), /Added by you: 3/); press(home, 'Let them come again'); await settle(); assert.ok(c.keys().includes(MUSEUM)); assert.match(words(c.home.read()), /Added by you: 4/);
});
test('"Their page" goes there, and for an invented profile it says that there is none', async () => {
  const c = await visit({ me: vault(), organisations: [{ name: 'Invented Museum', network: 'bluesky', handle: 'lanterns.example', fields: [] }] }); c.street().act('bluesky:lanterns.example', 'page'); assert.deepEqual(c.went, ['https://bsky.app/profile/lanterns.example']);
  const d = await visit(); d.street().act(MUSEUM, 'page'); assert.deepEqual(d.went, []); assert.match(d.told[0], /is invented, so there is no page/);
});
test('the vault is emptied while the paper about somebody lies open', async () => {
  const c = await visit(); c.street().open(MUSEUM); c.me.empty(); await settle(); assert.deepEqual(c.keys(), []); assert.match(words(c.slip.read()), /not in the street any more/); assert.equal(c.slip.title(), 'Gone'); assert.match(words(c.home.read()), /Out today Nobody\..*Added by you: nobody/);
});
test('somebody is added by typing, once, even when it is clicked twice', async () => {
  const c = await visit({ me: vault() }), type = (text) => pieces(c.home.read(), 'field')[0].onInput(text); type('@ada.example.net'); const drawn = c.home.read(); press(drawn, 'Add this profile'); press(drawn, 'Add this profile'); await settle(30);
  assert.equal(c.me.all('person').length, 1); assert.deepEqual(c.keys(), ['bluesky:ada.example.net']); assert.equal(c.asked.filter(([what]) => what === 'profile').length, 1); assert.match(words(c.home.read()), /Added\. Invented Museum of Lanterns may cross your way from now on\./); assert.equal(pieces(c.home.read(), 'field')[0].value, '');
  press(c.home.read(), 'Ask them to come'); assert.match(words(c.home.read()), /You send it yourself/); press(c.home.read(), 'Remove'); await settle(); assert.equal(c.me.all('person').length, 0); assert.deepEqual(c.keys(), []); assert.match(words(c.home.read()), /is off your list/);
});
test('while a slow network is being asked, a second click changes nothing on the page', async () => {
  let answer; const key = 'bluesky:ada.example.net', c = await visit({ me: vault(), answers: { [key]: new Promise((done) => { answer = done; }) } }); pieces(c.home.read(), 'field')[0].onInput('@ada.example.net'); const drawn = c.home.read(); press(drawn, 'Add this profile'); await settle(3); press(drawn, 'Add this profile'); await settle(3);
  assert.equal(words(pieces(c.home.read(), 'news')), 'Added. The profile is being read.'); assert.match(words(c.home.read()), /Being read just now\./); answer(profile(key, { at: now(), until: now() + DAY })); await settle(); assert.match(words(pieces(c.home.read(), 'news')), /^Added\. Invented Museum/); assert.equal(c.me.all('person').length, 1);
});
test('what cannot be added says why, and what was typed stays', async () => {
  const c = await visit({ me: vault(), answers: { 'bluesky:gone.example.net': new Error('Bluesky does not answer.'), 'bluesky:no.example.net': { away: 'no', words: 'has said no to this city' } } }), add = async (text) => { const f = pieces(c.home.read(), 'field')[0]; f.onInput(text); f.onEnter(text); await settle(30); return words(pieces(c.home.read(), 'news')); };
  assert.match(await add('ada@mail.example.net'), /mail address, so nobody was asked/); assert.equal(pieces(c.home.read(), 'field')[0].value, 'ada@mail.example.net'); assert.equal(c.asked.length, 1, 'only the list');
  assert.match(await add('@gone.example.net'), /could not be read\. Bluesky does not answer\./); assert.match(await add('@no.example.net'), /This profile has said no to this city\. So nobody walks here for it\./); assert.deepEqual(c.keys(), []);
});
test('without the network, and even without the city\u2019s own server, the page stands and says so', async () => {
  const c = await visit({ me: vault(), ask: async () => { throw new Error('The city does not answer.'); } }); assert.deepEqual(c.keys(), []); assert.match(words(c.home.read()), /Nobody\. The city does not answer\./);
});
test('the switch takes everybody off the street and brings them back', async () => {
  const c = await visit(); pieces(c.home.read(), 'check')[0].onChange(false); await settle(); assert.deepEqual(c.keys(), []); pieces(c.home.read(), 'check')[0].onChange(true); await settle(); assert.equal(c.keys().length, 4);
});
test('the page is found under its address, in the list of pages, and on the door at home', async () => {
  const c = await visit(); assert.equal(c.places.get('home')('people', {}).content, c.home.content); assert.equal(c.places.get('home')('goals', {}), null); assert.equal(c.places.get('pages')[0].address, 'internet://home/people'); c.places.get('line').run(); assert.deepEqual(c.went, ['internet://home/people']);
});
test('when no body can be made, the page at home still says who would be out and lets one add and remove', async () => {
  const warn = console.warn, said = []; console.warn = (text) => said.push(text);
  try { const c = await visit({ bodies: false }); assert.match(words(c.home.read()), /Out today .*Invented Museum of Lanterns/); c.part.update(1, 1); c.part.update(1, 30); press(c.home.read(), 'Remove'); await settle(); assert.match(words(c.home.read()), /Added by you: 3/); assert.ok(said.some((t) => /no bodies/.test(t)), 'and says why on the console'); } finally { console.warn = warn; }
});
test('notes of other parts do not make this one draw or ask again', async () => {
  const c = await visit(), before = c.home.drawn, asked = c.asked.length; await c.me.put('note', { text: 'somebody else\u2019s' }, { id: 'diary' }).saved; await settle(); assert.equal(c.home.drawn, before); assert.equal(c.asked.length, asked);
  for (let t = 1; t < 100; t++) c.part.update(1, t); await settle(); assert.equal(c.me.all('note').find((e) => e.id === 'people met').value.days[0].keys.length, 4); assert.ok(links(c.home.read()).length); assert.equal(post('x').text, 'x');
});
