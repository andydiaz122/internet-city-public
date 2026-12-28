// Where the key of the vault lies: usually in a file of its own, apart from the vault. Whoever starts the city with "--key system" has it in
// the key store of the system instead. Then it stands in no file and in no backup in the clear, and a stolen disk does not give it away. It
// does not help against another program of the same user: every store hands it to that one just as it does to us.
// Only the way over macOS has been tried, and that with a pretend program in the place of "security". The ways for Linux (secret-tool,
// part of libsecret) and Windows (DPAPI) are written after their documentation and have never run.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { CityError } from '../lookups.mjs';
import { readText, write } from './disk.mjs';

const SERVICE = 'Internet City Vault', PATIENCE = 12_000; // ms. A store that is shut asks its owner first, and then the city is started again
const sorry = (message) => new CityError(422, 'vault_key', message);
const SHUT = 'The key store of your system did not answer. If it is locked, unlock it and start the city again. Nothing has been changed.';
/** Keys as one word, because a store takes one line. */
const join = (keys) => keys.map((key) => key.toString('hex')).join('-');
const split = (text) => { const words = text.trim().split(/[\s-]+/); return words.every((word) => /^[0-9a-f]+$/.test(word)) ? words.map((word) => Buffer.from(word, 'hex')) : [Buffer.alloc(0)]; };

/** Runs a program. What is secret goes in through its input: what stands behind its name can be read by every program on this computer. */
function run([program, ...words], input = '', patience = PATIENCE) {
  return new Promise((ok, fail) => {
    const child = spawn(program, words, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, timeout: patience });
    let said = '', moaned = false; // what it says about its troubles may hold what it was asked, so nobody repeats it
    child.stdout.setEncoding('utf8').on('data', (text) => { said += text; });
    child.stderr.on('data', () => { moaned = true; });
    child.on('error', () => fail(sorry(`Your system has no program "${path.basename(program)}", so its key store cannot be used. Start the city without "--key system".`)));
    child.on('close', (code) => ok({ code, said, moaned }));
    child.stdin.on('error', () => {}).end(input);
  });
}

/** One file for each vault. */
export function fileKeys(folder) {
  const where = (id) => path.join(folder, `${id}.key`);
  return {
    name: 'file', where,
    async read(id) { const text = await readText(where(id)); return text === null ? null : split(text); },
    async write(id, keys) { await fs.mkdir(folder, { recursive: true, mode: 0o700 }); await write(where(id), `${keys.map((key) => key.toString('hex')).join('\n')}\n`); },
    remove: (id) => fs.rm(where(id), { force: true }),
  };
}

/** For each system: how to ask for a key, put it away and take it out. `none`: the answer that means "there is no such key". */
const STORES = {
  darwin: (program = '/usr/bin/security') => ({
    where: () => 'the keychain of this Mac, under "Internet City Vault"', none: ({ code }) => code === 44,
    read: (id) => run([program, 'find-generic-password', '-a', id, '-s', SERVICE, '-w']),
    write: (id, word) => run([program, '-i'], `add-generic-password -U -a "${id}" -s "${SERVICE}" -w "${word}"\n`),
    remove: (id) => run([program, 'delete-generic-password', '-a', id, '-s', SERVICE]),
  }),
  linux: (program = 'secret-tool') => ({
    where: () => 'the key store of your desktop, under "Internet City Vault"', none: ({ code, said, moaned }) => code === 1 && !said && !moaned,
    read: (id) => run([program, 'lookup', 'service', 'internet-city', 'vault', id]),
    write: (id, word) => run([program, 'store', `--label=${SERVICE}`, 'service', 'internet-city', 'vault', id], word),
    remove: (id) => run([program, 'clear', 'service', 'internet-city', 'vault', id]),
  }),
  /** Windows closes the key for this user, but keeps nothing itself: the closed key stands in a file. */
  win32(program = 'powershell.exe', folder) {
    const file = (id) => path.join(folder, `${id}.dpapi`);
    const turn = (way, from, to) => `Add-Type -AssemblyName System.Security; $all = [Console]::In.ReadToEnd().Trim(); $bytes = ${from}; ${to}([Security.Cryptography.ProtectedData]::${way}($bytes, $null, 'CurrentUser'))`;
    const ask = (words, input) => run([program, '-NoProfile', '-NonInteractive', '-Command', words], input);
    return {
      where: file, none: ({ missing }) => missing,
      async read(id) { const shut = await readText(file(id)); return shut === null ? { missing: true } : ask(turn('Unprotect', '[Convert]::FromBase64String($all)', '[Text.Encoding]::UTF8.GetString'), shut); },
      async write(id, word) { const answer = await ask(turn('Protect', '[Text.Encoding]::UTF8.GetBytes($all)', '[Convert]::ToBase64String'), word); if (answer.code === 0) { await fs.mkdir(folder, { recursive: true, mode: 0o700 }); await write(file(id), answer.said.trim()); } return answer; },
      remove: (id) => fs.rm(file(id), { force: true }),
    };
  },
};

/** The key store of the system. @param {{platform?:string, program?:string, folder?:string}} o  program: tests put a pretend one here */
export function systemKeys({ platform = process.platform, program, folder } = {}) {
  if (!Object.hasOwn(STORES, platform)) throw sorry(`The city knows no key store on this system (${platform}). Start it without "--key system".`);
  const store = STORES[platform](program, folder);
  async function read(id) {
    const answer = await store.read(id);
    if (store.none(answer)) return null;
    if (answer.code !== 0) throw sorry(SHUT);
    return split(answer.said);
  }
  return {
    name: 'system', where: store.where, read,
    /** Written is only what can be read again: not every store says so when it has refused. */
    async write(id, keys) {
      await store.write(id, join(keys));
      const back = await read(id);
      if (!back || join(back) !== join(keys)) throw sorry('The key store of your system did not take the key of your vault. Nothing has been changed.');
    },
    async remove(id) { await store.remove(id); },
  };
}
