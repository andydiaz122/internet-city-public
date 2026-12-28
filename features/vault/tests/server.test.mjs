// What the page may ask while the vault is shut, and the words and numbers that stand on the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCode } from '../../../server/vault/code.mjs';
import { CityError } from '../../../server/lookups.mjs';
import { create } from '../server.mjs';
import { alsoGone, contents, cut, day, holds, many, size, stamp, sum, sumInWords, titleOf } from '../words.js';

/** @returns what the server half answers to one page, message by message */
async function talkTo(vault, log = () => {}) {
  const heard = [], answers = [], part = create({ vault, log });
  await part.attach({ onMessage: (fn) => heard.push(fn), onClose() {}, send: (text) => answers.push(JSON.parse(text)) });
  return { first: answers[0], part, say: async (text) => { await heard[0](typeof text === 'string' ? text : JSON.stringify(text)); return answers.at(-1); } };
}
const shut = (paper) => Object.assign(new CityError(422, 'vault_key', 'Your vault is shut.'), paper && { paper });

test('while the vault is open nobody learns anything here, and no code is tried', async () => {
  const { first, say } = await talkTo(async () => ({ one: () => 'Robin' }));
  assert.deepEqual(first, { open: true });
  assert.deepEqual(await say({ code: makeCode() }), { open: true });
  assert.deepEqual(await say({ code: 'nonsense' }), { open: true });
});
test('a shut vault says what is wrong and whether there is a code; nonsense is no code', async () => {
  let tried = 0;
  const { first, say } = await talkTo(async () => { throw shut(async () => { tried++; }); });
  assert.deepEqual(first, { shut: 'Your vault is shut.', paper: true });
  for (const [text, answer] of [['{', /makes no sense/], ['null', /makes no sense/], ['7', /Type the code/], [{ code: { a: 1 } }, /./], [{ code: ' ' }, /Type the code/], [{ code: 'ABCDE' }, /six groups/], ['x'.repeat(1e5), /makes no sense/]]) assert.match((await say(text)).wrong, answer, String(text).slice(0, 20));
  assert.equal(tried, 0);
  assert.deepEqual(await say({ code: makeCode() }), { open: true });
  const without = await talkTo(async () => { throw shut(); });
  assert.deepEqual([without.first, await without.say({ code: makeCode() })], [{ shut: 'Your vault is shut.', paper: false }, { wrong: 'Your vault is shut.' }]);
});
test('codes are tried one at a time, and what goes wrong is said without the code', async () => {
  const code = makeCode(), logs = [];
  let end, tries = 0;
  const { say, part } = await talkTo(async () => { throw shut(() => { tries++; return new Promise((ok, fail) => { end = fail; }); }); }, (text) => logs.push(text)), first = say({ code });
  await new Promise(setImmediate);
  assert.match((await say({ code })).wrong, /Another try is going on/);
  end(Object.assign(new Error(`no room for ${code}`), { code: 'ENOSPC' }));
  assert.match((await first).wrong, /could not be put away/);
  assert.deepEqual([tries, logs], [1, ['vault: the key could not be put back: ENOSPC']]);
  const again = say({ code });
  await new Promise(setImmediate);
  end(new CityError(422, 'paper', 'That is not the code of this vault.'));
  assert.deepEqual(await again, { wrong: 'That is not the code of this vault.' });
  assert.equal(typeof part.attach, 'function');
});
test('days, sizes and numbers as somebody would say them', () => {
  const now = new Date(2026, 11, 23, 0, 30).getTime(), at = (...d) => new Date(...d).getTime();
  assert.deepEqual([at(2026, 11, 23, 0, 1), at(2026, 11, 22, 23, 59), at(2026, 11, 21, 12), at(2025, 11, 23, 12), NaN, undefined].map((d) => day(d, now)), ['today', 'yesterday', '21 December', '23 December 2025', 'unknown', 'unknown']);
  assert.deepEqual([stamp(now), size(12), size(3_400_000), size(999_600), many(1, 'entry', 'entries'), many(1200, 'entry', 'entries')], ['2026-12-23', '1 kB', '3.4 MB', '1,000 kB', '1 entry', '1,200 entries']);
  assert.deepEqual([cut('abc', 3), cut('abcd', 3), cut(null, 3), cut(undefined, 3), cut(7, 3), cut('\u{1F438}'.repeat(5), 3)], ['abc', 'ab…', '', '', '7', `${'\u{1F438}'.repeat(2)}…`]);
});
test('a source is counted with everything it holds, and its keys are not told', () => {
  const keys = { source: 'keys', kinds: {}, files: [], since: 5 }, many = { source: 'walking', kinds: { door: 2, sent: 9, visits: 1 }, files: ['a', 'b'], since: 3 }, none = { source: 'cv', kinds: {}, files: [], since: null };
  assert.deepEqual([holds(keys), holds(many), holds(none)], [1, 14, 0]);
  assert.deepEqual(contents(many), ['What has left this computer: 9', 'Doors you have used: 2', 'How often you have been here', 'Pictures and other files: 2']);
  assert.match(contents(keys)[0], /never shown/);
  assert.match(alsoGone(many), /list of what has left/);
  assert.equal(alsoGone({ source: 'walking', kinds: { door: 1 } }), '');
  assert.match(alsoGone({ source: 'you', kinds: { name: 1 } }), /key to a language model if you have put one in/, 'the page never hears whether there is a key, so it says it to everybody');
  assert.equal(titleOf({ source: 'something-new' }), 'something-new');
  assert.deepEqual(contents({ kinds: { later: 3 } }), ['later: 3'], 'a kind this page does not know');
  const all = sum([keys, many, none]);
  assert.deepEqual([all, sumInWords(all)], [{ entries: 13, files: 2, sources: 2, since: 3 }, '13 entries and 2 files']);
  assert.deepEqual([sumInWords(sum([])), sumInWords({ entries: 0, files: 1 })], ['nothing', '1 file']);
});
