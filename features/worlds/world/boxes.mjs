// The mailbox of a world: a folder for each box, a file for each envelope, and its name is its number. Nothing about who brought it is
// written down, and nobody here can open one.
import fs from 'node:fs/promises';
import path from 'node:path';
import { LIMITS, isBox } from '../protocol.js';

const DAY = 86_400_000, PORTION = 1_000_000; // bytes in one answer
/** What a file takes on the disk, however short it is. */
const heavy = (size) => Math.max(size, 4096);
const no = (why) => Object.assign(new Error(why), { why });

/** @param {{folder:string, now?:()=>number, room?:number, most?:number, days?:number}} o  now: ms since 1970; room: bytes of all boxes together; most: envelopes in one box */
export async function createBoxes({ folder, now = Date.now, room = 2_000_000_000, most = LIMITS.box, days = LIMITS.days }) {
  const boxes = new Map(); // name -> { letters: [{ number, size, at }], last, turn, busy, listeners }
  let weight = 0;
  await fs.mkdir(folder, { recursive: true });
  for (const name of (await fs.readdir(folder)).filter(isBox)) {
    const box = boxOf(name);
    for (const file of await fs.readdir(path.join(folder, name))) {
      const number = Number(file.match(/^(\d{1,15})\.envelope$/)?.[1]), at = path.join(folder, name, file);
      if (!number) { await fs.rm(at, { force: true }); continue; } // half an envelope: the world ended while it was being written
      const { size, mtimeMs } = await fs.stat(at);
      box.letters.push({ number, size, at: mtimeMs });
      weight += heavy(size);
    }
    box.letters.sort((a, b) => a.number - b.number);
    box.last = box.letters.at(-1)?.number ?? 0;
  }

  function boxOf(name) {
    if (!boxes.has(name)) boxes.set(name, { letters: [], last: 0, turn: Promise.resolve(), busy: 0, listeners: new Set() });
    return boxes.get(name);
  }
  const fileOf = (name, number) => path.join(folder, name, `${number}.envelope`);
  /** One thing after the other in each box. */
  function inTurn(name, work) {
    const box = boxOf(name), job = box.turn.then(() => work(box));
    box.busy += 1;
    box.turn = job.catch(() => {}).then(() => { box.busy -= 1; });
    return job;
  }
  /** A box in which nothing lies and to which nobody listens is no box. Otherwise anybody could fill this map with names. */
  function forget(name) { const box = boxes.get(name); if (box && !box.letters.length && !box.listeners.size && !box.busy) { boxes.delete(name); return true; } return false; }
  async function drop(name, box, letters) {
    for (const { number, size } of letters) { await fs.rm(fileOf(name, number), { force: true }); weight -= heavy(size); }
    box.letters = box.letters.filter((letter) => !letters.includes(letter));
  }

  const post = (name, bytes) => inTurn(name, async (box) => {
    if (weight + heavy(bytes.length) > room) throw no('room');
    // A box that was empty for a while goes on above its old numbers: a reader remembers the last one it has seen.
    const number = Math.max(box.last + 1, box.letters.length ? 0 : Math.floor(now() / 1000)), file = fileOf(name, number);
    await fs.mkdir(path.join(folder, name), { recursive: true });
    await fs.writeFile(`${file}.new`, bytes);
    await fs.rename(`${file}.new`, file);
    box.last = number;
    box.letters.push({ number, size: bytes.length, at: now() });
    weight += heavy(bytes.length);
    await drop(name, box, box.letters.slice(0, -most));
    for (const fn of box.listeners) fn({ number, bytes });
    return number;
  });

  /** The envelopes after that number, oldest first, and whether there are more than fit into one answer. */
  const read = (name, after = 0) => (boxes.has(name) ? inTurn(name, async (box) => {
    const list = [];
    let size = 0;
    for (const letter of box.letters.filter(({ number, at }) => number > after && now() - at < days * DAY)) {
      if (list.length && size + letter.size > PORTION) return { letters: list, more: true };
      list.push({ number: letter.number, bytes: (await fs.readFile(fileOf(name, letter.number))).toString('base64') });
      size += letter.size;
    }
    return { letters: list, more: false };
  }) : Promise.resolve({ letters: [], more: false }));

  /** @returns what stops it */
  function follow(name, fn) {
    const { listeners } = boxOf(name);
    listeners.add(fn);
    return () => { listeners.delete(fn); forget(name); };
  }

  async function tidy() {
    for (const [name, box] of boxes) {
      await inTurn(name, async () => drop(name, box, box.letters.filter(({ at }) => now() - at >= days * DAY)));
      await box.turn;
      if (forget(name)) await fs.rmdir(path.join(folder, name)).catch(() => {}); // only when it is empty
    }
  }
  await tidy();
  const timer = setInterval(() => tidy().catch((error) => console.error(`the mailbox could not be tidied: ${error.message}`)), DAY / 24);
  timer.unref?.();
  /** The number of the newest envelope in that box, 0 when there has never been one. */
  const last = (name) => boxes.get(name)?.last ?? 0;
  return { post, read, follow, last, tidy, get weight() { return weight; }, get size() { return boxes.size; }, async close() { clearInterval(timer); await Promise.all([...boxes.values()].map((box) => box.turn)); } };
}
