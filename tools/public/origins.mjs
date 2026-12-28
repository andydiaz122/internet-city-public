// Where every picture, model and table of data comes from, and whether it may be passed on: assets/origins.json. ASSETS.md is made from it.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const LIST = 'assets/origins.json', PAGE = 'ASSETS.md';
/** Licences under which a file may be passed on with this project, and what they ask for. */
const MAY = { 'CC0-1.0': 'public domain', 'public domain': 'free of any claim', 'US-Government-Work': 'public domain in the United States', 'CC-BY-4.0': 'name the author', 'CC-BY-ND-4.0': 'name the author, and change nothing', MIT: 'keep the notice', 'BSD-3-Clause': 'keep the notice', 'Apache-2.0': 'keep the notice', own: 'made for this project' };

/** One number for a group of files: it changes when a file is changed, added or taken away. */
async function sumOf(root, files) {
  const sum = createHash('sha256');
  for (const file of files) sum.update(`${file}\0${createHash('sha256').update(await fs.readFile(path.join(root, file))).digest('hex')}\n`);
  return sum.digest('hex');
}
/** Somebody has to decide something first. That is no fault, but it is not clean either. */
export const OPEN = 'needs a decision by the owner';
/** Licences that ask for a line with the name of whoever made it. */
const NAMED = /^CC-BY/;
/** What must have an entry: whatever lies in assets/, pictures, models, sounds and letters anywhere, the data of the parts of the city, and
 *  tables that were worked out from somebody's data. */
const NEEDS_ONE = /^assets\/|\.(?:png|jpe?g|webp|avif|gif|svg|ico|glb|gltf|hdr|exr|ktx2|woff2?|ttf|otf|mp3|ogg|wav|m4a|mp4|webm)$|^features\/[^/]+\/data\/|^features\/.*-table\.js$/i;
/** @typedef {{files:string[], title:string, by:string, from?:string, licence:string, made?:string, credit?:string, ask?:string, sha256?:string}} Origin
 *  files: paths, or folders with "/" at the end; credit: the line that has to stand where people see it; ask: what has to be decided */
const covers = (origin, file) => origin.files.some((one) => (one.endsWith('/') ? file.startsWith(one) : file === one));

const listOf = async (root) => JSON.parse(await fs.readFile(path.join(root, LIST), 'utf8'));
/** @returns {Promise<(file:string)=>boolean>} is it said where this file comes from? */
export async function knownOrigins(root) { const list = await listOf(root); return (file) => list.some((origin) => covers(origin, file)); }

/** @returns {Promise<Array<{file:string, what:string}>>} */
export async function checkOrigins(root, files, { write = false } = {}) {
  const found = [], list = await listOf(root), written = [];
  for (const file of files.filter((f) => NEEDS_ONE.test(f) && f !== LIST)) {
    const n = list.filter((origin) => covers(origin, file)).length;
    if (n !== 1) found.push({ file, what: n ? 'two entries say where it comes from' : `nobody knows where it comes from: ${LIST} does not say` });
  }
  for (const origin of list) {
    const mine = files.filter((file) => covers(origin, file)), sha256 = mine.length ? await sumOf(root, mine) : '';
    written.push({ ...origin, sha256 });
    if (!mine.length) { found.push({ file: LIST, what: `"${origin.title}" has no files any more` }); continue; }
    if (origin.licence === OPEN) found.push({ file: origin.files.join(', '), what: `${OPEN}: ${origin.ask || 'nobody has written down what'}` });
    else if (!Object.hasOwn(MAY, origin.licence)) found.push({ file: origin.files.join(', '), what: `may not be passed on: ${origin.licence}` });
    if (NAMED.test(origin.licence) && !origin.credit) found.push({ file: LIST, what: `"${origin.title}" has no line that names whoever made it (credit), and ${origin.licence} asks for one` });
    if (!['own', OPEN].includes(origin.licence) && !/^https:\/\//.test(origin.from || '')) found.push({ file: LIST, what: `"${origin.title}" does not say where it was found` });
    if (origin.sha256 !== sha256 && !write) found.push({ file: origin.files.join(', '), what: `is not what ${LIST} describes. If that is right: npm run check:public -- --write` });
  }
  if (write) {
    await fs.writeFile(path.join(root, LIST), `${JSON.stringify(written, null, 1)}\n`);
    await fs.writeFile(path.join(root, PAGE), pageOf(written));
  } else if (await fs.readFile(path.join(root, PAGE), 'utf8').catch(() => '') !== pageOf(list)) found.push({ file: PAGE, what: `does not say the same as ${LIST}: npm run check:public -- --write` });
  return found;
}
const pageOf = (list) => `# Pictures, models and data

Made from \`${LIST}\` by \`npm run check:public -- --write\`. Everything else in this project, the sound included, is made by its own programs while the city runs.

| What | Files | By | Licence |
|---|---|---|---|
${list.map((o) => `| ${o.from ? `[${o.title}](${o.from})` : o.title}${o.made ? `<br>${o.made}` : ''}${o.credit ? `<br>Credit: ${o.credit}` : ''} | ${o.files.map((f) => `\`${f}\``).join('<br>')} | ${o.by} | ${o.licence === 'own' ? 'that of this project' : Object.hasOwn(MAY, o.licence) ? `${o.licence}: ${MAY[o.licence]}` : `**${o.licence}**`} |`).join('\n')}
`;
