// The page of the vault: that it says what is so, that nothing goes without being asked for, and that a code is seen by nobody but its owner.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { openWith } from '../../../server/vault/box.mjs';
import { makeCode, readCode } from '../../../server/vault/code.mjs';
import { openVault } from '../../../server/vault/vault.mjs';
import { CHEAP, all, newPlace, openPage, until, wait, words } from './lives.mjs';

const DAY = 864e5, NOW = Date.now(), CODE = /[2-9AC-Y]{5} [2-9AC-Y]{5}/;
const fill = (vault) => {
  vault.put({ kind: 'name', source: 'you', value: 'Robin', at: NOW - 40 * DAY });
  vault.putMany(['a', 'b', 'c'].map((key, i) => ({ kind: 'door', source: 'walking', id: key, value: { key, url: `https://${key}.example/` }, at: NOW - i * DAY })));
  vault.put({ kind: 'signal', source: 'walking', value: { item: 'x', what: 'opened' }, at: NOW - 9 * DAY });
  vault.keepFile('face', Buffer.from('a picture'), 'image/png', 'photos');
};
const sentTo = (to, at, more) => ({ kind: 'sent', source: 'clubs', value: { to, what: 'your name', why: 'You joined it.', ...more }, at });
async function open(t, o) { const one = await openPage({ fill, ...o }); t.after(() => one.close()); await one.ready(); return one; }
const codeOn = (reader) => { const [text] = all(reader.parts(), 'large').map((l) => words(l).replace('\n', ' ').trim()); assert.equal(readCode(text).code, text, 'the code stands there as it is written'); return text; };
const swap = (code) => code.replace(/^(.)(.)/, (_, a, b) => (a === b ? `${a === '2' ? '3' : '2'}${b}` : b + a));

// ---- what lies there ----
test('it says how much lies there, where it came from, since when, and where the vault and its key are', async (t) => {
  const { page, place, homeLine, followed } = await open(t), text = page.text();
  assert.match(text, /^5 entries and 1 file about you, the oldest from /);
  assert.match(text, /Your walks through the city.*\n?Doors you have used: 3 · What you opened, kept, or wanted less of: 1/);
  assert.match(text, /4 entries since /);
  assert.ok(text.includes(place.folder) && text.includes(place.keyFolder));
  for (const empty of ['Your curriculum vitae', 'Your calendar', 'Your Netflix history', 'Your clubs']) assert.match(text, new RegExp(`${empty} nothing yet`), 'also what is empty is listed');
  assert.equal(page.press('Bring a file'), 'internet://home/files');
  assert.match(text, /What has left this computer\nNothing yet\./);
  assert.match(text, /There is no such code yet/);
  homeLine.run();
  assert.deepEqual(followed, ['internet://home/vault']);
});
test('an empty vault says so, and one of a city that keeps nothing says that', async (t) => {
  const empty = await open(t, { fill: () => {} }), none = await open(t, { place: null });
  assert.match(empty.page.text(), /^Nothing about you lies here\./);
  assert.ok(!/undefined|NaN|null|1970/.test(empty.page.text() + none.page.text()));
  assert.match(none.page.text(), /started without a vault.*gone when you close it/);
  assert.doesNotMatch(none.page.text(), /If this computer is lost|The vault \/|What this city cannot reach/);
});
test('what has left this computer stands there newest first, whatever others have written into it', async (t) => {
  const long = 'x'.repeat(900), one = await open(t, { fill: (vault) => vault.putMany([sentTo('Older club', NOW - 2 * DAY), sentTo('Newer club', NOW - DAY), sentTo(long, NOW - 3 * DAY, { what: { odd: [1] }, why: undefined }), sentTo('<b>bold</b>', NOW - 4 * DAY)]) }), text = one.page.text();
  assert.ok(text.indexOf('Newer club') < text.indexOf('Older club') && text.indexOf('Older club') < text.indexOf('xxxx'));
  assert.ok(text.includes(`${'x'.repeat(119)}…`) && !text.includes('x'.repeat(130)));
  assert.ok(text.includes('{"odd":[1]}') && text.includes('<b>bold</b>') && !text.includes('undefined'));
  // Another part of the city sends something while the page is open.
  (await one.vault()).put(sentTo('A world', NOW));
  await until(() => one.page.text().includes('A world'));
  const listed = all(one.page.parts(), 'box').filter((b) => /To /.test(words(b)));
  assert.ok(listed.length && all(listed, 'box').every((b) => b.style.overflowWrap === 'anywhere' || b.style.display === 'flex'), 'a very long word cannot push the page apart');
});
test('of many messages the newest are shown, and the rest when somebody asks', async (t) => {
  const { page } = await open(t, { fill: (vault) => vault.putMany(Array.from({ length: 30 }, (_, i) => sentTo(`Place ${i}.`, NOW - i * 1000))) });
  assert.ok(page.text().includes('Place 11.') && !page.text().includes('Place 12.'));
  page.press('Show all 30');
  assert.ok(page.text().includes('Place 29.'));
  assert.ok(!page.links().includes('Show all 30'));
});

// ---- switches ----
test('a source that is paused keeps what it has and gets nothing new, until it goes on', async (t) => {
  const { page, vault, me } = await open(t), v = await vault(), walk = () => v.put({ kind: 'door', source: 'walking', id: 'new', value: { key: 'new', url: 'https://new.example/' } });
  const nth = page.links().filter((l) => ['Pause', 'Go on'].includes(l)).length, before = page.text().match(/Your walks[^]*?entries/)[0];
  const row = all(page.parts(), 'box').find((b) => words(b).startsWith('Your walks') && all(b, 'link').length === 2);
  let asked = 0;
  const { pause } = me, { to } = all(row, 'link')[0];
  me.pause = (...what) => { asked++; return pause(...what); };
  const pausing = to();
  to();
  await pausing;
  assert.equal(asked, 1, 'a double click pauses once and does not go on at once');
  assert.match(page.text(), /4 entries, paused/);
  assert.equal(page.text().match(/Your walks[^]*?entries/)[0], before);
  assert.equal(walk(), null);
  page.press('Go on');
  await until(() => /4 entries since/.test(page.text()));
  assert.ok(walk());
  assert.equal(page.links().filter((l) => ['Pause', 'Go on'].includes(l)).length, nth);
});
test('before a source goes its numbers are said; nothing goes by looking; it goes once, and the key with it', async (t) => {
  const one = await open(t), v = await one.vault(), key = async () => { const [name] = await fs.readdir(one.place.keyFolder); return fs.readFile(path.join(one.place.keyFolder, name), 'utf8'); };
  await v.flush();
  const was = await key(), nth = one.page.links().filter((l) => l === 'Take out').length, take = () => { for (let i = 0; i < nth; i++) { one.page.press('Take out', i); if (one.slip.text().includes('Your walks')) return; } assert.fail('not there'); };
  take();
  assert.match(one.slip.text(), /Doors you have used: 3\nWhat you opened, kept, or wanted less of: 1|Doors you have used: 3/);
  assert.match(one.slip.text(), /4 entries go, now and for good/);
  one.slip.press('Keep it');
  assert.deepEqual([one.slip, v.all('door').length, await key()], [null, 3, was]);
  // Something is added after the page has counted: the slip says what is so now.
  v.put({ kind: 'door', source: 'walking', id: 'd', value: { key: 'd', url: 'https://d.example/' } });
  take();
  await until(() => /5 entries go/.test(one.slip.text()));
  let asked = 0;
  const { takeOut } = one.me;
  one.me.takeOut = (source) => { asked++; return takeOut(source); };
  const { to } = one.slip.link('Take it out');
  to(); to();
  await until(() => /5 entries are gone/.test(one.slip.text()));
  assert.deepEqual([asked, v.all('door').length, v.one('name')], [1, 0, 'Robin']);
  assert.notEqual(await key(), was);
  await until(() => /Your walks through the city nothing yet/.test(one.page.text()));
});
test('when taking out fails the slip says why, and can be tried again', async (t) => {
  const one = await open(t), { takeOut } = one.me;
  one.me.takeOut = async () => { throw new Error('The disk is full.'); };
  one.page.press('Take out', 0);
  await one.slip.press('Take it out');
  assert.match(one.slip.text(), /The disk is full\./);
  one.me.takeOut = takeOut;
  await one.slip.press('Take it out');
  assert.match(one.slip.text(), /is gone|are gone/);
});

// ---- taking along and bringing in ----
test('the file opens with the code on the slip and with nothing else; the code stands nowhere but there', async (t) => {
  const one = await open(t);
  one.page.press('Make the file');
  const code = codeOn(one.slip), { to } = one.slip.link('I have the code. Save the file');
  to(); to();
  await until(() => one.saved.length);
  await until(() => /can not be shown again|cannot be shown again/.test(one.slip.text()));
  assert.equal(one.saved.length, 1, 'a double click makes one file');
  assert.match(one.saved[0].name, /^my-city-\d{4}-\d\d-\d\d\.vault$/);
  const bytes = Buffer.from(await one.saved[0].blob.arrayBuffer());
  assert.ok((await openWith(code, 'everything', bytes)).toString().includes('Robin'));
  await assert.rejects(openWith(makeCode(), 'everything', bytes));
  const elsewhere = [one.page.text(), ...one.logs, ...one.said, ...one.sheets.flatMap((s) => [s.title, s.address]), one.saved[0].name].join('\n');
  assert.ok(!elsewhere.includes(code.slice(0, 11)) && !CODE.test(elsewhere));
  const { sheet } = one.slip;
  one.closeSlip();
  assert.deepEqual(sheet.draw({}), [], 'a slip that was put away knows nothing any more');
});
test('a slip that is closed while the file is being locked saves nothing', async (t) => {
  const one = await open(t);
  one.page.press('Make the file');
  const saving = one.slip.press('I have the code. Save the file');
  one.closeSlip();
  await saving;
  assert.equal(one.saved.length, 0);
});
test('bringing in: first what will be replaced, then the code, and a wrong one says where and changes nothing', async (t) => {
  const from = await open(t), to = await open(t, { fill: (vault) => { vault.put({ kind: 'name', source: 'you', value: 'Kim' }); vault.put({ kind: 'fact', source: 'you', value: { kind: 'city', what: 'x' } }); } });
  assert.match(to.page.text(), /What others call you · Facts about you: 1|Facts about you: 1 · What others call you/);
  from.page.press('Make the file');
  const code = codeOn(from.slip);
  await from.slip.press('I have the code. Save the file');
  const [{ blob, name }] = from.saved, file = Object.assign(blob, { name }), [choose] = all(to.page.parts(), 'files');
  choose.onFiles([file]);
  await until(() => /takes the place of what lies here: 2 entries from 1 source/.test(to.slip.text()));
  const typed = async (text) => { const field = to.slip.type(text); await field.onEnter(text); return to.slip.text(); };
  assert.match(await typed(''), /Type the code\./);
  assert.match(await typed(swap(code)), /The first group is not as it was written down/);
  assert.match(await typed(code.slice(0, 20)), /six groups of five characters/);
  assert.match(await typed(makeCode()), /does not open/);
  assert.equal((await to.vault()).one('name'), 'Kim');
  await typed(code.toLowerCase().replaceAll(' ', ''));
  assert.match(to.slip.text(), /Everything in the file lies in your vault now/);
  assert.equal((await to.vault()).one('name'), 'Robin');
  await until(() => /^5 entries and 1 file/.test(to.page.text()));
  choose.onFiles([{ name: `${'a'.repeat(300)}.vault`, size: 2e9 }]);
  assert.match(to.slip.text(), /2000\.0 MB, more than any vault can hold/);
  choose.onFiles([Object.assign(new Blob(['nonsense']), { name: 'holiday.vault' })]);
  await until(() => to.slip.links().includes('Replace what lies here'));
  assert.match(await typed(code), /does not open/);
  assert.equal((await to.vault()).one('name'), 'Robin');
});

// ---- the code on paper ----
test('the code on paper is shown once, compared, tried and withdrawn', async (t) => {
  const one = await open(t);
  one.page.press('Make a code on paper');
  await one.slip.press('Make the code');
  const code = codeOn(one.slip);
  one.slip.press('I have written it down');
  assert.ok(!one.slip.text().includes(code.slice(0, 5)), 'it is compared from the paper, not from the screen');
  one.slip.type(swap(code)).onEnter();
  assert.match(one.slip.text(), /The first group is not/);
  one.slip.type(makeCode()).onEnter();
  assert.match(one.slip.text(), /but not this one/);
  one.slip.type(code).onEnter();
  assert.match(one.slip.text(), /The paper is right/);
  await until(() => /You have a code on paper, made today\./.test(one.page.text()));
  one.page.press('Try the code');
  one.slip.type(makeCode());
  await one.slip.press('Try it');
  assert.match(one.slip.text(), /That is not the code of this vault/);
  one.slip.type(code.toLowerCase());
  await one.slip.press('Try it');
  assert.match(one.slip.text(), /It opens your vault/);
  one.page.press('Make a new one');
  assert.match(one.slip.text(), /The one you have now opens nothing any more/);
  await one.slip.press('Make a new code');
  assert.notEqual(codeOn(one.slip), code);
  one.page.press('Withdraw it');
  assert.ok((await one.vault()).paper, 'not before it is confirmed');
  await one.slip.press('Withdraw it');
  assert.match(one.slip.text(), /no code on paper any more/);
  await until(() => /There is no such code yet/.test(one.page.text()));
  assert.ok(!CODE.test([one.page.text(), ...one.logs, ...one.said].join('\n')));
});

// ---- a vault without its key, and other things that go wrong ----
test('without its key the page says so, takes the code on paper, and opens', async (t) => {
  const place = newPlace(), first = await openVault({ ...place, work: CHEAP, log: () => {} });
  first.put({ kind: 'name', source: 'you', value: 'Robin' });
  const { code } = await first.putOnPaper();
  await first.close();
  await fs.rename(place.keyFolder, `${place.keyFolder}-away`);
  const one = await openPage({ place, fill: () => {} });
  t.after(() => one.close());
  await until(() => /Your vault is shut\. Its key is not on this computer/.test(one.page.text()));
  assert.doesNotMatch(one.page.text(), /Where it comes from|Forget everything/);
  one.page.press('Type the code');
  one.slip.type(swap(code));
  await one.slip.press('Open the vault');
  assert.match(one.slip.text(), /The first group is not/);
  one.slip.type(makeCode());
  await one.slip.press('Open the vault');
  assert.match(one.slip.text(), /That is not the code of this vault/);
  one.slip.type(code);
  await one.slip.press('Open the vault');
  assert.match(one.slip.text(), /That is the code/);
  await until(() => /^1 entry about you/.test(one.page.text().replace(/^.*\n(?=1 entry)/, '')), 'the page shows the vault again', 12_000);
  assert.ok(!CODE.test([one.page.text(), ...one.logs, ...one.said].join('\n')));
});
test('without its key and without paper there is only what is so, and no field for a code', async (t) => {
  const place = newPlace(), first = await openVault({ ...place, log: () => {} });
  first.put({ kind: 'name', source: 'you', value: 'Robin' });
  await first.close();
  await fs.rename(place.keyFolder, `${place.keyFolder}-away`);
  const one = await openPage({ place, fill: () => {} });
  t.after(() => one.close());
  await until(() => /The city goes on without the vault/.test(one.page.text()), 'the other half of the city has answered');
  assert.match(one.page.text(), /The key of your vault is missing/);
  assert.deepEqual(one.page.links(), []);
});
test('when the city is gone the page keeps what it knew and says so; when it is back, all is as before', async (t) => {
  const one = await open(t);
  one.cut();
  await until(() => /cannot reach your vault right now/.test(one.page.text()));
  assert.match(one.page.text(), /5 entries and 1 file/);
  one.page.press('Take out', 0);
  await one.slip.press('Take it out');
  assert.match(one.slip.text(), /cannot reach your vault|did not answer/);
  await wait(500);
  assert.equal(one.talks, 0, 'the other half of the city is away as well, so nobody asks it');
  one.mend();
  await until(() => !/cannot reach your vault/.test(one.page.text()), 'it is back', 12_000);
  assert.equal((await one.vault()).one('name'), 'Robin');
});
test('a key that is lost while the city is started again: the page says that, and not only that nobody answers', async (t) => {
  const one = await open(t, { fill: async (vault) => { fill(vault); await vault.putOnPaper(); } });
  one.cut();
  await (await one.vault()).close();
  one.forget();
  await fs.rename(one.place.keyFolder, `${one.place.keyFolder}-away`);
  one.mend();
  await until(() => one.page.links().join() === 'Type the code', 'it says what is wrong', 12_000);
  assert.match(one.page.text(), /^Your vault is shut\. Its key is not on this computer/);
});
test('a vault that is emptied while the page is open, by another page or from the settings', async (t) => {
  const one = await open(t, { fill: async (vault) => { fill(vault); await vault.putOnPaper(); } });
  assert.match(one.page.text(), /You have a code on paper/);
  one.page.press('Take out', 0);
  await (await one.vault()).erase();
  await until(() => /^Nothing about you lies here\./.test(one.page.text()));
  assert.match(one.page.text(), /There is no such code yet/);
  await one.slip.press('Take it out');
  assert.match(one.slip.text(), /0 entries are gone/);
  one.page.press('Forget everything');
  assert.deepEqual(one.followed.at(-1), ['settings', { forget: true }]);
});
test('what another page does with the code on paper, and what is wrong with the disk, stands here a moment later', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async (t) => {
  const one = await open(t), v = await one.vault();
  /** The sheet stands there as it was drawn last, so it has to be drawn again. */
  const drawnAgain = async (after) => { await wait(400); const { drawn } = one.sheets[0]; await after(); await until(() => one.sheets[0].drawn > drawn, 'it is drawn again'); return one.page.text(); };
  assert.match(await drawnAgain(() => v.putOnPaper()), /You have a code on paper, made today\./);
  assert.match(await drawnAgain(() => v.withdrawPaper()), /There is no such code yet/);
  await fs.chmod(one.place.folder, 0o500);
  const text = await drawnAgain(async () => { v.put({ kind: 'name', source: 'you', value: 'Kim' }); await v.flush().catch(() => {}); });
  await fs.chmod(one.place.folder, 0o700);
  assert.ok(v.trouble && text.includes(v.trouble));
});
test('it only looks when it is seen, and once for many changes', async (t) => {
  const one = await open(t), { sources } = one.me, v = await one.vault();
  let asked = 0;
  one.me.sources = () => { asked++; return sources(); };
  for (let i = 0; i < 20; i++) v.put({ kind: 'door', source: 'walking', id: `n${i}`, value: { key: 'n', url: 'https://n.example/' } });
  await wait(500);
  assert.equal(asked, 1);
  one.sheets[0].open = false;
  v.put({ kind: 'name', source: 'you', value: 'Kim' });
  await wait(400);
  assert.equal(asked, 1);
  assert.equal(one.inner('elsewhere', {}), null, 'other pages of the home are not ours');
});
