// A room in the terminal, for whoever writes rooms and whoever judges them. No model, no network.
//   node tools/room.mjs a-weekday-at-ines            you sit there: type what you say; return lets the others go on
//   node tools/room.mjs the-old-piano --alone 1,2,3  evenings in which nobody interrupts
//   node tools/room.mjs the-old-piano --guest 1,2,3  evenings with a guest who says what the web foresees, and other things
//   node tools/room.mjs the-old-piano --say my.txt   your remarks from a file, one a line; "-" lets the others go on, "(leaves)" is done and not said
//   node tools/room.mjs the-old-piano --try my.txt   every remark by itself at three places: how it was read, what came back;
//                                                    with --after the-old-piano/the-price the places are just after that line
//   node tools/room.mjs the-old-piano --measure 100  figures: how long it lasts, who speaks how much, how often two play ping-pong
// With --seed 7, --part 2 (default: all parts in a row), --vary loud,late, --notes a,b, --leaves 120 (the guest goes after so many seconds), --why, --thoughts,
// --card "company=Acme; job=welder" and --known (for --alone and --guest: every evening knows the lines of those before).
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { luck, pick } from '../sim/chance.js';
import { DEEDS } from '../sim/moves.js';
import { castRoom, goesOn, partsIn, varied } from '../sim/room.js';
import { readByRules } from '../sim/read.js';
import { sceneOf } from '../sim/scene.js';
import { inPairs, VISITOR } from '../sim/table.js';
import { open, step, waitsFor } from '../sim/talk.js';
import { loadLibrary, roomOf } from './content/load.mjs';

const [id, ...args] = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]; };
const flag = (name) => args.includes(`--${name}`);
const list = (name) => option(name)?.split(',').filter(Boolean) ?? [];
const lines = (path) => readFileSync(path, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean);
const say = (text) => process.stdout.write(`${text}\n`);
const MOST = 1500;
process.stdout.on('error', () => process.exit(0));

/** What a guest says who did not come for this subject. */
const ANYTHING = ['Do you come here often?', 'I work with computers.', 'What do you recommend here?', "It's quiet tonight.", 'I grew up by the sea.', 'What would you do?', "I'm not sure I understand.", 'That reminds me of my grandmother.', 'Really?', 'Ha, that is good.', 'Right.', 'And then?', "I don't know.", 'Is it always like this?'];
/** Three sorts of answers to a question that wants a story: a full one, a vague one, a short one. */
const STORIES = [
  'Last spring our order list was wrong every week. I asked the three people who used it, cut it from forty columns to nine, and in the end mistakes fell by half.',
  'I would say we always found a solution, because communication is really important to me and I am a team player.',
  'Not really.',
  'At my last job I promised a date I could not keep. I told the customer two weeks before, brought half of it on time, and they stayed.',
];

const clock = (t) => `${String(Math.floor(t / 60)).padStart(2)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function printer(names) {
  const name = (who) => (names[who] ?? who).toUpperCase();
  return (event) => {
    const { kind, who, text, at, seconds } = event;
    if (kind === 'line' && who === VISITOR) say(`${clock(at)}      YOU: ${text}   {${event.act}${event.key ? ` ${event.key.slice(4)}` : ''}${event.also ? ` + ${event.also.map((key) => key.slice(4)).join(' + ')}` : ''}${event.on ? ` on ${event.on}` : ''}${event.asksOn ? `, asks on: ${event.asksOn}${event.about ? ` about ${event.about}` : ''}` : ''}${event.links ? ', ties on' : ''}${event.unheard ? ', nobody heard it' : ''}${event.pushed ? ', pushes' : ''}${event.private ? ', private' : ''}}`);
    else if (kind === 'line' || kind === 'reaction') say(`${clock(at)} ${event.gap < 0 ? '/' : ' '} ${name(who)}: ${text}${flag('why') ? `   [${event.why ?? 'reacts'}${event.point ? ` ${event.point}` : ''}]` : ''}`);
    else if (kind === 'nod') say(`            ${names[who]}, over it: ${text}`);
    else if (kind === 'laugh') say(`            (${who.map((one) => names[one]).join(' and ')} ${who.length > 1 ? 'laugh' : 'laughs'})`);
    else if (kind === 'lapse') say(`            (${seconds.toFixed(1)} s, ${event.why})`);
    else if (kind === 'silence') say(`            (you say nothing for ${seconds} s)`);
    else if (kind === 'deed') say(`            (you: ${event.what})`);
    else if (kind === 'sign') say(`            <${event.sign === 'machine' ? 'asks whether they are real' : `${event.sign}: a page would stop here`}>`);
    else if (kind === 'over') say(`            (over: ${event.why})`);
  };
}

const library = loadLibrary();
const room = roomOf(library, id);
const parts = partsIn(varied(room, list('vary')));
const chosen = option('part') ? [Number(option('part')) - 1] : parts.map((_, i) => i);
const card = Object.fromEntries((option('card') ?? '').split(';').map((one) => one.split('=')).filter(([, value]) => value).map(([key, value]) => [key.trim(), value.trim()]));

/** One play: `turn(talk, waiting)` gives the visitor's next remark, `'-'` to let the others go on, or null when they have nothing more. */
async function play(seed, { turn, show = () => {}, known }) {
  let before;
  const all = [];
  for (const part of chosen) {
    if (parts[part].cut && before) show({ kind: 'cut', ...parts[part].cut });
    const opening = castRoom(room, library, { seed: `${seed}/${part}`, part, vary: list('vary'), notes: list('notes'), card, known, before });
    let talk = open(opening);
    const go = (input) => { const result = step(talk, input); talk = result.talk; for (const event of result.events) show(event, talk); all.push(...result.events); return result.events; };
    for (let i = 0; i < MOST && !talk.over; i++) {
      const said = await turn(talk, waitsFor(talk));
      if (said === null) return { talk, events: all };
      if (said?.does) go({ kind: 'do', what: said.does });
      else if (said && said !== '-') {
        const scene = sceneOf(talk);
        scene.ear.learn();
        const { move, sign } = readByRules(said, scene);
        if (sign) show({ kind: 'sign', sign });
        go({ kind: 'say', move });
      } else if (go({ kind: 'next' }).some(({ kind }) => kind === 'wait')) go({ kind: 'waited' });
    }
    before = talk;
    if (!goesOn(talk.over)) break;
  }
  return { talk: before, events: all };
}

const names = Object.fromEntries(chosen.flatMap((part) => castRoom(room, library, { seed: 'names', part, vary: list('vary') }).lives.map((life) => [life.id, life.name])));
const print = printer(names);
const show = (event) => (event.kind === 'cut' ? say(`\n   --- ${event.text} ---\n`) : print(event));

/** Sits down after a while, answers when asked, and otherwise says something every third line or so. */
function guest(seed) {
  const draw = luck(`guest ${seed}`);
  const used = new Set();
  let i = 0;
  let since = 0;
  return (talk, waiting) => {
    i += 1;
    if (talk.you.left !== null) return '-';
    if (talk.you.at !== 'in') return talk.turn > 5 ? { does: 'sits-down' } : '-';
    if (option('leaves') && talk.clock - talk.began > Number(option('leaves'))) return { does: 'leaves' };
    since += 1;
    if (!waiting && !(since > 3 && draw('speaks', i) < 0.4)) return '-';
    if (waiting && draw('stays silent', i) < 0.08) return '-';
    since = 0;
    const scene = sceneOf(talk);
    if (scene.last?.listensFor) return pick(draw('story', i), STORIES);
    const foreseen = scene.heard.filter((entry) => entry.web === scene.current && entry.act !== 'close' && !used.has(entry.key) && (!entry.reason || scene.asked || inPairs(talk)));
    if (!foreseen.length || draw('something else', i) < 0.25) return pick(draw('what else', i), ANYTHING);
    const entry = pick(draw('which', i), foreseen);
    used.add(entry.key);
    return pick(draw('how', i), entry.like);
  };
}

async function readEvenings(seeds, visitor) {
  const known = new Set();
  for (const seed of seeds) {
    say(`\n=== ${id}, evening ${seed} ===`);
    const { talk, events } = await play(seed, { turn: visitor(seed), show, known: flag('known') ? new Set(known) : undefined });
    for (const event of events) if (event.text && event.who !== VISITOR) known.add(event.text);
    if (flag('thoughts')) for (const one of talk.thoughts) say(`   ${JSON.stringify(one)}`);
  }
}

/** Every remark by itself, after four, twelve and twenty-four steps of three evenings, or one, three and six steps after a certain line. */
async function tryEach(remarks) {
  const line = option('after');
  for (const remark of remarks) {
    say(`\n"${remark}"`);
    for (const [k, after] of (line ? [1, 3, 6] : [4, 12, 24]).entries()) {
      let i = 0;
      let done = 0;
      const heard = [];
      await play(`try ${option('seed') ?? ''}${k}`, {
        known: undefined,
        turn: (talk) => {
          if (!line || talk.said[line] !== undefined) i += 1;
          if (talk.you.at !== 'in' && (line ? talk.turn > 4 : i === after - 1)) return { does: 'sits-down' };
          if (i === after || (i > after && !done && !talk.over)) { done = i; heard.push({ before: talk.recent.at(-1) }); return remark; }
          return done && i > done + 2 ? null : '-';
        },
        show: (event) => { if (done && (event.kind === 'line' || event.kind === 'reaction' || event.kind === 'over')) heard.push(event); },
      });
      const [first, mine, ...answers] = heard;
      if (!mine) { if (line) say(`  (${line} was not said on this evening)`); continue; }
      say(`  after "${first.before ?? ''}"\n     read as ${mine.act}${mine.key ? ` = ${mine.key.slice(4)}` : ''}${mine.on ? ` on ${mine.on}` : ''}${mine.asksOn ? `, asks on: ${mine.asksOn}${mine.about ? ` about ${mine.about}` : ''}` : mine.key ? '' : ', nothing foreseen'}`);
      for (const event of answers) say(`     ${event.kind === 'over' ? `(over: ${event.why})` : `${(names[event.who] ?? 'you').toUpperCase()}: ${event.text}`}`);
    }
  }
}

const mean = (all) => all.reduce((a, b) => a + b, 0) / (all.length || 1);
const spread = (all) => Math.sqrt(mean(all.map((x) => (x - mean(all)) ** 2)));
/** Real tables of four: spread 9 points, about 35 of 100 turns go back to the one before last, 7 of 100 seconds overlap (docs/research/20_deep_simulation/groups.md). */
async function measure(count) {
  const found = { minutes: [], shares: [], pingPong: [], words: [], overlap: [], pauses: [] };
  for (let i = 0; i < count; i++) {
    const { events } = await play(`measure ${i}`, { turn: flag('visitor') ? guest(`measure ${i}`) : () => '-' });
    const turns = events.filter(({ kind }) => kind === 'line' || kind === 'reaction');
    const end = turns.at(-1).at + turns.at(-1).seconds;
    const spoke = Object.keys(names).map((who) => turns.filter((turn) => turn.who === who).reduce((sum, { seconds }) => sum + seconds, 0));
    const who = turns.map((turn) => turn.who);
    found.minutes.push(end / 60);
    found.shares.push(...spoke.map((one) => (100 * one) / spoke.reduce((a, b) => a + b, 0)));
    found.pingPong.push((100 * who.slice(2).filter((one, k) => one === who[k]).length) / Math.max(1, who.length - 2));
    found.words.push(...turns.filter((turn) => turn.who !== VISITOR).map(({ words }) => words));
    found.overlap.push((100 * events.reduce((sum, event) => sum + (event.kind === 'nod' ? event.seconds : event.gap < 0 ? Math.min(-event.gap, event.seconds) : 0), 0)) / end);
    found.pauses.push(events.filter(({ kind }) => kind === 'lapse').length / (end / 60));
  }
  const { minutes, words } = found;
  say(`${count} evenings: ${mean(minutes).toFixed(1)} minutes (${Math.min(...minutes).toFixed(1)} to ${Math.max(...minutes).toFixed(1)}), words a line ${mean(words).toFixed(1)}, longest ${Math.max(...words)}`);
  say(`share of the talk spreads by ${spread(found.shares).toFixed(1)} points, ping-pong ${mean(found.pingPong).toFixed(0)} of 100 turns, overlap ${mean(found.overlap).toFixed(1)} of 100 seconds, ${mean(found.pauses).toFixed(1)} pauses a minute`);
}

if (option('measure')) await measure(Number(option('measure')));
else if (option('alone')) await readEvenings(list('alone'), () => () => '-');
else if (option('guest')) await readEvenings(list('guest'), guest);
else if (option('try')) await tryEach(lines(option('try')));
else {
  const typed = option('say') ? lines(option('say'))[Symbol.iterator]() : createInterface({ input: process.stdin })[Symbol.asyncIterator]();
  let quiet = 0;
  await play(option('seed') ?? '1', {
    show,
    turn: async (talk, waiting) => {
      if (talk.you.left !== null) return '-';
      if (talk.you.at !== 'in') return talk.turn > 4 ? { does: 'sits-down' } : '-';
      if (!waiting && quiet++ < 3) return '-';
      quiet = 0;
      const { value, done } = await typed.next();
      const does = value?.trim().match(/^\(([\w-]+)\)$/)?.[1];
      return done ? null : DEEDS.includes(does) ? { does } : value.trim() || '-';
    },
  });
}
