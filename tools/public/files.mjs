// Which files would go out with this project: what git would take, whether or not this folder has a git of its own yet.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** What the build has made, although git leaves it out. @returns {Promise<string[]>} paths from `root` */
export async function builtFiles(root, folder = 'dist') {
  const all = await fs.readdir(path.join(root, folder), { recursive: true, withFileTypes: true }).catch(() => []);
  return all.filter((entry) => entry.isFile()).map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')).sort();
}

/** @returns {Promise<string[]>} paths from `root`, with "/" on every system */
export async function filesOf(root) {
  const list = (...more) => run('git', ['-c', 'core.excludesFile=', ...more, 'ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, maxBuffer: 2 ** 28 }).then(({ stdout }) => [...new Set(stdout.split('\0').filter(Boolean))].sort());
  const own = await run('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root }).then(() => true, () => false);
  if (own) return list();
  // Without one, a git for this question only, which lies elsewhere.
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'check-public-'));
  try {
    await run('git', ['init', '-q', '--bare', dir]);
    return await list(`--git-dir=${dir}`, `--work-tree=${root}`);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}
