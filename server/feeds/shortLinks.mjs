// X wraps every address in a t.co address. This finds out where one leads by asking t.co alone: the moment it names another
// site we stop, so reading a post never sends a request to the sites it mentions.
import { address } from './shape.mjs';
import { LENGTHS } from './questions.mjs';

const { DAY, MINUTE } = LENGTHS;

class Arrived extends Error {
  constructor(target) { super('arrived'); this.target = target; }
}
const isShort = (url) => /^https?:\/\/t\.co\//i.test(url);

export function createShortLinks({ safeFetch, policy, remember }) {
  // Every address on the way passes checkUrl before anything connects to it, so this is where the journey can be watched and ended.
  const untilItLeaves = { ...policy, checkUrl(text) { if (!isShort(text)) throw new Arrived(text); return policy.checkUrl(text); } };

  async function ask(short) {
    try { await safeFetch(short, { headersOnly: true, timeout: 5000, policy: untilItLeaves }); } catch (error) {
      if (error instanceof Arrived) return { target: error.target };
      return { target: null, code: error.code || 'unexpected' };
    }
    return { target: null, code: 'stayed' }; // t.co showed a page of its own, for example a warning
  }

  /** @returns {Promise<{url:string|null, known:boolean}>} url: where it leads, null when the city would not be allowed to go there;
   *    known: false when t.co did not say, then url is the t.co address itself */
  return async function follow(short) {
    const from = String(short).replace(/^http:/i, 'https:'); // the old http form is no longer answered
    if (!isShort(from)) return { url: address(from), known: true };
    const { target } = await remember(`t.co ${from}`, (found) => (found.target ? 30 * DAY : 5 * MINUTE), () => ask(from));
    return target ? { url: address(target), known: true } : { url: address(from), known: false };
  };
}
