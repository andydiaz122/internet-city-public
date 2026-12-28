import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { personsOf, safeFrom, writeLocal } from '../tools/local-list.mjs';

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-list-'))), git = (folder, ...words) => execFileSync('git', ['-C', folder, ...words], { stdio: 'pipe' });
test.after(() => fs.rmSync(home, { recursive: true, force: true }));
const person = (more = {}) => ({ name: 'Ada Example', network: 'bluesky', handle: '@ada.example.net', fields: ['space'], flags: ['account of one person (invented)'], says: 'secret', followersAbout: 'secret', activeOn: 'secret', ...more });
const list = path.join(home, 'list.json'); fs.writeFileSync(list, JSON.stringify({ people: [person(), person({ name: 'Invented Museum', handle: 'museum.example.net', flags: ['account of an organisation'] })] }));

test('only persons, and of them only name, network, handle and field', () => {
  assert.deepEqual(personsOf(JSON.parse(fs.readFileSync(list, 'utf8'))), [{ name: 'Ada Example', network: 'bluesky', handle: 'ada.example.net', fields: ['space'] }]);
  assert.deepEqual(personsOf(null), []); assert.equal(personsOf({ people: [person(), person(), null, person({ handle: 'x' }), person({ name: '' }), person({ flags: null })] }).length, 1);
});
test('nothing is written where git would take it', () => {
  const repo = path.join(home, 'repo'); fs.mkdirSync(repo); git(repo, 'init', '-q'); const target = path.join(repo, '.local/people.json');
  assert.throws(() => writeLocal(list, target), /git would take it/); assert.equal(fs.existsSync(path.join(repo, '.local')), false, 'not even the folder');
  fs.writeFileSync(path.join(repo, '.gitignore'), '.local/\n'); assert.equal(writeLocal(list, target).count, 1); assert.equal(fs.statSync(target).mode & 0o077, 0, 'for nobody else on this computer');
  assert.throws(() => writeLocal(list, path.join(repo, 'people.json')), /git would take it/);
  git(repo, 'add', '-f', '.local/people.json'); assert.throws(() => writeLocal(list, target), /git already keeps a file/);
  fs.symlinkSync(repo, path.join(home, 'elsewhere')); assert.equal(safeFrom(path.join(home, 'elsewhere', 'people.json')).safe, false, 'a link does not hide where it leads');
});
test('outside of every repository it writes, and an empty list writes nothing', () => {
  const target = path.join(home, 'free/people.json'); assert.equal(writeLocal(list, target, { now: new Date('2026-12-23T12:00:00Z') }).count, 1); const made = JSON.parse(fs.readFileSync(target, 'utf8')); assert.equal(made.made, '2026-12-23'); assert.doesNotMatch(JSON.stringify(made), /secret/);
  const empty = path.join(home, 'empty.json'); fs.writeFileSync(empty, '{"people":[]}'); assert.throws(() => writeLocal(empty, path.join(home, 'other.json')), /no person in that list/); assert.equal(fs.existsSync(path.join(home, 'other.json')), false);
});
test('called by hand it says what it did, and fails with a sentence', () => {
  const tool = fileURLToPath(new URL('../tools/local-list.mjs', import.meta.url)), run = (...words) => { try { return { code: 0, said: execFileSync(process.execPath, [tool, ...words], { encoding: 'utf8', stdio: 'pipe' }) }; } catch (error) { return { code: error.status, said: error.stderr }; } };
  assert.match(run().said, /^Usage/); const done = run(list, path.join(home, 'byhand/people.json')); assert.equal(done.code, 0); assert.match(done.said, /^1 persons? written/); assert.doesNotMatch(done.said, /Ada/, 'no names on the screen');
  const wrong = run(path.join(home, 'nothing.json'), path.join(home, 'x.json')); assert.equal(wrong.code, 1); assert.ok(wrong.said.length < 400);
});
