// Makes the list of persons for the owner's own city out of a list like that of the study: node features/people/tools/local-list.mjs <people.json> [target]
// The names of persons do not belong into the project. So the target is a file that git leaves alone (.local/people.json), and nothing is written where git would take it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromKey } from '../address.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), USUAL = path.join(ROOT, '.local', 'people.json');
const PERSON = /^account of one person\b/;

/** Only what a figure needs. No words of theirs, no numbers, no days on which they were there. */
export function personsOf(list) {
  const seen = new Set();
  return (Array.isArray(list?.people) ? list.people : []).filter((p) => (p?.flags ?? []).some((f) => PERSON.test(f))).flatMap((p) => {
    const who = fromKey(`${p.network}:${String(p.handle ?? '').replace(/^@/, '')}`), key = who && `${who.network}:${who.handle}`;
    if (!who || who.network === 'invented' || typeof p.name !== 'string' || !p.name.trim() || seen.has(key)) return [];
    seen.add(key);
    return [{ name: p.name.trim().slice(0, 120), network: who.network, handle: who.handle, fields: (Array.isArray(p.fields) ? p.fields : []).filter((f) => typeof f === 'string').slice(0, 8) }];
  });
}

/** Would git take a file at this place? "Do not know" counts as yes.
 *  @returns {{safe:boolean, why:string}} */
export function safeFrom(target) {
  let folder = path.dirname(path.resolve(target));
  while (!fs.existsSync(folder)) folder = path.dirname(folder);
  // A link would let the file end up somewhere else than its name says.
  const real = path.join(fs.realpathSync(folder), path.relative(folder, path.resolve(target))), git = (...words) => execFileSync('git', ['-C', folder, ...words], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  let inside;
  try { inside = git('rev-parse', '--is-inside-work-tree') === 'true'; } catch (error) {
    if (error.code === 'ENOENT') return { safe: false, why: 'git is not there, so nobody can say whether it would take the file.' };
    if (!/not a git repository/i.test(String(error.stderr))) return { safe: false, why: `git does not say whether it would take the file: ${String(error.stderr).trim()}` };
    inside = false;
  }
  if (inside) {
    try { git('ls-files', '--error-unmatch', '--', real); return { safe: false, why: 'git already keeps a file at this place.' }; } catch { /* it does not */ }
    try { git('check-ignore', '-q', '--', real); return { safe: true, why: 'git leaves this place alone.' }; } catch { return { safe: false, why: 'git would take it: nothing in .gitignore covers this place. Add a line ".local/".' }; }
  }
  // No repository yet, but the project may become one: then its .gitignore has to know the place already.
  const rest = path.relative(fs.realpathSync(ROOT), real);
  if (rest.startsWith('..') || path.isAbsolute(rest)) return { safe: true, why: 'the place is outside the project.' };
  const first = rest.split(path.sep)[0], lines = fs.existsSync(path.join(ROOT, '.gitignore')) ? fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8').split(/\r?\n/).map((l) => l.trim()) : [];
  return rest.includes(path.sep) && [`${first}/`, `/${first}/`, first, `/${first}`].some((l) => lines.includes(l)) ? { safe: true, why: `.gitignore leaves out ${first}/.` } : { safe: false, why: `nothing in .gitignore covers ${rest}. Add a line ".local/".` };
}

/** @returns {{count:number, target:string}} throws with a sentence that says why nothing was written */
export function writeLocal(from, target = USUAL, { now = new Date() } = {}) {
  const people = personsOf(JSON.parse(fs.readFileSync(from, 'utf8')));
  if (!people.length) throw new Error('There is no person in that list, so nothing was written.');
  const { safe, why } = safeFrom(target);
  if (!safe) throw new Error(`Nothing was written to ${target}: ${why}`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${JSON.stringify({ about: 'Public profiles of persons, for this computer only. Never pass this file on, never put it into the project.', made: now.toISOString().slice(0, 10), people }, null, 1)}\n`, { mode: 0o600 });
  return { count: people.length, target };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [from, target] = process.argv.slice(2);
  if (!from) { console.error('Usage: node features/people/tools/local-list.mjs <people.json> [target]'); process.exit(2); }
  try { const { count, target: where } = writeLocal(from, target); console.log(`${count} ${count === 1 ? 'person' : 'persons'} written to ${where}. Whoever is on the list never hears of it.`); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
