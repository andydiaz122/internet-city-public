// Finds a port to listen on: the usual one, or the next when a stranger has it. If the city is already open there, it says so.
import http from 'node:http';
import net from 'node:net';
import { HEADERS } from './security.mjs';

const HERE = '127.0.0.1', TRIES = 20;

/** Asks politely. A program that listens on all addresses would not stop us from taking 127.0.0.1 away from it, so asking comes first.
 *  @returns {Promise<'nobody'|'city'|'somebody'>} */
function whoIsAt(port) {
  return new Promise((ok) => {
    const request = http.request({ host: HERE, port, method: 'HEAD', path: '/', agent: false, signal: AbortSignal.timeout(1500) }, (response) => {
      response.destroy();
      ok(response.headers.server === HEADERS.server ? 'city' : 'somebody');
    });
    request.on('error', (error) => ok(error.code === 'ECONNREFUSED' ? 'nobody' : 'somebody'));
    request.end();
  });
}

/** Says a word at the door of a city that is already open. @returns {Promise<string|null>} the cookie it gives for it */
export function sayWord(port, word) {
  return new Promise((ok) => {
    const request = http.request({ host: HERE, port, method: 'HEAD', path: `/?door=${word}`, agent: false, signal: AbortSignal.timeout(1500) }, (response) => {
      response.destroy();
      ok(response.headers['set-cookie']?.[0].split(';')[0] ?? null);
    });
    request.on('error', () => ok(null));
    request.end();
  });
}

const sitDown = (server, port, address) => new Promise((ok, fail) => {
  server.once('error', fail);
  server.listen(port, address, () => { server.off('error', fail); ok(server.address().port); });
});
/** Takes a port at both addresses of this computer, or not at all. "localhost" leads to [::1] first: somebody else who listens there would hear the
 *  word of whoever writes the printed address with that name. */
async function listen(server, wanted) {
  const port = await sitDown(server, wanted, HERE), beside = net.createServer((line) => server.emit('connection', line));
  try { await sitDown(beside, port, '::1'); } catch (error) {
    if (error.code !== 'EADDRINUSE') return port; // a computer without version 6: there that name leads to us
    await new Promise((ok) => { server.close(ok); server.closeAllConnections(); });
    throw error;
  }
  server.once('close', () => beside.close());
  return port;
}
/** Any port that is free. */
async function listenAnywhere(server) {
  for (let left = TRIES; ; left--) try { return await listen(server, 0); } catch (error) { if (error.code !== 'EADDRINUSE' || !left) throw error; }
}

/** @returns {Promise<{port:number, already:boolean}>} already: another copy of the city is open at that port, and `server` does not listen */
export async function settle(server, wanted) {
  if (wanted === 0) return { port: await listenAnywhere(server), already: false };
  for (let port = wanted; port < wanted + TRIES && port < 65536; port++) {
    // Two looks, because two copies may be started in the same moment. The slower one sees nobody, cannot listen, and looks again.
    for (let look = 0; look < 2; look++) {
      const who = await whoIsAt(port);
      if (who === 'city') return { port, already: true };
      if (who === 'somebody') break;
      try { return { port: await listen(server, port), already: false }; } catch (error) { if (error.code !== 'EADDRINUSE') throw error; }
    }
  }
  return { port: await listenAnywhere(server), already: false };
}
