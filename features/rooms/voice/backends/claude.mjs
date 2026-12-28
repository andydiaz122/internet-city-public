// The way to Claude with the visitor's own key. As in the documentation of 24 December 2026, API version 2026-10-21:
//   https://platform.claude.com/docs/en/api/messages/create, /api/errors, /build-with-claude/{prompt-caching,effort,handling-stop-reasons}
import { MODELS, NoAnswer } from '../rules.js';
import { send } from '../post.mjs';

export const WHERE = 'https://api.anthropic.com/v1/messages', VERSION = '2026-10-21';
const THOUGHT = 800; // tokens: what a model thinks before it speaks counts as part of its answer, and with six seconds it cannot think longer anyway
const QUICK = 'claude-haiku-5-5'; // the only one of the three that can be told not to think at all

const FULL = 'Your account at Anthropic has nothing left to spend for the moment. You see there what is wrong.';
/** Our own words for what the documentation lists. What the answer itself says is never passed on: it may repeat the question or worse. */
function reasonOf(status, { type = '', message = '', details = null } = {}) {
  if (status === 402 || details?.error_code === 'enforced_spend_limit_reached' || (status === 400 && /credit balance|spend(?:ing)? limit|usage limit/i.test(message))) return new NoAnswer('full', FULL);
  if (status === 401) return new NoAnswer('refused', 'Anthropic does not accept this key. It may be mistyped, out of date or switched off.');
  if (status === 403) return new NoAnswer('refused', 'Anthropic says that this key may not be used for this.');
  if (status === 404) return new NoAnswer('refused', 'Anthropic does not have this model for your key. Choose another one.');
  if (status === 400 && /data retention/i.test(message)) return new NoAnswer('refused', 'Your account at Anthropic is one where nothing is kept, and this model is not open to those. Choose another one.');
  if (status === 400 && /workspace/i.test(message)) return new NoAnswer('refused', 'This key belongs to a whole organisation. Make one that belongs to a single workspace.');
  if (status === 429) return new NoAnswer('busy', 'Anthropic says that there were too many questions at once.');
  if (status === 529 || type === 'overloaded_error') return new NoAnswer('busy', 'Anthropic has too much to do at the moment.');
  if (status >= 500) return new NoAnswer('busy', 'Something is wrong at Anthropic at the moment.');
  if (status >= 300 && status < 400) return new NoAnswer('refused', 'Something on the way to Anthropic wanted to send the question elsewhere. It did not go there.');
  return new NoAnswer('refused', 'Anthropic did not take the question.');
}

/** Where the name leads. An address inside the house is refused by the policy: then something on the way has given a false one. */
async function lookUp(policy, name) {
  try { return await policy.resolvePublic(name); } catch (error) { throw new NoAnswer('busy', error?.code === 'offline' ? 'This computer does not seem to be connected to the internet.' : 'Anthropic cannot be found from this computer.'); }
}

const count = (n) => (Number.isInteger(n) && n > 0 ? n : 0);
const usedOf = (usage) => ({ in: count(usage?.input_tokens) + count(usage?.cache_creation_input_tokens), cached: count(usage?.cache_read_input_tokens), out: count(usage?.output_tokens) });

/** What is asked for. The part that stays the same during an evening is marked, so that it is read once and then remembered there for five minutes at a time.
 *  Only what is needed goes along: nothing that says who asks. */
export const bodyOf = ({ system, user, most }, model) => ({
  model, max_tokens: most + (model === QUICK ? 0 : THOUGHT),
  system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
  messages: [{ role: 'user', content: user }],
  output_config: { effort: 'low' },
  ...(model === QUICK && { thinking: { type: 'disabled' } }),
});

/** @param {{policy:{checkUrl:Function, resolvePublic:Function}, where?:string}} o  where: for tests, which have a pretend one */
export function createClaude({ policy, where = WHERE }) {
  return {
    id: 'claude',
    says: 'Claude, with your own key',
    leaves: true, // what is asked leaves this computer
    ready: async ({ key, model }) => (!key ? { ok: false, why: 'There is no key yet.' } : !MODELS.some(({ id }) => id === model) ? { ok: false, why: 'Choose a model first.' } : { ok: true, why: '' }),
    /** @returns {Promise<{text:string, used:{in:number, cached:number, out:number}}>} rejects with a NoAnswer, which may carry `used` */
    async ask(question, { key, model, signal }) {
      const url = policy.checkUrl(where), address = await lookUp(policy, url.hostname);
      signal.throwIfAborted();
      // Of the two headers that take a key this one does not take the sign-in of a subscription, so nobody can use one here, not even by mistake.
      const { status, json } = await send(url, { address, signal, headers: { 'x-api-key': key, 'anthropic-version': VERSION }, body: bodyOf(question, model) });
      if (status !== 200) throw reasonOf(status, json?.error ?? {});
      if (json?.type !== 'message' || !Array.isArray(json.content)) throw new NoAnswer('refused', 'What came back was not an answer of Claude.');
      const used = usedOf(json.usage), stop = json.stop_reason, but = (why) => Object.assign(new NoAnswer('refused', why), { used });
      if (stop === 'refusal') throw but('Claude did not want to answer this one.');
      if (stop !== 'end_turn' && stop !== 'stop_sequence') throw but('The answer was cut off in the middle.');
      const text = json.content.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('');
      if (!text.trim()) throw but('Claude answered with nothing.');
      return { text, used };
    },
  };
}
