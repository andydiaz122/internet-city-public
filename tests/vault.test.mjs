// What the city knows about its visitor: that nobody else can read it, that it stays when it should and goes when it should.
import { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NAME } from '../server/app/door.mjs';
import { placeOf } from '../server/main.mjs';
import { close, closeWith, nameOf, newKey, open as unlock, openWith } from '../server/vault/box.mjs';
import { ORDER, makeCode, readCode } from '../server/vault/code.mjs';
import { moveIn as moveRobinIn } from '../server/vault/demo.mjs';
import { claim, write } from '../server/vault/disk.mjs';
import { createIdentity, holds } from '../server/vault/identity.mjs';
import { createVaultPart } from '../server/vault/index.mjs';
import { fileKeys, systemKeys } from '../server/vault/keys.mjs';
import { PAPER, lockFor, seal, unseal } from '../server/vault/paper.mjs';
import { createLine } from '../server/vault/line.mjs';
import { chosenPlace, usualPlace } from '../server/vault/place.mjs';
import { openVault } from '../server/vault/vault.mjs';
import { openMe } from '../src/app/me.js';
import { KINDS, SOURCES, cleanEntry } from '../src/app/me/kinds.js';
import { looseMe } from '../src/app/me/loose.js';
import { createMemory, moveIn } from '../src/app/memory.js';
import { cleanLook } from '../src/web/presence/rules.js';
import { ROOT } from '../tools/bundle.mjs';
import { PARTS, open as openCity, quiet, test, until, visit } from './smallCity.mjs';

const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'vault-')));
after(() => fs.rm(base, { recursive: true, force: true }));
let count = 0;
const newPlace = () => { const own = path.join(base, String(++count)); return { folder: path.join(own, 'vault'), keyFolder: path.join(own, 'keys') }; };
const CHEAP = { N: 1024, r: 8, p: 1 }; // for a code on paper: what guesses cost is looked at once, with a page
const openQuietly = (place, more) => openVault({ ...place, work: CHEAP, log: quiet, ...more });
const boxesIn = async ({ folder }) => (await fs.readdir(folder)).filter((name) => name.endsWith('.box')).sort();
const read = (folder) => fs.readdir(folder).then((names) => Promise.all(names.map((name) => fs.readFile(path.join(folder, name), 'latin1')))).then((all) => all.join('\n'));
const door = (key, more) => ({ kind: 'door', source: 'walking', id: key, value: { key, url: `https://${key}/` }, ...more });
const NAME_GIVEN = { kind: 'name', source: 'you', value: 'Robin' };

// ---- a box ----
test('a box opens only with its key, under its name, and when no byte of it was touched', () => {
  const key = newKey(), box = close(key, 'one', Buffer.from('a secret')), no = (bad, k = key, label = 'one') => assert.throws(() => unlock(k, label, bad));
  assert.equal(unlock(key, 'one', box).toString(), 'a secret');
  no(box, newKey());
  no(box, key, 'two');
  for (let i = 0; i < box.length; i++) { const bad = Buffer.from(box); bad[i] ^= 1; no(bad); }
  for (const length of [0, 3, 20, box.length - 1]) no(box.subarray(0, length));
  assert.notDeepEqual(close(key, 'one', Buffer.from('a secret')), box, 'the same twice does not look the same');
  assert.notEqual(nameOf(key, 'photos/likeness'), nameOf(newKey(), 'photos/likeness'), 'a name cannot be guessed by somebody who knows the sources');
});
test('a box with a password opens with that password, however its letters are written', async () => {
  const box = await closeWith('Caf\u00e9 am See', 'everything', Buffer.from('all'));
  assert.equal((await openWith('Cafe\u0301 am See', 'everything', box)).toString(), 'all');
  await assert.rejects(openWith('Cafe am See', 'everything', box));
});

test('what was closed by the city of December 2026 opens in every later one, and places know the visitor by the same names', async () => {
  const key = Buffer.alloc(32, 7), hex = (text) => Buffer.from(text, 'hex');
  assert.equal(unlock(key, 'one', hex('4943563166eeaa6b7a44514282949695c59929ac628b485bed8dece300c4fb91fe122685637f80f0')).toString(), 'a secret');
  assert.equal(nameOf(key, 'you/name'), '24a37796d11cec559c33a8351bab6a21.box');
  assert.equal((await openWith('eight letters', 'everything', hex('d5fb0c7ca9d6763ab516e60ab20d5ebc49435631416078b7e843ebffc362bde82e3b5d20ee8555eab9bb81fd755974919d25da'))).toString(), 'all');
  const kept = { seed: Buffer.alloc(32, 9).toString('base64url'), left: { 'club:frogs': 2 } }, there = createIdentity({ one: () => kept }).at('club:frogs');
  assert.deepEqual([there.id, there.box], ['4fOEkbcYCMdEa-IhaOTsCmDsr4V2-tVqr3bAB90B7DA', '055fCern-Ht2KUQshRVMDvj9MNYhhIEHG-pqdFiXSjM']);
  assert.equal(there.agree(there.box, 'test').toString('hex'), '341b6ce80a7f4ede5b587ad7227d0191e524bdfba8a003216ffda6f41630c78b');
  assert.ok(holds(there.id, 'test', Buffer.from('hello'), '3F6rDS9GFqvfBKPBMVnfIpet9GRwQ8FtHX_lVbDNj3OqZkXqJHhkwzwwIft_xqKh6PHfRXyoiGPWwbEwp5TuAw'));
});

// ---- what may lie in the vault ----
test('every kind says what it is, has a limit, and refuses what it is not', () => {
  for (const [kind, rule] of Object.entries(KINDS)) {
    assert.ok(rule.says && (rule.one || rule.most > 0), kind);
    for (const value of [undefined, null, () => {}]) assert.equal(cleanEntry({ kind, source: 'you', value }), null, `${kind} takes ${value}`);
  }
  assert.equal(cleanEntry({ ...NAME_GIVEN, source: 'nobody' }), null);
  assert.equal(cleanEntry({ ...NAME_GIVEN, kind: 'constructor' }), null);
  assert.equal(cleanEntry({ ...NAME_GIVEN, value: ' \u200b ' }), null, 'a name of nothing');
  const person = (value) => cleanEntry({ kind: 'person', source: 'you', value });
  assert.deepEqual([person({ name: 'Ada', accounts: [] })?.value, person({ name: 'Ada' }), person({ name: 'Ada', accounts: null }), person('Ada')], [{ name: 'Ada', accounts: [] }, null, null, null], 'a field it cannot do without');
  assert.equal(cleanEntry({ ...NAME_GIVEN, at: Date.now() * 2 }, 1000).at, 1000, 'nothing comes from the future');
});
test('what somebody looks like never goes out with what they wear', () => {
  assert.equal(cleanLook({ hair: 'short', likeness: { nose: 0.4 } }), null);
  assert.equal(cleanLook({ hair: 'short', nose: 0.4 }), null);
});

// ---- writing down and finding again ----
test('what is put in is there the next time, and nobody can read it in between', async () => {
  const place = newPlace(), one = await openQuietly(place);
  one.put(NAME_GIVEN);
  one.putMany([door('news.ycombinator.com', { at: 1000 }), door('en.wikipedia.org', { at: 2000 })]);
  one.keepFile('face', Buffer.from('a picture of Robin'), 'image/png', 'photos');
  await one.close();
  const written = await read(place.folder);
  for (const word of ['Robin', 'wikipedia', 'ycombinator', 'walking', 'photos', 'face', 'door', 'cGljdHVyZQ']) assert.ok(!written.includes(word), `"${word}" can be read in the folder`);
  assert.equal((await boxesIn(place)).length, 3);

  const two = await openQuietly(place);
  assert.equal(two.one('name'), 'Robin');
  assert.deepEqual(two.all('door').map((e) => e.id), ['en.wikipedia.org', 'news.ycombinator.com'], 'the newest first');
  assert.deepEqual([two.file('face').bytes.toString(), two.file('face').type], ['a picture of Robin', 'image/png']);
  await two.close();
});
test('nobody but the owner of the account may look into the folders', { skip: process.platform === 'win32' }, async () => {
  const place = newPlace(), vault = await openQuietly(place), mode = async (file) => ((await fs.stat(file)).mode & 0o777).toString(8);
  vault.put(NAME_GIVEN);
  await vault.flush();
  for (const folder of [place.folder, place.keyFolder]) {
    assert.equal(await mode(folder), '700');
    for (const name of await fs.readdir(folder)) assert.equal(await mode(path.join(folder, name)), '600', name);
  }
  await vault.close();
});
test('there is one entry with an id, the oldest go when there are too many, and all of a list fits or none', async () => {
  const vault = await openQuietly({}), { most } = KINDS.door;
  vault.putMany(Array.from({ length: most + 5 }, (_, i) => door(`site${i}`, { at: 1000 + i })));
  assert.deepEqual([vault.all('door').length, vault.all('door').at(-1).id], [most, 'site5']);
  vault.put(door('site9', { source: 'you' }));
  assert.deepEqual([vault.all('door').length, vault.all('door')[0].source, vault.all('door').filter((e) => e.id === 'site9').length], [most, 'you', 1]);
  assert.throws(() => vault.putMany([NAME_GIVEN, { kind: 'name', source: 'you', value: 7 }]), { code: 'entry' });
  assert.equal(vault.one('name'), undefined);
});
test('without a folder nothing is ever written, and that is the usual thing', async () => {
  const before = await fs.readdir(base), vault = await openVault();
  vault.put(NAME_GIVEN);
  await vault.flush();
  assert.deepEqual([vault.kept, vault.one('name'), await fs.readdir(base)], [false, 'Robin', before]);
});

// ---- going away ----
test('a source that is taken out leaves nothing behind, and nothing else goes with it', async () => {
  const place = newPlace(), vault = await openQuietly(place);
  vault.put(NAME_GIVEN);
  vault.put({ kind: 'likeness', source: 'photos', value: { nose: 0.4 } });
  vault.keepFile('face', Buffer.from('x'), 'image/png', 'photos');
  await vault.flush();
  assert.equal((await boxesIn(place)).length, 3);
  assert.equal(await vault.takeOut('photos'), 2);
  assert.equal((await boxesIn(place)).length, 1, 'gone from the disk at once');
  await vault.close();
  const again = await openQuietly(place);
  assert.deepEqual([again.one('name'), again.one('likeness'), again.file('face')], ['Robin', undefined, null]);
  await again.close();
});
/** What the files of a place hold, and who can read them. */
const keyLines = async ({ keyFolder }) => { const [name] = await fs.readdir(keyFolder); return (await fs.readFile(path.join(keyFolder, name), 'utf8')).trim().split('\n').map((line) => Buffer.from(line, 'hex')); };
const opens = async (folder, keys) => { let n = 0; for (const name of await boxesIn({ folder })) { const bytes = await fs.readFile(path.join(folder, name)); if (keys.some((k) => { try { return unlock(k, name, bytes); } catch { return false; } })) n++; } return n; };
test('what was taken out cannot be read in an older copy of the vault either', async () => {
  const place = newPlace(), vault = await openQuietly(place), copy = path.join(base, 'older copy');
  vault.put(NAME_GIVEN);
  vault.put({ kind: 'likeness', source: 'photos', value: { nose: 0.4 } });
  await vault.pause('walking', true);
  await vault.flush();
  await fs.cp(place.folder, copy, { recursive: true });
  const before = await keyLines(place);
  assert.equal(await opens(copy, before), 3);
  await vault.takeOut('photos');
  const after = await keyLines(place);
  assert.deepEqual([after.length, await opens(copy, after), await opens(place.folder, after), (await boxesIn(place)).length], [1, 0, 2, 2]);
  await vault.takeOut('photos');
  assert.deepEqual(await keyLines(place), after, 'nothing to take out, so nothing to do');
  await vault.close();
  const again = await openQuietly(place);
  assert.deepEqual([again.one('name'), again.one('likeness'), again.sources().find((s) => s.source === 'walking').paused], ['Robin', undefined, true]);
  await again.close();
});
/** What changes files. `left` more of these go through; after that nothing on this disk moves any more, until `mend()`. */
const REAL = { open: fs.open, rename: fs.rename, rm: fs.rm };
function stopAfter(left, names = Object.keys(REAL)) {
  for (const name of names) fs[name] = async (...args) => { if (name === 'open' && args[1] !== 'wx') return REAL.open(...args); if (left-- <= 0) throw new Error('the disk is full'); return REAL[name](...args); };
}
const mend = () => Object.assign(fs, REAL);
/** Everything a program that ended without a word leaves behind is its lock. */
const forsake = (place) => fs.rm(path.join(place.folder, 'open.json'));
for (const goesOn of [false, true]) test(`a change of the key that is interrupted loses nothing, wherever it stops, ${goesOn ? 'and the city goes on' : 'also when the computer stops with it'}`, { timeout: 60_000 }, async () => {
  let stops = 0;
  for (let steps = 0, done = false; !done; steps++) {
    const place = newPlace(), vault = await openQuietly(place), where = `stopped after ${steps} changes`;
    vault.put(NAME_GIVEN);
    vault.putMany([door('a.example', { at: 1000 }), door('b.example', { at: 2000 })]);
    vault.put({ kind: 'likeness', source: 'photos', value: { nose: 0.4 } });
    vault.keepFile('face', Buffer.from('a picture of Robin'), 'image/png', 'you');
    await vault.pause('walking', true);
    const before = await keyLines(place);
    stopAfter(steps);
    try { await vault.takeOut('photos'); done = true; } catch { stops++; } finally { mend(); }
    if (goesOn) vault.put({ ...NAME_GIVEN, value: 'Robin, later' });
    if (goesOn || done) await vault.close(); else await forsake(place);
    // The first time what was left undone is brought to its end, the second time that must have worked.
    for (const time of ['at first', 'and once more']) {
      const next = await openQuietly(place);
      assert.deepEqual([next.one('name'), next.all('door').map((e) => e.id), next.file('face')?.bytes.toString(), next.sources().find((s) => s.source === 'walking').paused, next.trouble], [goesOn ? 'Robin, later' : 'Robin', ['b.example', 'a.example'], 'a picture of Robin', true, ''], `${where}, ${time}`);
      const keys = await keyLines(place);
      if (keys.length === 1 && !keys[0].equals(before[0])) assert.deepEqual([next.one('likeness'), await opens(place.folder, before), await opens(place.folder, keys)], [undefined, 0, (await boxesIn(place)).length], where);
      else assert.deepEqual(keys, before, `${where}: it had not begun`);
      await next.close();
    }
  }
  assert.ok(stops > 12, `it was stopped at ${stops} places`);
});
test('while a change of the key is unfinished, what is newer counts and what is taken out stays out', async () => {
  const place = newPlace(), vault = await openQuietly(place);
  vault.put(NAME_GIVEN);
  vault.put(door('a.example'));
  vault.put({ kind: 'likeness', source: 'photos', value: { nose: 0.4 } });
  await vault.flush();
  const strange = path.join(place.folder, `${'0'.repeat(32)}.box`), [old] = await keyLines(place);
  stopAfter(2, ['open', 'rename']);
  await assert.rejects(vault.takeOut('photos'));
  await assert.rejects(vault.takeOut('walking'), 'its files go, although nothing can be written');
  mend();
  await forsake(place);
  const keys = await keyLines(place), names = ['you/name', 'you/settings'];
  assert.equal(keys.length, 2, 'both keys are written down');
  // Two boxes with the same label, whichever of the two files is read first: the one with the newer key was written later.
  const box = (key, label, value) => fs.writeFile(path.join(place.folder, nameOf(key, label)), close(key, nameOf(key, label), Buffer.from(JSON.stringify({ label, source: 'you', kind: label.slice(4), entries: [{ id: label.slice(4), kind: label.slice(4), source: 'you', at: 1000, value }] }))));
  for (const label of names) for (const key of keys) await box(key, label, key.equals(old) ? 'older' : 'newer');
  await fs.writeFile(strange, 'nobody knows what this is');
  const next = await openQuietly(place);
  assert.deepEqual([next.one('name'), next.one('settings'), next.one('likeness'), next.all('door').length], ['newer', 'newer', undefined, 0]);
  assert.deepEqual([await fs.readFile(strange, 'utf8'), (await keyLines(place)).length], ['nobody knows what this is', 1]);
  await next.close();
});
test('nothing new comes from a source that is switched off, also after a new start', async () => {
  const place = newPlace(), one = await openQuietly(place);
  one.put(door('a.example'));
  await one.pause('walking', true);
  assert.equal(one.put(door('b.example')), null);
  await one.close();
  const two = await openQuietly(place);
  assert.equal(two.put(door('c.example')), null);
  // What the city sends about its visitor stays on the list even now: nothing leaves unseen because a source is paused.
  assert.ok(two.put({ kind: 'sent', source: 'walking', id: 'a-visit', value: { to: 'world.example', what: 'the card' } }));
  assert.deepEqual(two.all('sent').map((e) => e.id), ['a-visit']);
  assert.equal(two.sources().find((s) => s.source === 'walking').paused, true);
  await two.pause('walking', false);
  assert.ok(two.put(door('d.example')));
  assert.deepEqual(two.all('door').map((e) => e.id).sort(), ['a.example', 'd.example']);
  await assert.rejects(two.pause('nobody', true), { code: 'source' });
  await two.close();
});
test('after "forget everything" not even a copy of the boxes opens with what is left', async () => {
  const place = newPlace(), vault = await openQuietly(place), copy = path.join(base, 'copy');
  vault.put(NAME_GIVEN);
  await vault.flush();
  await fs.cp(place.folder, copy, { recursive: true });
  await vault.erase();
  assert.deepEqual([vault.one('name'), await boxesIn(place)], [undefined, []]);
  const [key] = await fs.readdir(place.keyFolder), [box] = await boxesIn({ folder: copy });
  const left = Buffer.from((await fs.readFile(path.join(place.keyFolder, key), 'utf8')).trim(), 'hex');
  const bytes = await fs.readFile(path.join(copy, box));
  assert.throws(() => unlock(left, box, bytes), 'the old key is gone');
  vault.put({ ...NAME_GIVEN, value: 'Somebody else' });
  await vault.close();
  const again = await openQuietly(place);
  assert.equal(again.one('name'), 'Somebody else');
  await again.close();
});

// ---- names for others ----
test('every place knows the visitor by another name, and by the same one each time, until they leave or forget everything', async () => {
  const place = newPlace(), vault = await openQuietly(place), me = createIdentity(vault), world = 'world:wss://a.example', { id, box } = me.at(world);
  assert.match(id, /^[\w-]{43}$/);
  assert.equal(new Set([id, box, me.at('club:1').id, me.at('club:1').box, me.at('world:wss://b.example').id]).size, 5);
  await vault.close();
  const again = await openQuietly(place), still = createIdentity(again);
  assert.deepEqual([still.at(world).id, still.at(world).box], [id, box]);
  const club = still.at('club:1').id;
  still.leave(world);
  assert.notEqual(still.at(world).id, id, 'who left comes back as a stranger');
  assert.equal(still.at('club:1').id, club, 'and only there');
  await again.takeOut('keys');
  assert.notEqual(still.at('club:1').id, club);
  await again.pause('keys', true);
  await again.takeOut('keys');
  assert.throws(() => still.at(world), { code: 'keys_off' });
  await again.close();
});
test('a signature counts for its signer, its purpose and its words, and for nothing else', async () => {
  const vault = await openQuietly({}), me = createIdentity(vault).at('club:1'), other = createIdentity(vault).at('club:2'), words = Buffer.from('I found this club.'), signature = me.sign('deed', words);
  assert.equal(holds(me.id, 'deed', words, signature), true);
  for (const wrong of [[other.id, 'deed', words, signature], [me.id, 'vote', words, signature], [me.id, 'deed', Buffer.from('I found this club!'), signature], [me.id, 'deed', words, other.sign('deed', words)], [me.id, 'deed', words, ''], [me.id, 'deed', words, undefined], ['', 'deed', words, signature], [undefined, 'deed', words, signature], [`${me.id}=`, 'deed', words, signature], [me.box, 'deed', words, signature]]) assert.equal(holds(...wrong), false, JSON.stringify(wrong));
});
test('a key has one way of being written, and without the source "keys" nobody gets a name', async () => {
  const vault = await openVault({ log: quiet }), mine = createIdentity(vault).at('club:a'), bytes = Buffer.from('hello'), signature = mine.sign('test', bytes);
  // The last character of 43 holds two bits that mean nothing: with them, one member could count as four.
  const twins = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'].map((c) => mine.id.slice(0, -1) + c).filter((id) => id !== mine.id && Buffer.from(id, 'base64url').equals(Buffer.from(mine.id, 'base64url')));
  assert.equal(twins.length, 3);
  assert.ok(holds(mine.id, 'test', bytes, signature));
  for (const twin of [...twins, `${mine.id}=`, ` ${mine.id}`]) assert.ok(!holds(twin, 'test', bytes, signature), twin);
  const off = await openVault({ log: quiet });
  await off.pause('keys', true);
  assert.throws(() => createIdentity(off).at('club:a'), { code: 'keys_off' });
});
test('two agree on a secret that nobody else gets, another one for every purpose', async () => {
  const [ada, ben, eve] = await Promise.all([1, 2, 3].map(async () => createIdentity(await openQuietly({})).at('club:1'))), secret = ada.agree(ben.box, 'letters');
  assert.deepEqual([secret.length, ben.agree(ada.box, 'letters').equals(secret)], [32, true]);
  for (const other of [ada.agree(ben.box, 'keys'), ada.agree(eve.box, 'letters'), eve.agree(ben.box, 'letters')]) assert.ok(!other.equals(secret));
  for (const bad of ['', 'x', undefined, ben.id.slice(1), Buffer.alloc(32).toString('base64url')]) assert.throws(() => ada.agree(bad, 'letters'), `${bad}`);
});
test('Robin Vale, who does not exist, comes with what every part of the city needs to be tried', async () => {
  const folder = path.join(base, 'with parts'), said = [], vault = await openQuietly({});
  for (const [name, text] of Object.entries({ goals: "export const demo = (now) => [{ kind: 'goal', source: 'you', value: { words: 'to bake bread' }, at: now - 1000 }];", broken: 'export const demo = () => [{ kind: "nonsense" }];' })) { await fs.mkdir(path.join(folder, 'features', name), { recursive: true }); await fs.writeFile(path.join(folder, 'features', name, 'demo.mjs'), text); }
  await moveRobinIn(vault, { root: folder, now: 5000, log: (text) => said.push(text) });
  assert.deepEqual([vault.one('name'), vault.all('goal').map(({ value, at }) => [value.words, at])], ['Robin Vale', [['to bake bread', 4000]]]);
  assert.match(said.join('\n'), /^Robin Vale comes without what "broken" adds: The vault does not take that\.$/);
  const real = await openQuietly({});
  await moveRobinIn(real, { log: (text) => assert.fail(text) });
  assert.equal(real.one('name'), 'Robin Vale');
});

// ---- to another computer ----
test('everything can be taken along with a password, and comes in only as a whole', { timeout: 60_000 }, async () => {
  const here = await openQuietly({}), place = newPlace(), there = await openQuietly(place), picture = Buffer.alloc(300_000, 7);
  here.put(NAME_GIVEN);
  here.putMany([door('a.example', { at: 5000 }), door('b.example', { at: 6000 })]);
  here.keepFile('face', picture, 'image/png', 'photos');
  await here.pause('walking', true);
  await assert.rejects(here.takeAlong('short'), { code: 'password' });
  const file = await here.takeAlong('a long password');
  assert.ok(!file.toString('latin1').includes('Robin'));

  there.put({ ...NAME_GIVEN, value: 'Before' });
  await assert.rejects(there.bringIn(file, 'another password'), { code: 'password' });
  await assert.rejects(there.bringIn(await closeWith('a long password', 'everything', Buffer.from('{"version":99}')), 'a long password'), { code: 'version' });
  assert.equal(there.one('name'), 'Before', 'a file that does not open changes nothing');
  assert.deepEqual(await there.bringIn(file, 'a long password'), { left: 0 });
  await there.close();
  const again = await openQuietly(place);
  assert.equal(again.one('name'), 'Robin');
  assert.deepEqual(again.all('door').map(({ id, at }) => [id, at]), [['b.example', 6000], ['a.example', 5000]]);
  assert.ok(again.file('face').bytes.equals(picture));
  assert.equal(again.sources().find((s) => s.source === 'walking').paused, true);
  await again.close();
});

// ---- where it lies ----
test('the vault never lies in the project, nor where the window of the app is thrown away', async () => {
  const link = path.join(base, 'link');
  await fs.symlink(ROOT, link);
  for (const folder of [ROOT, path.join(ROOT, 'vault'), path.join(ROOT, '..private'), path.join(ROOT, 'data', '..', 'x'), link, path.join(link, 'deep', 'down')]) assert.throws(() => chosenPlace(folder), /cannot lie in the folder of the city/, folder);
  assert.equal(chosenPlace(path.join(base, 'mine')).folder, path.join(base, 'mine'));
  assert.ok(chosenPlace(`${ROOT}-vault`), 'beside the project is not in it');
  assert.ok(path.relative(path.join(base, 'mine'), chosenPlace(path.join(base, 'mine')).keyFolder).startsWith('..'), 'also a vault in a chosen place has its key elsewhere: such a place is often one that is copied');
  for (const [platform, app] of [['darwin', path.join('/home/x/Library/Application Support', NAME)], ['linux', path.join('/home/x/.local/share', NAME)], ['win32', path.join('/home/x/AppData/Local', NAME)]]) {
    const { folder, keyFolder } = usualPlace({ platform, env: {}, home: '/home/x' });
    assert.ok(path.relative(app, folder).startsWith('..'), `${platform}: removing the app would throw the vault away`);
    assert.ok(path.relative(folder, keyFolder).startsWith('..'), `${platform}: the key must not lie in the vault`);
    assert.notEqual(path.dirname(folder), path.dirname(keyFolder), `${platform}: whoever copies the folder with the vault in it must not get the key too`);
  }
});
test('a test never gets at the real vault, not even by starting the whole program', async () => {
  assert.ok(process.env.NODE_TEST_CONTEXT, 'the runner of these tests says so to the programs they start');
  assert.deepEqual([await placeOf(undefined), await placeOf('none'), await placeOf('demo')], [{}, {}, { demo: true }]);
  const own = path.join(base, 'chosen');
  assert.deepEqual([(await placeOf(own, 'system')).key, (await placeOf(own)).key, await placeOf('none', 'system')], ['system', undefined, {}]);
  await assert.rejects(placeOf(own, 'sytem'), /After --key stands/);
});

// ---- when something is wrong ----
test('two cities cannot have the same vault open, but one that ended without a word does not keep it shut', async () => {
  const place = newPlace(), one = await openQuietly(place);
  await assert.rejects(openQuietly(place), { code: 'vault_taken' });
  one.put(NAME_GIVEN);
  await one.close();
  const lock = path.join(place.folder, 'open.json'), before = new Date(Date.now() - 60_000);
  await fs.writeFile(lock, JSON.stringify({ what: 'city-vault', pid: 2 ** 22 + 12345 })); // nobody has this number
  await (await openQuietly(place)).close();
  await fs.writeFile(lock, JSON.stringify({ what: 'city-vault', pid: process.ppid })); // somebody else has the number now
  await fs.utimes(lock, before, before);
  const two = await openQuietly(place);
  assert.equal(two.one('name'), 'Robin');
  await two.close();
});
test('a box that does not open is left as it is, and the rest works', async () => {
  const place = newPlace(), one = await openQuietly(place), said = [];
  one.put(NAME_GIVEN);
  await one.flush();
  const [name] = await boxesIn(place);
  one.put(door('a.example'));
  await one.close();
  await fs.writeFile(path.join(place.folder, name), 'spoiled');
  const two = await openQuietly(place, { log: (text) => said.push(text) });
  assert.deepEqual([two.one('name'), two.all('door').length, said.length], [undefined, 1, 1]);
  assert.match(two.trouble, /could not be opened/);
  await two.close();
  assert.equal(await fs.readFile(path.join(place.folder, name), 'utf8'), 'spoiled');
});
test('without its key the vault stays shut and is not written over; with the key it opens again', async () => {
  const place = newPlace(), one = await openQuietly(place);
  one.put(NAME_GIVEN);
  await one.close();
  const [key] = await fs.readdir(place.keyFolder), file = path.join(place.keyFolder, key), before = await boxesIn(place);
  await fs.rename(file, `${file}.away`);
  for (let i = 0; i < 2; i++) await assert.rejects(openQuietly(place), { code: 'vault_key' }, 'also the second time: no lock is left behind');
  assert.deepEqual(await boxesIn(place), before);
  await fs.rename(`${file}.away`, file);
  const two = await openQuietly(place);
  assert.equal(two.one('name'), 'Robin');
  await two.close();
  await fs.rename(path.join(place.folder, 'about.json'), path.join(base, 'about.json'));
  await assert.rejects(openQuietly(place), { code: 'vault' });
});
test('a vault that cannot be written says so, and writes everything when it can again', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async () => {
  const place = newPlace(), vault = await openQuietly(place), news = [];
  vault.onNews((n) => { if ('trouble' in n) news.push(n.trouble); });
  await fs.chmod(place.folder, 0o500);
  vault.put(NAME_GIVEN);
  await assert.rejects(vault.flush());
  assert.match(vault.trouble, /could not write/);
  await fs.chmod(place.folder, 0o700);
  vault.put(door('a.example'));
  await vault.close();
  assert.deepEqual([news.length, news.at(-1)], [2, '']);
  const again = await openQuietly(place);
  assert.deepEqual([again.one('name'), again.all('door').length], ['Robin', 1]);
  await again.close();
});

// ---- the page and the vault ----
const vaultPart = (place) => ({ file: new URL('../server/vault/index.mjs', import.meta.url), make: (m) => m.createVaultPart({ ...place, log: quiet }), sorry: 'no vault' });
const cityWith = (place, more) => openCity({ plans: () => ({ ...PARTS(), vault: vaultPart(place) }), ...more });
/** A line as the page of that city would open it. */
const lineTo = (at) => async () => { const own = await visit(at); return new WebSocket(`ws://127.0.0.1:${at}/api/me`, { headers: { cookie: own, origin: `http://127.0.0.1:${at}` } }); };

test('the page has at once what it puts in, and the vault a moment later; another page hears of it', { timeout: 60_000 }, async (t) => {
  const place = newPlace(), city = await cityWith(place), one = await openMe({ connect: lineTo(city.port) }), two = await openMe({ connect: lineTo(city.port) }), heard = [];
  t.after(async () => { one.close(); two.close(); await city.close(); });
  assert.deepEqual([one.kept, one.trouble], [true, '']);
  two.on('name', () => heard.push(two.one('name')));
  const { saved } = one.put('name', 'Robin');
  assert.equal(one.one('name'), 'Robin');
  assert.equal(await saved, true);
  await until(() => heard.length);
  assert.deepEqual(heard, ['Robin']);
  await one.putMany('door', [{ key: 'a' }, { key: 'b' }], { source: 'walking', ids: ['a', 'b'] }).saved;
  await until(() => two.all('door').length === 2);
  assert.deepEqual(two.all('door').map((e) => e.id), ['b', 'a']);
  assert.equal(await one.remove('door', 'a'), true);
  await until(() => two.all('door').length === 1);
  assert.throws(() => one.put('name', 7), { code: 'entry' });

  const picture = new Blob([new Uint8Array(200_000).fill(9)], { type: 'image/png' });
  assert.equal(await one.keepFile('face', picture, 'photos'), true);
  const back = await two.file('face');
  assert.deepEqual([back.size, back.type, new Uint8Array(await back.arrayBuffer())[199_999]], [200_000, 'image/png', 9]);
  assert.equal(await two.file('nothing'), null);
  assert.deepEqual((await one.sources()).filter((s) => s.since || s.files.length).map(({ source, kinds, files }) => [source, kinds, files]), [['you', { name: 1 }, []], ['walking', { door: 1 }, []], ['photos', {}, ['face']]]);

  const along = await one.takeAlong('a long password');
  await one.erase();
  assert.equal(one.one('name'), undefined);
  await until(() => two.one('name') === undefined);
  await assert.rejects(one.bringIn(along, 'a wrong password'), { code: 'password' });
  await one.bringIn(along, 'a long password');
  assert.equal(one.one('name'), 'Robin');
  await until(() => two.one('name') === 'Robin');
  assert.equal(await one.takeOut('walking'), 1);
  await until(() => !two.all('door').length);
  assert.equal(two.one('name'), 'Robin');
});
test('keys never go to a page, whatever it asks', async (t) => {
  const place = newPlace(), first = await openQuietly(place);
  first.put({ kind: 'key', source: 'you', value: { secret: 'k1' }, id: 'k' });
  await first.close();
  const city = await cityWith(place), line = await lineTo(city.port)(), got = [];
  t.after(async () => { line.close(); await city.close(); });
  await new Promise((ok) => line.addEventListener('open', ok));
  line.addEventListener('message', ({ data }) => got.push(data));
  const asks = [{ do: 'start' }, { do: 'all', kind: 'key' }, { do: 'sources' }, { do: 'change', put: [{ kind: 'key', source: 'you', id: 'k', value: {} }] }, { do: 'change', remove: [{ kind: 'key', id: 'k' }] }, { do: 'constructor' }, { do: 'file', name: 'key' }, 'nonsense', null, 7];
  asks.forEach((ask, i) => line.send(typeof ask === 'object' && ask ? JSON.stringify({ n: i + 1, ...ask }) : String(ask)));
  await until(() => got.length === asks.length);
  assert.ok(!got.join('').includes('k1') && !/"key"/.test(got.join('')), got.join('\n'));
  assert.equal(got.filter((text) => JSON.parse(text).error).length, 7);
  const { vault } = await city.vault();
  assert.deepEqual(vault.one('key'), { secret: 'k1' });
});
test('a line takes no message that is cut off, and tells a page that is gone nothing', async () => {
  const vault = await openQuietly(newPlace()), said = [];
  let heard, gone;
  createLine(vault, { log: quiet })({ onMessage: (fn) => { heard = fn; }, onClose: (fn) => { gone = fn; }, send: (data) => said.push(String(data)) });
  const pack = (words, bytes = Buffer.from('png')) => { const text = Buffer.from(JSON.stringify(words)), length = Buffer.alloc(4); length.writeUInt32BE(text.length); return Buffer.concat([length, text, bytes]); };
  const face = { n: 1, do: 'keepFile', name: 'face', type: 'image/png', source: 'photos' };
  await heard(pack(face), true);
  assert.deepEqual([JSON.parse(said.at(-1)), vault.file('face').bytes.toString()], [{ n: 1, ok: true }, 'png']);
  for (const bad of [Buffer.alloc(0), Buffer.from([0, 0, 0]), Buffer.from([0, 0, 0, 200, 1, 2]), pack(face).subarray(0, 30)]) { await heard(bad, true); assert.match(JSON.parse(said.at(-1)).error.message, /cut off/); }
  await heard(JSON.stringify(face), false);
  assert.match(JSON.parse(said.at(-1)).error.message, /no file/);
  const before = said.length;
  gone();
  vault.put(NAME_GIVEN);
  assert.equal(said.length, before);
  await vault.close();
});
test('a page shows what the vault has: no more than fits, nothing from a source that is off or was taken out elsewhere', async (t) => {
  const city = await cityWith(newPlace()), one = await openMe({ connect: lineTo(city.port), now: () => 1000 }), two = await openMe({ connect: lineTo(city.port) }), many = Array.from({ length: 205 }, (_, i) => String(i));
  t.after(async () => { one.close(); two.close(); await city.close(); });
  const { saved } = one.putMany('door', many.map((key) => ({ key })), { source: 'walking', ids: many });
  assert.equal(one.all('door').length, KINDS.door.most);
  await saved;
  const { vault } = await city.vault();
  assert.deepEqual(vault.all('door').map((e) => e.id), one.all('door').map((e) => e.id), 'of things that happen in the same moment the order is clear');
  assert.equal(one.all('door')[0].id, '204');
  await until(() => two.all('door').length === KINDS.door.most);
  await one.pause('walking', true);
  await one.put('door', { key: 'new' }, { source: 'walking', id: 'new' }).saved;
  assert.ok(!one.all('door').some((e) => e.id === 'new'));
  await one.takeOut('walking');
  await until(() => !two.all('door').length);
});
test('what the vault refuses is on the page as it was before, and only what was refused', async (t) => {
  const city = await cityWith(newPlace()), me = await openMe({ connect: lineTo(city.port) });
  t.after(async () => { me.close(); await city.close(); });
  await me.put('name', 'Robin').saved;
  await me.putMany('door', [{ key: 'a', name: 'First' }, { key: 'b' }], { source: 'walking', ids: ['a', 'b'] }).saved;
  for (const source of ['you', 'walking']) await me.pause(source, true);
  const jobs = [me.put('name', 'Somebody else').saved, me.putMany('door', [{ key: 'a', name: 'Second' }, { key: 'c' }], { source: 'walking', ids: ['a', 'c'] }).saved];
  assert.equal(me.one('name'), 'Somebody else', 'shown at once');
  await Promise.all(jobs);
  assert.deepEqual([me.one('name'), me.all('door').map((e) => `${e.id} ${e.value.name ?? ''}`).sort()], ['Robin', ['a First', 'b ']]);
});
test('while it is asked what was there before, something newer is not taken back', async (t) => {
  const city = await cityWith(newPlace());
  let meanwhile = null, later = null;
  const me = await openMe({ async connect() {
    const line = await lineTo(city.port)(), send = line.send.bind(line);
    line.send = (words) => { send(words); if (meanwhile && JSON.parse(words).do === 'all') { later = meanwhile(); meanwhile = null; } };
    return line;
  } });
  t.after(async () => { me.close(); await city.close(); });
  const walked = (name) => me.put('door', { key: 'b', name }, { source: 'walking', id: 'b' }).saved;
  await walked('First');
  await me.pause('you', true);
  meanwhile = () => walked('Second');
  await me.put('door', { key: 'a' }, { source: 'you', id: 'a' }).saved;
  assert.equal(await later, true, 'somebody asked, and something came in between');
  assert.deepEqual(me.all('door').map((e) => `${e.id} ${e.value.name}`), ['b Second']);
});
test('visits are counted only when it is known how many there were', async (t) => {
  const place = newPlace(), before = await openQuietly(place);
  before.put({ kind: 'visits', source: 'walking', value: 56 });
  await before.close();
  let city = await cityWith(place);
  const { port } = city;
  await city.close();
  t.mock.method(console, 'warn', quiet);
  const me = await openMe({ connect: lineTo(port) }), memory = createMemory(me);
  t.after(async () => { me.close(); await city.close(); });
  assert.deepEqual([me.knows('visits'), me.kept], [false, false]);
  memory.count();
  city = await cityWith(place, { port });
  await until(() => me.knows('visits'));
  assert.equal(memory.get('visits'), 56);
  memory.count();
  await until(async () => (await city.vault()).vault.one('visits') === 57);
});
test('one setting changed while the vault did not answer leaves the others as they were', async (t) => {
  const place = newPlace(), before = await openQuietly(place);
  before.put({ kind: 'settings', source: 'you', value: { sound: false, quality: 'high', calm: true } });
  before.put({ kind: 'note', source: 'you', id: 'street/settings', value: { surprise: 9, forgotten: { 'word tram': 1 } } });
  before.put({ kind: 'note', source: 'you', id: 'other', value: { kept: true } });
  await before.close();
  let city = await cityWith(place);
  const { port } = city;
  await city.close();
  t.mock.method(console, 'warn', quiet);
  const me = await openMe({ connect: lineTo(port) }), memory = createMemory(me), slider = (n) => (old) => ({ ...old, surprise: n });
  t.after(async () => { me.close(); await city.close(); });
  memory.setting('sound', true);
  assert.equal(memory.get('settings').sound, true, 'shown at once');
  for (const n of [3, 4]) me.alter('note', slider(n), { id: 'street/settings' });
  assert.deepEqual(me.all('note').map((e) => e.value), [{ surprise: 4 }]);
  city = await cityWith(place, { port });
  await until(() => me.knows('settings') && me.knows('note'));
  const whole = { sound: true, quality: 'high', calm: true }, note = { surprise: 4, forgotten: { 'word tram': 1 } }, of = (from) => from.all('note').find((e) => e.id === 'street/settings').value;
  assert.deepEqual([memory.get('settings'), of(me)], [whole, note]);
  const { vault } = await city.vault();
  await until(() => vault.one('settings').sound && of(vault).surprise === 4);
  assert.deepEqual([vault.one('settings'), of(vault), vault.all('note').length], [whole, note, 2]);
  assert.equal(await me.alter('settings', (old) => ({ ...old, calm: false })).saved, true, 'and once it is known it is an ordinary change');
  assert.deepEqual(vault.one('settings'), { ...whole, calm: false });
  assert.throws(() => me.alter('note', () => null, { id: 'other' }), { code: 'entry' });
});
test('a change that waited for the vault is not made once everything is forgotten', async (t) => {
  const place = newPlace();
  let city = await cityWith(place);
  const { port } = city;
  await city.close();
  t.mock.method(console, 'warn', quiet);
  const me = await openMe({ connect: lineTo(port) });
  t.after(async () => { me.close(); await city.close(); });
  me.alter('settings', () => ({ sound: false }));
  await assert.rejects(me.erase());
  city = await cityWith(place, { port });
  await until(() => me.knows('settings'));
  assert.deepEqual([me.one('settings'), (await city.vault()).vault.one('settings')], [undefined, undefined]);
});
test('what could not be had at the start is there as soon as the vault answers', async (t) => {
  const place = newPlace(), before = await openQuietly(place);
  before.put({ kind: 'answer', source: 'questions', id: 'q1', value: { value: 4 } });
  await before.close();
  let city = await cityWith(place);
  const { port } = city, heard = [];
  await city.close();
  t.mock.method(console, 'warn', quiet);
  const me = await openMe({ connect: lineTo(port) });
  t.after(async () => { me.close(); await city.close(); });
  me.on('answer', () => heard.push(me.all('answer').length));
  await assert.rejects(me.load('answer'), { code: 'closed' });
  city = await cityWith(place, { port });
  await until(() => heard.at(-1));
  assert.deepEqual([me.knows('answer'), me.knows('import'), me.all('answer').map((e) => e.value)], [true, false, [{ value: 4 }]]);
});
test('what was waiting for the city to come back is forgotten too when everything is', async (t) => {
  const place = newPlace();
  let city = await cityWith(place);
  const { port } = city, me = await openMe({ connect: lineTo(port) });
  t.after(async () => { me.close(); await city.close(); });
  await city.close();
  await until(() => me.trouble);
  await me.put('name', 'Robin').saved;
  await assert.rejects(me.erase());
  city = await cityWith(place, { port });
  await until(() => !me.trouble);
  assert.equal((await city.vault()).vault.one('name'), undefined);
});
test('what is said while the city is being started again is not lost', async (t) => {
  const place = newPlace();
  let city = await cityWith(place);
  const { port } = city, me = await openMe({ connect: lineTo(port) }), troubles = [];
  t.after(async () => { me.close(); await city.close(); });
  me.on('trouble', () => troubles.push(me.trouble));
  await me.put('name', 'Before').saved;
  await city.close();
  await until(() => troubles.length);
  assert.equal(await me.put('name', 'While it was away').saved, false);
  me.put('door', { key: 'a' }, { source: 'walking', id: 'a' });
  me.remove('door', 'a');
  city = await cityWith(place, { port });
  await until(() => troubles.at(-1) === '');
  const { vault } = await city.vault();
  assert.deepEqual([vault.one('name'), vault.all('door').length, me.one('name')], ['While it was away', 0, 'While it was away']);
});
test('a line that keeps breaking is tried again more and more rarely, and by one hand only', async (t) => {
  const { mock } = t;
  mock.timers.enable({ apis: ['setTimeout'] });
  let dials = 0;
  const connect = async () => { dials++; const line = Object.assign(new EventTarget(), { readyState: 1, close: quiet, send: quiet }); setImmediate(() => { line.dispatchEvent(new Event('open')); setImmediate(() => { line.readyState = 3; line.dispatchEvent(Object.assign(new Event('close'), { reason: 'Your vault is open already.' })); }); }); return line; };
  const warn = mock.method(console, 'warn', quiet), me = await openMe({ connect });
  assert.deepEqual([me.trouble, me.kept, warn.mock.callCount()], ['Your vault is open already.', false, 1]);
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((ok) => setImmediate(ok)); };
  const seen = [];
  for (let second = 0; second < 40; second++) { mock.timers.tick(1000); await settle(); seen.push(dials); }
  assert.ok(seen.at(-1) >= 6 && seen.at(-1) <= 10, `${seen}`);
  me.close();
});

test('an old change that got no answer does not undo a newer one', async (t) => {
  const { mock } = t;
  mock.timers.enable({ apis: ['setTimeout'] });
  const asked = [], reply = (n, ok) => setImmediate(() => line.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify({ n, ok }) })));
  const line = Object.assign(new EventTarget(), { readyState: 1, close: quiet, send(text) { const message = JSON.parse(text); if (message.do === 'start') reply(message.n, { kinds: {}, kept: true, trouble: '' }); else asked.push(message); } });
  const me = await openMe({ connect: async () => { setImmediate(() => line.dispatchEvent(new Event('open'))); return line; } });
  const first = me.put('name', 'Old').saved, second = me.put('name', 'New').saved;
  reply(asked[1].n, [true]);
  await second;
  mock.timers.tick(20_000);
  assert.equal(await first, false);
  me.put('door', { key: 'a' }, { source: 'walking', id: 'a' });
  assert.deepEqual(asked.at(-1).put.map((e) => e.kind), ['door']);
  me.close();
});

// ---- the memory of the page ----
test('what the browser kept before the vault moves in once, and goes from the browser only then', async () => {
  const old = { name: 'Robin', look: { hair: 'short' }, visits: 3, settings: { sound: false }, visited: [{ key: 'b', url: 'https://b/', at: '2026-12-22T10:00:00.000Z' }, { key: 'a', url: 'https://a/', at: '2026-12-21T10:00:00.000Z' }], built: [{ key: 'https://c/x' }, { key: 'd' }], links: [['b', 'a']] };
  const kept = new Map([['internet-city', JSON.stringify(old)]]), storage = { getItem: (k) => kept.get(k) ?? null, removeItem: (k) => kept.delete(k) };
  const loose = await looseMe();
  assert.equal(await moveIn(loose, storage), false, 'nowhere to keep it, so it stays where it is');
  assert.equal(kept.size, 1);
  const me = { ...loose, kept: true, put: loose.put, one: loose.one, all: loose.all, putMany: loose.putMany };
  assert.equal(await moveIn({ ...me, put: (...a) => ({ ...loose.put(...a), saved: Promise.resolve(false) }) }, storage), false, 'the vault did not get it');
  assert.equal(kept.size, 1);
  assert.equal(await moveIn(me, storage), true);
  assert.equal(kept.size, 0);
  const memory = createMemory(me);
  assert.deepEqual([memory.get('name'), memory.get('look'), memory.get('visits'), memory.get('settings')], ['Robin', { hair: 'short' }, 3, { sound: false, quality: 'medium', calm: false }]);
  assert.deepEqual(memory.get('visited').map((v) => [v.key, v.at]), [['b', '2026-12-22T10:00:00.000Z'], ['a', '2026-12-21T10:00:00.000Z']]);
  assert.deepEqual([memory.get('built').map((b) => b.key), memory.get('links')], [['https://c/x', 'd'], [['b', 'a']]]);
  assert.equal(await moveIn(me, { getItem: () => 'not json{', removeItem: assert.fail }), false);
});
// ---- codes that the city makes ----
const LETTERS = '23456789ACDEFHJKMNPRTVWXY';
test('a code is read however it is typed, and a slip is found and placed', () => {
  const code = makeCode(), groups = code.split(' '), wrong = (text) => readCode(text).group;
  assert.match(code, /^([2-9AC-FHJKMNPRTV-Y]{5} ){5}[2-9AC-FHJKMNPRTV-Y]{5}$/);
  assert.notEqual(makeCode(), code);
  for (const typed of [code, code.toLowerCase(), code.replaceAll(' ', ''), code.replaceAll(' ', '-'), `  ${code.replaceAll(' ', ' \u2013 ')}\n`, code.replaceAll(' ', '\u00a0'), [...code.replaceAll(' ', '')].join(' ')]) assert.equal(readCode(typed).code, code, typed);
  for (const [i, group] of groups.entries()) {
    const others = (changed) => groups.map((g, j) => (j === i ? changed : g)).join(' ');
    for (let at = 0; at < 5; at++) {
      for (const letter of LETTERS) if (letter !== group[at]) assert.equal(wrong(others(group.slice(0, at) + letter + group.slice(at + 1))), i + 1);
      if (at < 4 && group[at] !== group[at + 1]) assert.equal(wrong(others(group.slice(0, at) + group[at + 1] + group[at] + group.slice(at + 2))), i + 1, 'two that changed places');
    }
    assert.match(readCode(others(group.slice(1))).wrong, new RegExp(`^The ${ORDER[i]} group has 4`));
  }
  for (let i = 0; i < 5; i++) assert.ok(readCode([...groups.slice(0, i), groups[i + 1], groups[i], ...groups.slice(i + 2)].join('')).wrong, 'two groups that changed places');
  assert.equal(readCode('').wrong, 'Type the code.');
  assert.equal(readCode(null).wrong, 'Type the code.');
  assert.match(readCode(code.replaceAll(' ', '').slice(2)).wrong, /These are 28/);
  assert.match(readCode(`!${'\u00fc'.repeat(30)}`).wrong, /first group never/);
});
test('what cannot stand in a code is read as what it was meant to be', () => {
  // Chance is replaced, so that every sign occurs that somebody could misread.
  const from = (numbers) => makeCode((bytes) => { numbers.forEach((n, i) => { bytes[i] = n; }); return bytes; }), all = from(Array.from({ length: 64 }, (_, i) => i % 25));
  for (const [typed, meant] of Object.entries({ 0: 'D', o: 'D', q: 'D', z: '2', s: '5', g: '6', b: '8', u: 'V' })) { assert.ok(all.includes(meant), meant); assert.equal(readCode(all.replaceAll(meant, typed)).code, all, typed); }
  assert.equal(from([255, 254, 250, ...Array(61).fill(1)]).slice(0, 4), '3333', 'numbers above 250 would make some signs come more often');
});

// ---- the code on paper ----
const elsewhere = async ({ folder }) => { const other = newPlace(); await fs.cp(folder, other.folder, { recursive: true }); await fs.rm(path.join(other.folder, 'open.json'), { force: true }); return other; };
/** Another computer: there is a copy of the folder, and no key. */
const openWithPaper = async (place, code) => { const error = await openQuietly(place).then(() => assert.fail('opens without its key'), (e) => e); await error.paper(code); return openQuietly(place); };
const SLOW = { timeout: 60_000 };
test('a copy of the folder and the code on paper open the vault on another computer', SLOW, async () => {
  const place = newPlace(), one = await openQuietly(place), news = [];
  one.onNews(({ paper }) => { if (paper !== undefined) news.push(paper); });
  one.put(NAME_GIVEN);
  assert.equal(one.paper, null);
  await one.flush();
  const before = await elsewhere(place), { code, at } = await one.putOnPaper();
  assert.deepEqual([one.paper, news], [{ at }, [{ at }]]);
  assert.ok(await one.tryPaper(code));
  await assert.rejects(one.tryPaper(makeCode()), { code: 'paper' });
  await one.flush();
  assert.ok(!(await read(place.folder)).includes(code) && !(await read(place.keyFolder)).includes(code.slice(0, 5)), 'the code is kept nowhere');
  const other = await elsewhere(place), untouched = await read(other.folder), shut = await openQuietly(other).catch((e) => e);
  assert.deepEqual([shut.code, typeof shut.paper], ['vault_key', 'function']);
  assert.ok(Buffer.byteLength(shut.message) <= 123, 'it has to fit into the last word of a line');
  await assert.rejects(shut.paper(makeCode()), { code: 'paper' });
  await assert.rejects(shut.paper(), { code: 'paper' }, 'no code at all');
  assert.equal(await read(other.folder), untouched, 'nothing is written into it');
  await assert.rejects(fs.readdir(other.keyFolder), 'a wrong code leaves no key behind');
  const two = await openWithPaper(other, code);
  assert.deepEqual([two.one('name'), two.paper], ['Robin', { at }]);
  await two.close();
  const none = await openQuietly(before).catch((e) => e);
  assert.deepEqual([none.code, none.paper], ['vault_key', undefined], 'without a code there is no way');
  await one.close();
});
test('the code on paper goes on opening the vault after its key has changed; a new code or none makes it worthless', SLOW, async () => {
  const place = newPlace(), one = await openQuietly(place), opens = async (code) => { const other = await elsewhere(place); try { const v = await openWithPaper(other, code); const name = v.one('name'); await v.close(); return name; } catch (error) { return error.code; } };
  one.put(NAME_GIVEN);
  one.put(door('a.example'));
  const { code: first } = await one.putOnPaper();
  await one.takeOut('walking');
  assert.equal(await opens(first), 'Robin');
  const onPaper = () => fs.readFile(path.join(place.folder, PAPER), 'utf8'), kept = await onPaper();
  const { code: second } = await one.putOnPaper();
  assert.deepEqual([await opens(first), await opens(second)], ['paper', 'Robin']);
  // Whoever kept the first file and its code has the key of that time, and it opens nothing of what lies here now.
  const then = await unseal(kept, first), now = await unseal(await onPaper(), second);
  assert.ok(then.length && now.length && !now.some((key) => then.some((old) => old.equals(key))));
  await one.withdrawPaper();
  assert.deepEqual([one.paper, (await fs.readdir(place.folder)).includes(PAPER)], [null, false]);
  assert.equal((await openQuietly(await elsewhere(place)).catch((e) => e)).paper, undefined);
  await assert.rejects(one.tryPaper(second), { code: 'paper' });
  await one.withdrawPaper();
  await one.close();
  const again = await openQuietly(place);
  assert.deepEqual([again.one('name'), again.paper, again.trouble], ['Robin', null, '']);
  await again.close();
});
test('a key that is damaged is put right with the code on paper, and without one it is left as it is', async () => {
  const place = newPlace(), one = await openQuietly(place), spoil = async () => { const [name] = await fs.readdir(place.keyFolder), file = path.join(place.keyFolder, name); await fs.writeFile(file, (await fs.readFile(file, 'utf8')).slice(0, 31)); return file; };
  one.put(NAME_GIVEN);
  await one.close();
  const file = await spoil(), whole = await openQuietly(place).catch((e) => e);
  assert.deepEqual([whole.code, whole.paper, (await fs.readFile(file, 'utf8')).length], ['vault_key', undefined, 31]);
  assert.match(whole.message, /damaged/);
  const next = newPlace(), two = await openQuietly(next);
  two.put(NAME_GIVEN);
  const { code } = await two.putOnPaper();
  await two.close();
  await fs.writeFile(path.join(next.keyFolder, (await fs.readdir(next.keyFolder))[0]), 'not a key');
  const again = await openWithPaper(next, code);
  assert.equal(again.one('name'), 'Robin');
  await again.close();
});
test('what is brought in takes the place of what was here; it is not added to it', async () => {
  const from = await openQuietly(newPlace()), place = newPlace(), to = await openQuietly(place);
  from.put(NAME_GIVEN);
  await from.pause('cv', true);
  to.put(door('here.example'));
  to.keepFile('face', Buffer.from('here'), 'image/png', 'photos');
  await to.pause('photos', true);
  await to.bringIn(await from.takeAlong('eight letters'), 'eight letters');
  await Promise.all([from.close(), to.close()]);
  const again = await openQuietly(place), off = again.sources().filter((s) => s.paused).map((s) => s.source);
  assert.deepEqual([again.one('name'), again.all('door'), again.file('face'), off], ['Robin', [], null, ['cv']]);
  await again.close();
});
test('when the key cannot be changed everything goes all the same, the visitor is told, and what comes next can be opened', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async () => {
  const place = newPlace(), one = await openQuietly(place);
  one.put(NAME_GIVEN);
  await one.flush();
  await fs.chmod(place.keyFolder, 0o500);
  await assert.rejects(one.erase());
  assert.deepEqual([await boxesIn(place), one.one('name')], [[], undefined]);
  one.put(door('after.example'));
  await one.close();
  await fs.chmod(place.keyFolder, 0o700);
  const two = await openQuietly(place), key = () => read(place.keyFolder), was = await key();
  assert.deepEqual([two.all('door').map((e) => e.id), two.trouble], [['after.example'], '']);
  await two.erase();
  assert.notEqual(await key(), was);
  await two.close();
});
test('a source that is taken out while something is being written is gone, and the rest is whole', async () => {
  const place = newPlace(), one = await openQuietly(place), large = Buffer.alloc(6_000_000, 1);
  one.keepFile('face', large, 'image/png', 'photos');
  one.keepFile('scene', large, 'image/png', 'cv');
  one.put(NAME_GIVEN);
  const writing = one.flush(), going = one.takeOut('photos');
  one.put(door('b.example'));
  await Promise.all([writing, going]);
  await one.close();
  const two = await openQuietly(place);
  assert.deepEqual([two.one('name'), two.file('face'), two.file('scene').bytes.equals(large), two.all('door').length, two.trouble], ['Robin', null, true, 1, '']);
  assert.equal((await boxesIn(place)).length, 3);
  assert.equal((await fs.readFile(path.join(place.keyFolder, (await fs.readdir(place.keyFolder))[0]), 'utf8')).trim().length, 64, 'one key, not two');
  await two.close();
});
test('what is said while everything is being forgotten stays, and what was there before does not come back', async (t) => {
  const place = newPlace(), one = await openQuietly(place), { readdir } = fs;
  one.keepFile('face', Buffer.alloc(8_000_000, 1), 'image/png', 'photos');
  one.put(NAME_GIVEN);
  const writing = one.flush();
  let said = false;
  t.mock.method(fs, 'readdir', async (...what) => { // the folder is about to be emptied: somebody opens a door, and the city wants to write that down
    if (!said) { said = true; one.put(door('b.example')); one.flush(); await new Promise((ok) => { setTimeout(ok, 200); }); }
    return readdir(...what);
  });
  await one.erase();
  await writing;
  await one.flush();
  assert.ok(said);
  await one.close();
  const two = await openQuietly(place);
  assert.deepEqual([two.one('name'), two.file('face'), two.trouble, two.all('door').map((e) => e.id)], [undefined, null, '', ['b.example']]);
  await two.close();
});
test('a code that is withdrawn stays withdrawn, also when the key cannot be changed', { skip: process.platform === 'win32' || process.getuid?.() === 0, ...SLOW }, async () => {
  const place = newPlace(), one = await openQuietly(place);
  one.put(NAME_GIVEN);
  await one.putOnPaper();
  await fs.chmod(place.keyFolder, 0o500);
  await assert.rejects(one.withdrawPaper());
  await one.close();
  await fs.chmod(place.keyFolder, 0o700);
  const two = await openQuietly(place);
  assert.deepEqual([two.one('name'), two.paper, (await fs.readdir(place.folder)).includes(PAPER)], ['Robin', null, false]);
  await two.close();
});
test('two codes asked for at the same moment: the last one counts, and both answers are honest', SLOW, async () => {
  const place = newPlace(), one = await openQuietly(place), [a, b] = await Promise.all([one.putOnPaper(), one.putOnPaper()]);
  assert.notEqual(a.code, b.code);
  await assert.rejects(one.tryPaper(a.code), { code: 'paper' });
  assert.ok(await one.tryPaper(b.code));
  await one.close();
});
test('a file for the code that is old, damaged or gone is made anew at the next start', SLOW, async () => {
  const place = newPlace(), one = await openQuietly(place), file = path.join(place.folder, PAPER);
  one.put(NAME_GIVEN);
  one.put(door('a.example'));
  const { code } = await one.putOnPaper(), old = await fs.readFile(file, 'utf8');
  await one.takeOut('walking');
  await one.close();
  const now = await fs.readFile(file, 'utf8');
  assert.notEqual(now, old);
  for (const spoil of [() => fs.writeFile(file, old), () => fs.writeFile(file, '{"version":1'), () => fs.rm(file)]) {
    await spoil();
    const again = await openQuietly(place);
    assert.ok(await again.tryPaper(code));
    await again.close();
  }
  const [key] = await unseal(await fs.readFile(file, 'utf8'), code), [name] = await fs.readdir(place.keyFolder);
  assert.equal(key.toString('hex'), (await fs.readFile(path.join(place.keyFolder, name), 'utf8')).trim());
  // A file that asks for more memory than any computer has, or that comes from a later city.
  const like = JSON.parse(now), says = (more) => unseal(JSON.stringify({ ...like, ...more }), code).then(() => 'opens', (error) => [error.code, error.message]);
  for (const more of [{ work: { ...like.work, N: 2 ** 40 } }, { work: { N: 16384 } }, { work: null }, { lock: 7 }, { box: 'AAAA' }]) assert.equal((await says(more))[0], 'paper', JSON.stringify(more));
  assert.match((await says({ version: 2 }))[1], /made by a later city/);
  // The visitor has to know which of the two is wrong, the paper or the file.
  assert.match((await says({ box: 'AAAA' }))[1], /The code is right, but the file/);
  await assert.rejects(unseal(now, makeCode()), /That is not the code of this vault/);
  // While the boxes move from one key to the next, both are needed.
  const keys = [newKey(), newKey(), newKey()], lock = await lockFor(code, CHEAP);
  assert.deepEqual(await unseal(seal(lock, keys), code), keys);
});
test('"forget everything" takes the code on paper with it, and bringing a file in keeps it', SLOW, async () => {
  const place = newPlace(), one = await openQuietly(place);
  one.put(NAME_GIVEN);
  const { code } = await one.putOnPaper(), along = await one.takeAlong(code);
  await one.bringIn(along, code);
  assert.ok(one.paper && await one.tryPaper(code));
  await one.close();
  const two = await openQuietly(place);
  assert.ok(two.paper && await two.tryPaper(code), 'also after a new start');
  const old = await elsewhere(place);
  await two.erase();
  assert.deepEqual([two.paper, await boxesIn(place)], [null, []]);
  await two.close();
  // What the page says about copies made before is true: that one still opens with its code.
  const copy = await openWithPaper(old, code);
  assert.equal(copy.one('name'), 'Robin');
  await copy.close();
});
test('a code is given out only when it works', { skip: process.platform === 'win32' || process.getuid?.() === 0, ...SLOW }, async () => {
  const nothing = await openVault({ log: quiet });
  await assert.rejects(nothing.putOnPaper(), { code: 'not_kept' });
  const place = newPlace(), one = await openQuietly(place);
  one.put(NAME_GIVEN);
  await one.flush();
  await fs.chmod(place.folder, 0o500);
  await assert.rejects(one.putOnPaper());
  assert.equal(one.paper, null);
  await fs.chmod(place.folder, 0o700);
  const { code } = await one.putOnPaper();
  await fs.chmod(place.folder, 0o500);
  await assert.rejects(one.putOnPaper());
  await fs.chmod(place.folder, 0o700);
  assert.ok(one.paper && await one.tryPaper(code), 'the one before it still opens the vault');
  await one.close();
});

// ---- the key store of the system ----
/** Stands in for the program of the system, keeps what it is given in a file, and writes down how it was called. No key store of this computer is ever touched. */
async function pretendStore({ refuses = false } = {}) {
  const dir = path.join(base, `store-${++count}`), program = path.join(dir, 'program'), held = path.join(dir, 'held.json'), calls = path.join(dir, 'calls.txt');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(held, '{}');
  await fs.writeFile(calls, '');
  await fs.writeFile(program, `#!${process.execPath}
const fs = require('fs'), args = process.argv.slice(2), held = JSON.parse(fs.readFileSync(${JSON.stringify(held)})), put = (id, word) => { if (!${refuses}) { held[id] = word; fs.writeFileSync(${JSON.stringify(held)}, JSON.stringify(held)); } };
fs.appendFileSync(${JSON.stringify(calls)}, args.join(' ') + '\\n');
const input = ['-i', 'store', '-Command'].some((a) => args.includes(a)) ? fs.readFileSync(0, 'utf8') : '', id = args.includes('-a') ? args[args.indexOf('-a') + 1] : args.at(-1), give = (word, none) => { if (word === undefined) { process.exitCode = none; } else process.stdout.write(word + '\\n'); };
if (args[0] === '-i') { const m = input.match(/^add-generic-password -U -a "([^"]*)" -s "([^"]*)" -w "([^"]*)"\\n$/); if (m) put(m[1], m[3]); }
else if (args[0] === 'find-generic-password') give(held[id], 44);
else if (args[0] === 'delete-generic-password' || args[0] === 'clear') { delete held[id]; fs.writeFileSync(${JSON.stringify(held)}, JSON.stringify(held)); }
else if (args[0] === 'store') put(id, input);
else if (args[0] === 'lookup') give(held[id], 1);
else if (args.includes('-Command')) process.stdout.write(args.at(-1).includes('Unprotect') ? Buffer.from(input.slice(5), 'base64').toString() : 'shut:' + Buffer.from(input).toString('base64'));
`, { mode: 0o700 });
  return { program, held: async () => JSON.parse(await fs.readFile(held, 'utf8')), calls: () => fs.readFile(calls, 'utf8') };
}
const POSIX = { skip: process.platform === 'win32', ...SLOW };
for (const platform of ['darwin', 'linux', 'win32']) test(`the key moves into the key store of the system and back, ${platform}, with a pretend program`, POSIX, async () => {
  const place = newPlace(), store = await pretendStore(), system = systemKeys({ platform, program: store.program, folder: place.keyFolder }), file = fileKeys(place.keyFolder), first = await openQuietly(place);
  first.put(NAME_GIVEN);
  await first.close();
  const [name] = await fs.readdir(place.keyFolder), secret = (await fs.readFile(path.join(place.keyFolder, name), 'utf8')).trim(), about = async () => JSON.parse(await fs.readFile(path.join(place.folder, 'about.json'), 'utf8')).key;
  const second = await openVault({ ...place, keys: system, otherKeys: file, log: quiet });
  assert.deepEqual([second.one('name'), second.place.store], ['Robin', 'system']);
  second.put(door('a.example'));
  await second.takeOut('walking');
  await second.close();
  assert.equal(await about(), 'system');
  assert.ok(!(await fs.readdir(place.keyFolder)).includes(name), 'the file is gone');
  if (platform !== 'win32') assert.match(Object.values(await store.held())[0], /^[0-9a-f]{64}$/);
  const now = await system.read(second.place && name.replace('.key', ''));
  assert.notEqual(now[0].toString('hex'), secret, 'the key has changed since');
  assert.ok(!(await store.calls()).includes(now[0].toString('hex')) && !(await store.calls()).includes(secret), 'no key stands behind the name of a program');
  const lost = await openQuietly(place).catch((e) => e);
  assert.equal(lost.code, 'vault_key');
  assert.match(lost.message, /--key system/);
  const third = await openVault({ ...place, keys: system, otherKeys: file, log: quiet });
  assert.equal(third.one('name'), 'Robin');
  await third.close();
  const back = await openVault({ ...place, keys: file, otherKeys: system, log: quiet });
  await back.close();
  assert.deepEqual([await about(), await system.read(name.replace('.key', ''))], [undefined, null]);
  const usual = await openQuietly(place);
  assert.equal(usual.one('name'), 'Robin');
  await usual.close();
});
test('what stands after --key moves the key, and without it the city says where the key is', { ...POSIX, skip: process.platform !== 'darwin' }, async () => {
  const { program, held } = await pretendStore(), place = newPlace(), start = (key) => createVaultPart({ ...place, key, program, log: quiet });
  const one = await start();
  one.vault.put(NAME_GIVEN);
  assert.equal(one.vault.place.store, 'file');
  await one.close();
  const two = await start('system');
  assert.deepEqual([two.vault.one('name'), two.vault.place.store, two.vault.place.keyAt, Object.keys(await held()).length], ['Robin', 'system', 'the keychain of this Mac, under "Internet City Vault"', 1]);
  await two.close();
  await assert.rejects(start(), (e) => e.code === 'vault_key' && /--key system/.test(Buffer.from(e.message).subarray(0, 120).toString()), 'the page gets the first 120 bytes of it');
  const three = await start('file');
  assert.deepEqual([three.vault.one('name'), three.vault.place.store, await held()], ['Robin', 'file', {}]);
  await three.close();
  await (await start('file')).close();
  assert.equal((await createVaultPart({ demo: true, key: 'system', program, log: quiet })).vault.kept, false, 'a made-up visitor has no key to put away');
});
test('a key store that refuses, is locked or is not there takes nothing away', POSIX, async () => {
  const place = newPlace(), first = await openQuietly(place);
  first.put(NAME_GIVEN);
  await first.close();
  const refuses = await pretendStore({ refuses: true }), locked = path.join(base, `locked-${++count}`);
  await fs.writeFile(locked, `#!${process.execPath}\nprocess.stderr.write('User interaction is not allowed.'); process.exitCode = 1;\n`, { mode: 0o700 });
  for (const [platform, program, why] of [['darwin', refuses.program, /did not take the key/], ['darwin', locked, /did not answer.*unlock it/], ['linux', locked, /did not answer.*unlock it/], ['darwin', path.join(base, 'no-such-program'), /no program/]]) {
    const error = await openVault({ ...place, keys: systemKeys({ platform, program }), otherKeys: fileKeys(place.keyFolder), log: quiet }).then(() => assert.fail('opened'), (e) => e);
    assert.equal(error.code, 'vault_key', program);
    assert.match(error.message, why);
  }
  assert.throws(() => systemKeys({ platform: 'amiga' }), { code: 'vault_key' });
  const again = await openQuietly(place);
  assert.equal(again.one('name'), 'Robin');
  await again.close();
});

// ---- the disk ----
test('a vault or a file from a later city is left alone', async () => {
  const place = newPlace(), one = await openQuietly(place), about = path.join(place.folder, 'about.json');
  one.put(NAME_GIVEN);
  const later = await closeWith('eight letters', 'everything', Buffer.from(JSON.stringify({ version: 2, paused: [], boxes: [] })));
  await assert.rejects(one.bringIn(later, 'eight letters'), { code: 'version' });
  assert.equal(one.one('name'), 'Robin');
  await one.close();
  const was = await fs.readFile(about, 'utf8');
  await fs.writeFile(about, was.replace('"version": 1', '"version": 2'));
  const before = await read(place.folder);
  await assert.rejects(openQuietly(place), (e) => e.code === 'vault' && /later city/.test(e.message));
  assert.equal(await read(place.folder), before);
  await fs.writeFile(about, was);
  await (await openQuietly(place)).close();
});
test('a box that no key opens is still there after a change of the key; after the end nothing is written', async () => {
  const place = newPlace(), one = await openQuietly(place), odd = path.join(place.folder, `${'ab'.repeat(16)}.box`);
  one.put(NAME_GIVEN);
  one.put(door('a.example'));
  await one.close();
  await fs.writeFile(odd, 'from who knows where');
  const two = await openQuietly(place);
  assert.match(two.trouble, /could not be opened/);
  await two.takeOut('walking');
  assert.equal(await fs.readFile(odd, 'utf8'), 'from who knows where');
  await two.close();
  const before = await read(place.folder);
  two.put(door('b.example'));
  await new Promise((ok) => { setTimeout(ok, 400); });
  assert.equal(await read(place.folder), before, 'another city may have the vault by now');
});
test('what cannot be written leaves no halves behind, and halves of a city that ended are cleared away', async () => {
  const place = newPlace(), target = path.join(place.folder, 'taken');
  await fs.mkdir(path.join(target, 'inside'), { recursive: true });
  await assert.rejects(write(target, 'x'));
  assert.deepEqual(await fs.readdir(place.folder), ['taken']);
  await fs.writeFile(path.join(place.folder, `${'0a'.repeat(16)}.box.1234.new`), 'half');
  const one = await openQuietly(place);
  assert.ok(!(await fs.readdir(place.folder)).some((name) => name.endsWith('.new')));
  await one.close();
});
test('of many cities that start in the same moment one gets the vault', async () => {
  const folder = path.join(base, String(++count)), file = path.join(folder, 'open.json'), taken = () => Object.assign(new Error('taken'), { code: 'taken' });
  await fs.mkdir(folder);
  const all = await Promise.allSettled(Array.from({ length: 8 }, () => claim(file, 'a vault', taken))), won = all.filter((a) => a.status === 'fulfilled');
  assert.equal(won.length, 1);
  await won[0].value();
  assert.deepEqual(await fs.readdir(folder), []);
  await (await claim(file, 'a vault', taken))();
  await fs.writeFile(file, 'nonsense');
  await (await claim(file, 'a vault', taken))();
});
test('what was taken out while others were being written does not touch the disk any more', async (t) => {
  const one = await openQuietly(newPlace()), drafts = new Set(), { open } = fs;
  for (const name of ['face', 'scene']) one.keepFile(name, Buffer.from('old'), 'image/png', 'photos');
  t.mock.method(fs, 'open', (file, ...more) => { // while the first of them is being written, the second is replaced from elsewhere
    if (/\.box\./.test(file)) { if (!drafts.size) one.keepFile('scene', Buffer.from('new'), 'image/png', 'cv'); drafts.add(path.basename(file).slice(0, 32)); }
    return open(file, ...more);
  });
  await one.flush();
  await one.flush();
  assert.equal(drafts.size, 2);
  await one.close();
});
test('a picture that is replaced while the old one is being written does not come back', async (t) => {
  const place = newPlace(), one = await openQuietly(place), { open } = fs;
  one.keepFile('face', Buffer.from('old'), 'image/png', 'photos');
  let replaced = false;
  t.mock.method(fs, 'open', (file, ...more) => { if (/\.box\./.test(file) && !replaced) { replaced = true; one.keepFile('face', Buffer.from('new'), 'image/png', 'cv'); } return open(file, ...more); });
  await one.flush();
  await one.close();
  assert.equal((await boxesIn(place)).length, 1);
  const two = await openQuietly(place);
  assert.deepEqual([two.file('face').source, two.file('face').bytes.toString()], ['cv', 'new']);
  await two.close();
});
test('a page makes, tries and withdraws the code on paper, and another page hears of it', SLOW, async (t) => {
  const place = newPlace(), city = await cityWith(place), one = await openMe({ connect: lineTo(city.port) }), two = await openMe({ connect: lineTo(city.port) });
  t.after(async () => { one.close(); two.close(); await city.close(); });
  assert.deepEqual([one.paper, one.place.folder, one.place.store, path.dirname(one.place.keyAt)], [null, place.folder, 'file', place.keyFolder]);
  const heard = new Promise((ok) => two.on('paper', () => ok(two.paper))), { code, at } = await one.makePaper();
  assert.deepEqual([one.paper, await heard], [{ at }, { at }]);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(place.folder, PAPER), 'utf8')).work, { N: 262144, r: 8, p: 2 }, 'about a second and 256 MB for every guess');
  assert.equal(await one.tryPaper(code), true);
  await assert.rejects(one.tryPaper(makeCode()), { code: 'paper' });
  await one.withdrawPaper();
  assert.equal(one.paper, null);
  await until(() => two.paper === null);
  one.close();
  const late = await openMe({ connect: lineTo(city.port) });
  await late.makePaper();
  const later = await openMe({ connect: lineTo(city.port) });
  assert.deepEqual(later.paper, late.paper);
  late.close();
  later.close();
});
test('every source has a title', () => { for (const [source, { title }] of Object.entries(SOURCES)) assert.ok(title, source); });
