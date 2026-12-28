// A world on a free port of this computer, and cities with nothing in them but a vault and a page made of paper: for the tests of this part.
import runner, { after } from 'node:test';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createIdentity } from '../../../server/vault/identity.mjs';
import { accept } from '../../../server/websocket.mjs';
import { create } from '../server.mjs';
import { VERSION, pack, unpack } from '../packets.js';
import { signed } from '../protocol.js';
import { startWorld } from '../world.mjs';

export const test = (name, work) => runner(name, { timeout: 15_000 }, work);
export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const until = async (is, what = is) => { for (let i = 0; i < 300; i++) { const got = await is(); if (got) return got; await sleep(10); } throw new Error(`never came true: ${what}`); };

const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'small-world-')), open = [];
let made = 0;
after(async () => { for (const one of open.reverse()) await one.close(); await fs.rm(folder, { recursive: true, force: true }); });

/** A folder with this name, the same one every time. */
export const room = (name) => path.join(folder, name);

export async function world(o = {}) {
  const at = await startWorld({ port: 0, name: 'The Corner', folder: path.join(folder, `world-${made += 1}`), log: (text) => { throw new Error(text); }, ...o });
  let closing = null;
  const { close } = at;
  Object.assign(at, { address: `ws://127.0.0.1:${at.port}`, close: () => closing ??= close() });
  open.push(at);
  return at;
}

/** A world whose keeper has changed the program: it greets like a real one, and whatever it says afterwards is up to the test. */
export async function crooked(answer, { poses = null } = {}) { // poses: as the world with this key, which it does not have
  const who = createIdentity(vault()).at('world'), nonce = 'n'.repeat(43), server = http.createServer(), lines = new Set();
  server.on('upgrade', (request, socket, head) => {
    const ws = accept(request, socket, head), say = (message) => ws.send(typeof message === 'string' || message instanceof Uint8Array ? message : JSON.stringify(message));
    lines.add(socket);
    say({ type: 'world', version: VERSION, name: 'The Crooked', id: poses ?? who.id, nonce, people: 0, unseen: 0, days: 30 });
    ws.onMessage((data, binary) => {
      if (binary) return;
      const { said, ...message } = JSON.parse(data), claims = said ? JSON.parse(said) : null;
      if (message.type === 'hello') say({ type: 'welcome', seat: claims.how === 'walk' ? 0 : null, people: [], unseen: 0, ...signed(who, 'proof', { nonce: claims.mine, of: nonce }) });
      answer({ ...message, claims }, say);
    });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const at = { address: `ws://127.0.0.1:${server.address().port}`, id: poses ?? who.id, who, nonce, close: () => new Promise((ok) => { for (const socket of lines) socket.destroy(); server.close(ok); }) };
  open.push(at);
  return at;
}

/** As much of a vault as this part uses. off: the sources that are switched off */
export function vault(off = new Set()) {
  let entries = [];
  const self = {
    all: (kind) => entries.filter((e) => e.kind === kind).sort((a, b) => b.at - a.at),
    one: (kind) => self.all(kind)[0]?.value,
    put({ kind, id = 'one', source, value }) { if (off.has(source)) return null; const entry = { kind, id, source, value, at: Date.now() }; entries = [...entries.filter((e) => e.kind !== kind || e.id !== id), entry]; return entry; },
    remove(kind, id) { entries = entries.filter((e) => e.kind !== kind || e.id !== id); },
    empty() { entries = []; },
  };
  return self;
}

/** A city: its server half, with the page's end of the line in our hands. */
export function city({ box = vault(), policy = { checkUrl: () => { throw Object.assign(new Error('Not in a test.'), { code: 'ip' }); } }, ...more } = {}) {
  const identity = createIdentity(box), logged = [], part = create({ policy, vault: async () => box, identity: async () => identity, log: (text) => logged.push(text), ...more });
  const self = { box, identity, logged, part, mail: part.mail, page: () => page(part), close: async () => part.close() };
  open.push(self);
  return self;
}

/** One page of that city: everything it was told, and what it says. */
function page(part) {
  const heard = [], hears = [], ends = [], known = new Set();
  let open = true;
  part.attach({
    send(data) { if (!open) return false; if (typeof data === 'string') { const message = JSON.parse(data); heard.push(message); note(message); } else self.bundles.push(unpack(data, known)); return true; },
    onMessage: (fn) => hears.push(fn), onClose: (fn) => ends.push(fn), close: () => self.leave(), buffered: 0, get open() { return open; },
  });
  const note = (m) => { if (m.type === 'welcome') { known.clear(); for (const p of m.people) known.add(p.seat); self.seat = m.seat; } if (m.type === 'join') known.add(m.seat); if (m.type === 'leave') known.delete(m.seat); };
  const self = {
    heard, bundles: [], seat: null, known,
    // Everything that a visitor does goes through here.
    do(what, more = {}) { for (const fn of hears) fn(JSON.stringify({ do: what, ...more }), false); },
    raw(data, binary = false) { for (const fn of hears) fn(data, binary); },
    stand(x, z, more = {}) { self.raw(Buffer.from(pack([{ seat: self.seat, x, z, heading: 0, speed: 0, ...more }], { tick: performance.now() })), true); },
    last: (type) => heard.findLast((m) => m.type === type),
    wait: (type, is = () => true) => until(() => heard.findLast((m) => m.type === type && is(m)), `the page hears ${type}`),
    async enter(address, card = { name: 'Ada', look: {}, line: '' }, how = 'walk', friends = []) { heard.length = 0; self.do('enter', { address, how, card, friends }); return self.wait('welcome'); },
    leave() { if (open) { open = false; for (const fn of ends) fn(1000); } },
  };
  return self;
}
