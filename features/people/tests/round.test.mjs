import test from 'node:test';
import assert from 'node:assert/strict';
import { codeOf } from '../claim.js';
import { demo } from '../demo.mjs';
import { createKeep, dayOf } from '../keep.js';
import { createRound } from '../round.js';
import { DAY, NOON, post, profile, settle, vault } from './pretend.mjs';

const org = (i, more = {}) => ({ name: `Invented ${i}`, network: 'bluesky', handle: `n${i}.example.net`, fields: ['history'], ...more }), pageFor = (handle) => `https://bsky.app/profile/${handle}`;
/** The street without a street. answers: key -> profile, { away }, an Error, or a function. */
function made({ me = vault(), organisations = Array.from({ length: 12 }, (_, i) => org(i)), persons = [], answers = {}, list, clock = { now: NOON } } = {}) {
  const asked = [], open = { now: 0, most: 0 }, keep = createKeep(me, { now: () => clock.now });
  const ask = async (what, { of } = {}) => {
    if (what === 'list') { if (list instanceof Error) throw list; return list ?? { organisations, persons, from: persons.length ? '.local/people.json' : null }; }
    asked.push(of); open.most = Math.max(open.most, ++open.now); await new Promise(setImmediate); open.now--;
    const answer = typeof answers === 'function' ? answers(of) : answers[of];
    if (answer instanceof Error) throw answer;
    return answer ?? profile(of, { name: `Read ${of}`, at: clock.now, until: clock.now + DAY });
  };
  let changes = 0;
  const round = createRound({ ask, keep, changed: () => { changes++; }, now: () => clock.now });
  return { me, keep, round, asked, open, clock, changes: () => changes, names: () => round.here().map((c) => c.key) };
}

test('six organisations come out, each asked for once and never more than two at the same moment', async () => {
  const c = made(); assert.equal(c.round.busy, true); await c.round.start();
  assert.equal(c.names().length, 6); assert.equal(c.asked.length, 6); assert.equal(new Set(c.asked).size, 6); assert.ok(c.open.most <= 2, `${c.open.most} at once`); assert.equal(c.round.busy, false);
  await c.round.again(); assert.equal(c.asked.length, 6);
  assert.ok(c.round.here().every((one) => one.organisation === true && one.profile.name.startsWith('Read')));
});
test('for whoever is not to be shown somebody else comes', async () => {
  const c = made({ answers: (key) => (/n[0-5]\./.test(key) ? { away: 'unlisted', words: 'asks not to be found by programs or strangers' } : null) });
  await c.round.start(); assert.equal(c.names().length, 6); assert.ok(c.names().every((k) => !/n[0-5]\./.test(k)));
});
test('whoever says no is gone at once, stays away, and is not even asked again', async () => {
  const c = made({ organisations: [org(1), org(2)], answers: { 'bluesky:n1.example.net': { away: 'no', words: 'has said no to this city' } } });
  await c.round.start(); assert.deepEqual(c.names(), ['bluesky:n2.example.net']);
  assert.deepEqual([...c.keep.said()], [codeOf(pageFor('n1.example.net'))]);
  const later = made({ me: c.me, organisations: [org(1), org(2)], clock: { now: NOON + 3 * DAY } }); await later.round.start();
  assert.deepEqual(later.names(), ['bluesky:n2.example.net']); assert.ok(!later.asked.includes('bluesky:n1.example.net'));
});
test('a "no" is taken back only by the line of the city in the same profile', async () => {
  const me = vault([{ kind: 'note', id: 'people no', value: { codes: [codeOf(pageFor('n1.example.net'))] } }]);
  const c = made({ me, organisations: [] }); await c.round.start(); const { key } = await c.keep.add('@n1.example.net');
  assert.equal((await c.round.look(key)).away, 'no'); assert.deepEqual(c.names(), []);
  const claimed = made({ me, organisations: [], answers: { [key]: profile(key, { claimed: true }) } }); await claimed.round.start(); assert.deepEqual(claimed.names(), [key]);
});
test('when the network is gone the street stays empty, says why, and asks a few times only', async () => {
  const c = made({ answers: () => new Error('Bluesky does not answer.') }); await c.round.start();
  assert.deepEqual(c.names(), []); assert.equal(c.round.trouble, 'Bluesky does not answer.'); assert.ok(c.asked.length <= 4, `${c.asked.length} questions`);
  await c.round.tick(); assert.ok(c.asked.length <= 4, 'too early');
  const before = c.asked.length; c.clock.now += 16 * 60_000; await c.round.tick(); assert.ok(c.asked.length > before, 'a quarter of an hour later it is tried again');
});
test('one network that fails does not take the other one with it', async () => {
  const organisations = [...Array.from({ length: 8 }, (_, i) => org(i)), ...Array.from({ length: 5 }, (_, i) => ({ name: `Elephant ${i}`, network: 'mastodon', handle: `e${i}@social.example.net`, fields: [] }))];
  const c = made({ organisations, answers: (key) => (key.startsWith('bluesky') ? new Error('No.') : null) }); await c.round.start();
  assert.equal(c.names().length, 5); assert.ok(c.names().every((k) => k.startsWith('mastodon')));
});
test('without a list there is still whoever the visitor has added', async () => {
  const me = vault(demo(NOON)), c = made({ me, list: new Error('The city does not answer.') }); await c.round.start();
  assert.equal(c.names().length, 4); assert.deepEqual(c.asked, [], 'nobody is asked about the invented ones');
  const tom = c.round.find('invented:tom.placeholder'), museum = c.round.find('invented:lantern.museum'); assert.equal(tom.profile.claimed, true); assert.equal(tom.organisation, false); assert.equal(museum.organisation, true); assert.equal(museum.profile.posts.length, 3); assert.match(museum.why, /added this profile yourself/);
});
test('nonsense in the vault does not keep anybody from coming', async () => {
  const me = vault([{ kind: 'person', id: 'a', value: null }, { kind: 'person', id: 'b', value: { name: 7, accounts: 'x' } }, { kind: 'person', id: 'c', value: { name: 'Old friend' } }, { kind: 'person', id: 'd', value: { name: 'Ada', accounts: [{ network: 'invented', handle: 'ada.example' }], profile: { posts: [null, { text: 5 }, 'x'] } } },
    { kind: 'rule', id: 'r', value: null }, { kind: 'rule', id: 's', value: { what: 'never' } }, { kind: 'note', id: 'people met', value: { days: [null, { day: 5 }, { day: '2026-12-23', keys: 'x' }] } }, { kind: 'note', id: 'people no', value: { codes: 5 } }]);
  const c = made({ me, organisations: [org(1)] }); await c.round.start(); assert.deepEqual(c.names().sort(), ['bluesky:n1.example.net', 'invented:ada.example']); assert.deepEqual(c.round.find('invented:ada.example').profile.posts, []); assert.equal(c.round.quote('invented:ada.example'), null);
});
test('when the vault is emptied while the page is open, whoever came from there is gone and the rest stays whole', async () => {
  const c = made({ me: vault(demo(NOON)), organisations: [org(1)] }); await c.round.start(); assert.equal(c.names().length, 5);
  c.me.empty(); await c.round.again(); assert.deepEqual(c.names(), ['bluesky:n1.example.net']); assert.equal(c.round.find('invented:ada.example'), null); assert.equal(c.keep.off, false);
});

test('who walked is noted once, and nobody of them walks the next day', async () => {
  const c = made(); await c.round.start(); const today = c.names(); await c.round.walked();
  assert.deepEqual(new Set(c.keep.met()[0].keys), new Set(today)); assert.equal(c.round.walked(), null, 'nothing new, nothing written');
  c.clock.now += DAY; await c.round.tick(); assert.equal(c.names().length, 6); assert.ok(c.names().every((k) => !today.includes(k)));
  await c.round.walked(); assert.equal(c.keep.met().length, 2); assert.equal(c.keep.met()[0].day, dayOf(NOON + DAY));
});
test('a profile is read again when its day is over, also when it is still the same day', async () => {
  const c = made({ organisations: [org(1)], answers: (key) => profile(key, { until: NOON + 3_600_000 }) }); await c.round.start(); await c.round.tick(); assert.equal(c.asked.length, 1);
  c.clock.now += 3_600_001; await c.round.tick(); assert.equal(c.asked.length, 2); assert.equal(c.names().length, 1);
});
test('switched off means nobody, and nobody is asked for', async () => {
  const c = made(); await c.keep.turn(false); await c.round.start(); assert.deepEqual(c.names(), []); assert.deepEqual(c.asked, []);
  await c.keep.turn(true); await c.round.again(); assert.equal(c.names().length, 6);
});

test('adding, sending away, calling back and removing', async () => {
  const c = made({ organisations: [] }), { key } = await c.keep.add('@Ada.example.net'); assert.equal(key, 'bluesky:ada.example.net'); await c.round.start();
  assert.deepEqual(c.names(), [key]); assert.equal(c.keep.added()[0].name, `Read ${key}`, 'the list has the name the profile gives itself');
  assert.match((await c.keep.add('https://bsky.app/profile/ada.example.net')).no, /on your list already/); assert.equal(c.keep.added().length, 1);
  const person = c.keep.added()[0]; await c.keep.mark(key, 'p1'); await c.keep.never(person); await c.keep.never(person); await c.round.again();
  assert.deepEqual(c.names(), []); assert.equal(c.keep.away().length, 1, 'a double click makes one rule'); assert.equal(c.keep.good(key), null); assert.equal(c.round.sent(person), true);
  await c.keep.comeAgain(c.keep.away()[0].id); await c.round.again(); assert.deepEqual(c.names(), [key]);
  c.keep.remove(key); c.round.forget(key); await c.round.again(); assert.deepEqual(c.names(), []); assert.equal(c.round.known(key), null);
});
test('whoever is added after having been sent away comes', async () => {
  const c = made({ organisations: [org(1)] }); await c.round.start(); await c.keep.never(c.round.here()[0].person); await c.round.again(); assert.deepEqual(c.names(), []);
  const { key } = await c.keep.add('@n1.example.net'); await c.round.again(); assert.deepEqual(c.names(), [key]); assert.equal(c.round.here()[0].organisation, true, 'still one of the organisations');
});
test('a vault that refuses is told to the visitor, and nothing pretends to be kept', async () => {
  const c = made({ organisations: [org(1)] }); await c.round.start(); c.me.refuses = 'The vault is closed.';
  assert.deepEqual(await c.keep.add('@ada.example.net'), { no: 'The vault is closed.' }); assert.equal(await c.keep.never(c.round.here()[0].person), 'The vault is closed.'); assert.equal(await c.keep.mark('bluesky:n1.example.net', 'p'), 'The vault is closed.'); assert.deepEqual(c.keep.added(), []);
});
test('what is chosen to be said comes from posts that may be shown', async () => {
  const good = post('A lighthouse lamp floats in a bath of mercury, so one finger is enough to turn it.', { id: 'a' }), key = 'bluesky:n1.example.net';
  const c = made({ organisations: [org(1)], answers: { [key]: profile(key, { posts: [post('Join us today for a tour of the lamp room and buy your tickets now.', { id: 'b' }), good] }) } }); await c.round.start();
  const choice = c.round.quote(key); assert.equal(choice.post.id, 'a'); assert.match(choice.why, /^Chosen because .*\.$/); assert.equal(c.round.quote('bluesky:nobody.example.net'), null);
});
test('the state changes with every wish of the visitor, and not when somebody has merely walked', async () => {
  const { keep, me } = made(), seen = new Set([keep.state()]), changed = (why) => { const s = keep.state(); assert.ok(!seen.has(s), why); seen.add(s); };
  await keep.add('@ada.example.net'); changed('added'); await keep.mark('bluesky:ada.example.net', 'p1'); changed('found good'); await me.put('rule', { what: 'more', of: 'subject', name: 'space' }, { id: 'r' }).saved; changed('a subject'); await keep.turn(false); changed('off');
  const before = keep.state(); await keep.walked('2026-12-23', ['bluesky:ada.example.net']); await me.put('note', { text: 'x' }, { id: 'diary' }).saved; assert.equal(keep.state(), before); await settle(1);
});
