// The goal desk: which steps lead to a goal, and how many of 100 people with these answers get through. The published shares come from
// careers.json, the worth of an answer from evidence.json; gates.js does the arithmetic. Nothing here is guessed: a step that nobody has
// counted ends the chain, and an answer without evidence for a step does not move it.
import { inverse, normal, pass, range, setBars, weigh } from './gates.js';

export class ChanceError extends Error { constructor(code, message) { super(message); this.name = 'ChanceError'; this.code = code; } }
const fail = (code, message) => { throw new ChanceError(code, message); };

/** Overlaps and caps stand in evidence.json and can be set here too. */
export const TUNING = Object.freeze({
  common: 0, commonRange: [0, 0], // how much of what nobody knows about a person counts at every step. The study has .3 and .1 to .5: better by .1 of 100, but only with 0 no better answer ever lowers a later step
  draws: 200, group: 100, reliability: 0.8,
  likeness: { examination: 0.8, other: 0.3 }, // of two tries of one person, where no repeaters' rate is published
  near: 0.77, nearSpread: 0.05, // a link borrowed from a neighbouring kind of step counts less and is less sure (method.md, section 2)
});
const FURTHEST = 3, ABSURD = 6; // standard deviations: beyond the first no answer says more, beyond the second somebody has sent something else, such as per cent

// ---- questions in plain words. A row that is not here is asked by its name ----
const SELF = 'Compare yourself with people who start the same way. 0 is the middle, 1 is above 84 of 100, -1 is above 16 of 100.';
const HOW = { self: SELF, test: `Only a real result, as a place among those who took it. Leave it out if there is none. ${SELF.slice(SELF.indexOf('0 is'))}`, record: `Only what is on paper. ${SELF.slice(SELF.indexOf('0 is'))}` };
const ASK = {
  perseverance_academic: 'When a course gets dull or hard, do you keep working at it?', g_academic: 'How did you do in a general ability test?', interest_fit_perf: 'How well does this field fit what you like to do?',
  goals_retention: 'How much do you want this very course, and do you see what it is for?', interest_turnover: 'How much do you like the daily work itself?', mcat_step1: 'How did you do in a practice examination of the same kind?',
  c_training: 'When you learn a job, are you careful and prepared?', e_training: 'When you learn with others, do you speak up and take part?', o_training: 'Do you like to learn new things and new ways?', interest_training: 'How much does the subject of this training interest you?',
  c_job_context: 'At work, do you keep promises and finish on time?', work_sample: 'How did a trial task of this job go, judged by somebody who knows the work?', job_knowledge: 'How did you do in a knowledge test of this trade?', g_job_2024: 'How did you do in a general ability test?', interest_job: 'How much do you like the tasks of this job?',
  e_promotion: 'Do you find it easy to speak to people and in groups?', leader_c: 'Do people rely on you to plan things and finish them?', biz_success_matched: 'Do you take the first step, bear a risk and go on after a setback?', biz_human_capital: 'How much training and experience do you have in the trade of your business?',
  dt_creative: 'How many different ideas did you find in a test of ideas?', practice_music: 'How many hours have you practised, compared with others at your stage?',
};

// ---- never used: the words of evidence.json, neverUse, and a few other words for the same things ----
const SMALL = new Set('a an and any as at by for from of or in on the to also above them moods predictor stand ins information life'.split(' '));
const SAME = 'male female man woman men women ethnicity nationality citizenship citizen disabled illness ill pregnant married children parents birthday birthdate photo surname zip religious party'.split(' ');
const wordsOf = (id) => String(id).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
const forbiddenWords = (rows) => new Set([...SAME, ...rows.filter((q) => !/^any score/.test(q.what)).flatMap((q) => wordsOf(q.what.replace(/guessed from.*$/, '').replace(/a legal.*$/, ''))).filter((w) => !SMALL.has(w))]);

/** Whole people of 100, or of 1,000, or one in so many: never more exact than the figures are. "100 of 100" only when nothing lies ahead any more. */
export const people = (share) => (share >= 1 ? '100 of 100' : share >= 0.0095 ? `${Math.min(99, Math.round(100 * share))} of 100` : share >= 0.00095 ? `${Math.round(1000 * share)} of 1,000` : share < 0.00001 ? 'fewer than 1 in 100,000' : `1 in ${Number((1 / share).toPrecision(1)).toLocaleString('en-US')}`);
const isShare = (x) => x > 0 && x < 1;
const SAID = new Set(['first', 'answers', 'levers', 'own']); // all that can be said about a visitor

/** @param {{careers:object, evidence:object, tuning?:object}} o  careers: careers.json, evidence: evidence.json of the study, both as objects */
export function createChances({ careers, evidence, tuning = {} } = {}) {
  if (!Array.isArray(careers?.careers) || !Array.isArray(careers.sources)) fail('data', 'The file of careers is missing or damaged.');
  if (!Array.isArray(evidence?.gateMap) || !Array.isArray(evidence.effects) || !evidence.combining) fail('data', 'The file of evidence is missing or damaged.');
  for (const key of Object.keys(tuning)) if (!(key in TUNING) && !['unknownOverlap', 'cap', 'points'].includes(key)) fail('tuning', `There is no setting called ${key}.`);
  const set = { ...TUNING, unknownOverlap: evidence.combining.unknownOverlap, cap: evidence.combining.capOnR, ...tuning };
  const goalsById = new Map(careers.careers.map((c) => [c.id, c])), effects = new Map(evidence.effects.map((e) => [e.id, e]));
  const rows = new Map(evidence.gateMap.map((g) => [g.gate, g.predictors])), inputs = new Map([...rows.values()].flat().map((p) => [p.row, p]));
  const levers = new Map(evidence.levers.map((l) => [l.row, l])), course = evidence.leverRule.jobSearchCourse;
  if (course) levers.set(course.row, { row: course.row, do: 'Take a course in looking for work', family: 'looking for work', gates: ['hiring'], odds: course.use.middle, costForVisitor: 'some days', design: 'experiment' });
  const shown = new Set(evidence.showOnly.flatMap((s) => s.refs ?? [])), known = new Map(evidence.combining.known.flatMap((k) => [[`${k.a} ${k.b}`, k.r], [`${k.b} ${k.a}`, k.r]]));
  const never = forbiddenWords(evidence.neverUse), isNever = (id) => wordsOf(id).some((w) => never.has(w));
  for (const id of inputs.keys()) if (isNever(id) || shown.has(id)) fail('never', `The evidence uses an input that must not be used: ${id}`);
  const overlap = (a, b) => known.get(`${a.id} ${b.id}`) ?? set.unknownOverlap[a.kind === b.kind ? 'same' : 'different'];

  const goalOf = (id) => goalsById.get(id) ?? fail('goal', `There is no goal called ${id}.`);
  const sourceOf = (i) => { const s = careers.sources[i]; return s && { title: s[0], url: s[1], year: s[2], opened: s[4] !== 0 }; };

  // ---- what the visitor said, checked ----
  function checked(given, goal) {
    if (given === null || typeof given !== 'object' || Array.isArray(given)) fail('input', 'What the visitor said is an object with first, answers, levers and own.');
    for (const key of Object.keys(given)) if (!SAID.has(key)) fail('input', `Nothing about a visitor is called ${key}.`); // a slip of the pen would otherwise show the published share as if it were theirs
    const { first = {}, answers = {}, levers: chosen = [], own = {} } = given, z = {}, aside = [];
    for (const [id, value] of Object.entries(answers)) {
      if (shown.has(id)) { aside.push(id); continue; }
      if (isNever(id)) fail('never', `The city never uses this: ${id}.`);
      if (!inputs.has(id)) fail('input', `There is no question called ${id}.`);
      if (value === null || value === undefined) continue; // skipped: as if it had not been asked
      if (typeof value !== 'number' || !(Math.abs(value) <= ABSURD)) fail('input', `An answer is a number of standard deviations, from -${FURTHEST} to ${FURTHEST}: ${id}.`);
      z[id] = Math.min(FURTHEST, Math.max(-FURTHEST, value));
    }
    for (const id of chosen) if (!levers.has(id)) fail('lever', `There is nothing to do called ${id}.`);
    for (const [id, record] of Object.entries(own)) if (!goal.steps.some((s) => s.id === id) || !(Number.isInteger(record?.tries) && record.tries >= 0 && Number.isInteger(record.passed ?? 0) && (record.passed ?? 0) >= 0 && (record.passed ?? 0) <= record.tries)) fail('own', `An own record is { tries, passed } at a step of this goal: ${id}.`);
    for (const [id, value] of Object.entries(first)) {
      if (id !== 'start' && !goal.steps.some((s) => s.id === id) && isNever(id)) fail('never', `The city never uses this: ${id}.`); // 'law-school' is a step, not a question about the visitor's school
      if (id === 'start' ? !goal.steps.some((s) => s.id === value && !s.side) : !goal.steps.some((s) => s.id === id && s.groups?.some((g) => g.id === value))) fail('first', `This is no choice at ${goal.name}: ${id}, ${value}.`);
    }
    return { first, z, aside, chosen: [...new Set(chosen)], own };
  }

  // ---- a step with the group that fits: the share in the end, single tries, what is counted ----
  function sized(step, first) {
    const group = step.groups?.find((g) => g.id === first[step.id]);
    if (!group) return { step, share: step.share ?? null, try1: step.first ?? null, again: step.again ?? null };
    if (step.first == null) return { step, group, share: step.share == null ? null : group.pass, try1: null, again: null };
    // a group is counted at the first try: later tries help it by as much as they help everybody, in standard deviations
    return { step, group, try1: group.pass, again: group.again ?? step.again ?? null, share: step.share == null ? null : normal(inverse(group.pass) + inverse(step.share) - inverse(step.first)) };
  }
  function shiftAt(step, share, chosen) { // the rule of evidence.json, leverRule: the largest of each family, added, not above the stop
    if (!step.gate) return { shift: 0, counted: [] };
    const best = new Map();
    for (const l of chosen.map((id) => levers.get(id))) {
      if (!l.gates.includes(step.gate)) continue;
      const shift = l.odds ? inverse(share * l.odds / (1 - share + share * l.odds)) - inverse(share) : l.shiftInSD;
      if (shift > (best.get(l.family)?.shift ?? 0)) best.set(l.family, { id: l.row, shift });
    }
    const list = [...best.values()], sum = list.reduce((a, l) => a + l.shift, 0);
    return { shift: Math.min(0.5, sum) * (step.near ? set.near : 1), counted: list.map((l) => l.id) };
  }
  function worth(step, group, z) { // the answers that count at this step
    const list = (rows.get(step.gate) ?? []).filter((p) => p.row in z && !step.not?.includes(p.row)), use = group?.score ? [] : list; // a score already contains what works through grades
    const w = weigh(use.map((p) => ({ id: p.row, kind: p.kind, test: p.kind === 'test', r: p.rUse * (step.near ? set.near : 1), sd: p.sdUse + (step.near ? set.nearSpread : 0) })), overlap, set.cap);
    return { ...w, inScore: group?.score ? list.map((p) => p.row) : [] };
  }

  // ---- steps that may be multiplied stand in one row; an unknown step or another unit begins a new one ----
  function rowsOf(ahead) {
    const out = [];
    for (const s of ahead) {
      const last = out.at(-1);
      if (s.share === null || s.step.side) out.push({ steps: [s], shut: true });
      else if (last && !last.shut && last.steps[0].step.per === s.step.per) last.steps.push(s);
      else out.push({ steps: [s] });
    }
    return out;
  }
  /** One row of steps for this visitor: middle, and the range if wanted. */
  function reckon(steps, said, wantRange) {
    const list = steps.map((s) => { const w = worth(s.step, s.group, said.z), base = s.share ?? s.try1, tries = isShare(s.again) && isShare(s.try1) && s.share > s.try1; return { s, w, base, lever: shiftAt(s.step, base, said.chosen), failed: said.own[s.step.id]?.tries ?? 0, gate: { first: tries ? s.try1 : base, again: tries ? s.again : null, end: tries ? s.share : null, likeness: set.likeness[s.step.gate === 'examination' ? 'examination' : 'other'], R: w.R, sd: w.sd } }; });
    const kindOf = (id) => ({ id, kind: inputs.get(id).kind }), pairs = (a, b) => Object.entries(a.weights).reduce((sum, [i, x]) => sum + Object.entries(b.weights).reduce((t, [j, y]) => t + x * y * (i === j ? 1 : overlap(kindOf(i), kindOf(j))), 0), 0);
    const together = list.map((a, i) => list.map((b, j) => (i === j ? a.w.R ** 2 : pairs(a.w, b.w)))), known2 = list.map(({ w }) => Object.entries(w.weights).reduce((sum, [id, x]) => sum + x * said.z[id], 0));
    const way = setBars(list.map((l) => l.gate), together, { common: set.common, points: set.points }), o = { shift: list.map((l) => l.lever.shift), failed: list.map((l) => l.failed) };
    const me = pass(way, known2, o); let told = false;
    const middle = list.map((l, g) => { told = (told && set.common > 0) || l.w.R > 0 || l.lever.shift > 0 || l.failed > 0; return told ? me.gates[g] : { first: l.gate.first, end: l.base }; }); // nothing told that counts here: the published share itself, to the last digit
    const ends = wantRange && range(list.map((l, g) => ({ ...l.gate, own: way.bars[g].own, sit: way.bars[g].sit })), together, list.map((l, g) => (l.w.R ? known2[g] / l.w.R : 0)), { common: set.commonRange, reliability: set.reliability, group: set.group, draws: set.draws, points: set.points, ...o });
    const around = (m, r) => ({ low: r ? Math.min(m, r.low) : null, middle: m, high: r ? Math.max(m, r.high) : null });
    return { steps: list.map((l, g) => ({ ...l, chance: around(middle[g].end, ends && ends.gates[g]), try1: middle[g].first })), whole: around(middle.reduce((p, m) => p * m.end, 1), ends && ends.whole), crowd: list.reduce((p, l) => p * l.base, 1) };
  }

  function lay(goal, said, wantRange) { // the whole way, without words
    const from = said.first.start ? goal.steps.findIndex((s) => s.id === said.first.start) : 0;
    const done = (s) => (said.own[s.id]?.passed ?? 0) > 0, ahead = goal.steps.slice(from).filter((s) => !done(s)).map((s) => sized(s, said.first));
    const main = ahead.filter((s) => !s.step.side), behind = goal.steps.filter((s, i) => i < from || done(s)).map((s) => s.id);
    if (!main.length) return { order: [], chain: [], whole: { low: 1, middle: 1, high: 1 }, reach: 1, crowd: 1, unknown: [], broken: false, done: behind }; // every step is behind the visitor
    const blocks = rowsOf(main).map((r) => ({ ...r, ...(r.steps[0].share !== null || r.steps[0].try1 !== null ? reckon(r.steps, said, wantRange) : { blank: true }) }));
    const sides = ahead.filter((s) => s.step.side).map((s) => (s.share !== null || s.try1 !== null ? reckon([s], said, wantRange).steps[0] : { s })), found = new Map([...blocks.flatMap((b) => (b.blank ? [{ s: b.steps[0].s ?? b.steps[0] }] : b.steps)), ...sides].map((r) => [r.s.step.id, r]));
    const open = blocks[0] && !blocks[0].shut ? blocks[0] : null, broken = blocks.length !== 1 || !open;
    const unknown = blocks.slice(open ? 1 : 0).filter((b, i) => b.shut || i === 0).map((b) => (b.steps[0].s ?? b.steps[0]).step.id);
    return { order: ahead.map((s) => found.get(s.step.id)), chain: open ? open.steps.map((r) => r.s.step.id) : [], whole: broken ? null : open.whole, reach: open ? open.whole.middle : 1, ends: open ? open.whole : null, crowd: broken ? null : open.crowd, unknown, broken, done: behind };
  }

  // ---- words: what each answer changed ----
  function reasons(goal, said, way) {
    const main = way.order.filter((r) => !r.s.step.side), beside = way.order.filter((r) => r.s.step.side), used = [], left = [];
    const counts = (list, id) => list.some((r) => r.w && id in r.w.weights), acts = (list, id) => list.some((r) => r.lever?.counted.includes(id));
    function change(less) {
      const other = lay(goal, less, false), tell = (without, now, where) => { const a = people(without), b = people(now); return a === b ? `It changes the result by less than one person of 100${where}.` : `Without it: about ${a} instead of ${b}${where}.`; };
      if (!way.broken) return tell(other.whole.middle, way.whole.middle, '');
      const find = (id) => other.order.find((r) => r.s.step.id === id).chance.middle, r = main.filter((q) => q.chance).reduce((x, y) => (Math.abs(y.chance.middle - find(y.s.step.id)) > Math.abs(x.chance.middle - find(x.s.step.id)) ? y : x)); // no whole: the step it moves most
      return tell(find(r.s.step.id), r.chance.middle, ` at this step: ${r.s.step.name}`);
    }
    for (const id of Object.keys(said.z)) {
      if (counts(main, id)) { const { [id]: _, ...z } = said.z; used.push({ id, why: change({ ...said, z }), source: effects.get(id)?.url ?? null }); }
      else left.push({ id, why: way.order.some((r) => r.w?.inScore.includes(id)) ? 'The score you gave already contains it.' : main.some((r) => r.w?.dropped.includes(id)) ? 'Your other answers already say it.' : counts(beside, id) ? 'It counts only at a step beside the main way.' : 'No study links it to a step that is still ahead.' });
    }
    for (const id of said.aside) left.push({ id, why: 'The city shows it and never counts it.' });
    for (const id of said.chosen) {
      if (acts(main, id)) { used.push({ id, why: change({ ...said, chosen: said.chosen.filter((l) => l !== id) }), source: effects.get(id)?.url ?? null }); continue; }
      const l = levers.get(id), meets = (list) => list.some((r) => l.gates.includes(r.s.step.gate) && (r.chance || r.s.share !== null));
      left.push({ id, why: !l.odds && !(l.shiftInSD > 0) ? 'The best studies found no effect.' : meets(main) ? 'Something stronger of the same kind is already counted.' : acts(beside, id) ? 'It counts only at a step beside the main way.' : 'It does not act on a step that is still ahead.' });
    }
    return { used, left };
  }
  const months = (years) => years?.map((y) => (y === null ? null : Math.round(12 * y))) ?? null;
  function described({ s, chance, try1, lever }) {
    const { step, group } = s;
    return { id: step.id, name: step.name, words: step.words, kind: step.kind, side: !!step.side, per: step.per ?? null, crowd: s.share, chance: s.share === null ? null : chance, tries: s.try1 === null ? null : s.share !== null && !isShare(s.again) ? normal(inverse(chance.middle) - inverse(s.share) + inverse(s.try1)) : try1, again: s.again,
      months: months(step.years), cost: step.cost ? { ...step.cost, src: undefined, source: sourceOf(step.cost.src) } : null, source: step.src?.length ? sourceOf(step.src[0]) : null, sources: (step.src ?? []).map(sourceOf), group: group ? group.name : step.of ?? null, year: step.year ?? null, seen: [step.low ?? null, step.high ?? null], confidence: step.confidence, note: step.note ?? step.why ?? null,
      levers: step.gate ? [...levers.values()].filter((l) => l.gates.includes(step.gate)).map((l) => ({ id: l.row, do: l.do, cost: l.costForVisitor, counted: !!lever?.counted.includes(l.row) })) : [] };
  }

  /** @returns every career and goal of the file, in its order */
  const goals = () => careers.careers.map(({ id, name, kind, country, oneLine }) => ({ id, name, kind, country, oneLine }));

  /** What to ask before any figure is shown. before: the study's own words for it; first: the next step and the group that was counted; inputs: strongest first, only those with evidence for a step ahead. */
  function ask(goalId, { first = {} } = {}) {
    const goal = goalOf(goalId), said = checked({ first }, goal), main = goal.steps.filter((s) => !s.side), asked = goal.steps.filter((s) => s.groups?.length);
    const start = { id: 'start', ask: 'Which of these steps is next for you?', choices: main.map((s) => ({ id: s.id, name: s.name })), otherwise: main[0]?.name ?? null };
    const groups = asked.map((s) => ({ id: s.id, ask: `${s.name}: does one of these fit you?`, choices: s.groups.map((g) => ({ id: g.id, name: g.name, share: g.pass })), otherwise: s.of ?? null })); // otherwise: who was counted, if none is chosen
    const size = (z) => lay(goal, { ...said, z }, false).order.reduce((p, r) => (r.chance && !r.s.step.side && r.s.share !== null ? p * r.chance.middle : p), 1);
    const list = [...inputs.values()].filter((p) => goal.steps.some((s) => !s.side && (s.share ?? s.first) != null && rows.get(s.gate)?.some((q) => q.row === p.row) && !s.not?.includes(p.row)))
      .map((p) => ({ id: p.row, ask: ASK[p.row] ?? `How do you compare with others: ${effects.get(p.row).predictor.toLowerCase()}?`, how: HOW[p.kind] ?? HOW.self, moves: size({ [p.row]: 1 }) - size({ [p.row]: -1 }) })).filter((q) => q.moves > 0).sort((a, b) => b.moves - a.moves);
    return { first: [start, ...groups], inputs: list, before: goal.askFirst ?? null };
  }

  /** The way for this visitor. first: { start: step, [step]: group }; answers: { [input]: standard deviations above the middle }; levers: ids of what
   *  the visitor will do; own: { [step]: { tries, passed } }, real tries of the visitor. whole is null, and atMost true, where a step is not counted;
   *  then upTo says how many come as far as that step, and upToRange the same with its range. */
  function walk(goalId, given = {}, { withRange = true } = {}) {
    const goal = goalOf(goalId), said = checked(given, goal), way = lay(goal, said, withRange);
    const steps = way.order.map(described), chain = steps.filter((s) => way.chain.includes(s.id));
    return { goal: goalId, steps, chain: way.chain, done: way.done, whole: way.whole, crowd: way.crowd, per: chain[0]?.per ?? null, atMost: way.broken, upTo: way.broken && way.chain.length ? way.reach : null, upToRange: way.broken && way.chain.length ? way.ends : null, unknown: way.unknown, years: way.broken ? null : arrivals(chain, way.whole.middle), untimed: chain.filter((s) => !s.months?.some((m) => m !== null)).map((s) => s.id), ...reasons(goal, said, way),
      overall: (goal.whole ?? []).map((w) => ({ ...w, src: undefined, source: sourceOf(w.src) })) };
  }
  return { goals, ask, walk, hundred };
}

/** How many of the 100 have arrived after 0, 1, 2 ... years. null as soon as one step has no published time. */
function arrivals(chain, whole) {
  let at = new Map([[0, 1]]);
  for (const s of chain) {
    const known = (s.months ?? []).filter((m) => m !== null);
    if (!known.length) return null;
    const spread = known.length === 3 ? [[known[0], 0.25], [known[1], 0.5], [known[2], 0.25]] : known.map((m) => [m, 1 / known.length]), later = s.tries === null ? 0 : 1 - Math.min(1, s.tries / s.chance.middle), next = new Map();
    for (const [m, p] of at) for (const [d, q] of spread) for (const [more, r] of [[0, 1 - later], [d, later]]) next.set(m + d + more, (next.get(m + d + more) ?? 0) + p * q * r); // who needs another try needs the time once more
    at = next;
  }
  const last = Math.ceil(Math.max(...at.keys()) / 12), all = Math.round(100 * whole);
  return Array.from({ length: last + 1 }, (_, y) => Math.round(all * [...at].reduce((sum, [m, p]) => sum + (m <= 12 * y + 0.5 ? p : 0), 0)));
}

/** How many of so many get through: the same number that people() puts into words. */
const told = (share, of) => (share >= 1 ? of : Math.min(of - 1, Math.round(of * share)));
/** So many figures shared out by proportion, the last ones by the largest remainder. */
function dealt(shares, many) {
  const total = shares.reduce((sum, x) => sum + x, 0);
  if (!total) return shares.map(() => 0);
  const exact = shares.map((x) => many * x / total), counts = exact.map(Math.floor), rest = exact.map((x, i) => [x - counts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = many - counts.reduce((a, b) => a + b, 0), i = 0; k > 0; k--, i++) counts[rest[i][1]]++;
  return counts;
}

/** 100 figures for one walk, in the order of the steps. By proportion with the largest remainder, never by chance: the same walk gives the same 100.
 *  As many get through as people() says beside them. What the figures are says walk.per: people, or applications, which are something else.
 *  fate: 'through'; 'stopped' at a gate that said no; 'elsewhere': left on the way, nobody asked why; 'unknown': reached a step that nobody has counted
 *  @param {{of?:number}} o  how many figures: 100, or 1,000 where fewer than one of 100 gets through */
export function hundred(walk, { of = 100 } = {}) {
  if (!Array.isArray(walk?.steps) || !Array.isArray(walk.chain)) fail('walk', 'hundred() needs what walk() returns.');
  const chain = walk.steps.filter((s) => walk.chain.includes(s.id)), piles = []; let here = 1;
  chain.forEach((s, i) => { piles.push({ fate: s.kind === 'gate' ? 'stopped' : 'elsewhere', at: s.id, passed: i, share: here * (1 - s.chance.middle) }); here *= s.chance.middle; });
  piles.push(walk.atMost ? { fate: 'unknown', at: walk.unknown[0] ?? null, passed: chain.length, share: here } : { fate: 'through', at: null, passed: chain.length, share: here });
  const counts = dealt(piles.slice(0, -1).map((p) => p.share), of - told(here, of)).concat(told(here, of)); // also before a step nobody has counted: the sentence beside them says this number
  const figures = piles.flatMap((p, i) => Array.from({ length: counts[i] }, () => ({ fate: p.fate, at: p.at, passed: p.passed })));
  const again = chain.map((s) => (s.tries === null ? 0 : Math.max(0, 1 - s.tries / s.chance.middle))), met = chain.map((_, i) => (i + 1) / (chain.length + 1)); // spread evenly over those who passed, each step from another place
  return figures.map(({ fate, at, passed }) => ({ fate, at, again: chain.filter((_, i) => { if (i >= passed) return false; met[i] += again[i]; if (met[i] < 1) return false; met[i] -= 1; return true; }).map((s) => s.id) }));
}
