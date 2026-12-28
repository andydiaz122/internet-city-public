// Understands a remark and finds what somebody answers. Without a language model the rules read alone. With one the
// engine first works out what was written for these words and who would answer (offers.js); the model tells which of the things
// that count here were said, and takes one of the written replies or writes one line for that person (voice.js). It
// decides nothing else, and whatever goes wrong, the rules' own reading stands.
import { heardAs } from './private.js';
import { offersFor } from './offers.js';
import { readAs, readByRules, readUnsure } from './read.js';
import { askText, countsHere, factsOf, faultOf, roomText, understood } from './voice.js';

const freeze = Object.freeze;
/** A line of 25 words is about 40 pieces long. */
const MOST = 110;
/** While less than this share of the time is gone, a line that could not be said is asked for once more. */
const AGAIN = 0.5;

/** What never leaves the room: a sign (danger, stop, a machine, begging), a silence, and whatever is nobody's business. */
const staysHere = (talk, { sign, move }) => !!sign || move.act === 'silence' || !!heardAs(talk, move).private;

/** The reasons that an answer has heard. */
const reasonsIn = ({ reply, said }) => [...new Set([...(reply?.move.reason ? [reply.move.key] : []), ...(said ?? []).filter(({ reason }) => reason).map(({ key }) => key)])];
const hears = (told, key) => !!told && (told.reply?.move.key === key || !!told.said?.some((one) => one.key === key));
/** A move with what else was said in the same breath. */
const withAlso = (move, keys) => {
  const also = [...new Set([...(move.also ?? []), ...keys])].filter((key) => key !== move.key);
  return also.length ? { ...move, also } : move;
};

/** `ask` with a clock. It may take as long as it likes afterwards; nobody waits for it any more. */
async function within(ms, asked) {
  let timer;
  const slow = new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('The answer took too long.'), { word: 'slow' })), Math.max(0, ms)); });
  try { return await Promise.race([asked, slow]); } finally { clearTimeout(timer); }
}

/**
 * @param {object} o  `ask({ system, user, most })` puts a question to a language model and promises its text; leave it out and the rules
 *   read alone. `patience` in milliseconds, for everything together; `now` the clock; `rest` lets the page draw between two steps
 * @returns {{hear: (text: string, play: object) => Promise<{sign: string|null, move: object, reply: {who, text, asks}|{who, text, point}|null, by: 'rules'|'voice', sent: null|{system, user, answer: string|null, ms: number, error?: string, fault?: string, again?: object}}>}}
 *   `sent` is what the model was asked and what it said; `fault` why its line was not said; `again` the second question, where one was needed
 */
export function createListener({ ask = null, patience = 5000, now = () => performance.now(), rest = () => new Promise((ok) => { setTimeout(ok, 0); }) } = {}) {
  let room = null;
  /** The part of the question that stays the same while the same people talk about the same things. */
  const systemOf = (talk) => {
    if (room?.graph !== talk.graph) room = { graph: talk.graph, system: roomText(talk), facts: factsOf(talk), counts: new Set(countsHere(talk.graph).map(({ key }) => key)) };
    return room;
  };

  /**
   * Puts one remark to the model: once, once more when its own line could not be said, and once more when it has heard a reason that the rules have not.
   * `told` is what of its answers can be used, or null; `doubted` the reasons in it that were heard only once; `sent` everything that was asked and answered.
   */
  async function putTo({ text, play, offer, read, began }) {
    const { talk } = play, { system, facts } = systemOf(talk);
    /** One question. The replies may stand in another order, or a line of the model's own is given back to it. */
    async function put(from, refused) {
      const user = askText({ talk, events: play.events, text, offer: from, refused });
      const asked = now(), sent = { system, user, answer: null };
      try {
        const answer = String(await within(patience - (asked - began), ask({ system, user, most: MOST })));
        return { sent: { ...sent, answer, ms: Math.round(now() - asked) }, told: understood(answer, from, talk.graph) };
      } catch (error) { return { sent: { ...sent, ms: Math.round(now() - asked), error: error?.word ?? 'failed' }, told: null }; }
    }

    const first = await put(offer);
    const faultIn = (told) => (told?.who ? faultOf(told, { talk, offer, given: `${facts}\n${first.sent.user}` }) : null);
    let { told, sent } = first;
    const fault = faultIn(told);
    if (fault) {
      const again = now() - began < patience * AGAIN ? await put(offer, { ...told, fault }) : null;
      const still = again ? faultIn(again.told) : fault;
      told = still ? null : again.told;
      sent = { ...sent, fault, ...(again ? { again: { ...again.sent, ...(still ? { fault: still } : {}) } } : {}) };
    }
    const once = told ? reasonsIn(told).filter((key) => key !== read.move.key && !read.move.also?.includes(key)) : [];
    if (!once.length) return { told, doubted: once, sent: freeze(sent) };
    const turned = { ...offer, replies: [...offer.replies].reverse() }, again = await put(turned);
    return { told, doubted: once.filter((key) => !hears(again.told, key)), sent: freeze({ ...sent, again: again.sent }) };
  }

  async function hear(text, play) {
    const began = now();
    const { talk } = play, at = play.reading?.at ?? play.clock;
    const read = readByRules(text, play.scene);
    const byRules = (sent = null) => freeze({ ...read, reply: null, by: 'rules', sent });
    if (!ask || staysHere(talk, read)) return byRules();

    const steps = offersFor(text, talk, { at, move: read.move });
    let step = steps.next();
    while (!step.done) { await rest(); step = steps.next(); }
    const offer = step.value;
    if (!offer || (offer.near && !offer.replies.length)) return byRules();

    const { told, doubted, sent } = await putTo({ text, play, offer, read, began });
    if (!told) return byRules(sent);
    const byVoice = (move, reply) => freeze({ sign: null, move, reply: reply && freeze(reply), by: 'voice', sent });
    // A reason moves people. One that only the model has heard has to be heard twice, or somebody makes sure first.
    if (doubted.length && doubted.length === reasonsIn(told).length) return byVoice(readUnsure(text, play.scene, doubted[0]), null);
    const said = (told.said ?? []).map(({ key }) => key).filter((key) => !doubted.includes(key));
    if (told.reply && doubted.includes(told.reply.move.key)) return byVoice(readAs(text, play.scene, said), null);
    if (told.reply) return byVoice(withAlso(told.reply.move, said), { who: told.reply.who, point: told.reply.point, text: told.reply.text });
    // The rules had heard something: it was not meant when its written answer was there and did not fit, or when the model was asked for it and says no.
    // Just after something private only that reading says that this is another matter, so it stands: without it the words would count as private too.
    const denied = !talk.you.hush && (offer.known || (told.said && systemOf(talk).counts.has(read.move.key)));
    return byVoice(said.length ? readAs(text, play.scene, said) : denied ? offer.bare : read.move, { who: told.who, text: told.text, asks: offer.asks && /\?$/.test(told.text) });
  }
  return { hear };
}
