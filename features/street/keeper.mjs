// Fetches the shelves whole and keeps them for a day. Nobody outside learns anything from it: every city asks for the same shelves in the
// same way, whatever its visitor likes, and the choice is made in the page.
import fs from 'node:fs/promises';
import path from 'node:path';

const HOUR = 3_600_000, MB = 1_000_000;
export const FLOOR = 2 * HOUR; // no shelf is asked more often than this, however fresh it could be
export const KEPT = 24 * HOUR; // posts belong to their authors: whatever they delete is gone here a day later at the latest
const GAP = { usual: 1000, 'rss.arxiv.org': 3100 }; // milliseconds between two questions to one host
const NO = new Set([401, 403, 407, 429, 451]); // a refusal is an answer: this host is left alone until tomorrow
const AT_ONCE = 4; // hosts; the city's own questions need places in the line, too
const PATIENCE = 20_000, MOST = 16 * MB; // sizeKB is how much came over the wire; unpacked it is up to twelve times as much

/** @param {{shelves:object[], folder:string, fetch:Function, read:(shelf:object, body:Buffer, headers:object)=>object[], now?:()=>number, wait?:(ms:number)=>Promise<void>, log?:(text:string)=>void}} o
 *    fetch: safeFetch; read: turns an answer into items */
export function createKeeper({ shelves, folder, fetch, read, now = Date.now, wait = (ms) => new Promise((ok) => setTimeout(ok, ms).unref?.() ?? ok), log = () => {} }) {
  const byId = new Map(shelves.map((s) => [s.id, s])), held = new Map(), refused = new Map();
  let round = null, waiting = new Set(), closed = false, opened = null;
  const fileOf = (id) => path.join(folder, `${id}.json`), every = (shelf) => Math.max(FLOOR, (Number(/[\d.]+/.exec(shelf.refresh)?.[0]) || 24) * HOUR);

  /** What was kept from earlier. A file that cannot be read is as good as none. */
  const open = () => (opened ??= Promise.all(shelves.map(async ({ id }) => {
    try { const kept = JSON.parse(await fs.readFile(fileOf(id), 'utf8')); if (Number.isFinite(kept.at) && Array.isArray(kept.items)) held.set(id, kept); } catch { /* it is fetched anew */ }
  })));
  const fresh = (id) => { const kept = held.get(id); return kept && now() - kept.at < KEPT && kept.at <= now() + HOUR ? kept : null; };
  const due = (shelf) => { const kept = held.get(shelf.id), asked = Math.max(kept?.at ?? 0, kept?.tried ?? 0); return !(now() - asked < (kept?.items.length ? every(shelf) : FLOOR)) && !(now() < (refused.get(hostOf(shelf)) ?? 0)); };
  const hostOf = (shelf) => new URL(shelf.address).hostname;
  async function keep(id, kept) {
    held.set(id, kept);
    if (closed) return;
    try { await fs.mkdir(folder, { recursive: true }); await fs.writeFile(`${fileOf(id)}.new`, JSON.stringify(kept)); await fs.rename(`${fileOf(id)}.new`, fileOf(id)); } catch (error) { log(`shelf ${id} could not be kept: ${error.message}`); }
  }

  async function ask(shelf) {
    const old = fresh(shelf.id), headers = { accept: 'application/json, application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5', ...(old?.tag && { 'if-none-match': old.tag }), ...(old?.date && { 'if-modified-since': old.date }) };
    try {
      const answer = await fetch(addressOf(shelf, now()), { timeout: PATIENCE, headers, maxBytes: Math.min(MOST, Math.max(3 * MB, (shelf.sizeKB ?? 0) * 12_000)) });
      if (answer.status === 304 && old) return await keep(shelf.id, { ...old, at: now() });
      if (NO.has(answer.status)) refused.set(hostOf(shelf), now() + KEPT);
      if (answer.status < 200 || answer.status > 299) throw new Error(`it answered with ${answer.status}`);
      if (/^\s*<(!doctype html|html)/i.test(answer.body.subarray(0, 200).toString())) { refused.set(hostOf(shelf), now() + KEPT); throw new Error('it sent a page for people and not its list'); } // most often a check for robots
      const items = read(shelf, answer.body, answer.headers);
      await keep(shelf.id, { at: now(), items, tag: answer.headers.etag, date: answer.headers['last-modified'] });
    } catch (error) {
      log(`shelf ${shelf.id}: ${error.message}`);
      await keep(shelf.id, { ...(old ?? { at: 0, items: [] }), tried: now(), trouble: String(error.message).slice(0, 200) });
    }
  }

  /** Asks for everything that is due, one question after another at each host. */
  async function fetchDue() {
    const wanted = shelves.filter(due), hosts = new Map();
    waiting = new Set(wanted.map((s) => s.id));
    for (const shelf of wanted) hosts.set(hostOf(shelf), [...(hosts.get(hostOf(shelf)) ?? []), shelf]);
    const line = [...hosts].sort((a, b) => b[1].length - a[1].length);
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let next = line.shift(); next && !closed; next = line.shift()) {
        const [host, list] = next;
        for (const [i, shelf] of list.entries()) {
          if (closed) return;
          if (i) await wait(GAP[host] ?? GAP.usual);
          if (!(now() < (refused.get(host) ?? 0))) await ask(shelf);
          waiting.delete(shelf.id);
        }
      }
    }));
    waiting.clear();
  }
  const shown = (id) => { const kept = fresh(id), { topic, makers } = byId.get(id); return { id, topic, makers: Boolean(makers), items: kept?.items ?? [], ...(kept && { at: kept.at }), ...(held.get(id)?.trouble && { trouble: held.get(id).trouble }) }; };

  return {
    /** Everything there is, at once, and how many shelves are still on their way. */
    async all() {
      await open();
      if (!round && !closed && shelves.some(due)) round = fetchDue().finally(() => { round = null; });
      return { shelves: shelves.map((s) => shown(s.id)), waiting: waiting.size };
    },
    /** One shelf, fetched first if it is due. Null for one nobody knows. */
    async one(id) {
      if (!byId.has(id)) return null;
      await open();
      if (!waiting.has(id) && due(byId.get(id))) await ask(byId.get(id));
      return shown(id);
    },
    close() { closed = true; },
    get round() { return round; },
  };
}
/** A few addresses hold a day or a year; those are written for today. */
export const addressOf = ({ id, address }, now) => {
  const day = (back) => new Date(now - back * 24 * HOUR).toISOString().slice(0, 10), today = day(0);
  if (id === 'wikimedia-featured') return address.replace(/\d{4}\/\d\d\/\d\d$/, today.replaceAll('-', '/'));
  if (id === 'github-new-repos') return address.replace(/%3E\d{4}-\d\d-\d\d/, `%3E${day(7)}`);
  if (id === 'crossref-new-articles') return address.replace(/from-pub-date:[\d-]+,until-pub-date:[\d-]+/, `from-pub-date:${day(22)},until-pub-date:${today}`);
  if (id === 'openalex-new-works') return address.replace(/from_publication_date:[\d-]+/, `from_publication_date:${day(22)}`);
  return address;
};
