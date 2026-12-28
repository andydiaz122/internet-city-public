// Checks every written life, manner, web, room and list of wordings, and tries them out. Ends with 1 when something is wrong.
//   node tools/check-content.mjs               everything
//   node tools/check-content.mjs --only the-old-piano --weak    one file, with what is only weak
//   node tools/check-content.mjs --list        writes sim/content/library.js, the list of what there is, when nothing is wrong
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkLife, checkManner, checkRoom, checkSaid, checkWeb, tryOut } from '../sim/check.js';
import { castRoom, partsIn } from '../sim/room.js';
import { SHELVES, fits, listOf } from './content/list.mjs';

const root = fileURLToPath(new URL('../sim/content/', import.meta.url));
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]; };
const say = (text) => process.stdout.write(`${text}\n`);
const files = (folder) => (existsSync(root + folder) ? readdirSync(root + folder).filter((name) => name.endsWith('.json')).sort() : []);

const broken = [];
const problem = (file, says) => broken.push({ level: 'wrong', file, at: 'the file', says, do: 'Nothing else in it is looked at before that.' });
function read(path) {
  try { return JSON.parse(readFileSync(root + path, 'utf8')); } catch (error) { problem(path, error.message); return null; }
}
function shelf(folder) {
  const good = [];
  for (const name of files(folder)) {
    const one = read(`${folder}/${name}`);
    const wrong = one && fits(name, one);
    if (wrong) problem(`${folder}/${name}`, wrong); else if (one) good.push([one.id, one]);
  }
  return Object.fromEntries(good);
}

const library = { ...Object.fromEntries(SHELVES.map((name) => [name, shelf(name)])), common: read('common.json'), moments: read('moments.json')?.moments };
const only = option('only');
const wanted = (id) => !only || id === only;
const each = (folder, check) => Object.values(library[folder]).filter(({ id }) => wanted(id)).flatMap((one) => check(one, library));
const found = [...broken, ...each('lives', checkLife), ...each('manners', checkManner), ...each('webs', checkWeb), ...each('rooms', checkRoom), ...each('said', checkSaid)];
for (const one of found) if (one.level === 'wrong' || args.includes('--weak')) say(`${one.level}  ${one.file}, ${one.at}: ${one.says}\n       ${one.do}`);
const wrong = found.filter(({ level }) => level === 'wrong').length;
say(`${wrong} wrong, ${found.length - wrong} weak${args.includes('--weak') || !found.length ? '' : ' (--weak shows them)'}.`);

if (wrong) {
  process.exitCode = 1;
  if (args.includes('--list')) say('library.js was not written: first everything has to be right.');
} else {
  if (args.includes('--list')) {
    writeFileSync(`${root}library.js`, listOf(Object.fromEntries(SHELVES.map((folder) => [folder, files(folder)]))));
    say('library.js is written.');
  }
  for (const web of Object.values(library.webs).filter(({ id }) => wanted(id))) {
    if (web.points.some((point) => point.agenda !== undefined) || !web.points.some((point) => point.first) || Object.keys(web.cast).length < 2) continue;
    const result = tryOut({ webs: [web], lives: Object.values(web.cast).map(({ life }) => library.lives[life]), common: library.common });
    say(`${web.id}: ${web.points.length} points, ${(result.seconds / 60).toFixed(1)} minutes when nobody interrupts, ${Math.round(100 * result.repeats)} of 100 lines of a third evening were heard before${result.never.length ? `; never said: ${result.never.join(', ')}` : ''}`);
  }
  for (const room of Object.values(library.rooms).filter(({ id }) => wanted(id))) partsIn(room).forEach((part, i) => {
    if ((part.people ?? room.people).length < 2) return;
    const { room: rules, ...rest } = castRoom(room, library, { seed: 'try', part: i });
    const result = tryOut({ ...rest, room: { ...rules, seconds: undefined } }, { evenings: 100, seconds: part.seconds });
    say(`${room.id}, part ${i + 1}: words for ${(result.shortest / 60).toFixed(1)} minutes in the shortest tenth of evenings, planned ${((part.seconds ?? 0) / 60).toFixed(1)}${result.enough ? '' : ': too few'}`);
  });
}
