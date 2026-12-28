// Fetches single pictures for the city: portraits, pictures of posts, icons of sites. A picture has to come through our own address,
// or the browser would not let us draw it on a canvas; and nobody's server learns who stands in front of which poster.
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DAY } from './cache.mjs';
import { CityError, createSharing } from './lookups.mjs';
import { pictureKind } from './pictureKind.mjs';
import { checkUrl } from './urlPolicy.mjs';

const HEAVIEST = 6_000_000; // bytes
const LARGEST = 50_000_000; // pixels; a small file can unfold into gigabytes
const ACCEPT = 'image/avif,image/webp,image/png,image/jpeg,image/gif';
const REMEMBER_NO = 5 * 60_000; // ms
const SOON = 15_000; // the same for what may be over in a moment
/** Mastodon keeps a lighter version beside every original, and originals that are PNG files are often too heavy. */
const lighterOf = (url) => (/\/media_attachments\/.*\/original\//.test(url) ? url.replace('/original/', '/small/') : null);

/** @param {{safeFetch:Function, cacheDir?:string|null, policy?:object, keep?:number, now?:()=>number, log?:(text:string)=>void}} o
 *    cacheDir: a folder of our own, kept small by whoever owns it (main.mjs does). policy: for tests with a pretend internet
 *  @returns {{get(url:string):Promise<{type:string, body:Buffer}>}} */
export function createImages({ safeFetch, cacheDir = null, policy, keep = 7 * DAY, now = Date.now, log = console.warn }) {
  const share = createSharing(), refused = new Map();

  async function get(address) {
    let url;
    try { url = checkUrl(address).href; } catch (error) { throw new CityError(400, error.code || 'not_an_address', error.message); }
    const no = refused.get(url);
    if (no && no.until > now()) throw new CityError(no.error.status, no.error.code, no.error.message);
    return share(url, async () => {
      const file = cacheDir && path.join(cacheDir, createHash('sha256').update(url).digest('hex').slice(0, 40)), kept = file && await fromShelf(file);
      if (kept) return kept;
      try {
        const picture = await fromNetwork(url).catch((error) => {
          const lighter = error.code === 'too_big' && lighterOf(url);
          if (!lighter) throw error;
          return fromNetwork(lighter).catch(() => { throw error; });
        });
        if (file) await toShelf(file, picture.body);
        return picture;
      } catch (error) {
        if (!(error instanceof CityError)) throw error;
        if (refused.size > 500) refused.clear();
        refused.set(url, { error, until: now() + (error.status >= 500 || error.code === 'unknown_host' ? SOON : REMEMBER_NO) });
        throw error;
      }
    });
  }

  async function fromShelf(file) {
    try {
      const { mtimeMs } = await fs.stat(file);
      if (now() - mtimeMs > keep) return null;
      const body = await fs.readFile(file), kind = pictureKind(body);
      return kind && { type: kind.type, body };
    } catch { return null; } // not there: ask the network
  }

  async function toShelf(file, body) {
    const draft = `${file}.${randomUUID()}`;
    try {
      await fs.mkdir(cacheDir, { recursive: true });
      await fs.writeFile(draft, body);
      await fs.rename(draft, file); // never half a picture
    } catch (error) {
      await fs.rm(draft, { force: true }).catch(() => {});
      log(`pictures: could not keep one: ${error.message}`); // the visitor gets it all the same
    }
  }

  async function fromNetwork(url) {
    const host = new URL(url).hostname;
    let answer;
    try { answer = await safeFetch(url, { ...(policy && { policy }), maxBytes: HEAVIEST, timeout: 12_000, headers: { accept: ACCEPT } }); } catch (error) {
      if (error.code === 'too_big') throw new CityError(413, 'too_big', 'This picture is too big for a wall in this city.');
      if (error.code === 'timeout') throw new CityError(504, 'timeout', `The picture from ${host} did not arrive in time.`);
      if (error.name === 'PolicyError') throw new CityError(error.code === 'offline' ? 503 : 400, error.code, error.message);
      if (error.name === 'FetchError') throw new CityError(502, error.code, `The picture from ${host} could not be fetched.`);
      throw error;
    }
    if (answer.status === 404 || answer.status === 410) throw new CityError(404, 'not_found', 'This picture is not there any more.');
    if (answer.status !== 200) throw new CityError(502, 'refused', `${host} does not give out this picture.`);
    const kind = pictureKind(answer.body);
    if (!kind) throw new CityError(415, 'not_a_picture', 'There is no picture at this address that the city can show.');
    if (kind.width * kind.height > LARGEST) throw new CityError(413, 'too_big', 'This picture is too big for a wall in this city.');
    return { type: kind.type, body: answer.body };
  }
  return { get };
}
