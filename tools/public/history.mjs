// What a repository tells besides its files: who wrote, with which mail address, what they said about it, and files that were taken out
// again. Whoever gets the repository gets all of it, and what has once been published cannot be called back.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { promisify } from 'node:util';
import { findWords } from './words.mjs';

const run = promisify(execFile), LARGEST = 4_000_000; // bytes: larger things in the history are no text
const NOBODY = /@users\.noreply\.github\.com$|@(?:[\w-]+\.)*(?:example(?:\.\w+)?|test|invalid|localhost)$|^noreply@/i;

/** Hands every blob to look(), one after the other, without writing any of them down. */
function eachBlob(root, ids, look) {
  return new Promise((ok, fail) => {
    const git = spawn('git', ['cat-file', '--batch'], { cwd: root, stdio: ['pipe', 'pipe', 'ignore'] });
    let held = Buffer.alloc(0), next = null;
    git.stdout.on('data', (more) => {
      held = Buffer.concat([held, more]);
      for (;;) {
        if (!next) {
          const end = held.indexOf(10);
          if (end < 0) return;
          const [id, , size] = held.toString('latin1', 0, end).split(' ');
          next = { id, size: Number(size) };
          held = held.subarray(end + 1);
        }
        if (held.length < next.size + 1) return;
        look(next.id, held.subarray(0, next.size));
        held = held.subarray(next.size + 1);
        next = null;
      }
    });
    git.on('error', fail).on('close', ok);
    git.stdin.end(ids.map((id) => `${id}\n`).join(''));
  });
}

/** @param {string} root  @param {Array<{what:string, words:RegExp}>} own  @returns {Promise<Array<{file:string, what:string}>>} empty when this folder has no repository of its own */
export async function checkHistory(root, own = []) {
  const git = (...words) => run('git', words, { cwd: root, maxBuffer: 2 ** 30 }).then(({ stdout }) => stdout);
  const top = await git('rev-parse', '--show-toplevel').then((text) => fs.realpath(text.trim()), () => null);
  if (top !== await fs.realpath(root)) return [];
  const log = await git('log', '--all', '--format=%h%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B%x00').catch(() => ''), counts = new Map(), found = [];
  const count = (what, commit) => { const one = counts.get(what) ?? { commits: new Set(), what }; one.commits.add(commit); counts.set(what, one); };
  for (const entry of log.split('\0').map((text) => text.trim()).filter(Boolean)) {
    const [commit, author, authorMail, committer, committerMail, said = ''] = entry.split('\x1f');
    for (const mail of [authorMail, committerMail]) if (mail && !NOBODY.test(mail)) count('a mail address of whoever wrote it', commit);
    for (const { what } of findWords(`${author}\n${committer}`, own)) count(`${what}, as the name of whoever wrote it`, commit);
    for (const { what } of findWords(said.replace(/^(?:Co-authored-by|Signed-off-by):.*$/gim, ''), own)) count(`${what}, in what was said about it`, commit);
    for (const [, mail] of said.matchAll(/^(?:Co-authored-by|Signed-off-by):.*<([^>]*)>\s*$/gim)) if (!NOBODY.test(mail)) count('a mail address in a line at its end', commit);
  }
  for (const { what, commits } of counts.values()) found.push({ file: 'the history of git', what: `${what}: ${commits.size === 1 ? 'commit' : `${commits.size} commits, the newest`} ${[...commits][0]}` });
  // Files as they once were. What still lies in the folder is looked at there.
  const names = new Map();
  for (const line of (await git('rev-list', '--objects', '--all').catch(() => '')).split('\n')) { const cut = line.indexOf(' '); if (cut > 0 && line.length > cut + 1) names.set(line.slice(0, cut), line.slice(cut + 1)); }
  for (const line of (await git('ls-files', '-s').catch(() => '')).split('\n')) names.delete(line.split(' ')[1]);
  const small = [];
  if (names.size) for (const line of (await new Promise((ok, fail) => { const p = execFile('git', ['cat-file', '--batch-check'], { cwd: root, maxBuffer: 2 ** 28 }, (error, out) => (error ? fail(error) : ok(out))); p.stdin.end([...names.keys()].join('\n')); })).split('\n')) { const [id, type, size] = line.split(' '); if (type === 'blob' && Number(size) <= LARGEST) small.push(id); }
  await eachBlob(root, small, (id, bytes) => {
    if (bytes.subarray(0, 8000).includes(0)) return;
    for (const what of new Set(findWords(bytes.toString('utf8'), own).map((f) => f.what))) found.push({ file: names.get(id), what: `${what}, in an older version that git still has` });
  });
  return found;
}
