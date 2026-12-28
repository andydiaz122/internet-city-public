// How the feeds ask a network something: strict about what goes out, clear about what went wrong, and never the same question
// twice in a short time. A "no" is remembered as well, so a missing post or a refused key is not asked for again on every step.
import { CityError } from '../lookups.mjs';
import { checkUrl, resolvePublic } from '../urlPolicy.mjs';

const SECOND = 1000, MINUTE = 60 * SECOND;
const SHAPE = 3; // goes up when what is remembered changes its shape
const KEEP_FAILURE = { not_found: 10 * MINUTE, private: 10 * MINUTE, signed_in: 10 * MINUTE, busy: 5 * MINUTE };

/** @param {{fetchJson:Function, safeFetch:Function, cache:{remember:Function}, policy?:{checkUrl:Function, resolvePublic:Function}}} o
 *    policy: only tests bring their own; without it the questions go out under whatever rules fetchJson and safeFetch already have */
export function createQuestions({ fetchJson, safeFetch, cache, policy }) {
  /** Reads JSON. `who` is the network's name in sentences; `missing` is what to say when it does not have what we asked for.
   *  `gone`: the answers that mean so. */
  async function json(url, { who, missing, gone = [404, 410], ...options }) {
    try { return await ask(url, options); } catch (error) { throw inWords(error, { who, missing, gone }); }
  }

  /** Remembers what make() returns for `keep` ms (or keep(value) ms). When it fails with words for the visitor, that is remembered
   *  too, usually for less long. */
  async function remember(key, keep, make, { keepFailure } = {}) {
    const answer = await cache.remember(`${SHAPE} ${key}`, async () => {
      try { return { value: await make() }; } catch (error) {
        if (!(error instanceof CityError)) throw error;
        return { failed: { status: error.status, code: error.code, message: error.message } };
      }
    }, { keep: ({ failed, value }) => (failed ? keepFailure ?? KEEP_FAILURE[failed.code] ?? 10 * SECOND : typeof keep === 'function' ? keep(value) : keep) });
    if (answer.failed) throw new CityError(answer.failed.status, answer.failed.code, answer.failed.message);
    return structuredClone(answer.value); // whoever gets it may change it without changing what is remembered
  }
  /** The bare question, for whoever wants to read the refusal himself. */
  const ask = (url, options) => fetchJson(url, { ...(policy && { policy }), ...options });
  return { ask, json, remember, safeFetch, policy: policy ?? { checkUrl, resolvePublic } };
}

/** Turns what went wrong on the way into a sentence somebody in the street understands. */
export function inWords(error, { who, missing = 'There is nothing at this address any more.', gone = [404, 410] }) {
  if (error instanceof CityError) return error;
  const { code, status } = error;
  if (gone.includes(status)) return new CityError(404, 'not_found', missing);
  if (status === 429) return new CityError(503, 'busy', `${who} is not answering any more questions for now. Try again in a few minutes.`);
  if (status === 401 || status === 403) return new CityError(403, 'private', `${who} does not show this to everybody.`);
  if (status >= 500) return new CityError(502, 'unavailable', `${who} has trouble answering. Try again in a moment.`);
  if (code === 'timeout') return new CityError(504, 'timeout', `${who} did not answer in time. Try again in a moment.`);
  if (code === 'offline') return new CityError(503, code, error.message);
  if (code === 'unreachable' || code === 'unknown_host') return new CityError(502, 'unreachable', `${who} cannot be reached right now. Try again in a moment.`);
  if (error.name === 'FetchError') return new CityError(502, 'unexpected', `${who} answered with something this city cannot read.`);
  if (error.name === 'PolicyError') return new CityError(400, code, error.message);
  return error; // a mistake of ours: whoever called says so and writes it down
}

/** The list an answer promises. Without it a network that changes its answers would look like one where nobody has said anything. */
export function listFrom(value, who) {
  if (Array.isArray(value)) return value;
  throw new CityError(502, 'unexpected', `${who} answered with something this city cannot read.`);
}

/** A number from the address line, kept within bounds. */
export function limitOf(value, usual, most) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, most) : usual;
}

export const LENGTHS = { MINUTE, HOUR: 60 * MINUTE, DAY: 24 * 60 * MINUTE };
