// The program that looks through everything before it is published: it has to find what is planted, and must not repeat it.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { checkPublic } from '../tools/checkPublic.mjs';
import { filesOf } from '../tools/public/files.mjs';
import { notesInside, picturesInText } from '../tools/public/inside.mjs';
import { notesIn } from '../tools/public/pictures.mjs';
import { findWords, wordsIn, wordsOfThisComputer, wordsUnder } from '../tools/public/words.mjs';

const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'check-public-test-')));
after(() => fs.rm(base, { recursive: true, force: true }));
// Written in two halves, or this file would be found itself.
const join = (...parts) => parts.join('');
const MAIL = join('robin.vale', '@', 'gmail.com'), FOLDER = join('/Use', 'rs/robinvale/secret'), KEY = join('gh', 'p_', 'a1'.repeat(18)), PHONE = join('+1 ', '(352) 555 0199');
const EMPTY = { 'package.json': '{"dependencies":{"three":"0.187.0"}}', 'assets/origins.json': '[]', 'src/a.js': 'export const fine = 1;\n', '.gitignore': 'private/\ndist/\nnode_modules/\n', LICENSE: 'Do what you like.\n' };
let count = 0;
async function project(files) {
  const root = path.join(base, `p${++count}`);
  for (const [name, content] of Object.entries({ ...EMPTY, ...files })) { await fs.mkdir(path.dirname(path.join(root, name)), { recursive: true }); await fs.writeFile(path.join(root, name), content); }
  await checkPublic(root, { write: true });
  return root;
}
const look = async (files, own) => (await checkPublic(await project(files), { own })).found;

test('a clean project passes, and what git leaves out is not looked at', async () => {
  const root = await project({ 'private/notes.txt': MAIL });
  assert.deepEqual(await filesOf(root), ['.gitignore', 'ASSETS.md', 'LICENSE', 'assets/origins.json', 'package.json', 'src/a.js']);
  assert.deepEqual((await checkPublic(root)).found, []);
  await assert.rejects(fs.stat(path.join(root, '.git')), 'no git is left behind');
});
test('keys, mail addresses, telephone numbers and folders of a person are found where they stand, and not repeated', async () => {
  const found = await look({ 'docs/a.md': `one\ntwo ${MAIL}\n${FOLDER}\n${PHONE}\n`, 'src/b.js': `const token = '${KEY}';\n` });
  assert.deepEqual(found.map(({ file, line, what }) => `${file}:${line} ${what}`), ['docs/a.md:3 the folder of a person', 'docs/a.md:2 a mail address', 'docs/a.md:4 a telephone number', 'src/b.js:1 a key of GitHub', 'src/b.js:1 something that looks like a password or a key']);
  for (const secret of [MAIL, FOLDER, KEY, PHONE, 'robin']) assert.ok(!JSON.stringify(found).includes(secret));
});
test('what only looks like something private is left alone', () => {
  for (const fine of ['somebody@example.com', '"@more:common/well@liv-1.more1"', '@Gargron@mastodon.social', 'mastodon:Gargron@mastodon.social', '/home/x/Library', '/Users/you/city', 'https://user:pw@example.com/', 'const password = "a long password"', 'apiKey: process.env.KEY', '+0.5 +1', '2026-12-23 10:00:00', 'three@0.187.0', 'internet://home/vault', 'https://example.org/home/page', 'a11y token = \'dGhlIHNhbXBsZQ\'']) assert.deepEqual(findWords(fine), [], fine);
});
test('private words are found however they are written, and inside pictures and models as well', async () => {
  const list = path.join(base, 'words.txt');
  await fs.writeFile(list, '# mine\nRobin Vale\nHalloway Clinic\n\nab\n');
  const own = wordsIn(list), hits = (text) => findWords(text, own).length;
  assert.deepEqual([own.length, hits('ROBIN VALE'), hits('robin_vale.png'), hits('RobinVale'), hits('robin-vale'), hits('robins valet'), hits('the Halloway  Clinic')], [2, 1, 1, 1, 1, 0, 1]);
  const model = Buffer.concat([Buffer.from('glTF\0\0\0\0'), Buffer.from('{"extras":"made for Robin Vale"}'), Buffer.from([0, 1, 2])]);
  const found = await look({ 'src/robin-vale.js': 'x', 'src/model.glb': model, 'assets/origins.json': JSON.stringify([{ files: ['src/model.glb'], title: 'A model', by: 'this project', licence: 'own' }]) }, own);
  assert.deepEqual(found.map((f) => [f.file, f.what]), [['src/model.glb', 'a word from words.txt'], ['src/robin-vale.js', 'a word from words.txt, in its name']]);
});
test('mail addresses and numbers from a private folder are looked for', async () => {
  const folder = path.join(base, 'mine/deep');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, 'cv.md'), `write to ${MAIL} or call ${PHONE}`);
  const own = wordsUnder(path.join(base, 'mine'));
  assert.equal(own.length, 2);
  assert.equal(findWords(`ask ${MAIL}`, own).filter((f) => f.what.includes('private folder')).length, 1);
});
test('this computer says whose it is without saying it aloud', () => { for (const { what, words } of wordsOfThisComputer()) assert.ok(what && words instanceof RegExp); });
const part = (mark, body) => { const b = Buffer.alloc(4 + body.length); b[0] = 0xff; b[1] = mark; b.writeUInt16BE(2 + body.length, 2); Buffer.from(body).copy(b, 4); return b; };
const jpeg = (...parts) => Buffer.concat([Buffer.from([0xff, 0xd8]), ...parts, Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3])]);
const chunk = (name, body = '') => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length, 0); b.write(name, 4, 'latin1'); b.write(body, 8, 'latin1'); return b; };
const png = (...chunks) => Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), ...chunks]);
const PHOTO = jpeg(part(0xe0, 'JFIF'), part(0xe1, 'Exif\0\0GPS-51.5,-0.12'), part(0xdb, 'table')), PLAIN = jpeg(part(0xe0, 'JFIF'), part(0xdb, 'table'));
test('hidden notes in pictures and sounds are found, the pictures themselves are fine', () => {
  assert.deepEqual(notesIn(jpeg(part(0xe0, 'JFIF'), part(0xdb, 'table'))), []);
  assert.equal(notesIn(jpeg(part(0xe0, 'JFIF'), part(0xe1, 'Exif\0\0GPS'), part(0xfe, 'hello'))).length, 2);
  assert.deepEqual(notesIn(png(chunk('IHDR', 'x'), chunk('IDAT', 'y'), chunk('IEND'))), []);
  assert.equal(notesIn(png(chunk('IHDR', 'x'), chunk('tEXt', 'by me'), chunk('eXIf', 'z'), chunk('IEND'))).length, 2);
  assert.equal(notesIn(Buffer.from('ID3\x04')).length, 1);
  const webp = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP', 'latin1'), Buffer.from('VP8 \x02\0\0\0ab', 'latin1'), Buffer.from('EXIF\x01\0\0\0a\0', 'latin1')]);
  assert.equal(notesIn(webp).length, 1);
  assert.deepEqual(notesIn(png(chunk('IHDR', 'x'), chunk('IEND'), Buffer.from('and something more behind it'))), ['something hidden behind its end']);
});
test('files that never belong into a project, links, and programs that would run by themselves', async () => {
  const root = await project({ '.env': 'A=1', 'x.pem': 'x', [`${'0a'.repeat(16)}.box`]: 'x', 'goals.local.json': '{}', 'package.json': '{"dependencies":{"three":"^0.187.0"},"scripts":{"postinstall":"node x.js"}}' });
  await fs.symlink('/etc/hosts', path.join(root, 'link'));
  const { found } = await checkPublic(root);
  assert.deepEqual(found.map((f) => f.file).sort(), ['.env', `${'0a'.repeat(16)}.box`, 'goals.local.json', 'link', 'package.json', 'package.json', 'x.pem'].sort());
});
test('every picture needs an origin and a licence that allows passing it on, and must be the one described', async () => {
  const origins = (...list) => JSON.stringify(list), stone = { files: ['assets/stone/'], title: 'Stone', by: 'Somebody', from: 'https://example.org/stone', licence: 'CC0-1.0' };
  assert.match((await look({ 'assets/stone/a.jpg': 'a' }))[0].what, /nobody knows/);
  const root = await project({ 'assets/stone/a.jpg': 'a', 'assets/origins.json': origins(stone) });
  assert.deepEqual((await checkPublic(root)).found, []);
  assert.match(await fs.readFile(path.join(root, 'ASSETS.md'), 'utf8'), /\[Stone\]\(https:\/\/example\.org\/stone\)/);
  await fs.writeFile(path.join(root, 'assets/stone/a.jpg'), 'b');
  assert.match((await checkPublic(root)).found[0].what, /is not what/);
  for (const [change, says] of [[{ licence: 'Only for me' }, /may not be passed on: Only for me/], [{ from: undefined }, /does not say where it was found/]]) assert.match((await look({ 'assets/stone/a.jpg': 'a', 'assets/origins.json': origins({ ...stone, ...change }) }))[0].what, says);
  assert.match((await look({ 'assets/stone/a.jpg': 'a', 'assets/origins.json': origins(stone, { ...stone, title: 'Again' }) }))[0].what, /two entries/);
  assert.match((await look({ 'assets/origins.json': origins(stone) }))[0].what, /no files any more/);
});
test('a photograph inside a model is looked at like one that stands alone', async () => {
  const model = (picture) => Buffer.concat([Buffer.from('glTF\x02\0\0\0{"asset":{}}\0\0\0', 'latin1'), picture, Buffer.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])]);
  const said = { 'assets/origins.json': JSON.stringify([{ files: ['src/m.glb'], title: 'A frog', by: 'this project', licence: 'own' }]) };
  assert.deepEqual((await look({ ...said, 'src/m.glb': model(PHOTO) })).map((f) => `${f.file} ${f.what}`), ['src/m.glb hidden notes (APP1) in a picture inside it']);
  assert.deepEqual(await look({ ...said, 'src/m.glb': model(PLAIN) }), []);
  assert.deepEqual(await look({ ...said, 'src/m.glb': model(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 4, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8])) }), [], 'numbers that only begin like a photograph are none');
  assert.deepEqual((await look({ 'src/m.glb': model(PLAIN), 'features/pond/frog.PNG': png(chunk('IHDR', 'x'), chunk('IEND')) })).map((f) => f.file), ['features/pond/frog.PNG', 'src/m.glb'], 'a picture needs an origin wherever it lies');
  assert.deepEqual(notesInside(model(png(chunk('IHDR', 'x'.repeat(13)), chunk('tEXt', 'by me'), chunk('IEND')))), ['hidden notes (tEXt) in a picture inside it']);
  assert.deepEqual(notesInside(model(png(chunk('IHDR', 'x'.repeat(13)), chunk('IEND')))), [], 'what follows a picture in a model does not belong to it');
  assert.deepEqual(notesInside(Buffer.concat([Buffer.alloc(9), Buffer.from([0xff, 0xd8, 0xff, 0x01, 0, 4, 1, 1, 0xff, 0xe1])])), [], 'a few bytes that look like the start of one');
});
test('a photograph written into a program as text is found, a dot is left alone', async () => {
  const large = Buffer.concat([PLAIN, Buffer.alloc(3000, 7)]), forms = (b) => [`data:image/jpeg;base64,${b.toString('base64')}`, b.toString('hex'), [...b].join(', '), b.toString('base64').replace(/.{20}/g, '$&\\n')];
  for (const text of forms(large)) { const found = await look({ 'src/p.js': `// one\nexport const P = '${text}';\n` }); assert.deepEqual(found.map((f) => [f.file, f.line, /^a picture written as text \(3 kB\)/.test(f.what)]), [['src/p.js', 2, true]], text.slice(0, 40)); }
  for (const text of forms(PHOTO)) assert.deepEqual(picturesInText(text).map((f) => f.what), ['hidden notes (APP1) in a picture written as text'], text.slice(0, 40));
  for (const text of [...forms(PLAIN), `sha512-/9j/${'a'.repeat(3000)}`, 'ffd8ff'.padEnd(4000, '0')]) assert.deepEqual(picturesInText(text), [], text.slice(0, 40));
  const said = JSON.stringify([{ files: ['src/p.js'], title: 'A stone', by: 'this project', licence: 'own' }]);
  assert.deepEqual(await look({ 'src/p.js': `export const P = '${large.toString('base64')}';`, 'assets/origins.json': said }), [], 'it is said where it comes from');
});
test('packages that start something while they are being installed', async () => {
  const about = (more) => JSON.stringify({ name: 'busy', version: '1.0.0', ...more }), says = async (files) => (await look(files)).map((f) => f.what.split('.')[0]);
  for (const script of ['preinstall', 'install', 'postinstall']) assert.deepEqual(await says({ 'node_modules/busy/package.json': about({ scripts: { [script]: 'node x.js' } }) }), ['busy starts a program while it is being installed'], script);
  assert.deepEqual(await says({ 'node_modules/@some/one/package.json': about({ name: '@some/one' }), 'node_modules/@some/one/binding.gyp': '{}' }), ['@some/one starts a program while it is being installed']);
  assert.deepEqual(await says({ 'node_modules/a/package.json': about({ name: 'a' }), 'node_modules/a/node_modules/busy/package.json': about({ scripts: { install: 'x' } }) }), ['busy starts a program while it is being installed']);
  assert.deepEqual(await says({ 'package-lock.json': JSON.stringify({ packages: { '': {}, 'node_modules/busy': { hasInstallScript: true }, 'node_modules/calm': {} } }) }), ['busy starts a program while it is being installed']);
  assert.deepEqual(await says({ 'node_modules/calm/package.json': about({ name: 'calm', scripts: { test: 'x', prepare: 'x' } }) }), []);
  const busy = { 'node_modules/busy/package.json': about({ scripts: { postinstall: 'x' } }) };
  assert.deepEqual(await says({ ...busy, '.npmrc': '# nothing starts by itself\nignore-scripts = true\n' }), []);
  assert.deepEqual(await says({ ...busy, '.npmrc': '' }), ['busy starts a program while it is being installed']);
  assert.ok((await says({ '.npmrc': `ignore-scripts=true\n//registry.example/:_authToken=${'ab12'.repeat(8)}\n` })).includes('a file of your computer'), 'settings with a key are still found');
});
test('what is built is looked at although git leaves it out', async () => {
  const found = await look({ 'dist/city.js.map': JSON.stringify({ sources: [`../..${FOLDER}/x.js`, `../..${FOLDER}/y.js`], sourcesContent: [`by ${MAIL}`] }) });
  assert.deepEqual(found.map((f) => f.file), ['dist/city.js.map']);
  assert.match(found[0].what, /^the folder of a person, 2 times\. It is built/);
  assert.deepEqual(await look({ 'dist/city.js.map': '{"sources":["../src/main.js","../node_modules/three/three.js"]}', 'dist/city.js': `/* by ${MAIL} */ go('internet://home/vault');` }), []);
});
test('a project without a licence says so', async () => {
  const without = async (name) => { const root = await project(name ? { [name]: 'Do what you like.' } : {}); await fs.rm(path.join(root, 'LICENSE')); if (name) await fs.writeFile(path.join(root, name), 'Do what you like.'); return (await checkPublic(root)).found.map((f) => f.file); };
  assert.deepEqual(await without(null), ['LICENSE']);
  assert.deepEqual(await without('src/LICENSE'), ['LICENSE'], 'one for a part is none for the whole');
  for (const name of ['LICENSE.md', 'LICENCE.txt', 'COPYING']) assert.deepEqual(await without(name), [], name);
});
test('what the history of a repository tells: names, mail addresses, and files that were taken out again', async () => {
  const repository = async (name, mail, message, files = {}) => {
    const root = await project(files), git = (...words) => execFileSync('git', ['-c', `user.name=${name}`, '-c', `user.email=${mail}`, '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...words], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, GIT_AUTHOR_DATE: '2026-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2026-01-01T00:00:00Z' } });
    git('init', '-q');
    git('add', '-A');
    git('commit', '-q', '-m', message);
    return { root, git };
  }, own = [{ what: 'your name', words: /robin vale/gi }], says = async ({ root }) => (await checkPublic(root, { own })).found.map((f) => `${f.file}: ${f.what.replace(/[0-9a-f]{7,}$/, '#')}`);
  const hidden = '1+robin@users.noreply.github.com';
  assert.deepEqual(await says(await repository('Somebody', hidden, 'A first stone')), []);
  assert.deepEqual(await says(await repository('Somebody', MAIL, 'A first stone')), ['the history of git: a mail address of whoever wrote it: commit #']);
  assert.deepEqual(await says(await repository('Robin Vale', hidden, 'A first stone')), ['the history of git: your name, as the name of whoever wrote it: commit #']);
  assert.deepEqual(await says(await repository('Somebody', hidden, `A first stone\n\nask ${MAIL}`)), ['the history of git: a mail address, in what was said about it: commit #']);
  assert.deepEqual(await says(await repository('Somebody', hidden, `A first stone\n\nSigned-off-by: Somebody <${MAIL}>`)), ['the history of git: a mail address in a line at its end: commit #']);
  assert.deepEqual(await says(await repository('Somebody', hidden, `A first stone\n\nSigned-off-by: Somebody <${hidden}>`)), []);
  const regretted = await repository('Somebody', hidden, 'A first stone', { 'docs/a.md': `call ${PHONE}\n` });
  assert.deepEqual(await says(regretted), ['docs/a.md: a telephone number'], 'what still lies there is said once');
  await fs.writeFile(path.join(regretted.root, 'docs/a.md'), 'nobody to call\n');
  regretted.git('commit', '-q', '-a', '-m', 'Better');
  assert.deepEqual(await says(regretted), ['docs/a.md: a telephone number, in an older version that git still has']);
  // A folder inside somebody else's repository has no history of its own.
  const inner = path.join(regretted.root, 'inner');
  await fs.cp(await project({}), inner, { recursive: true });
  assert.deepEqual((await checkPublic(inner)).found, []);
});
test('data of the parts, and tables made from data, need an origin; what is still open is said and does not count as clean', async () => {
  const entry = (more) => JSON.stringify([{ files: ['features/pond/data/'], title: 'Frogs', by: 'this project', licence: 'own', ...more }]), data = { 'features/pond/data/frogs.json': '["green"]' };
  assert.deepEqual((await look(data)).map((f) => f.file), ['features/pond/data/frogs.json']);
  assert.deepEqual((await look({ 'features/pond/frogs-table.js': 'export const FROGS = 3;', 'features/pond/words.js': 'export const a = 1;' })).map((f) => f.file), ['features/pond/frogs-table.js']);
  assert.deepEqual(await look({ ...data, 'assets/origins.json': entry({}) }), []);
  const open = await look({ ...data, 'assets/origins.json': entry({ licence: 'needs a decision by the owner', ask: 'may the frogs be shown' }) });
  assert.deepEqual(open.map((f) => `${f.file}: ${f.what}`), ['features/pond/data/: needs a decision by the owner: may the frogs be shown']);
  const named = { licence: 'CC-BY-ND-4.0', from: 'https://example.org/frogs' }, root = await project({ ...data, 'assets/origins.json': entry({ ...named, credit: 'Frogs by the pond office.' }) });
  assert.deepEqual((await checkPublic(root)).found, []);
  assert.match(await fs.readFile(path.join(root, 'ASSETS.md'), 'utf8'), /Credit: Frogs by the pond office\./);
  assert.match((await look({ ...data, 'assets/origins.json': entry(named) }))[0].what, /asks for one/);
});
