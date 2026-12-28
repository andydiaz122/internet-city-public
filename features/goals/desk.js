// The goal desk without its paper: what is asked, what is known, and what every click does. The sheets only draw what stands here.
// The vault is the only memory: every view is worked out anew from it, so what the visitor takes out of the vault is gone here too.
import { ChanceError, createChances, hundred } from './chances.js';
import { matchGoal } from './match.js';
import { answersWith, brier, newGoal, readGoal, recordOf, withLever, withNext, withTry, withoutTry } from './said.js';
import { compared, inOrder, piles } from './rows.js';

export const QUESTIONS = 6, OFFERS = 3, OWN_WORDS = 'own words'; // the entry for a goal that is not in the file
const FEW = 0.01; // fewer than one in a hundred: then a thousand are shown
const TWICE = 500; // ms: whoever clicks twice by habit means it once

/** @param {{me:object, now?:()=>number}} o  me: the vault, see src/app/me.js */
export function createDesk({ me, now = Date.now }) {
  let chances = null, files = null, names = [], trouble = '', proposed = {}, last = null, clicked = { what: '', at: -Infinity }, seen = new Map(), asks = new Map();
  const again = (what) => { const at = now(), soon = clicked.what === what && at - clicked.at < TWICE; clicked = { what, at }; return soon; };
  const listeners = new Set(), changed = () => { seen = new Map(); for (const fn of listeners) fn(); };
  const entries = () => me.all('goal').map((e) => ({ id: e.id, said: readGoal(e.value) })).filter((e) => e.said);
  const saidOf = (id) => entries().find((e) => e.id === id)?.said ?? null;
  for (const kind of ['goal', 'record']) me.on(kind, changed);

  const desk = {
    asked: { text: '', answer: null }, // what was typed at the desk, and what the city made of it. It stays here until a goal is chosen
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get state() { return chances ? 'there' : trouble ? 'missing' : 'coming'; },
    get trouble() { return trouble; },
    get files() { return files; },
    open({ careers, evidence }) {
      chances = createChances({ careers, evidence });
      files = { careers, evidence };
      names = careers.careers.map((c) => ({ id: c.id, names: [c.name, ...(c.names ?? [])] })); // always the same list: the matcher keeps its index with it
      trouble = ''; asks = new Map();
      changed();
    },
    fail(words) { trouble = words; changed(); },
    fresh: changed,
    propose(next) { proposed = next; changed(); },
    has: (id) => names.some((n) => n.id === id),
    goals: () => chances.goals(),
    nameOf: (id) => files?.careers.careers.find((c) => c.id === id)?.name ?? null,
    /** A step as the file has it: its `gate` says what kind of evidence there is, if any. */
    stepOf: (goal, step) => files?.careers.careers.find((c) => c.id === goal)?.steps.find((s) => s.id === step) ?? null,
    /** The goal the visitor has worked on last: { id, said, name }. name: the file's, never the typed words of a goal it knows. */
    get current() { const [e] = entries(); return e ? { ...e, name: desk.nameOf(e.said.goal) ?? e.said.words } : null; },

    // ---- the question at the desk ----
    type(text) { desk.asked = { text, answer: null }; },
    /** @returns {string|null} the goal it is, when there is no doubt. Words that are set apart never get beyond this line. */
    ask(text) {
      const answer = text.trim() ? matchGoal(text, names) : null;
      desk.asked = { text, answer };
      if (answer?.sure) return desk.choose(answer.sure.id); // never set for words that are set apart (match.js)
      changed();
      return null;
    },
    choose(id) {
      const words = desk.asked.text.trim() || desk.nameOf(id);
      desk.asked = { text: '', answer: null };
      me.put('goal', saidOf(id) ? { ...saidOf(id), words } : newGoal(words, id, now()), { source: 'you', id });
      return id;
    },
    none() { desk.asked = { ...desk.asked, answer: { sure: null, near: [], apart: null, nothing: true } }; changed(); },
    /** The goal in the visitor's own words, if it is the one that was just asked for: with the sentence for the next step. */
    get own() { const said = saidOf(OWN_WORDS); return said?.words === newGoal(desk.asked.text, null, 0).words ? said : null; },
    keepOwn(when, then) {
      const { text, answer } = desk.asked;
      if (answer?.nothing && text.trim()) me.put('goal', withNext(desk.own ?? newGoal(text, null, now()), when, then), { source: 'you', id: OWN_WORDS });
    },

    // ---- one goal ----
    /** Changes what the visitor has said about a goal. @param {(said:object)=>object} fn one of the changes in said.js */
    change(id, fn) { me.put('goal', fn(saidOf(id) ?? newGoal(desk.nameOf(id), id, now())), { source: 'you', id }); },
    /** Counts one thing to do in, or leaves it out again. */
    lever(id, lever, on) { if (!again(`lever ${lever}`)) desk.change(id, (said) => withLever(said, lever, on)); },
    forget(id) { last = null; me.remove('goal', id); },
    /** Everything the page of a goal shows. Kept until something changes, so that a page may ask as often as it likes. */
    view(id) {
      if (!seen.has(id)) seen.set(id, look(id));
      return seen.get(id);
    },
    /** Only the walk, without ranges and offers, for the list of all goals. null where the vault holds nonsense. */
    glance(id) { try { return chances.walk(id, known(id).given, { withRange: false }); } catch (error) { if (!(error instanceof ChanceError)) throw error; return null; } },
    /** A real try at a step. What the city had said before it is kept beside it. */
    tried(id, step, passed) {
      if (again('tried')) return;
      const before = desk.view(id), at = before.walk.steps.find((s) => s.id === step);
      const { entry } = me.put('record', recordOf({ goal: id, step, name: at.name, chance: at.chance?.middle ?? null, passed, now: now() }), { source: 'you' });
      last = { id, step, passed, record: entry.id, name: at.name };
      desk.change(id, (said) => withTry(said, step, passed));
    },
    /** The last try, while it can still be taken back. */
    lastTry: (id) => (last?.id === id && saidOf(id)?.own[last.step] ? last : null),
    takeBack() { if (!last) return; const { id, step, passed, record } = last; last = null; me.remove('record', record); desk.change(id, (said) => withoutTry(said, step, passed)); },
    get score() { return brier(me.all('record').map((e) => e.value)); },
  };

  /** What is known about the visitor for one goal, as chances.js wants it. What to ask depends only on where one starts, so it is worked out once. */
  function known(id, said = saidOf(id) ?? newGoal('', id, 0)) {
    const key = `${id} ${JSON.stringify(said.first)}`, ask = asks.get(key) ?? chances.ask(id, { first: said.first }), { answers, from } = answersWith(said, proposed, ask.inputs.map((i) => i.id));
    asks.set(key, ask);
    return { ask, answers, from, given: { first: said.first, answers, levers: said.levers, own: said.own } };
  }
  function look(id) {
    const said = saidOf(id) ?? newGoal('', id, 0), goal = chances.goals().find((g) => g.id === id);
    try {
      const { ask, answers, from, given } = known(id, said);
      const walk = chances.walk(id, given), plain = said.levers.length ? chances.walk(id, { ...given, levers: [] }, { withRange: false }) : walk;
      const share = walk.whole?.middle ?? walk.upTo, of = share !== null && share < FEW ? 1000 : 100, figures = hundred(walk, { of }), before = walk === plain ? figures : hundred(plain, { of });
      const told = walk.used.length > 0 || said.levers.length > 0 || Object.keys(said.own).length > 0;
      return { goal, said, ask, answers, from, walk, given, told, of, figures: inOrder(compared(before, figures), walk.chain), before: inOrder(before, plain.chain), piles: piles(figures, walk.chain), offers: offersFor(id, given, walk, of), wrong: null };
    } catch (error) {
      if (!(error instanceof ChanceError)) throw error;
      return { goal, said, wrong: error.message }; // a figure with something left out would be another figure: so there is none
    }
  }

  /** What one could do, the strongest of each kind first. more: so many more of the hundred get through, as counted from the figures. */
  function offersFor(id, given, walk, of) {
    const reach = (w) => w.whole?.middle ?? w.upTo, now = reach(walk), through = (w) => hundred(w, { of }).filter((f) => f.fate === 'through' || (w.whole === null && f.fate === 'unknown')).length, rows = files.evidence.levers;
    const about = (lever) => ({ family: lever, ...rows.find((r) => r.row === lever), id: lever }), taken = new Set(given.levers.map((l) => about(l).family));
    const chosen = given.levers.map((lever) => { const without = chances.walk(id, { ...given, levers: given.levers.filter((l) => l !== lever) }, { withRange: false }); return { ...told(lever, walk, without), more: through(walk) - through(without), on: true }; });
    if (now === null) return chosen;
    const found = [...new Map(walk.steps.flatMap((s) => s.levers).map((l) => [l.id, l])).keys()].filter((lever) => !given.levers.includes(lever)).map((lever) => { const after = chances.walk(id, { ...given, levers: [...given.levers, lever] }, { withRange: false }); return { ...told(lever, walk, after), gain: reach(after) - now, more: through(after) - through(walk), on: false }; });
    const best = [];
    for (const o of found.filter((f) => f.gain > 0).sort((a, b) => b.gain - a.gain)) if (!taken.has(about(o.id).family)) { taken.add(about(o.id).family); best.push(o); }
    return [...chosen, ...best].slice(0, Math.max(OFFERS, chosen.length));
    function told(lever, ...walks) { const l = walks.flatMap((w) => w.steps).flatMap((s) => s.levers).find((x) => x.id === lever) ?? { id: lever, do: lever, cost: '' }, { design = null } = about(lever); return { ...l, design }; }
  }
  return desk;
}
