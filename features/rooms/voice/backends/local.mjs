// The way to a model on this computer: the program llama-server of llama.cpp, which the visitor has started. The city asks nothing else on this
// computer. This is the one exception: one port, two paths, plain http to 127.0.0.1, and no other address, whatever the answer says.
import { NoAnswer, isPort } from '../rules.js';
import { send } from '../post.mjs';

const HERE = Object.freeze({ address: '127.0.0.1', family: 4 }), HEALTH = '/health', CHAT = '/v1/chat/completions';
const at = (port, path) => new URL(`http://127.0.0.1:${port}${path}`);
const nobody = (port) => `Nothing answers at port ${port} on this computer. Is the program running?`;
const stranger = (port) => `Something answers at port ${port} on this computer, but it does not behave like llama-server. Nothing was said to it.`;

const count = (n) => (Number.isInteger(n) && n > 0 ? n : 0);
/** What was read, what of it was still remembered, and what was written. */
function usedOf({ usage, timings } = {}) {
  const all = count(usage?.prompt_tokens), cached = Math.min(all, count(timings?.cache_n ?? usage?.prompt_tokens_details?.cached_tokens));
  return { in: all - cached, cached, out: count(usage?.completion_tokens) };
}

export function createLocal() {
  /** Is it there, and is it what it should be? Some other program may have taken the port, and that gets no word of a talk. */
  async function ready({ port }, { signal }) {
    if (!isPort(port)) return { ok: false, why: 'A port is a number between 1024 and 65535.' };
    try {
      const { status, json } = await send(at(port, HEALTH), { address: HERE, method: 'GET', signal });
      if (status === 200 && json?.status === 'ok') return { ok: true, why: '' };
      if (status === 503 && /loading/i.test(json?.error?.message ?? '')) return { ok: false, why: 'The program is there and still loads its model. Try again in a minute.' };
      return { ok: false, why: stranger(port) };
    } catch (error) {
      if (signal.aborted) throw signal.reason;
      return { ok: false, why: error.code === 'unreached' ? nobody(port) : stranger(port) };
    }
  }
  return {
    id: 'local',
    says: 'A model on this computer',
    leaves: false,
    ready,
    async ask({ system, user, most }, { port, signal }) {
      const { ok, why } = await ready({ port }, { signal });
      if (!ok) throw new NoAnswer('off', why);
      const { status, json } = await send(at(port, CHAT), { address: HERE, signal, body: {
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        max_tokens: most, stream: false, cache_prompt: true, chat_template_kwargs: { enable_thinking: false }, // thinking aloud would take the six seconds
      } });
      if (status === 401) throw new NoAnswer('refused', 'That program wants a key of its own. Start it without --api-key.');
      if (status === 503 || status === 429) throw new NoAnswer('busy', 'The model on this computer has too much to do at the moment.');
      const choice = json?.choices?.[0], text = choice?.message?.content;
      if (status !== 200 || typeof text !== 'string') throw new NoAnswer('refused', status === 400 ? 'The model on this computer did not take the question. It may be too long for it.' : 'What came back was not the answer of a model.');
      const used = usedOf(json), but = (words) => Object.assign(new NoAnswer('refused', words), { used });
      if (choice.finish_reason === 'length') throw but('The answer was cut off in the middle.');
      if (!text.trim()) throw but('The model on this computer answered with nothing.');
      return { text, used };
    },
  };
}
