// The narrow door: everything that goes to a language model goes through here, one question at a time, and only while the visitor wants it.
// For each question, in this order: may it go at all? is it within the limits? what has to stay here? it is written down that it goes; may it
// still go? then it goes. What is on and what the key is stands in the vault and is looked up there every time, so nothing here can be out of date.
import { createClaude } from './backends/claude.mjs';
import { createLocal } from './backends/local.mjs';
import { createLedger } from './ledger.mjs';
import { isUnfit, leaveOut } from './net.js';
import { LIMITS, MINUTE, NoAnswer, choiceOf, readAnswer, readKey, readQuestion, readSettings } from './rules.js';
import { trialQuestion } from './trial.js';

const NOTE = 'rooms/voice', COUNTED = ['you', 'walking'], TYPED = [...COUNTED, 'practice']; // sources: whoever takes one of these out does not want to find their words in the last questions either
const PAUSED = 'What you tell the city is paused in your vault, so it cannot keep this. Let it go on there first.';
const UNWRITTEN = 'Your vault could not write that down. It holds until you close the city.';
const OFF = 'The voice is off.', TAKEN_BACK = 'You changed something in the middle of this question, so its answer does not count.';

/**
 * @param {{vault:()=>Promise<object>, policy:object, log:(text:string)=>void, cast?:string[]}} o  cast: the names of the invented people
 * @param {{now?:()=>number, limits?:object, where?:string}} more  for tests, which have a clock, a patience and a pretend Anthropic of their own
 */
export function createDoor({ vault: openVault, policy, log, cast = [] }, { now = Date.now, limits: others = {}, where } = {}) {
  const limits = { ...LIMITS, ...others }, backends = { claude: createClaude({ policy, where }), local: createLocal() }, ledger = createLedger({ now });
  const running = new Set(), listeners = new Set(); // running: questions that are on their way
  let box = null, opening = null, unhear = () => {}, closed = false;
  let moments = [], failures = 0, quietUntil = 0, waker = null, last = [], number = 0, told = '';
  let heard = []; // names that were said in a room and that the vault does not know

  // ---- what is so ----
  function open() {
    if (closed) return Promise.reject(new NoAnswer('off', 'The city is closing.')); // an old line must not write into a vault that was just emptied
    opening ??= openVault().then((vault) => { if (!closed) { box = vault; unhear = vault.onNews(hear); } return vault; }, (error) => { opening = null; throw error; });
    return opening;
  }
  const settings = () => readSettings(box?.all('note').find(({ id }) => id === NOTE)?.value), pass = () => box?.all('pass')[0] ?? null;
  /** Who exactly would answer. With another key it is somebody else, too; the key itself is not in it, only since when there is one. */
  const whom = (s) => (s.way === 'claude' ? `${choiceOf(s)} ${pass()?.at}` : choiceOf(s));
  /** Everything a page may know. The key is not among it, only since when there is one, and neither is the name, only whether the vault has one. */
  function look() {
    const s = settings(), key = pass(), can = s.way === 'local' || (s.way === 'claude' && Boolean(key)), quiet = quietUntil > now();
    const state = !box || !s.on || !can ? 'off' : quiet ? 'quiet' : 'ready';
    return { state, shut: !box, until: state === 'quiet' ? quietUntil : null, way: s.way, on: s.on, model: s.model, port: s.port, limit: s.limit, tried: s.tried !== '' && s.tried === choiceOf(s), named: Boolean(box?.one('name')), key: key ? { at: key.at } : null, today: ledger.today(box), texts: last.length };
  }
  function tell() {
    if (closed) return;
    const state = look(), text = JSON.stringify(state);
    if (text === told) return;
    told = text;
    for (const fn of listeners) fn(state);
  }
  /** Something has changed in the vault: by a page, by the city, or because everything is forgotten. */
  function hear({ put = [], removed = [], takenOut, everything }) {
    const mine = [...put, ...removed].some(({ kind, id }) => ['pass', 'sent', 'name'].includes(kind) || (kind === 'note' && id === NOTE));
    const gone = everything || TYPED.includes(takenOut) || removed.some(({ kind }) => kind === 'episode'); // an evening goes, and what was asked on it stands among the last questions
    if (!mine && !takenOut && !gone) return;
    if (gone) { last = []; heard = []; }
    if (everything || COUNTED.includes(takenOut)) ledger.forget();
    const s = settings();
    for (const one of running) if (everything || (one.whom && (one.whom !== whom(s) || (!one.trial && !s.on)))) one.stop(new NoAnswer('off', TAKEN_BACK));
    tell();
  }

  // ---- what the visitor chooses ----
  const written = (vault) => vault.flush().then(() => ({ ok: true }), () => ({ wrong: UNWRITTEN }));
  /** @param {{off?:boolean}} [o]  off: this has to work also while the vault takes nothing new. Without the note the voice is off
   *  @returns {Promise<{ok:true}|{wrong:string}>} */
  async function keep(vault, next, { off = false } = {}) {
    if (vault.put({ kind: 'note', source: 'you', id: NOTE, value: next })) return written(vault);
    if (!off) return { wrong: PAUSED };
    vault.remove('note', NOTE);
    return written(vault);
  }
  async function set({ way, on, model, port, limit }) {
    const vault = await open(), before = settings(), wish = readSettings({ way, on, model, port, limit }, before), choice = choiceOf(wish);
    if ((way !== undefined && wish.way !== way) || (model !== undefined && wish.model !== model)) return { wrong: 'That is not one of the choices.' };
    if (port !== undefined && wish.port !== port) return { wrong: 'A port is a number between 1024 and 65535.' };
    if (limit !== undefined && wish.limit !== limit) return { wrong: `Choose a number between 1 and ${limits.dayMost}.` };
    if (on === true) {
      if (!choice) return { wrong: 'Choose first who should answer.' };
      if (wish.tried !== choice) return { wrong: 'Say one sentence to Margo first. Then you know what leaves and what comes back.' };
      const { ok, why } = await backends[wish.way].ready({ ...wish, key: pass()?.value.key }, { signal: AbortSignal.timeout(limits.wait) }).catch(() => ({ ok: false, why: 'Nobody answered in time.' }));
      if (!ok) return { wrong: why };
      if (JSON.stringify(settings()) !== JSON.stringify(before)) return { wrong: 'Something was changed in the meantime. Look at it once more.' }; // whoever has said "off" while it was being looked for means it
    }
    if (on !== undefined || choice !== choiceOf(before)) { failures = 0; quietUntil = 0; }
    return keep(vault, { ...wish, on: wish.on && wish.tried === choice }, { off: on === false || way === 'off' }); // somebody else would answer: that has to be tried before it is on
  }
  /** With another key, or with none, whatever was tried with the old one does not count. A model on this computer needs none. */
  const untried = (s) => (s.way === 'claude' ? { ...s, on: false, tried: '' } : s);
  async function putKey(text) {
    const { key, wrong } = readKey(text);
    if (wrong) return { wrong };
    const vault = await open();
    if (!vault.put({ kind: 'pass', source: 'you', value: { key } })) return { wrong: PAUSED };
    failures = 0;
    quietUntil = 0;
    return keep(vault, untried(settings()));
  }
  /** The key goes, and with it the voice it was for: whoever puts in another one later is asked again. */
  async function takeKey() {
    const vault = await open(), s = settings();
    vault.remove('pass', 'pass');
    return s.way === 'claude' ? keep(vault, untried(s), { off: true }) : written(vault);
  }

  // ---- one question ----
  async function go(one, asked, signal) {
    const vault = await open().catch((error) => { throw error instanceof NoAnswer ? error : new NoAnswer('off', 'Your vault is shut, so the voice stays off.'); });
    signal.throwIfAborted();
    const s = look(), backend = backends[s.way], key = pass()?.value.key ?? '';
    if (!backend || (!one.trial && s.state === 'off')) throw new NoAnswer('off', OFF);
    if (backend.leaves && !key) throw new NoAnswer('off', 'There is no key yet.');
    if (one.trial && vault.sources().some(({ source, paused }) => source === 'you' && paused)) throw new NoAnswer('off', PAUSED); // that it was tried could not be kept
    if (!one.trial && s.state === 'quiet') throw new NoAnswer('busy', 'It has failed three times, so nothing is asked for a while.');
    const question = readQuestion(asked);
    if (!question) throw new NoAnswer('refused', 'That was no question, or it was too long.');
    moments = moments.filter((at) => at > one.at - MINUTE);
    if (moments.length >= limits.minute) throw new NoAnswer('busy', `There were ${limits.minute} questions within one minute. The next ones have to wait.`);
    if (s.today.asked >= s.limit) throw new NoAnswer('full', `The limit that you have set is reached: ${s.limit} a day.`);
    moments = [...moments, one.at];
    one.whom = whom(s);
    const { system, user, left, heard: names } = leaveOut(question, { name: vault.one('name') ?? '', heard, cast, secrets: [key] });
    heard = names;
    const listed = ledger.asks(vault, { leaves: backend.leaves, letters: system.length + user.length });
    if (backend.leaves && !(listed && await vault.flush().then(() => true, () => false))) throw new NoAnswer('off', 'It could not be written down that something leaves this computer. So nothing left.');
    signal.throwIfAborted();
    Object.assign(one, { n: ++number, leaves: backend.leaves, left });
    last = [{ n: one.n, at: one.at, way: s.way, model: backend.leaves ? s.model : '', trial: one.trial, system, user, left, answer: null, why: null, ms: null }, ...last].slice(0, limits.last);
    const { text, used } = await backend.ask({ system, user, most: question.most }, { key, model: s.model, port: s.port, signal });
    const answer = readAnswer(text);
    if (!answer || isUnfit(text, { secrets: [key] })) throw Object.assign(new NoAnswer('refused', 'What came back could not be used.'), { used });
    return { text: answer, used };
  }
  /** It has an end, a good one or a bad one: that is noted beside the question, and three bad ones in a row bring ten quiet minutes. */
  function ended(one, { answer = null, why = null, used = null, blame = false }) {
    if (one.n) last = last.map((entry) => (entry.n === one.n ? { ...entry, answer, why, ms: now() - one.at } : entry));
    if (used && box && !closed) ledger.used(box, { leaves: one.leaves, used, asked: one.at });
    if (answer !== null) failures = 0;
    if (blame && ++failures >= limits.failures) {
      failures = 0;
      quietUntil = now() + limits.quiet;
      clearTimeout(waker);
      waker = setTimeout(tell, limits.quiet + 20);
      waker.unref();
      log(`rooms: the voice has failed ${limits.failures} times in a row and is quiet for ${Math.round(limits.quiet / MINUTE)} minutes`);
    }
    tell();
  }
  /** What nobody expected. The words of such an error may hold a piece of what was asked, so only its kind and its place are written down. */
  function strange(error) {
    const [place = 'a place nobody knows'] = String(error?.stack ?? '').replace(String(error?.message ?? ''), '').match(/[\w.-]+\.m?js:\d+/) ?? [];
    log(`rooms: the voice stumbled at ${place}`);
    return new NoAnswer('refused', 'Something went wrong in the city.');
  }
  /** Asks. One page asks one thing at a time: a newer question takes the place of the older.
   *  @param {object} page whoever asks; the same object each time  @returns {Promise<{text:string, ms:number, left:object[]}>} rejects with a NoAnswer */
  async function ask(page, asked, { trial = false } = {}) {
    const control = new AbortController(), { signal } = control, one = { at: now(), trial, whom: '', n: 0, left: [], leaves: false, stop: (reason) => control.abort(reason) };
    page.running?.stop(new NoAnswer('busy', 'A newer question has taken the place of this one.'));
    page.running = one;
    running.add(one);
    const clock = setTimeout(() => one.stop(new NoAnswer('slow', `There was no answer within ${Math.round(limits.wait / 1000)} seconds.`)), limits.wait);
    const stopped = new Promise((_, no) => { signal.addEventListener('abort', () => no(signal.reason), { once: true }); });
    stopped.catch(() => {});
    try {
      const { text, used } = await Promise.race([go(one, asked, signal), stopped]);
      ended(one, { answer: text, used });
      if (trial && box && !closed && whom(settings()) === one.whom) await keep(box, { ...settings(), tried: choiceOf(settings()) });
      return { text, ms: now() - one.at, left: one.left };
    } catch (error) {
      const reason = error instanceof NoAnswer ? error : strange(error);
      ended(one, { why: reason.message, used: reason.used, blame: one.n > 0 && !trial && (!signal.aborted || reason.word === 'slow') });
      throw reason;
    } finally {
      clearTimeout(clock);
      running.delete(one);
      if (page.running === one) page.running = null;
    }
  }

  return {
    look, set, putKey, takeKey, ask,
    /** One sentence to Margo. It may be said before anything is on, and only this sentence can go out then. */
    trial(page, text) { const asked = trialQuestion(text); return asked ? ask(page, asked, { trial: true }) : Promise.reject(new NoAnswer('refused', 'There was nothing to say in that.')); },
    /** The last questions with their answers, the newest first. They stand in no file and are gone when the city closes. */
    last: () => last,
    open: () => open().then(tell, () => {}), // that a vault is shut is told by look()
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    close() {
      closed = true;
      for (const one of running) one.stop(new NoAnswer('off', 'The city is closing.'));
      unhear();
      clearTimeout(waker);
      listeners.clear();
      last = [];
      heard = [];
      box = null;
    },
  };
}
