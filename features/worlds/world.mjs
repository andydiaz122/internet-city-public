// A world: a small meeting place that anybody can run. It passes on where people walk and what they say, keeps closed envelopes for clubs, and
// knows of a visitor only what they show it (protocol.js). One process, no packages, no accounts; how to put it on the web says README.md.
//   node features/worlds/world.mjs --port 8790 --name "The Corner"
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { isIPv6 } from 'node:net';
import { parseArgs } from 'node:util';
import { createIdentity } from '../../server/vault/identity.mjs';
import { accept } from '../../server/websocket.mjs';
import { isStarted } from '../../tools/build.mjs';
import { cleanText } from '../../src/web/presence/rules.js';
import { LIMITS } from './protocol.js';
import { createBoxes } from './world/boxes.mjs';
import { createDoor } from './world/door.mjs';
import { HEADERS, frontPage } from './world/front.mjs';
import { createStreets } from './world/streets.mjs';

const HERE = '127.0.0.1'; // never any other: whoever wants strangers in puts a program with a certificate before it

/** The world's own key, in the one folder it has. Cities remember it and notice when another world answers under the same address. */
async function ownKey(folder) {
  const file = path.join(folder, 'key.json');
  let kept = await fs.readFile(file, 'utf8').then(JSON.parse).catch((error) => { if (error.code === 'ENOENT') return null; throw new Error(`${file} cannot be read: ${error.message}`); });
  const who = createIdentity({ one: () => kept, put: ({ value }) => { kept = value; return true; } }).at('world');
  await fs.writeFile(file, JSON.stringify(kept), { mode: 0o600 });
  return who;
}

/** Who is at the other end. With programs before this one it is what the last of them says; all the rest of that line anybody can make up. */
export function addressOf(request, proxies) {
  const said = String(request.headers['x-forwarded-for'] ?? '').split(',').map((part) => part.trim()).filter(Boolean);
  const address = proxies ? said.at(-proxies) ?? '' : request.socket.remoteAddress ?? '';
  return isIPv6(address) && !address.startsWith('::ffff:') ? networkOf(address) : address.replace(/^::ffff:/, '');
}
/** A home has a whole network of version 6 addresses: its first half counts as one. */
function networkOf(address) {
  const [head, tail] = address.split('::').map((part) => part.split(':').filter(Boolean)), all = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return all.slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(':');
}

/** @returns {Promise<{url:string, port:number, close():Promise<void>, streets:object, boxes:object}>} */
export async function startWorld({ port = 8790, name = 'A small world', folder, proxies = 0, perAddress = LIMITS.perAddress, size, keep, most, now = () => performance.now(), log = console.error, boxes: about = {} } = {}) {
  await fs.mkdir(folder, { recursive: true, mode: 0o700 });
  const who = await ownKey(folder), boxes = await createBoxes({ folder: path.join(folder, 'boxes'), ...about }), called = cleanText(name, LIMITS.worldName) || 'A small world';
  let door = null;
  const streets = createStreets({ now, size, keep, lost: (person) => door.lost(person) });
  door = createDoor({ who, name: called, streets, boxes, now, most, perAddress, log });
  const server = http.createServer((request, response) => {
    const known = request.url === '/' && (request.method === 'GET' || request.method === 'HEAD');
    const body = known ? frontPage({ name: called, host: cleanText(request.headers.host, 100) || HERE, here: streets.people, unseen: streets.unseen }) : 'There is nothing at this address.';
    response.writeHead(known ? 200 : 404, known ? HEADERS : { 'content-type': 'text/plain; charset=utf-8' }).end(request.method === 'HEAD' ? undefined : body);
  });
  server.on('upgrade', (request, socket, head) => {
    socket.on('error', () => socket.destroy());
    // Pages of other sites always say where they come from; a city does not. So no website can walk its visitors in here. The address is compared and not
    // taken apart: anybody can write a crooked one, and an error in here would end the whole world.
    if (request.headers.origin || request.url.split('?')[0] !== '/') { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); return; }
    const ws = accept(request, socket, head, { maxMessage: LIMITS.message });
    if (ws) door.attach(ws, addressOf(request, proxies));
  });
  server.headersTimeout = server.requestTimeout = 10_000;
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(port, HERE, ok); });
  return {
    url: `http://${HERE}:${server.address().port}/`, port: server.address().port, id: who.id, streets, boxes, door,
    async close() { streets.close(); door.close(); const closed = new Promise((ok) => server.close(ok)); server.closeAllConnections(); await closed; await boxes.close(); },
  };
}

if (isStarted(import.meta.url)) {
  const { values } = parseArgs({ options: { port: { type: 'string', default: '8790' }, name: { type: 'string', default: 'A small world' }, folder: { type: 'string', default: path.join(os.homedir(), '.internet-city-world') }, proxies: { type: 'string', default: '0' }, 'per-address': { type: 'string', default: String(LIMITS.perAddress) }, most: { type: 'string', default: '1000' } } });
  const world = await startWorld({ port: Number(values.port), name: values.name, folder: path.resolve(values.folder), proxies: Number(values.proxies), perAddress: Number(values['per-address']), most: Number(values.most) })
    .catch((error) => { console.error(error.code === 'EADDRINUSE' ? `Something else already listens on port ${values.port}. Choose another one with --port.` : `The world could not be opened: ${error.message}`); process.exit(1); });
  console.log(`${values.name} is open at ${world.url}\nIt keeps closed envelopes in ${path.resolve(values.folder)} and nothing about anybody. Ctrl+C closes it.`);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { world.close().then(() => process.exit(0)); });
}
