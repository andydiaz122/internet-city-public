// The parts of the server that live in files of their own: the private browser, the feeds, the pictures, the other visitors.
// Each is loaded when somebody first needs it. While one is missing or broken the rest of the city goes on, and whoever
// needs it is told so in words; the reason is written once to the window where the city was started.
import { CityError, within } from './lookups.mjs';

const PATIENCE = 15_000; // ms to load and start a part
const RETRY = 3_000; // ms before a part that failed is tried again
const GOODBYE = 10_000; // ms a part gets to put its things away. On a computer with far too much to do Chrome once took 8.5 s to end

/** @param {Record<string, {file:URL, make:(module:object)=>object, sorry:string}>} plans  sorry: what a visitor reads while it is missing
 *  @param {{log?:(text:string)=>void, patience?:number, retry?:number, goodbye?:number}} o */
export function createParts(plans, { log = console.error, patience = PATIENCE, retry = RETRY, goodbye = GOODBYE } = {}) {
  const parts = new Map(); // name -> { job, failedAt, tries, told }
  let closed = false;

  async function load(name, tries) {
    const { file, make } = plans[name];
    // Node remembers a file that failed to load under its address, so a second try needs another one.
    const part = await make(await import(tries ? `${file.href}?again=${tries}` : file.href));
    if (!closed) return part;
    await part?.close?.(); // it was still starting when the city closed
    throw new Error('the city closed meanwhile');
  }

  /** The part, started. Throws a CityError (503) with words for the visitor while there is none. */
  async function get(name) {
    const { sorry } = plans[name];
    if (closed) throw new CityError(503, 'closing', 'The city is closing.');
    let entry = parts.get(name);
    if (!entry || (entry.failedAt && Date.now() - entry.failedAt > retry)) {
      const tries = entry ? entry.tries + 1 : 0, job = load(name, tries);
      entry = { job: within(patience, job, sorry), tries, failedAt: 0, told: entry?.told };
      parts.set(name, entry);
      const { job: waiting } = entry;
      waiting.catch((error) => {
        const reason = error instanceof CityError && error.code === 'timeout' ? `it did not start within ${patience / 1000} s` : error.code === 'ERR_MODULE_NOT_FOUND' ? error.message.split('\n')[0] : error.stack || String(error);
        entry.failedAt = Date.now();
        if (entry.told !== reason && !closed) log(`The city goes on without "${name}": ${reason}`);
        entry.told = reason;
        // One that starts too late has nobody left to look after it.
        job.then((part) => part?.close?.()).catch(() => {});
      });
    }
    // What is wrong with a vault its owner can put right, so they get to know it.
    try { return await entry.job; } catch (error) { throw String(error.code).startsWith('vault') ? error : new CityError(503, 'unavailable', sorry); }
  }

  async function finish([name, { job }]) {
    const part = await within(goodbye, job, '').catch(() => null);
    if (!part?.close) return;
    try { await within(goodbye, part.close(), 'it did not finish in time'); } catch (error) { log(`"${name}" did not close cleanly: ${error.message}`); }
  }
  /** Ends everything the parts have started. */
  async function close() {
    closed = true;
    await Promise.all([...parts].map(finish));
  }
  /** Ends these parts with all they remember. Whoever needs one next gets a new one. */
  async function renew(names) {
    const old = [...parts].filter(([name]) => names.includes(name));
    for (const [name] of old) parts.delete(name);
    await Promise.all(old.map(finish));
  }
  return { get, close, renew };
}
