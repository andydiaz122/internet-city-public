import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { CityError } from '../../../server/lookups.mjs';
import { codeOf } from '../claim.js';
import { create, usable } from '../server.mjs';
import { DAY, NOON } from './pretend.mjs';

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'internet-city-test-people-'));
test.after(() => fs.rm(home, { recursive: true, force: true }));
const GOOD = 'A lighthouse lamp floats in a bath of mercury, so one finger is enough to turn it.', iso = (days) => new Date(NOON - days * DAY).toISOString();

/** What Bluesky says about an invented account. */
const sky = (handle, { person = {}, posts = [[GOOD, {}]] } = {}) => {
  const did = `did:plc:${handle.replace(/\W/g, '')}`, author = { did, handle, displayName: 'Ada Example' };
  return {
    [`actor.getProfile?actor=${handle}`]: { did, handle, displayName: 'Ada Example', description: 'Invented. Draws lanterns.', labels: [], followersCount: 7, ...person },
    [`feed.getAuthorFeed?actor=${encodeURIComponent(did)}`]: { feed: posts.map(([text, more], i) => ({ post: { uri: `at://${did}/app.bsky.feed.post/${i}`, cid: 'x', author: more.author ?? author, record: { text, createdAt: iso(i + 1), langs: ['en'], ...more.record }, indexedAt: iso(i + 1), labels: more.labels ?? [], embed: more.embed }, ...more.entry })) },
  };
};
const field = (person) => ({ id: '7', username: 'ada', acct: 'ada', display_name: 'Ada Example', url: 'https://social.example.net/@ada', note: '<p>Invented. Draws <b>lanterns</b>.</p>', fields: [], discoverable: true, noindex: false, indexable: true, avatar_static: '', header_static: '', ...person });
const elephant = (person = {}, statuses = [{}]) => ({ 'social.example.net/api/v1/accounts/lookup?acct=ada': field(person), 'social.example.net/api/v1/accounts/7/statuses': statuses.map((s, i) => ({ id: String(i), url: `https://social.example.net/@ada/${i}`, uri: 'x', created_at: iso(i + 1), language: 'en', visibility: 'public', sensitive: false, spoiler_text: '', content: `<p>${GOOD}</p>`, account: field(person), media_attachments: [], mentions: [], tags: [], emojis: [], ...s })) });

let made = 0;
/** The server half on a pretend network. answers: part of an address -> what comes back; an Error is thrown. */
async function city(answers, { root = null, env = {}, clock = { now: NOON }, cacheDir = null } = {}) {
  const asked = [], folder = path.join(home, String(++made), 'features', 'people');
  await fs.mkdir(path.join(folder, 'data'), { recursive: true });
  const fetchJson = async (url) => { asked.push(String(url)); const hit = Object.entries(answers).find(([part]) => String(url).includes(part)); if (!hit) throw new CityError(404, 'not_found', 'Nobody there.'); if (hit[1] instanceof Error) throw hit[1]; return structuredClone(hit[1]); };
  const part = create({ fetchJson, safeFetch: async (url) => { throw new Error(`asked ${url}`); }, folder, cacheDir, env, now: () => clock.now, log: () => {}, root: root ?? path.join(folder, '..', '..') });
  return { asked, folder, part, clock, list: async () => (await part.answers.list()).json, of: async (key) => (await part.answers.profile(new URLSearchParams({ of: key }))).json };
}
const refused = (code) => (error) => { assert.ok(error instanceof CityError, error.stack); assert.equal(error.code, code); assert.match(error.message, /\.$/); return true; };

test('a profile comes with its posts, its code, and nothing that was not asked for', async () => {
  const c = await city(sky('ada.example.net')), one = await c.of('bluesky:ada.example.net');
  assert.equal(one.name, 'Ada Example'); assert.equal(one.about, 'Invented. Draws lanterns.'); assert.equal(one.code, codeOf('https://bsky.app/profile/ada.example.net')); assert.equal(one.claimed, false);
  assert.deepEqual(one.posts.map((p) => p.text), [GOOD]); assert.match(one.posts[0].url, /^https:\/\/bsky\.app\/profile\/ada\.example\.net\/post\/0$/);
  assert.deepEqual([one.at, one.until], [NOON, NOON + DAY]);
  assert.doesNotMatch(JSON.stringify(one), /follower|likes|avatar|counts/i, 'no numbers and no picture');
});
test('up to twenty posts are read, and what does not stand alone or touches something sensitive is left out', async () => {
  const other = { did: 'did:plc:other', handle: 'other.example.net', displayName: 'Somebody Else' };
  const c = await city(sky('ada.example.net', { posts: [[GOOD, {}], ['The hospital says that the tumour is gone and we are glad about it.', {}], ['This is an answer to somebody and it stands in the middle of a talk.', { record: { reply: { parent: {} } } }], ['This was passed on and it was written by somebody else.', { author: other, entry: { reason: { $type: 'app.bsky.feed.defs#reasonRepost' } } }],
    ['This picture was marked by the network and so it is not for everybody.', { labels: [{ val: 'graphic-media' }] }], ['The marked one that its author has hidden is not here either.', { labels: [{ val: '!hide' }] }], ...Array.from({ length: 24 }, (_, i) => [`The lamp number ${i} is as bright as the one that hangs over the door.`, {}])] }));
  const { posts, read } = await c.of('bluesky:ada.example.net');
  assert.equal(read, 20); assert.equal(posts.length, 19); assert.equal(posts[0].text, GOOD);
  assert.ok(posts.slice(1).every((p) => /^The lamp number/.test(p.text)), 'only own and harmless ones');
});
test('whoever asks not to be found or not to be shown is not there, and nothing about them is handed on', async () => {
  const is = async (answers, key, away) => { const one = await (await city(answers)).of(key); assert.equal(one.away, away); assert.deepEqual(Object.keys(one).sort(), ['at', 'away', 'until', 'words']); };
  await is(sky('ada.example.net', { person: { labels: [{ val: '!no-unauthenticated' }] } }), 'bluesky:ada.example.net', 'signed_in');
  await is(sky('ada.example.net', { person: { labels: [{ val: 'porn' }] } }), 'bluesky:ada.example.net', 'marked');
  await is(sky('ada.example.net', { person: { description: 'Lanterns. city: no' } }), 'bluesky:ada.example.net', 'no');
  for (const person of [{ discoverable: false }, { discoverable: null }, { noindex: true }]) await is(elephant(person), 'mastodon:ada@social.example.net', 'unlisted');
  await is(elephant({ fields: [{ name: 'City', value: '<span>no</span>' }] }), 'mastodon:ada@social.example.net', 'no');
  await is(elephant({ suspended: true }), 'mastodon:ada@social.example.net', 'marked');
});
test('a server that does not say whether somebody wants to be found is taken for a no', async () => {
  const answers = elephant(); delete answers['social.example.net/api/v1/accounts/lookup?acct=ada'].discoverable;
  assert.equal((await (await city(answers)).of('mastodon:ada@social.example.net')).away, 'unlisted');
});
test('on Mastodon only public posts without a warning count', async () => {
  const one = await (await city(elephant({}, [{}, { sensitive: true }, { spoiler_text: 'Food' }, { visibility: 'unlisted' }, { reblog: { id: '9' } }, { in_reply_to_id: '3' }]))).of('mastodon:ada@social.example.net');
  assert.equal(one.posts.length, 1); assert.equal(one.about, 'Invented. Draws lanterns.'); assert.equal(one.posts[0].text, GOOD);
});
test('the line of this city is read from the text and from the fields of a profile', async () => {
  const code = codeOf('https://social.example.net/@ada'), of = async (person) => (await city(elephant(person))).of('mastodon:ada@social.example.net');
  assert.equal((await of({ fields: [{ name: 'city', value: code }] })).claimed, true);
  const quiet = await of({ note: `<p>Lanterns.</p><p>city: ${code} quotes off</p>` }); assert.deepEqual([quiet.claimed, quiet.quotes, quiet.posts], [true, false, []]);
  const only = await of({ note: 'city: links only' }); assert.deepEqual([only.claimed, only.linksOnly, only.posts], [false, true, []]);
});

test('every profile is asked for once a day, and then forgotten', async () => {
  const c = await city(sky('ada.example.net')), first = await c.of('bluesky:ada.example.net');
  c.clock.now += DAY / 2; await c.of('bluesky:Ada.example.net'); assert.equal(c.asked.length, 2, 'one question for the profile and one for the posts');
  assert.equal((await c.of('bluesky:ada.example.net')).at, first.at);
  c.clock.now = NOON + DAY + 1; assert.notEqual((await c.of('bluesky:ada.example.net')).at, first.at); assert.equal(c.asked.length, 4);
});
test('a "no" holds for the day as well, and a network that is gone is asked again after a quarter of an hour', async () => {
  const c = await city(sky('ada.example.net', { person: { description: 'city: no' } }));
  await c.of('bluesky:ada.example.net'); await c.of('bluesky:ada.example.net'); assert.equal(c.asked.length, 2);
  const gone = await city({ 'actor.getProfile': new CityError(502, 'unreachable', 'Bluesky does not answer.') }), ask = () => gone.of('bluesky:ada.example.net');
  await assert.rejects(ask, refused('unreachable')); await assert.rejects(ask, refused('unreachable')); assert.equal(gone.asked.length, 1);
  gone.clock.now += 16 * 60_000; await assert.rejects(ask, refused('unreachable')); assert.equal(gone.asked.length, 2);
  const nobody = await city({}); await assert.rejects(() => nobody.of('bluesky:nobody.example.net'), refused('not_found')); nobody.clock.now += DAY / 2; await assert.rejects(() => nobody.of('bluesky:nobody.example.net'), refused('not_found')); assert.equal(nobody.asked.length, 1);
});
test('what was read lies in the folder of this part, and after a day nothing of it is given out', async () => {
  const cacheDir = path.join(home, 'cache'), c = await city(sky('ada.example.net'), { cacheDir });
  await c.of('bluesky:ada.example.net');
  const again = await city({}, { cacheDir }); assert.equal((await again.of('bluesky:ada.example.net')).name, 'Ada Example'); assert.equal(again.asked.length, 0);
  const late = await city({}, { cacheDir, clock: { now: NOON + DAY + 1 } }); await assert.rejects(() => late.of('bluesky:ada.example.net'), refused('not_found'));
});
test('nonsense, invented names and X without a key are never asked for', async () => {
  const c = await city({});
  for (const key of ['', 'bluesky:x', 'invented:ada.example', 'linkedin:ada', 'mastodon:ada@127.0.0.1', 'bluesky:a.example.net&actor=b']) await assert.rejects(() => c.of(key), refused('not_a_person'), key);
  await assert.rejects(() => c.of('x:ada_example'), refused('no_key')); await assert.rejects(async () => (await city({}, { env: { X_BEARER_TOKEN: '  ' } })).of('x:ada_example'), refused('no_key'));
  assert.deepEqual(c.asked, []);
});
test('with the key of the owner profiles on X can be read as well, and a closed account there is nobody\u2019s business', async () => {
  const person = (more = {}) => ({ data: { id: '77', name: 'Ada Example', username: 'ada_example', description: 'Invented. Draws lanterns.', protected: false, ...more } }), tweets = { data: [{ id: '1', text: GOOD, created_at: iso(1), lang: 'en' }, { id: '2', text: 'The hospital has a lamp of its own and it burns day and night.', created_at: iso(2), lang: 'en' }] };
  const on = async (who) => city({ '/2/users/by/username/ada_example': who, '/2/users/77/tweets': tweets }, { env: { X_BEARER_TOKEN: 'SAMPLE' } }), open = await on(person()), one = await open.of('x:ada_example');
  assert.deepEqual(one.posts.map((p) => p.text), [GOOD]); assert.equal(one.code, codeOf('https://x.com/ada_example')); assert.equal(one.url, 'https://x.com/ada_example'); assert.doesNotMatch(JSON.stringify(one), /SAMPLE/);
  const closed = await (await on(person({ protected: true }))).of('x:ada_example'); assert.equal(closed.away, 'private'); assert.doesNotMatch(JSON.stringify(closed), /Ada/); assert.equal((await (await on(person({ description: 'city: no' }))).of('x:ada_example')).away, 'no');
});
test('a network that answers nonsense is an error with a sentence', async () => {
  for (const nonsense of [null, 7, 'x', [], { did: 5 }, {}]) await assert.rejects(async () => (await city({ 'actor.getProfile': nonsense })).of('bluesky:ada.example.net'), (error) => error instanceof CityError && /\.$/.test(error.message), JSON.stringify(nonsense));
});

test('the list of organisations and the owner\u2019s own list are read; a missing or broken one is an empty street, not an error', async () => {
  const c = await city({}); assert.deepEqual(await c.list(), { organisations: [], persons: [], from: null });
  await fs.writeFile(path.join(c.folder, 'data/organisations.json'), JSON.stringify({ people: [{ name: 'Invented Museum', network: 'bluesky', handle: 'museum.example.net', fields: ['history'], says: 'secret' }, { name: 'Invented Society', address: 'https://social.example.net/@society' }, { name: 'No way there', network: 'letters', handle: 'x' }, { name: 'Nor there', address: 'https://social.example.net/about' }, null, 7] }));
  const root = path.join(c.folder, '..', '..'); await fs.mkdir(path.join(root, '.local')); await fs.writeFile(path.join(root, '.local/people.json'), JSON.stringify({ people: [{ name: 'Ada Example', network: 'mastodon', handle: '@ada@social.example.net' }] }));
  assert.deepEqual(await c.list(), { organisations: [{ network: 'bluesky', handle: 'museum.example.net', name: 'Invented Museum', fields: ['history'] }, { network: 'mastodon', handle: 'society@social.example.net', name: 'Invented Society', fields: [] }], persons: [{ network: 'mastodon', handle: 'ada@social.example.net', name: 'Ada Example', fields: [] }], from: '.local/people.json' });
  await fs.writeFile(path.join(root, '.local/people.json'), '{ half a fi'); assert.deepEqual([(await c.list()).persons, (await c.list()).from], [[], null]);
});
test('a list is cut to what can be used', () => {
  assert.deepEqual(usable('nonsense'), []); assert.deepEqual(usable([{ name: ' ', network: 'bluesky', handle: 'a.example.net' }, { name: 'Ada', network: 'invented', handle: 'ada' }]), []);
  assert.equal(usable(Array.from({ length: 900 }, (_, i) => ({ name: 'Ada', network: 'bluesky', handle: `a${i}.example.net` }))).length, 500);
  assert.deepEqual(usable([{ name: `Ada\n${'x'.repeat(500)}`, network: 'bluesky', handle: 'a.example.net', fields: ['  space ', 7, ''] }])[0].fields, ['space']);
});
