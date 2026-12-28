// Looks after the private Chromes from outside: which are running, and what they leave in the temp folder. Other people run
// this city on the same computer, so a Chrome is only ever looked for together with the number of the server it belongs to.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';

const NAME = 'internet-city-browser-';
export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** Names of the profile folders that belong to a server; without a number: to this very process. */
export const profiles = (pid = process.pid) => fs.readdirSync(os.tmpdir()).filter((name) => name.startsWith(`${NAME}${pid}-`));

/** Waits for something that has to happen. Long, for a computer that is busy with other things. */
export async function until(what, check, ms = 30_000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) { const got = await check(); if (got) return got; }
  throw new Error(`waited ${ms} ms for ${what}`);
}

const said = (command, args) => new Promise((ok) => {
  let all = '';
  const run = spawn(command, args, { stdio: ['ignore', 'pipe', 'ignore'] });
  run.stdout.on('data', (d) => { all += d; });
  run.on('error', () => ok(''));
  run.on('close', () => ok(all));
});

/** Every network socket of a process and all it has started, seen from outside: 'UDP *:5353', 'TCP 127.0.0.1:1->127.0.0.1:2'. */
export async function socketsOf(pid) {
  const pairs = (await said('ps', ['-Axo', 'pid=,ppid='])).trim().split('\n').map((line) => line.trim().split(/\s+/).map(Number));
  const family = [pid], sockets = [];
  for (const parent of family) family.push(...pairs.filter(([, of]) => of === parent).map(([child]) => child)); // it grows while we go through it
  let kind = '';
  for (const line of (await said('lsof', ['-nP', '-a', '-i', '-p', family.join(','), '-FPn'])).split('\n')) {
    if (line[0] === 'P') kind = line.slice(1);
    if (line[0] === 'n') sockets.push(`${kind} ${line.slice(1)}`);
  }
  return sockets;
}

/** The main process of the Chrome that belongs to one server, or null.
 *  @param {number} server  its process number  @param {(profile:string)=>boolean} fits  which one, if it has several */
export async function chromeOf(server, fits = () => true) {
  for (const line of (await said('ps', ['-Axo', 'pid=,ppid=,command='])).split('\n')) {
    const [, pid, command] = line.match(/^\s*(\d+)\s+\d+ (.*)$/) || [], [, profile, owner] = command?.match(/--user-data-dir=\S*?(internet-city-browser-(\d+)-[^/\s]+)/) || [];
    if (Number(owner) === server && !command.includes('--type=') && fits(profile)) return Number(pid);
  }
  return null;
}
