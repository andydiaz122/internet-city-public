// Which copies of a page the Internet Archive keeps, through its two public indexes. Both are slow and sometimes offline,
// so the second is asked when the first does not answer, and what was found once is remembered: old copies do not change.
const LOOKUP_MS = 14_000;
const PAUSE = 10 * 60_000; // after "too many requests" the Archive hears nothing from us for so long
// The front door of these sites was only a redirect in the old days; the page people saw lived elsewhere.
const FRONT = { 'en.wikipedia.org/': 'http://en.wikipedia.org/wiki/Main_Page' };
export const FIRST_YEAR = 1996;

export class ArchiveError extends Error {
  constructor(code, message) { super(message); this.name = 'ArchiveError'; this.code = code; }
}

const plain = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/:80(?=\/|$)/, '');
const copyAt = (timestamp, original) => ({
  url: `https://web.archive.org/web/${timestamp}if_/${original}`,
  date: `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}`,
  year: Number(timestamp.slice(0, 4)),
});
const STAMP = /^\d{14}$/;

/** @param {{fetchJson:(url:string, options?:object)=>Promise<any>, cache:{remember:Function}, now?:()=>number}} o */
export function createArchive({ fetchJson, cache, now = Date.now }) {
  let quiet = 0; // until when nobody is asked
  function paused() {
    const minutes = Math.ceil((quiet - now()) / 60_000);
    if (minutes > 0) throw new ArchiveError('archive_offline', `The Internet Archive has had too many questions from here. Try again in ${minutes === 1 ? 'a minute' : `${minutes} minutes`}.`);
  }
  async function fromIndex(url, stamp) {
    const query = new URLSearchParams({ url, closest: stamp, sort: 'closest', limit: '1', filter: 'statuscode:200', fl: 'timestamp,original', output: 'json' });
    const rows = await fetchJson(`https://web.archive.org/cdx/search/cdx?${query}`, { timeout: LOOKUP_MS });
    if (!Array.isArray(rows)) throw new Error('unexpected answer');
    const [timestamp, original] = rows[1] || [];
    return STAMP.test(timestamp) && /^https?:\/\//.test(original) ? copyAt(timestamp, original) : null;
  }
  async function fromAvailability(url, stamp) {
    const answer = await fetchJson(`https://archive.org/wayback/available?${new URLSearchParams({ url, timestamp: stamp })}`, { timeout: LOOKUP_MS });
    if (typeof answer?.archived_snapshots !== 'object' || answer.error) throw new Error('unexpected answer'); // out of time, it says "no copies" and "error" in one breath
    const { closest } = answer.archived_snapshots, original = /\/web\/\d+\/(https?:\/\/.*)$/.exec(closest?.url || '')?.[1];
    return closest?.available && STAMP.test(closest.timestamp) && original ? copyAt(closest.timestamp, original) : null;
  }

  return {
    /** The copy closest to the middle of a year. @returns {Promise<{url:string, date:string, year:number}>} */
    async copy(url, year) {
      if (!Number.isInteger(year) || year < FIRST_YEAR || year > new Date().getFullYear()) throw new ArchiveError('bad_year', `The Internet Archive begins in ${FIRST_YEAR}.`);
      const key = plain(url), of = FRONT[key] || url, stamp = `${year}0701000000`;
      const found = await cache.remember(`archive ${key} ${year}`, async () => {
        paused();
        for (const ask of [fromIndex, fromAvailability]) { // when one does not answer, the other may
          try { return { copy: await ask(of, stamp) }; } catch (error) { if (error.status === 429) quiet = now() + PAUSE; }
          paused();
        }
        throw new ArchiveError('archive_offline', 'The Internet Archive is not answering right now. Try again later.');
      }, { keep: (value) => (value.copy ? 90 : 1) * 86_400_000 });
      if (!found.copy) throw new ArchiveError('no_copy', `The Internet Archive has no copy of ${new URL(url).hostname}.`);
      return found.copy;
    },
  };
}
