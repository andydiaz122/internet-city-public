// Looks through everything that would be published with this project and says what does not belong there: words and folders of a
// person, keys, pictures with hidden notes, files nobody may pass on. It names the place, and never repeats a private word.
//   npm run check:public                        before every push
//   npm run check:public -- --words FILE        also looks for the words in that file, one to a line. Keep it outside the project
//   npm run check:public -- --private FOLDER    also looks for the mail addresses and telephone numbers that lie in that folder
//   npm run check:public -- --write             you have changed pictures or models and assets/origins.json is right: count them anew
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { isStarted } from './build.mjs';
import { ROOT } from './bundle.mjs';
import { builtFiles, filesOf } from './public/files.mjs';
import { checkHistory } from './public/history.mjs';
import { notesInside, picturesInText } from './public/inside.mjs';
import { checkOrigins, knownOrigins } from './public/origins.mjs';
import { checkPackages, isHarmless } from './public/packages.mjs';
import { notesIn } from './public/pictures.mjs';
import { findWords, wordsIn, wordsOfThisComputer, wordsUnder } from './public/words.mjs';

const LARGE = 25_000_000; // bytes
/** Files that are never part of a program: settings with secrets, keys, vaults, and what the system leaves behind. */
const NEVER = [[/(^|\/)\.env(\.|$)/, 'settings with secrets'], [/\.(pem|key|dpapi|p12|pfx|keychain|kdbx)$/i, 'a key'], [/\.(box|vault)$/, 'a part of a vault'], [/(^|\/)(\.DS_Store|Thumbs\.db|\.netrc|\.npmrc|id_(rsa|ed25519|ecdsa))$/, 'a file of your computer'], [/\.local\.json$|(^|\/)data\/personal\//, 'private by its name']];

const isText = (bytes) => !bytes.subarray(0, 8000).includes(0);
/** The readable parts of a file that is not a text. */
const readable = (bytes) => bytes.toString('latin1').replace(/[^\x20-\x7e]+/g, '\n').split('\n').filter((part) => part.length > 7).join('\n');

const LICENCES = /^(?:licen[cs]e|copying)(?:\.(?:md|txt))?$/i;
/** What stands in files, and in their names. */
async function lookInto(root, file, { own, known }, add) {
  const at = path.join(root, file);
  for (const [pattern, what] of NEVER) if (pattern.test(file) && !(path.basename(file) === '.npmrc' && isHarmless(await fs.readFile(at, 'utf8')))) add(what);
  for (const { what } of findWords(`/${file}`, own)) add(`${what}, in its name`);
  const stat = await fs.lstat(at);
  if (stat.isSymbolicLink()) return add('a link: whoever gets it does not have what it leads to');
  if (stat.size > LARGE) add(`${Math.round(stat.size / 1e6)} MB, too large`);
  const bytes = await fs.readFile(at), text = isText(bytes), body = text ? bytes.toString('utf8') : readable(bytes), lineOf = (index) => (text ? body.slice(0, index).split('\n').length : 0);
  for (const what of [...notesIn(bytes), ...(text ? [] : notesInside(bytes))]) add(what);
  for (const { at: index, what } of [...findWords(body, own), ...picturesInText(body, known(file))]) add(what, lineOf(index));
}
/** What is built from the project goes to others too, with a release or a website, although git leaves it out. Programs of others in it name
 *  their authors, as they should, so only what belongs to this computer counts. */
async function checkBuilt(root, own) {
  const found = new Map();
  for (const file of await builtFiles(root)) for (const { what } of findWords((await fs.readFile(path.join(root, file))).toString('utf8'), own)) if (!['a mail address', 'a telephone number'].includes(what)) { const name = `${file} ${what}`, one = found.get(name) ?? { file, what, times: 0 }; one.times++; found.set(name, one); }
  return [...found.values()].map(({ file, what, times }) => ({ file, what: `${what}, ${times === 1 ? 'once' : `${times} times`}. It is built, so git leaves it out, but whoever gets a finished city gets it` }));
}

/** @returns {Promise<{files:number, found:Array<{file:string, line?:number, what:string}>}>} */
export async function checkPublic(root, { own = [], write = false } = {}) {
  const files = await filesOf(root), known = await knownOrigins(root), found = [];
  for (const file of files) await lookInto(root, file, { own, known }, (what, line) => { found.push({ file, what, ...(line && { line }) }); });
  if (!files.some((file) => LICENCES.test(file))) found.push({ file: 'LICENSE', what: 'is missing. Without one nobody may use, change or pass on any of this. Which one is a decision by the owner' });
  found.push(...await checkOrigins(root, files, { write }), ...await checkPackages(root), ...await checkBuilt(root, own), ...await checkHistory(root, own));
  return { files: files.length, found };
}
if (isStarted(import.meta.url)) {
  const { values } = parseArgs({ options: { words: { type: 'string', multiple: true, default: [] }, private: { type: 'string', multiple: true, default: [] }, write: { type: 'boolean' } } });
  const own = [...wordsOfThisComputer(), ...values.words.flatMap(wordsIn), ...values.private.flatMap(wordsUnder)];
  const { files, found } = await checkPublic(ROOT, { own, write: values.write });
  for (const { file, line, what } of found) console.log(`${file}${line ? `:${line}` : ''}  ${what}`);
  console.log(found.length ? `\n${found.length} things in ${files} files do not belong in public.` : `${files} files, and nothing that does not belong in public.`);
  process.exitCode = found.length ? 1 : 0;
}
