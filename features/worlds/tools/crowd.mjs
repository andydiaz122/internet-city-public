// Made-up visitors for a world: to measure it, or to have somebody there while one tries the city.
//   node features/worlds/tools/crowd.mjs                          opens worlds of its own with 40, 200 and 600 people and prints the table of README.md
//   node features/worlds/tools/crowd.mjs --stay 6 --address 127.0.0.1:8790     six invented people walk about there until Ctrl+C
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { CHOICES } from '../../../src/people/outfit.js';
import { hello, knock } from '../city/greet.mjs';
import { pack } from '../packets.js';
import { createPeople } from '../people.js';
import { fromWorld, placeOf, readWorldAddress } from '../protocol.js';

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), now = () => performance.now();
const NAMES = ['Ada', 'Bo', 'Cem', 'Dara', 'Emil', 'Fay', 'Gus', 'Hana', 'Ivo', 'June', 'Kit', 'Lou'], LINES = ['Counts paving stones', 'Knows every bench', 'Looks for the shortest way', 'Draws maps of places that are not there', '', 'Walks backwards on Sundays'];
const SAYINGS = ['I am made up. Somebody started a program.', 'I walk in circles for a living.', 'Is this the way to the square?', 'Say something, I cannot hear it anyway.'];
const pick = (list, i) => list[i % list.length];
const lookOf = (i) => ({ body: i % 2 ? 'b' : 'a', skin: pick(CHOICES.skin, i * 5 + 2), hair: pick(CHOICES.hair, i * 2 + 1).id, hairColour: pick(CHOICES.hairColour, i), topStyle: pick(CHOICES.topStyle, i).id, top: pick(CHOICES.top, i * 3 + 1), bottomStyle: pick(CHOICES.bottomStyle, i).id, bottom: pick(CHOICES.bottom, i), shoes: pick(CHOICES.shoes, i) });

/** Somebody who does not exist and goes round a circle on the square. */
export async function invent(address, i, { listen = null, speed = 1.35, radius = 6 + (i % 5) * 2.1, talks = false } = {}) {
  let kept = null;
  const me = createIdentity({ one: () => kept, put: ({ value }) => { kept = value; return true; } }).at(placeOf(address));
  const line = await knock(address, { policy: null, patience: 20_000 }), welcome = await hello(line, { how: 'walk', me, card: { name: `Invented ${pick(NAMES, i)}`, look: lookOf(i), line: pick(LINES, i) } });
  const turn = (i % 2 ? 1 : -1) * (speed / radius), phase = i * 2.4;
  /** Where they are at a time, and how they stand there. */
  const at = (t) => { const a = phase + (t / 1000) * turn; return { x: Math.cos(a) * radius, z: Math.sin(a) * radius + 1, heading: Math.atan2(-Math.sin(a) * turn, Math.cos(a) * turn), speed }; };
  const walking = setInterval(() => { const t = now(); line.ws.send(Buffer.from(pack([{ seat: welcome.seat, ...at(t) }], { tick: t }))); }, 100);
  const chatting = talks ? setInterval(() => line.ws.send(JSON.stringify({ type: 'say', text: pick(SAYINGS, Math.floor(now() / 7000) + i) })), 21_000 + i * 1700) : null;
  listen?.tell(welcome);
  line.take((data, binary) => { if (!listen) return; if (binary) listen.hear(new Uint8Array(data)); else { const message = fromWorld(data); if (message) listen.tell(message); } });
  return { i, seat: welcome.seat, id: me.id, at, ws: line.ws, stop() { clearInterval(walking); clearInterval(chatting); line.close(); } };
}

const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? NaN, high = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length * 0.95)] ?? NaN;
/** Seconds of processor time a program has used so far. */
function used(pid) { const [, days = 0, hours = 0, minutes, seconds] = execFileSync('ps', ['-o', 'cputime=', '-p', String(pid)], { encoding: 'utf8' }).trim().match(/^(?:(\d+)-)?(?:(\d+):)?(\d+):([\d.]+)$/); return Number(days) * 86_400 + Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds); }

/** One world in a process of its own, `count` people in it. */
async function measure(count, seconds) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'crowd-')), file = fileURLToPath(new URL('../world.mjs', import.meta.url));
  const world = spawn(process.execPath, [file, '--port', '0', '--folder', folder, '--per-address', '1000'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const url = await new Promise((ok, fail) => { world.stdout.on('data', (text) => { const got = String(text).match(/http:\S+/); if (got) ok(got[0]); }); world.once('exit', () => fail(new Error('the world did not open'))); });
  const { address } = readWorldAddress(url), people = [], eyes = [];
  try {
    for (let i = 0; i < count; i++) { const listen = i < 5 ? createPeople() : null; people.push(await invent(address, i, { listen })); if (listen) eyes.push({ listen, me: people.at(-1) }); }
    await sleep(3000);
    const before = people.map((p) => p.ws.received), cpu = used(world.pid), began = now(), late = [];
    while (now() - began < seconds * 1000) {
      await sleep(50);
      const t = now();
      // Everybody walks at a constant speed, so how far somebody is behind their true place says how late they are seen.
      for (const { listen } of eyes) for (const seen of listen.people.values()) { const other = people.find((p) => p.id === seen.key); if (!other) continue; let best = 0, least = Infinity; for (let d = 0; d <= 600; d += 5) { const place = other.at(t - d), far = Math.hypot(place.x - seen.x, place.z - seen.z); if (far < least) { least = far; best = d; } } late.push(best); }
    }
    const took = (now() - began) / 1000, bytes = people.map((p, i) => (p.ws.received - before[i]) / took);
    return { people: count, streets: Math.ceil(count / 32), bytes: Math.round(bytes.reduce((a, b) => a + b, 0) / count), core: ((used(world.pid) - cpu) / took) * 100, late: middle(late), latest: high(late), broken: people.filter((p) => !p.ws.open).length, memory: Math.round(Number(execFileSync('ps', ['-o', 'rss=', '-p', String(world.pid)], { encoding: 'utf8' })) / 1024) };
  } finally {
    for (const p of people) p.stop();
    world.kill('SIGTERM');
    await new Promise((ok) => { world.once('exit', ok); });
    await fs.rm(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { people: { type: 'string', default: '40,200,600' }, seconds: { type: 'string', default: '15' }, stay: { type: 'string' }, address: { type: 'string', default: '127.0.0.1:8790' } } });
  if (values.stay) {
    const { address, here, sorry } = readWorldAddress(values.address);
    if (!here) { console.error(sorry || 'Made-up people belong in a world on this computer and nowhere else.'); process.exit(1); }
    const all = [];
    for (let i = 0; i < Number(values.stay); i++) all.push(await invent(address, i, { talks: true }));
    console.log(`${all.length} invented people walk about in ${values.address}. Ctrl+C sends them away.`);
    process.once('SIGINT', () => { for (const p of all) p.stop(); setTimeout(() => process.exit(0), 200); });
  } else {
    console.log('| people | bytes a second and visitor | processor of the server, % of one core | from step to picture, ms: half / 95 of 100 | memory, MB |\n|---:|---:|---:|---:|---:|');
    for (const count of values.people.split(',').map(Number)) { const r = await measure(count, Number(values.seconds)); console.log(`| ${r.people} | ${r.bytes} | ${r.core.toFixed(1)} | ${r.late} / ${r.latest} | ${r.memory} |${r.broken ? ` ${r.broken} lines broke` : ''}`); }
  }
}
