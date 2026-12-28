import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, layout, wordsOn } from '../boardText.js';
import { BOARD, createBoards } from '../boards.js';
import { drawCard, postsOf, titleOf } from '../card.js';
import { codeOf } from '../claim.js';
import { drawHome, invitation } from '../home.js';
import { DAY, NOON, kit, links, pieces, post, press, profile, words } from './pretend.mjs';

const k = kit(), KEY = 'bluesky:lanterns.example.net';
const lamp = (n, days, more) => post(`Lamp number ${n} floats in a bath of mercury and turns with one finger.`, { id: `p${n}`, time: new Date(NOON - days * DAY).toISOString(), ...more });
const one = (more = {}, rest = {}) => ({ key: KEY, why: 'The lot fell on this profile today.', organisation: true, person: { network: 'bluesky', handle: 'lanterns.example.net', name: 'Invented Museum' }, profile: profile(KEY, { posts: [lamp(1, 1), lamp(2, 2), lamp(3, 3), lamp(4, 4)], ...more }), ...rest });
const card = (state = {}, go = {}) => drawCard(k, { one: one(), chosen: null, good: null, news: '', now: NOON, ...state }, { mark() {}, page() {}, never() {}, whom() {}, ...go });

test('the card says that nobody behind the profile knows about this, before anything they wrote', () => {
  const said = words(card()); assert.match(said, /^This figure stands for a public profile\. The organisation does not know about this city and does not control the figure\./);
  assert.match(words(card({ one: one({}, { organisation: false }) })), /^This figure stands for a public profile\. The person does not know about this city and does not control the figure\./);
  assert.match(words(card({ one: one({ claimed: true }) })), /^This profile is claimed/); assert.doesNotMatch(words(card({ one: one({ claimed: true }) })), /does not know/);
});
test('three posts stand there whole, each with its network, its day and a way to it', () => {
  const drawn = card(), quotes = pieces(drawn, 'quote'); assert.deepEqual(quotes.slice(0, 3).map(words), [1, 2, 3].map((n) => lamp(n, n).text)); assert.equal(quotes.length, 4, 'and what they say about themselves');
  assert.match(words(drawn), /Quoted from Bluesky, 22 December\./); assert.equal(links(drawn).filter((l) => words(l) === 'The post itself').every((l) => l.to === lamp(1, 1).url), true); assert.match(words(drawn), /Read today at 12:00, forgotten tomorrow at 12:00\./);
  const long = 'A very long sentence about lamps that goes on. '.repeat(40).trim(); assert.ok(words(card({ one: one({ posts: [lamp(1, 1, { text: long })] }) })).includes(long), 'never cut in the card');
  assert.match(words(card({ one: one({ posts: [lamp(1, 1, { pictures: 2 })] }) })), /2 pictures belong to it, which only its own page shows/);
});
test('the post the program would choose comes first, with the reason, and with how often that goes wrong', () => {
  const chosen = { post: lamp(4, 4), why: 'Chosen because it asks for nothing.' }, drawn = card({ chosen }); assert.deepEqual(postsOf(one(), chosen).map((p) => p.id), ['p4', 'p1', 'p2']);
  assert.equal(words(drawn).split('Chosen because').length, 2); assert.match(words(drawn), /Chosen because it asks for nothing\. A program chose it, and only about half of such choices are good ones/);
});
test('one post can be found good, and that can be taken back', () => {
  const marked = []; press(card({}, { mark: (p) => marked.push(p?.id ?? null) }), 'Good, let the figure say it', 1); assert.deepEqual(marked, ['p2']);
  const drawn = card({ good: 'p2' }, { mark: (p) => marked.push(p?.id ?? null) }); assert.equal(links(drawn).filter((l) => words(l) === 'Good, let the figure say it').length, 2); press(drawn, 'Take that back'); assert.deepEqual(marked, ['p2', null]);
});
test('a claimed profile that does not want to be quoted is not quoted, and an empty one says why', () => {
  assert.match(words(card({ one: one({ claimed: true, quotes: false, posts: [] }) })), /does not want to be quoted here/); assert.match(words(card({ one: one({ claimed: true, quotes: false, linksOnly: true, posts: [] }) })), /wants only links here/);
  assert.match(words(card({ one: one({ posts: [] }) })), /In case of doubt a figure is silent/); assert.match(words(card({ one: one({ posts: [], about: '' }) })), /What they say about themselves Nothing\./);
  assert.match(words(card({ news: 'The vault is closed.' })), /The vault is closed\./);
});
test('text from outside stays text', () => {
  const evil = '<img src=x onerror=alert(1)> [click](javascript:alert(1)) is what the lamp said.', drawn = card({ one: one({ name: '<b>Museum</b>', about: evil, posts: [lamp(1, 1, { text: evil })] }) });
  assert.equal(pieces(drawn, 'quote').every((q) => typeof q.children[0] === 'string'), true); assert.ok(links(drawn).every((l) => typeof l.to === 'function' || /^https:/.test(l.to)));
});
test('a name without a space can be broken in a narrow window, and no letter of it is lost', () => {
  const name = 'AnInventedSocietyForNamesThatNeverComeToAnEnd', all = [words(card({ one: one({ name }) })), words(home({ today: [one({ name })], added: [{ ...ada, name }], open: { key: 'bluesky:ada.example.net', what: 'known' }, profile: () => profile('bluesky:ada.example.net', { name }) }))].join(' ');
  assert.ok(all.replace(/\u200b/g, '').includes(name)); assert.equal(all.includes(name), false); assert.ok(words(card()).includes('Invented Museum of Lanterns on Bluesky'), 'others stay as they are');
});
test('the title of the card keeps "(unclaimed)" whatever the name', () => {
  assert.equal(titleOf(one({ name: 'Ada Example' })), 'Ada Example (unclaimed)'); assert.ok(titleOf(one({ name: 'W'.repeat(300) })).endsWith('… (unclaimed)')); assert.equal(titleOf(one({ name: 'Ada', claimed: true })), 'Ada');
});

const measure = (text, size) => text.length * size * 0.45, WIDE = { width: 504, height: 784, measure }, whole = (lines) => lines.map((l) => l.text).join(' ');
test('on the board stands who, from where and when, and the newest post, as large as it fits', () => {
  const on = wordsOn(one()); assert.equal(on.name, 'Invented Museum of Lanterns'); assert.match(on.from, /^on Bluesky, 22 December$/); assert.equal(on.text, lamp(1, 1).text);
  const short = layout({ ...on, text: 'The lamp is lit.' }, WIDE), long = layout({ ...on, text: 'The lamp is lit and it burns all night long. '.repeat(3).trim() }, WIDE); assert.equal(short.at(-1).size, SIZES[0]); assert.ok(long.at(-1).size < SIZES[0] && long.at(-1).size >= SIZES.at(-1));
  assert.ok(whole(short).endsWith('The lamp is lit.')); assert.equal(short[0].bold, true);
});
test('nothing leaves the board, and what does not fit is marked and never smaller than what can be read from four metres', () => {
  for (const text of ['The lamp is lit. It burns all night. '.repeat(30), 'Donaudampfschifffahrtsgesellschaft'.repeat(30), 'W'.repeat(900), 'Short.', '']) for (const name of ['Museum', 'An Invented Museum With Quite A Long Name Indeed', 'W'.repeat(200)]) {
    const lines = layout({ name, from: 'on Bluesky, 22 December', text }, WIDE);
    for (const l of lines) { assert.ok(l.y <= WIDE.height + 1, `${l.y} for ${text.slice(0, 20)}`); assert.ok(measure(l.text, l.size) <= WIDE.width + 1, l.text); }
    if (text.length > 400) { assert.match(whole(lines), /…$/); assert.ok(SIZES.includes(lines.at(-1).size)); }
  }
  assert.ok(SIZES.at(-1) >= 55, 'millimetres');
});
test('one sentence that is left of a long post is painted as large as it fits, and nobody has to read a web address off a board', () => {
  const lines = layout({ name: 'Museum', from: 'on Bluesky, 22 December', text: `The lamp is lit. ${'And then a sentence without any end goes on and on about oil, '.repeat(9)}` }, WIDE); assert.ok(whole(lines).endsWith('The lamp is lit. …')); assert.equal(lines.at(-1).size, SIZES[0]);
  const of = (text) => wordsOn(one({ posts: [lamp(1, 1, { text })] })).text; assert.equal(of('See the lamp: https://lanterns.example/a/very/long?way=1 and lanterns.example/b/c'), 'See the lamp: … and …'); assert.equal(of('See https://a.example/b https://a.example/c'), 'See …'); assert.equal(of('Ask at lanterns.example, or not. Etc.'), 'Ask at lanterns.example, or not. Etc.');
  assert.ok(words(card({ one: one({ posts: [lamp(1, 1, { text: 'See https://a.example/b' })] }) })).includes('See https://a.example/b'), 'on the paper it stands whole');
});
test('whoever does not want to be quoted carries no post', () => {
  assert.match(wordsOn(one({ quotes: false, linksOnly: true })).text, /^Read them on their own page: @lanterns/); assert.doesNotMatch(wordsOn(one({ quotes: false })).text, /mercury/); assert.equal(wordsOn(one({ posts: [] })).text, '@lanterns.example.net');
});

const ada = { network: 'bluesky', handle: 'ada.example.net', name: 'Ada Example', added: true };
const home = (state = {}, go = {}) => drawHome(k, { today: [], added: [], away: [], counts: { organisations: 23, persons: 0, mine: 0 }, from: null, busy: false, trouble: '', off: false, typed: '', news: '', open: null, profile: () => null, ...state }, { type() {}, add() {}, remove() {}, again() {}, show() {}, never() {}, turn() {}, ...go });
test('the page at home explains itself and says where the names come from', () => {
  const said = words(home()); assert.match(said, /Up to eight of the people in the street stand for a public profile/); assert.match(said, /"Unclaimed" means that nobody behind the profile knows/); assert.match(said, /The city comes with a list of organisations, 23 in all\. There is no list of persons/); assert.match(said, /Added by you: nobody/);
  assert.match(words(home({ from: '.local/people.json', counts: { organisations: 23, persons: 53 } })), /53 more profiles come from the file \.local\/people\.json on this computer/);
});
test('the page at home says why nobody is there', () => {
  assert.match(words(home({ busy: true })), /Out today Profiles are being read\./); assert.match(words(home({ trouble: 'Bluesky does not answer.' })), /Out today Nobody\. Bluesky does not answer\./); assert.match(words(home({ off: true })), /Nobody, you have switched them off/); assert.equal(pieces(home({ off: true }), 'check')[0].on, false);
});
test('somebody can be looked at, sent away, called back, removed and asked to come', () => {
  const did = [], go = { remove: (p) => did.push(['remove', p.handle]), again: (id) => did.push(['again', id]), show: (key, what) => did.push([what, key]), never: (key) => did.push(['never', key]) };
  const state = { today: [one()], added: [ada], away: [{ id: 'people x', value: { name: 'x.example.net' } }] }, drawn = home(state, go);
  press(drawn, 'What is known'); press(drawn, 'Not again'); press(drawn, 'What is known', 1); press(drawn, 'Ask them to come'); press(drawn, 'Remove'); press(drawn, 'Let them come again');
  assert.deepEqual(did, [['known', KEY], ['never', KEY], ['known', 'bluesky:ada.example.net'], ['ask', 'bluesky:ada.example.net'], ['remove', 'ada.example.net'], ['again', 'people x']]);
});
test('what is known is shown as it is, also when it is nothing', () => {
  const open = { key: 'bluesky:ada.example.net', what: 'known' }, say = (answer) => words(home({ added: [ada], open, profile: () => answer }));
  assert.match(say(null), /Being read just now/); assert.match(say({ away: 'failed', words: 'Bluesky does not answer.' }), /could not be read\. Bluesky does not answer\./); assert.match(say({ away: 'unlisted', words: 'asks not to be found by programs or strangers' }), /This profile asks not to be found by programs or strangers\. So nobody walks here/);
  const said = say(profile('bluesky:ada.example.net', { name: 'Ada Example' })); assert.match(said, /Posts 20 read, 1 of them can be shown/); assert.match(said, /Claimed no/); assert.match(said, /Forgotten tomorrow at 12:00/);
});
test('the text to copy says who sends it, has the right code, and names the way out', () => {
  const text = invitation(ada); assert.ok(text.includes(`city: ${codeOf('https://bsky.app/profile/ada.example.net')}`)); assert.match(text, /write "city: no"/); assert.match(text, /my own computer/);
  const drawn = home({ added: [ada], open: { key: 'bluesky:ada.example.net', what: 'ask' } }), field = pieces(drawn, 'field').at(-1); assert.equal(field.value, text); assert.match(field.hint, /You send it yourself/);
  assert.equal(links(home({ added: [{ network: 'invented', handle: 'ada.example', name: 'Ada' }] })).some((l) => words(l) === 'Ask them to come'), false, 'nobody can ask somebody invented');
});

test('the boards are painted once for the same words, swing with the steps, and hang still for whoever wants calm', () => {
  const written = [], pen = new Proxy({ measureText: (text) => ({ width: text.length * 20 }), fillText: (text) => written.push(text) }, { get: (o, name) => o[name] ?? (() => {}), set: (o, name, value) => { if (name !== 'fillText' && name !== 'measureText') o[name] = value; return true; } }), before = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    let calm = false; const pair = createBoards({ calm: () => calm }).pair(), p = { x: 3, y: 0, z: 4, heading: 1, state: 'walk' }, tilt = () => { let most = 0; for (let i = 0; i < 20; i++) { pair.hang(p, 1, { phase: i / 20, moving: 1 }); most = Math.max(most, Math.abs(pair.group.rotation.x), Math.abs(pair.group.rotation.z)); } return most; };
    pair.write(wordsOn(one())); const once = written.length; pair.write(wordsOn(one())); assert.equal(written.length, once); assert.ok(written.join(' ').includes('Invented Museum of Lanterns')); assert.ok(written.join(' ').includes('mercury'));
    assert.ok(tilt() > 0.02 && tilt() < 0.06, `${tilt()} radians`); calm = true; assert.equal(tilt(), 0); assert.deepEqual([pair.group.position.x, pair.group.position.z, pair.group.rotation.y, pair.group.visible], [3, 4, 1, true]);
    pair.hang({ ...p, state: 'away' }, 1, { phase: 0, moving: 1 }); assert.equal(pair.group.visible, false); assert.deepEqual([BOARD.w, BOARD.h], [0.6, 0.9]); pair.close();
  } finally { globalThis.document = before; }
});
