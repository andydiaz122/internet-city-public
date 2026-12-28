import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fromKey, keyOf, pageOf, readProfile } from '../address.js';
import { EACH, MOST, chooseToday, sentAway } from '../choose.js';
import { codeOf, readClaim } from '../claim.js';
import { demo } from '../demo.mjs';
import { beginning, clockOf, dayIn, keptBack, nameSlip, showable } from '../fit.js';
import { DAY, NOON, post } from './pretend.mjs';

test('a handle or an address of a profile is understood', () => {
  const same = (typed, network, handle) => assert.deepEqual(readProfile(typed), { network, handle }, typed);
  same('@ada.example.net', 'bluesky', 'ada.example.net');
  same('ada.example.net', 'bluesky', 'ada.example.net');
  same('  https://bsky.app/profile/Ada.example.net/post/3k ', 'bluesky', 'ada.example.net');
  same('@Ada@social.example.net', 'mastodon', 'ada@social.example.net');
  same('https://social.example.net/@ada', 'mastodon', 'ada@social.example.net');
  same('https://social.example.net/@ada@other.example.org', 'mastodon', 'ada@other.example.org');
  same('https://social.example.net/users/ada', 'mastodon', 'ada@social.example.net');
  same('https://x.com/ada_example', 'x', 'ada_example');
  same('twitter.com/ada_example', 'x', 'ada_example');
  same('@ada_example', 'x', 'ada_example');
});
test('what is no public profile is refused with a sentence, and a mail address is never asked for', () => {
  for (const [typed, words] of [['', /Write a handle/], ['ada@mail.example.net', /mail address, so nobody was asked/], ['https://www.linkedin.com/in/ada', /LinkedIn lets no program/], ['https://www.instagram.com/ada', /not on instagram\.com/], ['@ada@threads.net', /no name on Mastodon/],
    ['hello there', /Write a handle/], ['javascript:alert(1)', /Write a handle/], ['https://bsky.app/search', /not a profile/], ['https://example.net/about', /not one of a profile/], ['https://ada:secret@social.example.net/@ada', /Write a handle/], ['a'.repeat(5000), /./], ['https://x.com/', /not a profile/]]) {
    const { no, network } = readProfile(typed);
    assert.match(no ?? '', words, typed.slice(0, 40)); assert.equal(network, undefined);
  }
});
test('keys go out and come back, and nonsense is no key', () => {
  for (const who of [{ network: 'bluesky', handle: 'ada.example.net' }, { network: 'mastodon', handle: 'ada@social.example.net' }, { network: 'x', handle: 'ada' }, { network: 'invented', handle: 'ada.example' }]) assert.deepEqual(fromKey(keyOf(who)), who);
  for (const bad of [null, '', 'bluesky:', 'bluesky:ada', 'mastodon:ada', 'mastodon:a@b@c.example.net', 'x:a b', 'linkedin:ada', 'bluesky:../../etc/passwd', 'x:' + 'a'.repeat(99), `mastodon:ada@${'instagram'}.com`]) assert.equal(fromKey(bad), null, String(bad));
  assert.equal(pageOf({ network: 'invented', handle: 'ada' }), null);
  assert.equal(pageOf({ network: 'mastodon', handle: 'Ada@Social.example.net' }), 'https://social.example.net/@ada');
});

const PAGE = 'https://bsky.app/profile/ada.example.net', CODE = codeOf(PAGE);
test('the code comes from the address alone, and has no letters that look alike', () => {
  assert.equal(codeOf(PAGE.toUpperCase()), CODE);
  const all = Array.from({ length: 4000 }, (_, i) => codeOf(`https://bsky.app/profile/${i}.example.net`));
  assert.equal(new Set(all).size, 4000);
  for (const code of all) assert.match(code, /^[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/);
  assert.equal(codeOf('https://bsky.app/profile/lantern.example'), 'C5D9-CMJH', 'a code that has been given out must never change');
});
test('whoever writes the line into their profile has claimed it, and what they ask for is done', () => {
  const read = (text) => readClaim([text], PAGE), plain = { claimed: false, no: false, quotes: true, linksOnly: false };
  assert.deepEqual(read(''), plain); assert.deepEqual(read('I draw lanterns.'), plain);
  assert.deepEqual(read(`I draw lanterns.\ncity: ${CODE}`), { ...plain, claimed: true });
  assert.deepEqual(read(`Lanterns | CITY: ${CODE.toLowerCase().replace('-', '\u2013')} | tea`), { ...plain, claimed: true });
  assert.deepEqual(read(`city: ${CODE} quotes off`), { ...plain, claimed: true, quotes: false });
  assert.deepEqual(read(`city: ${CODE}, links only`), { ...plain, claimed: true, quotes: false, linksOnly: true });
  assert.deepEqual(read('city: no'), { ...plain, no: true });
  assert.deepEqual(read(`city: ${CODE} no`), { claimed: true, no: true, quotes: true, linksOnly: false });
  assert.equal(readClaim(['', 'City: no thanks'], PAGE).no, true, 'in a field of the profile');
});
test('somebody who only lives in a city has said nothing, and the code of another profile claims nothing', () => {
  for (const text of ['City: New York', 'city: Nottingham', 'City: Novosibirsk', 'I love this city: no doubt about it. '.replace('no doubt', 'Norwich'), 'velocity: no', 'capacity: no']) { const said = readClaim([text], PAGE); assert.equal(said.no, false, text); assert.equal(said.claimed, false, text); }
  assert.equal(readClaim([`city: ${codeOf('https://bsky.app/profile/somebody.example.net')}`], PAGE).claimed, false);
  assert.equal(readClaim([`my code is ${CODE}`], PAGE).claimed, false, 'only in the line');
  assert.equal(readClaim(['city: AAAA-BBBB quotes off'], PAGE).quotes, false, 'a wish counts even with a wrong code');
  assert.deepEqual(readClaim([null, undefined, 7], PAGE), { claimed: false, no: false, quotes: true, linksOnly: false });
});

test('what touches health, politics, faith, grief, sexuality or children stays away, and so does everything that is not a whole own post', () => {
  const back = (text, more) => keptBack(post(text, more)), good = 'A lighthouse lamp floats in a bath of mercury, so one finger is enough to turn it.';
  assert.equal(back(good), null);
  for (const text of ['We talk about cancer and what it does to a family.', 'The senate has voted on the bridge and it will be built.', 'We went to church and then we had a cup of tea.', 'My father died last year and I still have his watch.', 'My daughter drew this lantern at school and it is lovely.', 'She is gay and she writes about the lamps of this town.',
    'This is the day of persons with disabilities and we thank all of them.', 'A new clinical trial shows that the lamp helps with sleep.', 'The files of the Epstein case are open to everybody now.', 'Two people were charged with felony vandalism at the lighthouse.']) assert.equal(back(text), 'touches something sensitive', text);
  for (const more of [{ reply: 'x' }, { repost: { name: 'somebody' } }, { labels: ['graphic-media'] }, { sensitive: true }, { note: 'Food' }, { cut: true }, { visibility: 'unlisted' }]) assert.equal(back(good, more), 'not a whole own post', JSON.stringify(more));
  assert.equal(back(good, { url: null }), 'no date or address'); assert.equal(back(good, { quote: { text: 'x' } }), 'answers another post');
  assert.match(back('Die Lampe im Leuchtturm schwimmt in Quecksilber und dreht sich ganz leicht.', { lang: 'de' }), /not English/);
  assert.equal(back('https://example.net/a'), 'not English, so this city cannot tell what it touches', 'only an address has no words');
});
test('posts come newest first, and one from tomorrow has a clock that is wrong', () => {
  const at = (days) => post(`The lamp of the tower has been lit for the night, and it is number ${days} of the year.`, { id: String(days), time: new Date(NOON - days * DAY).toISOString() });
  assert.deepEqual(showable([at(3), at(1), at(-1), at(2), { ...at(4), time: 'never' }], { now: NOON }).map((p) => p.id), ['1', '2', '3']);
});
test('a long text ends after a sentence, or at least after a word, and says so', () => {
  const text = 'The lamp is lit. It burns all night. Nobody knows who pays for the oil.';
  assert.deepEqual(beginning(text, 200), { text, cut: false });
  assert.deepEqual(beginning(text, 40), { text: 'The lamp is lit. It burns all night. …', cut: true });
  assert.deepEqual(beginning('The lamp that nobody lit burns all night', 20), { text: 'The lamp that…', cut: true });
  const word = beginning('Donaudampfschifffahrtsgesellschaft'.repeat(20), 30); assert.ok(word.cut && word.text.length <= 31 && word.text.endsWith('…'));
  assert.deepEqual(beginning(null, 30), { text: '', cut: false });
});
test('days and times read like in a letter', () => {
  assert.equal(dayIn('2026-12-21T09:00:00', NOON), '21 December'); assert.equal(dayIn('2025-03-02T09:00:00', NOON), '2 March 2025'); assert.equal(dayIn('nonsense', NOON), 'on a day that is not known');
  assert.equal(clockOf(new Date(2026, 11, 23, 9, 5)), '9:05');
});
test('whatever the name, "(unclaimed)" stays readable over the head', () => {
  const measure = (text) => text.length * 10;
  assert.equal(nameSlip('Ada Example', { width: 300, measure }), 'Ada Example (unclaimed)'); assert.equal(nameSlip('Ada Example', { width: 300, measure, claimed: true }), 'Ada Example');
  for (const name of ['W'.repeat(400), 'An Invented Museum With A Very Long Name', '👩‍🚀'.repeat(60), '']) { const slip = nameSlip(name, { width: 220, measure }); assert.ok(slip.endsWith('(unclaimed)') && measure(slip) <= 220, slip); }
  assert.equal(nameSlip('Ada\u202e\n Example\u200b', { width: 300, measure, claimed: true }), 'Ada Example', 'signs that turn a line round are taken out');
});

const people = (n, more = () => ({})) => Array.from({ length: n }, (_, i) => ({ name: `Invented ${i}`, network: 'bluesky', handle: `n${i}.example.net`, fields: [], ...more(i) }));
const keys = (list) => list.map((c) => c.key);
test('at most eight walk, six of them with boards and six without, and the lot is the same all day', () => {
  const all = people(40, (i) => ({ organisation: i % 2 === 0 })), today = chooseToday({ people: all, day: '2026-12-23' });
  assert.equal(today.length, MOST); assert.ok(MOST <= 10);
  assert.deepEqual(keys(chooseToday({ people: [...all].reverse(), day: '2026-12-23' })), keys(today)); assert.notDeepEqual(keys(chooseToday({ people: all, day: '2026-12-24' })), keys(today));
  assert.equal(chooseToday({ people: people(40, () => ({ organisation: true })), day: '2026-12-23' }).length, EACH); assert.equal(chooseToday({ people: people(40), day: '2026-12-23' }).length, EACH);
  assert.deepEqual(chooseToday({ people: [], day: '2026-12-23' }), []);
});
test('nobody walks two days in a row, but whoever is out today stays out until midnight', () => {
  const all = people(20), first = keys(chooseToday({ people: all, day: '2026-12-31' })), next = keys(chooseToday({ people: all, day: '2027-01-01', met: [{ day: '2026-12-31', keys: first }] }));
  assert.equal(next.filter((k) => first.includes(k)).length, 0); assert.equal(next.length, EACH);
  const more = [...all, ...people(3, (i) => ({ handle: `a${i}.example.net`, added: true }))], later = keys(chooseToday({ people: more, day: '2026-12-31', met: [{ day: '2026-12-31', keys: first.slice(0, 3) }] }));
  for (const k of first.slice(0, 3)) assert.ok(later.includes(k)); for (let i = 0; i < 3; i++) assert.ok(later.includes(`bluesky:a${i}.example.net`)); // whose names come first, so that the lot of the day falls otherwise
});
test('the invented ones of the demonstration are there every day', () => {
  const all = demo(NOON).map((e) => ({ name: e.value.name, ...e.value.accounts[0], added: true })), day = '2026-12-24', met = [{ day: '2026-12-23', keys: all.map(keyOf) }];
  assert.equal(chooseToday({ people: all, day, met }).length, 4); assert.equal(chooseToday({ people: all.map((p, i) => ({ ...p, network: 'bluesky', handle: `n${i}.example.net` })), day, met: [{ day: '2026-12-23', keys: all.map((_, i) => `bluesky:n${i}.example.net`) }] }).length, 0);
});
test('whom the visitor has named comes first, then the subjects they want more of, and the lot always keeps two places', () => {
  const all = people(60, (i) => ({ fields: i < 20 ? ['space'] : ['cooking'], organisation: i % 2 === 0 })), rules = [{ what: 'more', of: 'subject', name: 'Space' }], today = chooseToday({ people: all, rules, day: '2026-12-23' });
  assert.equal(today.filter((c) => c.why === 'You asked to see more about space.').length, MOST - 2); assert.equal(today.filter((c) => c.why === 'The lot fell on this profile today.').length, 2);
  assert.ok(chooseToday({ people: [...all, { name: 'Mine', network: 'bluesky', handle: 'mine.example.net', added: true }], rules, day: '2026-12-23' })[0].why.startsWith('You have added'));
  assert.equal(chooseToday({ people: all, rules: [{ ...rules[0], until: '2026-12-01' }], day: '2026-12-23' }).filter((c) => /You asked/.test(c.why)).length, 0, 'a wish that has run out');
});
test('whoever was sent away does not come, by handle, name or key', () => {
  const [one] = people(1);
  for (const name of ['@N0.example.net', 'invented 0', 'bluesky:n0.example.net']) { assert.equal(sentAway(one, [{ what: 'never', of: 'author', name }], '2026-12-23'), true, name); assert.deepEqual(chooseToday({ people: [one], rules: [{ what: 'never', of: 'author', name }], day: '2026-12-23' }), []); }
  for (const rule of [{ what: 'never', of: 'subject', name: 'invented 0' }, { what: 'more', of: 'author', name: 'invented 0' }, { what: 'never', of: 'author' }, {}]) assert.equal(sentAway(one, [rule], '2026-12-23'), false, JSON.stringify(rule));
});

test('the list that comes with the city has organisations only, and nothing about them but where they are', () => {
  const list = JSON.parse(fs.readFileSync(new URL('../data/organisations.json', import.meta.url), 'utf8'));
  assert.ok(list.people.length >= 20); assert.equal(new Set(list.people.map((p) => p.address)).size, list.people.length);
  for (const p of list.people) { assert.deepEqual(Object.keys(p).sort(), ['address', 'fields', 'name']); assert.equal(pageOf(readProfile(p.address)), p.address, p.name); assert.ok(p.fields.length); }
});
test('the demonstration is invented, says so, and asks nobody', () => {
  const all = demo(NOON);
  assert.equal(all.length, 4); assert.equal(all.filter((e) => e.value.profile.organisation).length, 2); assert.equal(all.filter((e) => e.value.profile.claimed).length, 1);
  for (const e of all) { assert.equal(e.kind, 'person'); assert.equal(e.value.accounts[0].network, 'invented'); assert.match(`${e.value.note} ${e.value.profile.about}`, /does not exist/); assert.ok(JSON.stringify(e.value).length <= 4000);
    for (const p of e.value.profile.posts) assert.equal(keptBack(post(p.text, { time: p.time })), null, p.text); }
});
