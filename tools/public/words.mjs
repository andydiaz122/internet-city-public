// What must not be read in public: keys, mail addresses, folders of a person, and words that belong to somebody.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** A word in quotes that is given to something called a key. */
const GIVEN = /\b\w*(?:secret|token|passw(?:or)?d|api_?key)\w*['"]?\s*[:=]\s*['"]([^'"\s]{16,})['"]/gi;
const KEYS = [
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/g], ['a key of Amazon', /\bAKIA[0-9A-Z]{16}\b/g], ['a key of GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{40,})/g],
  ['a key of a language model', /\bsk-[A-Za-z0-9_-]{24,}/g], ['a key of Google', /\bAIza[0-9A-Za-z_-]{30,}/g], ['a key of Slack', /\bxox[abprs]-[0-9A-Za-z-]{10,}/g], ['a key of Notion', /\bntn_[A-Za-z0-9]{20,}/g],
  ['a key of X', /\bA{10,}[\w%]{40,}/g], ['a session', /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/g], ['something that looks like a password or a key', GIVEN],
];
const NOBODY = /^(?:x|y|me|you|name|user|somebody|someone|runner|visitor)$/i;
const FOLDER = /(?:\/Users\/|(?<![\w-]|internet:\/)\/home\/|\b[A-Z]:\\Users\\)([\w.-]+)/g; // but not internet://home/you, nor the page /home/ of a site
const MAIL = /(?<![@\w.+-]|\bcommon\/)[\w.+-]+@((?:[\w-]+\.)+[a-z]{2,})/gi; // `common/well@liv-1.more1` names a line that somebody has of their own (sim/content/common.json)
const EXAMPLE = /(?:^|\.)(?:example(?:\.\w+)?|test|invalid|localhost)$|^users\.noreply\.github\.com$|^mastodon\.\w+$/i; // names that are kept free for this, and people's public names there
const PHONE = /(?<![\w.+-])\+\d{1,3}[ -]?\(?\d{2,4}\)?(?:[ -]?\d{2,4}){2,4}(?![\w.])/g;

const plain = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const spaced = (words) => new RegExp(`(?<![\\p{L}\\p{N}])${words.trim().split(/\s+/).map(plain).join('[\\s_.-]*')}(?![\\p{L}\\p{N}])`, 'giu');

/** Finds in a text what should not be there. @param {Array<{what:string, words:RegExp}>} own  @returns {Array<{at:number, what:string}>} */
export function findWords(text, own = []) {
  const found = [], add = (what, pattern, is = () => true) => { for (const hit of text.matchAll(pattern)) if (is(hit)) found.push({ at: hit.index, what }); };
  for (const [what, pattern] of KEYS) add(what, pattern, ([, value]) => !value || (/\d/.test(value) && /[a-z]/i.test(value) && !/^https?:/.test(value)));
  add('the folder of a person', FOLDER, ([, name]) => !NOBODY.test(name));
  add('a mail address', MAIL, ([, host]) => !EXAMPLE.test(host));
  add('a telephone number', PHONE);
  for (const { what, words } of own) add(what, words);
  return found;
}

const said = (command, ...words) => { try { return execFileSync(command, words, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
/** What this computer knows about the person who sits at it. */
export function wordsOfThisComputer() {
  const user = os.userInfo().username, name = process.platform === 'darwin' ? said('id', '-F') : said('getent', 'passwd', user).split(':')[4]?.split(',')[0] || '';
  const list = [['your name', name], ['your name', said('git', 'config', '--global', 'user.name')], ['your mail address', said('git', 'config', '--global', 'user.email')], ['the name of your computer', os.hostname().replace(/\.(?:local|lan|home)$/, '')]];
  // A first name alone is no secret, and half the world has it.
  if (user.length > 3 && !name.toLowerCase().split(/\s+/).includes(user.toLowerCase())) list.push(['the name of your account', user]);
  return list.filter(([what, words]) => words.length > 3 && (what !== 'your name' || /\s/.test(words))).map(([what, words]) => ({ what, words: spaced(words) }));
}
/** One word or phrase to a line. */
export const wordsIn = (file) => fs.readFileSync(file, 'utf8').split('\n').map((line) => line.trim()).filter((line) => line.length > 2 && !line.startsWith('#')).map((line) => ({ what: `a word from ${path.basename(file)}`, words: spaced(line) }));

const TEXTS = new Set(['.md', '.txt', '.json', '.csv', '.yaml', '.yml', '.html', '.eml', '.ics', '.py', '.js', '.mjs']);
/** Mail addresses, telephone numbers and folders found in a private folder. Names cannot be told from other words by a program. */
export function wordsUnder(folder) {
  const words = new Set();
  for (const entry of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !TEXTS.has(path.extname(entry.name).toLowerCase())) continue;
    const text = fs.readFileSync(path.join(entry.parentPath, entry.name), 'utf8');
    for (const pattern of [MAIL, PHONE]) for (const [hit] of text.matchAll(pattern)) words.add(hit);
  }
  return [...words].map((one) => ({ what: 'something from your private folder', words: spaced(one) }));
}
