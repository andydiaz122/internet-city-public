// The server half of the clubs. The page asks for something to be done over one line, and everything is done here, one thing after the
// other: a club lies in the vault, and nobody else writes there. What has changed reaches the page through the vault.
import { promises as dns } from 'node:dns';
import { CityError } from '../../server/lookups.mjs';
import { createLook } from './claims.mjs';
import { createActs } from './clubs.mjs';
import { createPost } from './post.mjs';
import { createProofs } from './proofs.mjs';
import { openShelf } from './shelf.mjs';

const EVERY = 60_000, DAILY = 24 * 3_600_000, REMEMBERED = 200; // ms, ms, acts that a second click does not repeat
const ASIDE = ['check', 'look']; // these wait for others, and a slow website must not hold up the table
const LARGEST = 1_500_000; // letters of one message from the page: a mail with its attachments is dropped here

export function create({ safeFetch, fetchJson, vault, identity, feature, log, now = Date.now, resolveTxt = (name) => dns.resolveTxt(name) }) {
  let queue = Promise.resolve(), closed = false, tidied = 0, waiting = null;
  const inTurn = (run) => { const job = queue.then(run); queue = job.catch(() => {}); return job; };
  const mail = async () => { try { return (await feature('worlds')).mail ?? null; } catch { return null; } }; // no such part, or not now: a club lives here alone
  const shelf = async () => openShelf(await vault(), await identity(), now());
  const soon = () => { if (!closed) waiting ??= setTimeout(() => { waiting = null; listen(); }, 150); };
  const post = createPost({ mail, soon });
  const acts = { ...createActs(post, createLook({ safeFetch, fetchJson, resolveTxt, log })), ...createProofs({ safeFetch, fetchJson, resolveTxt }) }, done = new Map();

  /** What others have written, and once a day the words whose time is over. */
  const listen = () => inTurn(async () => {
    if (closed) return;
    const here = await shelf();
    if (!here.clubs().length && !here.ways().length) return;
    if (now() - tidied > DAILY) { tidied = now(); await acts.tidy(here); }
    await post.lookEverywhere(here);
  }).catch((error) => log(`clubs: ${error.message}`));
  const beat = setInterval(listen, EVERY);
  beat.unref();
  listen();

  /** @param {{act:string, id:string}} asked id: one click. The same one twice is done once, and both get the same answer. */
  function perform({ act, id, ...given }) {
    if (!Object.hasOwn(acts, act) || act === 'tidy') return Promise.reject(new CityError(400, 'word', 'The clubs do not know this.'));
    const known = done.get(id);
    if (known) return known;
    const later = (write) => inTurn(async () => write(await shelf())); // whoever has waited for others reads the vault anew before anything is written
    const run = async () => acts[act](await shelf(), given, later), job = ASIDE.includes(act) ? run() : inTurn(run);
    if (typeof id === 'string') { done.set(id, job); if (done.size > REMEMBERED) done.delete(done.keys().next().value); }
    job.then(soon, () => done.delete(id)); // a new invitation is a new door to listen at; what was refused may be tried again
    return job;
  }
  return {
    attach(ws) {
      ws.onMessage(async (text, binary) => {
        let asked;
        try { asked = JSON.parse(binary || text.length > LARGEST ? '' : text); } catch { return; }
        if (!asked || typeof asked !== 'object') return;
        let answer;
        try { answer = { n: asked.n, ok: await perform(asked) }; } catch (error) {
          if (!(error instanceof CityError)) log(`clubs, ${asked.act}: ${error.stack}`);
          answer = { n: asked.n, error: error instanceof CityError ? { code: error.code, message: error.message } : { code: 'broken', message: 'Something went wrong in the city. Nothing was changed.' } };
        }
        ws.send(JSON.stringify(answer));
      });
      listen();
    },
    close() { closed = true; clearInterval(beat); clearTimeout(waiting); post.close(); },
  };
}
