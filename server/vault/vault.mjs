// The vault: everything the city knows about one person, on that person's computer only, in closed boxes. One box holds what came
// from one source, kind by kind. So taking a source out means deleting its boxes, and nothing of it can be left behind in another.
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { KINDS, SOURCES, cleanEntry } from '../../src/app/me/kinds.js';
import { CityError } from '../lookups.mjs';
import { close as shut, closeWith, nameOf, newKey, open as unlock, openWith } from './box.mjs';
import { makeCode } from './code.mjs';
import { claim, readJson, readText, write } from './disk.mjs';
import { fileKeys } from './keys.mjs';
import { PAPER, fits, lockFor, seal, unseal } from './paper.mjs';

const VERSION = 1;
const SOON = 250; // ms: changes that come together are written together
const FILES = { most: 20, one: 12_000_000, all: 60_000_000 }; // bytes; pictures and the like
const ABOUT = 'about.json', LOCK = 'open.json', TAKEN = 'city-vault', BOX = /^[0-9a-f]{32}\.box$/;
const PASSWORD = 8; // letters at least, for the copy that leaves this computer
const STRANGE = 'A part of your vault could not be opened. It is left as it is.';
const sorry = (code, message, status = 422) => new CityError(status, code, message);
const refused = (code, message) => sorry(code, message, 400);

/**
 * @param {{folder?:string|null, keyFolder?:string, keys?:object, otherKeys?:object, work?:object, now?:()=>number, log?:(text:string)=>void}} o  folder null:
 *   nothing is ever written down. That is the usual thing for tests, tools and guests; only somebody who starts the city by hand opens a real
 *   vault. keys: where its key lies, see keys.mjs; otherKeys: where the key is fetched from, once, when it still lies there;
 *   work: see lockFor()
 */
export async function openVault({ folder = null, keyFolder = null, keys: store = keyFolder && fileKeys(keyFolder), otherKeys = null, work, now = Date.now, log = console.error } = {}) {
  let key = newKey(), id = '', timer = null, release = null, writing = Promise.resolve(), closed = false, trouble = '';
  let oldKeys = []; // the newest first: only while boxes are moving from them to `key`
  const boxes = new Map(); // label -> { label, source, kind, entries: Map, bytes?, type?, changed }
  const paused = new Set(), listeners = new Set(), strange = new Set(); // strange: names of boxes that no key opens
  let pausedChanged = false, paper = null, paperChanged = false; // paper: the lock of the code on paper, when there is one, and since when
  const onPaper = folder && path.join(folder, PAPER);

  /** Opens what lies there, or lays out an empty vault. */
  async function settle() {
    const about = await readJson(path.join(folder, ABOUT)), all = await fs.readdir(folder), names = all.filter((name) => BOX.test(name));
    if (!about && names.length) throw sorry('vault', `The file ${ABOUT} is missing from your vault, ${folder}. It says which key belongs to it. Put it back, or move the folder away to start a new one.`);
    if (about && !(about.version <= VERSION && /^[0-9a-f]{16}$/.test(about.id))) throw sorry('vault', `Your vault, ${folder}, was made by a later city or by something else, so it is left alone.`);
    if (about?.key === 'system' && store.name === 'file' && !otherKeys) throw sorry('vault_key', 'The key of your vault lies in the key store of your system. Start the city with "--key system". To take the key back into a file, start it once with "--key file".');
    id = about?.id ?? randomBytes(8).toString('hex');
    const moving = otherKeys && (about?.key ?? 'file') !== store.name, known = await store.read(id) ?? (moving ? await otherKeys.read(id) : null);
    // Without its key a vault cannot be opened, not even by us. Writing into it with a new key would bury what is there.
    const damaged = Boolean(known?.some((k) => k.length !== 32));
    if (damaged || (!known && (names.length || all.includes(PAPER)))) throw shutOut(damaged, all.includes(PAPER));
    if (known) [key, ...oldKeys] = known;
    const keys = [key, ...oldKeys], from = new Map(); // label -> which key it was closed with; of two boxes with one label the newer key's counts
    for (const name of all.filter((name) => name.endsWith('.new'))) await fs.rm(path.join(folder, name), { force: true }).catch(() => {}); // begun by a city that ended in the middle
    for (const name of names) await take(name, keys, from);
    if (!known || moving) await store.write(id, keys);
    if (moving) await otherKeys.remove(id);
    if (!about || (about.key ?? 'file') !== store.name) await write(path.join(folder, ABOUT), `${JSON.stringify({ what: 'The vault of an internet city. Its boxes can be opened only with the key that belongs to it.', version: VERSION, id, ...(store.name !== 'file' && { key: store.name }) }, null, 1)}\n`);
    if (oldKeys.length) { moveAll(); await flush().catch(() => {}); } // the last change of keys was interrupted; flush says itself what is wrong
    if (!strange.size && (paper ? !fits(await readText(onPaper), paper, [key, ...oldKeys]) : all.includes(PAPER))) await keepPaper().catch((error) => { log(`vault: ${error.message}`); trouble = 'The city could not write the file that belongs to your code on paper. Until it can, that code may not open a new copy of your vault.'; });
  }
  /** The key is not where it should be, or not what it should be. Whoever has a code on paper gets it back with that: the error itself knows the way. */
  function shutOut(damaged, hasPaper) {
    if (!hasPaper) return sorry('vault_key', `The key of your vault is ${damaged ? 'damaged' : 'missing'}: ${store.where(id)}. Without it nobody can open the vault. Put the key back, or move the folder ${folder} away to start a new one.`);
    return Object.assign(sorry('vault_key', `Your vault is shut: its key is ${damaged ? 'damaged' : 'not on this computer'}. The code you have on paper opens it, at internet://home/vault.`), {
      /** @param {string} code as makeCode() writes it. Afterwards the vault can be opened as usual */
      paper: async (code) => store.write(id, await unseal(await readText(onPaper), code)),
    });
  }
  async function take(name, keys, from) {
    try {
      const { label, rank, ...box } = await openWithAny(name, keys);
      if (from.get(label) <= rank) return;
      from.set(label, rank);
      if (label === 'paused') { paused.clear(); for (const source of box.sources) paused.add(source); return; }
      if (label === 'paper') { paper = box.paper; return; }
      boxes.set(label, { label, ...box, entries: new Map((box.entries || []).map((e) => [e.id, e])), bytes: box.bytes && Buffer.from(box.bytes, 'base64'), changed: false });
    } catch (error) {
      // It stays where it is: a later version, or a copy of the key, may still open it.
      strange.add(name);
      trouble = STRANGE;
      log(`vault: ${name} stays shut: ${error.message}`);
    }
  }
  async function openWithAny(name, keys) {
    const bytes = await fs.readFile(path.join(folder, name));
    let reason;
    for (const [rank, one] of keys.entries()) {
      try { return { ...JSON.parse(unlock(one, name, bytes).toString('utf8')), rank }; } catch (error) { reason = error; }
    }
    throw reason;
  }
  /** The file for the code on paper always holds the keys of this moment. It goes when there is no such code any more. */
  const keepPaper = () => (paper ? write(onPaper, seal(paper, [key, ...oldKeys])) : fs.rm(onPaper, { force: true }));
  const keepKeys = async () => { await keepPaper(); await store.write(id, [key, ...oldKeys]); };

  // ---- writing ----
  const packed = ({ label, source, kind, entries, bytes, type }) => Buffer.from(JSON.stringify({ label, source, kind, ...(bytes ? { bytes: bytes.toString('base64'), type } : { entries: [...entries.values()] }) }));
  function changed(box) {
    box.changed = true;
    if (folder && !closed) timer ??= setTimeout(() => { flush().catch(() => {}); }, SOON);
  }
  async function keepBox(label, bytes) { const name = nameOf(key, label); await write(path.join(folder, name), shut(key, name, bytes)); }
  function worry(words) { if (words === trouble) return; trouble = words; tell({ trouble }); }
  /** keepBox, and when that fails the visitor gets to know it. */
  async function record(label, bytes) {
    try { await keepBox(label, bytes); worry(strange.size ? STRANGE : ''); } catch (error) {
      log(`vault: could not write: ${error.message}`);
      worry('The city could not write into your vault. What is new is remembered only until you close the city.');
      throw error;
    }
  }
  /** Writes down what is new. @returns {Promise<void>} rejects when that failed; the next change tries again */
  function flush() {
    clearTimeout(timer);
    timer = null;
    writing = writing.catch(() => {}).then(async () => {
      if (!folder) return;
      for (const box of [...boxes.values()].filter((b) => b.changed)) {
        if (boxes.get(box.label) !== box) continue; // taken out while others were being written
        box.changed = false;
        try { await record(box.label, packed(box)); } catch (error) { box.changed = true; throw error; }
        if (!boxes.has(box.label)) await fs.rm(path.join(folder, nameOf(key, box.label)), { force: true }); // taken out in this very moment
      }
      if (paperChanged) { if (paper) await record('paper', Buffer.from(JSON.stringify({ label: 'paper', paper }))); paperChanged = false; }
      if (pausedChanged) { await record('paused', Buffer.from(JSON.stringify({ label: 'paused', sources: [...paused] }))); pausedChanged = false; }
      if (oldKeys.length) await leaveOldKeys();
    });
    return writing;
  }
  const drop = async (box) => { boxes.delete(box.label); if (folder) for (const k of [key, ...oldKeys]) await fs.rm(path.join(folder, nameOf(k, box.label)), { force: true }); };

  // ---- a new key ----
  const moveAll = () => { for (const box of boxes.values()) box.changed = true; pausedChanged = paused.size > 0; paperChanged = Boolean(paper); };
  /** Everything that stays gets a new key. From then on no copy of the old boxes, wherever it lies, opens with what is left here.
   *  Until every box has moved both keys are written down, so a computer that stops in the middle loses nothing: flush() goes on with it. */
  async function changeKey() {
    if (!folder) return;
    writing = writing.catch(() => {}).then(async () => {
      [key, oldKeys] = [newKey(), [key, ...oldKeys]];
      try { await keepKeys(); } catch (error) { [key, ...oldKeys] = oldKeys; throw error; }
      moveAll();
    });
    await writing;
    await flush();
  }
  /** Every box has moved: the old ones go, and then their keys. */
  async function leaveOldKeys() {
    const mine = new Set(['paused', 'paper', ...boxes.keys()].map((label) => nameOf(key, label)));
    const left = (await fs.readdir(folder)).filter((name) => BOX.test(name) && !mine.has(name) && !strange.has(name));
    await Promise.all(left.map((name) => fs.rm(path.join(folder, name), { force: true })));
    const before = oldKeys;
    oldKeys = [];
    try { await keepKeys(); } catch (error) { oldKeys = before; throw error; }
  }
  function tell(news) { for (const fn of listeners) try { fn(news); } catch (error) { log(`vault: ${error.stack}`); } }

  // ---- entries ----
  const boxOf = (source, kind) => {
    const label = `${source}/${kind}`;
    if (!boxes.has(label)) boxes.set(label, { label, source, kind, entries: new Map(), changed: false });
    return boxes.get(label);
  };
  const of = (kind) => [...boxes.values()].filter((b) => b.kind === kind && !b.bytes);
  /** All entries of a kind, the newest first. */
  const all = (kind) => of(kind).flatMap((b) => [...b.entries.values()]).sort((a, b) => b.at - a.at);
  const lift = (box, entryId) => { const was = box.entries.delete(entryId); if (was) changed(box); return was; };

  /** All of them fit, or none is taken. @returns {Array<object|null>} as they are kept; null for one whose source is switched off */
  function putMany(given) {
    const clean = given.map((one) => cleanEntry(one, now()));
    if (clean.includes(null)) throw refused('entry', 'The vault does not take that.');
    // A pause is about what the city learns of its visitor. What it has sent about them stays on the list all the same, or something could leave unseen.
    const kept = clean.map((entry) => (paused.has(entry.source) && entry.kind !== 'sent' ? null : { ...entry, id: entry.id ?? randomUUID() })), fresh = kept.filter(Boolean), removed = [];
    for (const kind of new Set(fresh.map((e) => e.kind))) {
      const mine = fresh.filter((e) => e.kind === kind), { most = Infinity } = KINDS[kind];
      for (const box of of(kind)) for (const entry of mine) lift(box, entry.id); // there is one with an id, wherever it came from before
      for (const entry of mine) { const box = boxOf(entry.source, kind); box.entries.set(entry.id, entry); changed(box); }
      if (of(kind).reduce((sum, box) => sum + box.entries.size, 0) > most) for (const old of all(kind).slice(most)) { lift(boxOf(old.source, kind), old.id); removed.push({ kind, id: old.id }); }
    }
    if (fresh.length) tell({ put: fresh, ...(removed.length && { removed }) });
    return kept;
  }
  const put = (entry) => putMany([entry])[0];
  function remove(kind, entryId) {
    const was = of(kind).map((box) => lift(box, entryId)).includes(true);
    if (was) tell({ removed: [{ kind, id: entryId }] });
    return was;
  }

  // ---- files ----
  const files = () => [...boxes.values()].filter((b) => b.bytes);
  /** @returns {boolean} false when its source is switched off */
  function keepFile(name, bytes, type, source) {
    if (!/^[a-z][a-z0-9-]{0,40}$/.test(name) || !Object.hasOwn(SOURCES, source) || !/^[a-z]+\/[a-z0-9.+-]+$/.test(type)) throw refused('file', 'The vault does not take that.');
    const others = files().filter((b) => b.kind !== name);
    if (bytes.length > FILES.one || others.reduce((sum, b) => sum + b.bytes.length, bytes.length) > FILES.all) throw refused('file_size', 'That file is too large for the vault.');
    if (others.length >= FILES.most) throw refused('file_count', 'The vault holds no more files.');
    if (paused.has(source)) return false;
    for (const old of files().filter((b) => b.kind === name && b.source !== source)) drop(old).catch((error) => log(`vault: ${error.message}`));
    const box = { label: `${source}/file/${name}`, source, kind: name, entries: new Map(), bytes: Buffer.from(bytes), type, changed: false };
    boxes.set(box.label, box);
    changed(box);
    tell({ file: name });
    return true;
  }
  const file = (name) => { const box = files().find((b) => b.kind === name); return box ? { bytes: box.bytes, type: box.type, source: box.source } : null; };

  // ---- sources ----
  /** What came from where, counted. */
  function sources() {
    const list = new Map(Object.keys(SOURCES).map((source) => [source, { source, ...SOURCES[source], paused: paused.has(source), kinds: {}, files: [], since: null, until: null }]));
    for (const { source, kind, entries, bytes } of boxes.values()) {
      const one = list.get(source);
      if (!one) continue;
      if (bytes) one.files.push(kind); else if (entries.size) one.kinds[kind] = entries.size;
      for (const { at } of entries.values()) { one.since = Math.min(one.since ?? at, at); one.until = Math.max(one.until ?? at, at); }
    }
    return [...list.values()];
  }
  /** Everything that came from there goes, now and not later, and the key with which an older copy could still be read.
   *  @returns {Promise<number>} how many entries and files went */
  async function takeOut(source) {
    await writing.catch(() => {});
    const gone = [...boxes.values()].filter((b) => b.source === source);
    await Promise.all(gone.map(drop));
    try { if (gone.length) await changeKey(); } finally { tell({ takenOut: source }); }
    return gone.reduce((sum, b) => sum + (b.bytes ? 1 : b.entries.size), 0);
  }
  /** A source that is switched off stays, but nothing new comes in from it. */
  async function pause(source, on) {
    if (!Object.hasOwn(SOURCES, source)) throw refused('source', 'The vault does not know that source.');
    if (on) paused.add(source); else paused.delete(source);
    pausedChanged = true;
    await flush();
    tell({ paused: source, on });
  }

  // ---- the code on paper ----
  let papers = Promise.resolve(); // one after the other: each takes a second and a lot of memory
  const inTurn = (work) => { const mine = papers.then(work); papers = mine.catch(() => {}); return mine; };
  /** A new code that opens this vault from a copy of its folder. It is given out here, once, and kept nowhere. The one before it opens nothing
   *  that is written from now on. @returns {Promise<{code:string, at:number}>} */
  const putOnPaper = () => inTurn(async () => {
    if (!folder) throw refused('not_kept', 'This city keeps nothing, so there is nothing that a code on paper could open.');
    const code = makeCode(), lock = await lockFor(code, work), before = paper, was = key, at = now();
    paper = { ...lock, at };
    paperChanged = true;
    try { if (before) await changeKey(); else { await keepPaper(); await flush(); } } catch (error) {
      if (before && key !== was) return { code, at }; // the file for this code is written, and flush() goes on with the rest
      paper = before;
      await keepPaper().catch(() => {});
      throw error;
    } finally { tell({ paper: paper && { at: paper.at } }); }
    return { code, at };
  });
  /** The code opens nothing any more that is written from now on. */
  const withdrawPaper = () => inTurn(async () => {
    if (!paper) return;
    paper = null;
    for (const k of [key, ...oldKeys]) await fs.rm(path.join(folder, nameOf(k, 'paper')), { force: true });
    try { await changeKey(); } finally { tell({ paper: null }); }
  });
  /** Is this the code? Nothing is opened with it. */
  const tryPaper = (code) => inTurn(async () => {
    if (!paper) throw refused('paper', 'There is no code on paper for this vault.');
    return (await unseal(await readText(onPaper), code)).some((k) => k.equals(key));
  });

  // ---- everything ----
  /** One file with everything, closed with a password, to take along to another computer. What `stays` (see kinds.js) is not in it, and does not come in with one either. */
  async function takeAlong(password) {
    if (typeof password !== 'string' || [...password].length < PASSWORD) throw refused('password', `Choose a password of at least ${PASSWORD} letters. Whoever has it and the file can read everything.`);
    return closeWith(password, 'everything', Buffer.from(JSON.stringify({ version: VERSION, paused: [...paused], boxes: [...boxes.values()].filter((b) => !KINDS[b.kind]?.stays).map((b) => packed(b).toString('utf8')) })));
  }
  /** Takes the place of what is here, but only when all of it could be read. @returns {Promise<{left:number}>} how much no longer fits */
  async function bringIn(bytes, password) {
    let found;
    try { found = JSON.parse((await openWith(String(password), 'everything', bytes)).toString('utf8')); } catch { throw refused('password', 'That file does not open. Either the password is another one, or the file is damaged.'); }
    if (found.version > VERSION) throw refused('version', 'That file comes from a later city than this one.');
    const brought = found.boxes.map((text) => JSON.parse(text)), known = (box) => Object.hasOwn(SOURCES, box.source);
    const given = brought.filter((b) => !b.bytes && !KINDS[b.kind]?.stays).flatMap(({ source, kind, entries }) => entries.map((e) => cleanEntry({ ...e, source, kind }, now()))), pictures = brought.filter((b) => b.bytes);
    await erase({ keepKey: true });
    putMany(given.filter(Boolean));
    for (const { source, kind, bytes: held, type } of pictures.filter(known)) keepFile(kind, Buffer.from(held, 'base64'), type, source);
    for (const source of found.paused) if (known({ source })) await pause(source, true);
    await flush();
    tell({ everything: true });
    return { left: given.filter((e) => !e).length + pictures.filter((b) => !known(b)).length };
  }
  /** Forgets this person. The key goes first: from then on no copy of the boxes, wherever it lies, can be opened with what is left here. */
  async function erase({ keepKey = false } = {}) {
    clearTimeout(timer);
    timer = null;
    await writing.catch(() => {});
    boxes.clear();
    paused.clear();
    strange.clear();
    pausedChanged = false;
    if (!keepKey) paper = null;
    paperChanged = Boolean(paper);
    let failed = null;
    // In the same row as everything that writes: what somebody says while the folder is being emptied is written afterwards, and stays.
    if (folder) await (writing = writing.catch(() => {}).then(async () => {
      if (!keepKey) {
        const before = [key, oldKeys];
        [key, oldKeys] = [newKey(), []];
        await keepKeys().catch((error) => { failed = error; [key, oldKeys] = before; }); // the rest goes all the same, and what comes next has a key that is kept
      }
      const left = (await fs.readdir(folder)).filter((name) => (name.endsWith('.box') && !(keepKey && name === PAPER)) || name.endsWith('.new'));
      await Promise.all(left.map((name) => fs.rm(path.join(folder, name), { force: true })));
    }));
    trouble = '';
    tell({ everything: true });
    if (failed) throw failed;
  }
  async function close() {
    if (closed) return;
    await papers.catch(() => {});
    await flush().catch(() => {});
    closed = true;
    listeners.clear();
    await release?.();
  }

  if (folder) {
    await fs.mkdir(folder, { recursive: true, mode: 0o700 });
    release = await claim(path.join(folder, LOCK), TAKEN, (pid) => sorry('vault_taken', `Your vault is open already, in another city on this computer (program ${pid}). Close that one first.`));
    try { await settle(); } catch (error) { await release(); throw error; }
  }
  return {
    all, put, putMany, remove, file, keepFile, sources, takeOut, pause, takeAlong, bringIn, erase, flush, close, putOnPaper, withdrawPaper, tryPaper,
    one: (kind) => all(kind)[0]?.value,
    /** fn({put?, removed?, file?, takenOut?, paused?, everything?, trouble?, paper?}). Returns a function that stops it. */
    onNews(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get trouble() { return trouble; },
    /** Is anything written down at all? */
    get kept() { return Boolean(folder); },
    /** Where it lies and where its key lies, in words for the visitor; null when nothing is written down. */
    get place() { return folder ? { folder, keyAt: store.where(id), store: store.name } : null; },
    /** Since when there is a code on paper, or null. */
    get paper() { return paper && { at: paper.at }; },
  };
}
