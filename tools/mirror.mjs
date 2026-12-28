// The mirror in the terminal, for whoever wants to know what it says and whether it may. No model, no network.
//   node tools/mirror.mjs evenings.json             the page of the mirror as text, from a list of evenings (episode/1), or from
//                                                   { episodes, blocks }, or from the entries of a vault that somebody took out for themselves.
//                                                   Without blocks every question is put that these evenings can answer, and each has to show more
//   node tools/mirror.mjs --invent "takes back 60 of 100 when doubted, 25 otherwise" --plays 20 --seed 3
//                                                   invents a visitor, lets them play in the engine and shows what the mirror says after each evening
//   node tools/mirror.mjs --prove                   the long proofs, one after the other, each under a minute on a quiet machine; --prove 3 only the third
// With --question <id> (default: the one that the words of --invent name), --own 5,3 the odds said beforehand, --rooms 4,
// --out evenings.json to keep the invented evenings.
import { readFileSync, writeFileSync } from 'node:fs';
import { blockOf, guessesOf, ledgerOf, mirrorOf, nextStep, oddsOf } from '../sim/self/mirror.js';
import { playedBy, somebody } from '../sim/self/invent.js';
import { QUESTIONS, questionOf } from '../sim/self/questions.js';
import { PROOFS } from '../sim/self/proof.js';
import { refuted } from '../sim/self/refuted.js';
import { loadLibrary } from './content/load.mjs';

const args = process.argv.slice(2);
const option = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const say = (text = '') => process.stdout.write(`${text}\n`);
process.stdout.on('error', () => process.exit(0));
const counted = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
const fail = (text) => { process.stderr.write(`${text}\n`); process.exit(1); };

/** The page of the mirror as text: the question on the table, the answer, the odds, the guesses, and everything that was ever asked. */
function page(blocks, episodes) {
  for (const block of blocks.filter(({ until }) => !until)) {
    const answer = mirrorOf({ episodes, block }), odds = oddsOf({ episodes, block }), step = nextStep({ block, episodes });
    say(`\n${questionOf(block.question).ask}\n`);
    say(`  ${answer.sentence}\n  ${answer.small}`);
    for (const { day, title, said } of answer.quotes) say(`    ${day}, ${title}: "${said}"`);
    say(`\nYour own odds: ${odds.sentence} ${odds.small}`);
    say(`And then: ${step.sentence}${step.begins ? ` "${step.begins}"` : ''}`);
  }
  const guesses = guessesOf(episodes), ledger = ledgerOf(blocks, episodes);
  say(`\nYour guesses at the door: ${guesses.sentence} ${guesses.small}`);
  say(`Is it you, or is it the rooms? ${refuted(episodes, { mode: blocks.at(-1)?.mode }).sentence}`);
  say('\nEverything that was ever asked');
  for (const { number, ask, plays, sentence } of ledger.rows) say(`  ${number}. ${ask} ${counted(plays, 'evening')}. ${sentence}`);
  say(`  ${ledger.sentence} ${ledger.small}`);
}

/** A list of evenings, an object with evenings and blocks, or entries of a vault: whatever lies in the file. */
function readEvenings(path) {
  const file = JSON.parse(readFileSync(path, 'utf8'));
  const list = Array.isArray(file) ? file : file.entries ?? [...(file.episodes ?? []), ...(file.blocks ?? [])];
  const values = list.map((one) => (one?.value?.format ? one.value : one)).filter((one) => !!one?.format);
  const isBlock = ({ format }) => format === 'block/1', episodes = values.filter((one) => !isBlock(one));
  const played = new Set(episodes.flatMap(({ moments = [] }) => moments.map(({ moment }) => moment)));
  const could = QUESTIONS.filter(({ id, moment }) => (option('question') ? id === option('question') : played.has(moment)));
  const put = could.map(({ id, only }, i) => blockOf({ question: id, at: 0, mode: only ?? 'typed', number: i + 1, among: could.length }));
  return { episodes, blocks: values.some(isBlock) ? values.filter(isBlock) : put };
}

/** "takes back 60 of 100 when doubted, 25 otherwise": the two numbers are the odds, the words name the question. */
function understood(text) {
  const [trigger, control] = [...text.replace(/\bof\s*100\b/g, '').matchAll(/\d+/g)].map(([n]) => Number(n) / 100).filter((n) => n < 1);
  const known = { doubt: 'doubted', 'passed over': 'passed-over', ignored: 'passed-over', silen: 'silence', short: 'short-answer', personal: 'told-personal', hard: 'told-personal', maybe: 'soft-no', teas: 'teased', joke: 'teased', prais: 'praised' };
  const moment = Object.entries(known).find(([word]) => text.toLowerCase().includes(word))?.[1];
  if (!(trigger > 0) || !(control > 0)) fail('Say it like this: --invent "takes back 60 of 100 when doubted, 25 otherwise". Both numbers from 1 to 99.');
  const question = option('question') ? questionOf(option('question')) : QUESTIONS.find((one) => one.moment === moment);
  if (!question) fail(`Which moment? Name one of: ${QUESTIONS.map(({ moment: id }) => id).join(', ')}, or use --question.`);
  return { question, trigger, control };
}

function invent(text) {
  const { question, trigger, control } = understood(text), library = loadLibrary();
  const [plays, count, seed] = [Number(option('plays', 20)), Number(option('rooms', 4)), option('seed', '1')];
  const written = Object.values(library.rooms);
  // As long as the town has fewer rooms, the same room stands in for several, each under a name of its own.
  const rooms = Array.from({ length: count }, (_, i) => { const room = written[i % written.length], again = Math.floor(i / written.length); return again ? { ...room, id: `${room.id}-${again + 1}`, title: `${room.title} (${again + 1})` } : room; });
  const own = option('own')?.split(',').map(Number), mode = question.only ?? 'typed';
  const block = blockOf({ question: question.id, at: 0, mode, own: own ? { trigger: own[0], control: own[1] } : null });
  const who = somebody({ seed, trigger, control });
  say(`${question.ask}\nAn invented visitor: ${question.did} in ${Math.round(100 * trigger)} of 100 such moments, and in ${Math.round(100 * control)} of 100 quiet ones. ${counted(plays, 'evening')} in ${counted(count, 'room')}${count > written.length ? ` (written so far: ${written.length}; the same one stands in for the others)` : ''}, seed ${seed}.\n`);
  const episodes = [];
  for (let play = 0; play < plays; play++) {
    episodes.push(playedBy(who, { room: rooms[play % count], library, question, seed: `${seed}/${play}`, play }));
    const { state, pairs, e, trigger: at, control: twin, sentence } = mirrorOf({ episodes, block });
    say(`${String(play + 1).padStart(3)}  ${String(at.did).padStart(3)} of ${String(at.of).padEnd(3)} against ${String(twin.did).padStart(3)} of ${String(twin.of).padEnd(3)}  pairs ${String(pairs.s).padStart(2)}:${String(pairs.f).padEnd(2)}  E ${e >= 1000 ? 'over 1000' : e.toFixed(1).padStart(6)}  ${state.padEnd(12)} ${sentence}`);
  }
  if (option('out')) writeFileSync(option('out'), JSON.stringify({ episodes, blocks: [block] }));
  page([block], episodes);
}

function prove(which) {
  for (const [i, proof] of PROOFS.entries()) {
    if (which && Number(which) !== i + 1) continue;
    const begun = performance.now();
    say(`\n${i + 1}. ${proof.title}`);
    for (const line of proof.run({ library: loadLibrary() })) say(`   ${line}`);
    say(`   (${((performance.now() - begun) / 1000).toFixed(0)} s)`);
  }
}

if (args.includes('--prove')) prove(/^\d+$/.test(option('prove') ?? '') ? option('prove') : null);
else if (option('invent')) invent(option('invent'));
else if (args[0] && !args[0].startsWith('--')) {
  const { episodes, blocks } = readEvenings(args[0]);
  try { page(blocks, episodes); } catch (error) { if (error instanceof TypeError) fail(error.message); throw error; }
} else fail('What shall I show? A file with evenings, --invent "…" or --prove. See the top of tools/mirror.mjs.');
