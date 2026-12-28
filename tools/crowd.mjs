// What our rules make of a way of behaving, in the terminal. Nothing that comes out here is about a person.
//   node tools/crowd.mjs                                                         the ways there are, and what can be asked about them
//   node tools/crowd.mjs a-weekday-at-ines --ways "asks on,only listens" --evenings 300     what comes back to each of them
//   node tools/crowd.mjs a-weekday-at-ines --read "asks on"                      three whole evenings: little, middle and much of --count (questions)
//   node tools/crowd.mjs a-weekday-at-ines --luck "asks on"                      one evening, and how far luck alone carries each count of it
//   node tools/crowd.mjs a-weekday-at-ines --settles "is asked more" --ways "asks on,holds an opinion" --who margo      asked of 200 versions of our numbers
//   node tools/crowd.mjs a-weekday-at-ines --branches                            the turns somebody may be afraid of, and how to begin in each
//   node tools/crowd.mjs a-weekday-at-ines,a-key --next "waits to be asked,quiet among many"    the room in which two explanations part
//   node tools/crowd.mjs --numbers                                               the numbers that nobody has measured, and how far each may vary
// With --seed 7, --vary loud,late, --card "company=Acme", --mode spoken, --versions 40; --quick does not look for what carries an answer.
import { beginIn, branchesOf } from '../sim/crowd/branches.js';
import { FACTOR, JUDGED } from '../sim/crowd/constants.js';
import { bandFor, luckOf } from '../sim/crowd/luck.js';
import { EXPLANATIONS, nextRoom } from '../sim/crowd/next.js';
import { drained, evening, graphsOf, runRoom } from '../sim/crowd/run.js';
import { QUESTIONS, settling } from '../sim/crowd/settles.js';
import { madeFrom } from '../sim/crowd/standIn.js';
import { STRATEGIES, strategyOf } from '../sim/crowd/strategies.js';
import { loadLibrary, roomOf } from './content/load.mjs';

const args = process.argv.slice(2);
const ids = args[0]?.startsWith('--') ? [] : (args.shift() ?? '').split(',').filter(Boolean);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => { const next = args[args.indexOf(`--${name}`) + 1]; return flag(name) && next && !next.startsWith('--') ? next : undefined; };
const list = (name) => (option(name) ?? '').split(',').map((one) => one.trim()).filter(Boolean);
const number = (name, usual) => { const value = Number(option(name) ?? usual); if (!(value > 0)) throw new Error(`--${name} wants a number above nought.`); return value; };
const say = (text = '') => process.stdout.write(`${text}\n`);
process.stdout.on('error', () => process.exit(0));

const library = loadLibrary();
const rooms = ids.map((id) => roomOf(library, id));
const seed = option('seed') ?? '1';
const card = Object.fromEntries((option('card') ?? '').split(';').map((one) => one.split('=')).filter(([, value]) => value).map(([key, value]) => [key.trim(), value.trim()]));
const how = { library, vary: list('vary'), card, mode: option('mode') ?? 'typed' };
const clock = (t) => `${String(Math.floor(t / 60)).padStart(2)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const short = (value) => String(Math.round(value * 10) / 10);
const part = (value) => String(Math.round(100 * value));
const all = (tally) => Object.values(tally).reduce((a, b) => a + b, 0);

/** What comes back to a way, and what of it the way does itself. `as` writes a number, `yes` counts evenings. */
const TABLE = [
  { is: 'Questions put to them', of: (one) => all(one.asksYou) }, { is: 'Lines said to them', of: (one) => all(one.speaksToYou) },
  { is: 'Remarks of theirs that nobody took up', of: (one) => one.leftLying }, { is: 'Minutes until the evening is over', of: (one) => one.seconds / 60 },
  { is: 'Evenings of 100 in which they hear what is not told to everybody', yes: (one) => one.told.length > 0 },
  { is: 'Evenings of 100 with a yes', yes: (one) => one.matter && one.matter.stands === 'agree' }, { is: 'Evenings of 100 with a last no', yes: (one) => one.matter && one.matter.no },
  { is: 'Evenings of 100 that end with a wish for another', yes: (one) => one.wish && one.wish.yes }, { is: 'Evenings of 100 in which the others go first', yes: (one) => one.over.why === 'they left' },
  { is: 'Their own part, of 100 remarks (this is how the way is written)', of: (one) => one.counts.turnShare, as: part },
];

function waysTable(room) {
  const ways = list('ways').length ? list('ways') : Object.keys(STRATEGIES);
  const evenings = number('evenings', 100);
  const began = performance.now();
  const runs = ways.map((strategy) => runRoom({ room, ...how, strategy, evenings, seed, reads: false }));
  say(`${room.title}: ${evenings} evenings of each way, in ${((performance.now() - began) / 1000).toFixed(1)} seconds.`);
  say('This is what our rules make of a way of behaving. It says nothing about you, or about real people.');
  say('In the middle, and in brackets where 90 of 100 evenings lie.');
  for (const { is, of, yes, as = short } of TABLE) {
    const rows = runs.map((run) => {
      if (yes) { const seen = run.evenings.map(yes).filter((one) => one !== null); return seen.length ? { way: run.way, middle: (100 * seen.filter(Boolean).length) / seen.length, text: '' } : null; }
      const band = luckOf(run, of);
      return band ? { way: run.way, middle: band.middle, text: `(${as(band.low)} to ${as(band.high)})` } : null;
    }).filter(Boolean);
    if (!rows.some(({ middle }) => middle > 0)) continue;
    say(`\n${is}`);
    for (const { way, middle, text } of rows.sort((a, b) => b.middle - a.middle)) say(`  ${way.padEnd(22)}${(yes ? short(Math.round(middle)) : as(middle)).padStart(6)}   ${text}`);
  }
  if (evenings < 40) say('\nWith fewer than 40 evenings nobody can say where 90 of 100 lie. Take --evenings 100.');
}

function readEvenings(room) {
  const count = option('count') ?? 'questions';
  const { read, says } = runRoom({ room, ...how, strategy: option('read') ?? 'a bit of everything', evenings: number('evenings', 100), seed, count });
  say(`${says}\nThree evenings out of ${number('evenings', 100)}, chosen by "${count}": little, middle, much.`);
  for (const { which, value, seed: own, over, lines } of read) {
    say(`\n=== ${which}: ${count} ${value} (${own}) ===`);
    for (const line of lines) say(line.what === 'says' ? `${clock(line.at)}  ${line.name === 'You' ? '     YOU' : line.name.toUpperCase()}: ${line.text}` : `            (${line.what === 'lapse' || line.what === 'silence' ? `${line.seconds} s` : `you: ${line.what}`})`);
    say(`            (over: ${over.why})`);
  }
}

function luckBeside(room) {
  const way = strategyOf(option('luck') ?? 'a bit of everything');
  const { events } = drained(evening({ room, ...how, graphs: graphsOf(room, library, how), way, seed: `run ${seed}`, fast: false }));
  const { counts, quiet, left } = madeFrom(events, how);
  const band = bandFor(counts, room, library, { ...how, quiet, left, evenings: number('evenings', 100), seed });
  say(`${room.title}, one evening of "${way.id}". Beside each count: where 90 of 100 next evenings lie when nothing has changed.`);
  say(`Measured with a stand-in, ${band.evenings} evenings long. ${band.about}\n`);
  for (const { says } of band.rows) say(`  ${says}`);
}

function settlesIt(room) {
  const count = option('settles');
  if (!count) { say(`What can be asked: ${Object.entries(QUESTIONS).map(([name, { is }]) => `\n  "${name}": which of these ways ${is}?`).join('')}`); return; }
  const began = performance.now();
  const work = settling({ room, ...how, ways: list('ways'), count, who: option('who') }, { versions: number('versions', 200), evenings: number('evenings', 20), seed, ...(flag('quick') ? { closer: 0 } : {}) });
  const answer = drained(work);
  say(answer.says);
  if (answer.averages) for (const [way, value] of Object.entries(answer.averages)) say(`  ${way.padEnd(22)}${value.toFixed(2).padStart(8)} on average`);
  say(`(${answer.of ? `${answer.of} versions, ${answer.evenings} evenings of each way in each, ` : ''}${((performance.now() - began) / 1000).toFixed(1)} seconds)`);
}

function branches(room) {
  say(`${room.title}: turns that somebody may be afraid of. Which one do you not want?`);
  for (const branch of branchesOf(room, library)) {
    const begin = beginIn(room, library, branch, how);
    say(`\n  ${branch.says}${branch.only ? ` (only ${branch.only})` : ''}`);
    say(begin ? `    node tools/room.mjs ${room.id} --seed "${begin.seed}"${begin.vary.length ? ` --vary ${begin.vary.join(',')}` : ''}${begin.tries ? `    (found after ${begin.tries}; luck is set so, what you do is not)` : ''}` : '    No beginning found that leads there.');
  }
}

function nextOne() {
  const names = list('next');
  const [one, other] = names.map((name) => EXPLANATIONS[name] ?? strategyOf(name));
  if (!other) { say(`Two explanations are needed: --next "a,b". There are: ${Object.keys(EXPLANATIONS).join(', ')}, and every way.`); return; }
  const answer = nextRoom({ one, other }, rooms, library, { evenings: number('evenings', 100), seed, mode: how.mode });
  say(answer.says);
  for (const sign of answer.all.slice(0, 8)) say(`  ${sign.room.padEnd(24)} ${sign.is.padEnd(58)} ${part(sign.apart).padStart(3)} of 100 apart, ${Number.isFinite(sign.evenings) ? `about ${sign.evenings} evening${sign.evenings > 1 ? 's' : ''} to tell` : 'never tells'}`);
}

function numbers() {
  say(`${JUDGED.length} numbers that nobody has measured. Without a range from a study each is drawn from ${short(1 / FACTOR)} to ${FACTOR} times its value.`);
  for (const { id, value, is, range } of JUDGED) say(`  ${id.padEnd(40)} ${String(value).padStart(6)}  ${range ? `from ${range[0]} to ${range[1]}  ` : ''}${is}`);
}

function whatThereIs() {
  say(`Rooms: ${Object.keys(library.rooms).join(', ')}\n\nWays to sit at a table:`);
  for (const { id, says } of Object.values(STRATEGIES)) say(`  ${id.padEnd(22)} ${says}`);
  say(`\nExplanations for --next:`);
  for (const { id, says } of Object.values(EXPLANATIONS)) say(`  ${id.padEnd(22)} ${says}`);
}

if (flag('numbers')) numbers();
else if (!rooms.length) whatThereIs();
else if (flag('next')) nextOne();
else if (flag('read')) readEvenings(rooms[0]);
else if (flag('luck')) luckBeside(rooms[0]);
else if (flag('settles')) settlesIt(rooms[0]);
else if (flag('branches')) branches(rooms[0]);
else waysTable(rooms[0]);
