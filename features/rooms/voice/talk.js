// The page's end of the line to the way to a language model. It knows what is on, asks one question at a time, and never leaves anybody
// waiting: a line that breaks, or a city that is gone, is an answer too. What it says and hears stands at the head of line.mjs.
import { LIMITS, NoAnswer, WORDS } from './rules.js';
import { leftOut } from './words.js';

const AGAIN = [500, 1000, 2000, 4000, 8000], PATIENCE = LIMITS.wait + 3000; // ms: the server gives up first and knows why
const GONE = 'The city does not answer.';
const clock = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** @param {{talk:()=>WebSocket|undefined}} o  talk: opens a line to the server half of the rooms. Where there is none, the voice stays off */
export function createVoice({ talk }) {
  const waiting = new Map(), listeners = new Set();
  let line = null, look = null, tries = 0, n = 0, missing = ''; // missing: what was left out of the last question

  function change(next) {
    look = next;
    for (const fn of [...listeners]) try { fn(); } catch (error) { console.error(error); }
  }
  function hear({ data }) {
    const said = JSON.parse(data);
    if (said.voice) { tries = 0; change(said.voice); } else waiting.get(said.id)?.(said);
  }
  function dial() {
    const mine = talk();
    if (!mine) return;
    line = mine;
    mine.addEventListener('message', hear);
    mine.addEventListener('close', () => {
      if (line !== mine) return;
      line = null;
      for (const answer of [...waiting.values()]) answer({ error: 'off', why: GONE, wrong: GONE });
      if (look) change(null);
      setTimeout(dial, AGAIN[Math.min(tries++, AGAIN.length - 1)]);
    });
  }
  /** Says something to the server half. @returns {Promise<object>} its answer, or one that says that there is none */
  const say = (words) => new Promise((ok) => {
    if (line?.readyState !== 1) { ok({ error: 'off', why: GONE, wrong: GONE }); return; }
    const id = ++n, end = (answer) => { clearTimeout(patience); waiting.delete(id); ok(answer); };
    const patience = setTimeout(end, PATIENCE, { error: 'slow', why: GONE, wrong: GONE });
    waiting.set(id, end);
    line.send(JSON.stringify({ ...words, id }));
  });

  dial();
  return {
    /** off: nobody may be asked. ready: ask. quiet: it has failed three times, so for ten minutes only the written lines answer. */
    get state() { return look?.state ?? 'off'; },
    /** One line for whoever sits in a room, or '' when there is nothing to say. */
    get says() { return look?.state === 'quiet' ? `The language model has failed three times. Until ${clock(look.until)} only the written lines answer.` : missing; },
    /** Everything the page of the voice shows, or null while there is no line. See look() in door.mjs. */
    get look() { return look; },
    /** @param {{system:string, user:string, most:number}} question  @returns {Promise<string>} rejects with a NoAnswer: `word` is off, busy, slow, refused or full */
    async ask({ system, user, most }) {
      const { text, error, why, left } = await say({ ask: 'voice', system, user, most });
      missing = leftOut(left);
      if (typeof text === 'string') return text;
      throw new NoAnswer(WORDS.includes(error) ? error : 'refused', why ?? GONE);
    },
    say,
    /** @param {()=>void} fn whenever something is different  @returns {()=>void} stops it */
    on(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}
