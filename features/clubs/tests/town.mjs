// People for the tests: each with a vault of their own, all with one pretend mailbox between them, as the part "worlds" describes it.
import { createIdentity } from '../../../server/vault/identity.mjs';
import { openVault } from '../../../server/vault/vault.mjs';
import { createLook } from '../claims.mjs';
import { createActs } from '../clubs.mjs';
import { createPost } from '../post.mjs';
import { createProofs } from '../proofs.mjs';
import { openShelf } from '../shelf.mjs';

export const WORLD = 'wss://world.example', NOON = Date.UTC(2026, 11, 23, 12, 10), HOUR = 3_600_000, DAY = 24 * HOUR;
/** Letters lie in numbered boxes. `down` makes it a world that does not answer; `said` is what the mailbox notes for the visitor about each letter. */
export function createMailbox() {
  const boxes = new Map(), listeners = new Set(), of = (name) => boxes.get(name) ?? boxes.set(name, []).get(name);
  const mailbox = {
    down: false, boxes, said: [],
    async post({ world, box }, bytes, { what, why }) { if (mailbox.down) throw new Error('nobody answers'); if (!/^[0-9a-f]{32}$/.test(box) || bytes.length > 65_536) throw new Error('refused'); mailbox.said.push([what, why]); const all = of(`${world} ${box}`); all.push({ number: all.length + 1, bytes: Buffer.from(bytes) }); for (const l of [...listeners]) if (l.name === `${world} ${box}`) l.fn(all.at(-1)); return all.length; },
    async read({ world, box }, after) { if (mailbox.down) throw new Error('nobody answers'); return of(`${world} ${box}`).filter((l) => l.number > after); },
    follow({ world, box }, fn) { const l = { name: `${world} ${box}`, fn }; listeners.add(l); return () => listeners.delete(l); },
  };
  return mailbox;
}
/** A pretend internet, the same for everybody: address -> what is there. What is not there is a 404, an Error is a source that does not answer, a promise one that takes its time,
 *  { to } sends everybody on, as far as whoever asks wants to follow.
 *  `asked` lists what was asked for. */
export function createWeb(pages = {}, resolveTxt = async () => { throw Object.assign(new Error('none'), { code: 'ENOTFOUND' }); }) {
  const asked = [], find = async (url) => { asked.push(url); const found = await pages[url]; if (found instanceof Error) throw found; return structuredClone(found); };
  async function fetchPage(url, { redirects = 5 } = {}) {
    const found = await find(url) ?? { status: 404 };
    if (found.to && redirects < 1) throw Object.assign(new Error('Too many redirects.'), { code: 'redirects' });
    return found.to ? fetchPage(found.to, { redirects: redirects - 1 }) : { status: 200, url, headers: {}, ...found, body: Buffer.from(found.body ?? '') };
  }
  return {
    pages, asked,
    async fetchJson(url) { const found = await find(url); if (found === undefined) throw Object.assign(new Error('404'), { status: 404 }); return found; },
    safeFetch: fetchPage,
    async resolveTxt(name) { asked.push(name); return resolveTxt(name); },
  };
}
/** @returns somebody who can do every act: person.do('say', { club, text }) */
export async function createPerson(clock, mailbox = null, { world = WORLD, web = createWeb(), patience } = {}) {
  const vault = await openVault({ folder: null }), identity = createIdentity(vault), calls = { soon: 0, log: [] };
  const post = createPost({ mail: async () => mailbox, soon: () => { calls.soon++; } }), acts = { ...createActs(post, createLook({ ...web, patience, log: (text) => calls.log.push(text) })), ...createProofs(web) }, shelf = () => openShelf(vault, identity, clock.now);
  if (mailbox && world) vault.put({ kind: 'world', source: 'others', id: world, value: { address: world } });
  return { vault, identity, calls, shelf, post, do: (name, given = {}) => acts[name](shelf(), given, (write) => write(shelf())), hear: () => post.lookEverywhere(shelf()), club: (id) => shelf().club(id), table: (id) => shelf().table(id)?.state, way: (id) => shelf().way(id) };
}
export const BOOK = { name: 'One Book, Slowly', about: 'Readers of long novels, one chapter a week', question: 'What does she think she is marrying?', rule: { proof: 'written-answer', with: { yes: 1, about: '100 words on the chapter of this week' } }, zone: 'Europe/Berlin', called: 'Ada Invented', garden: 1 };
