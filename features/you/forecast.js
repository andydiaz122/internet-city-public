// What the city thinks it knows about one person, and how well it does. Before a counted question it locks two forecasts, a stranger's (the published shares) and
// its own; only the difference counts as knowledge. What is known is plain JSON, { answers: [...] }, and is never changed; time and chance come in as arguments.
import { createChoices } from './choices.js';
import { createHabits } from './habits.js';
import { dice } from './normal.js';
import { createPicture } from './picture.js';

/** Default weights for the estimates. */
export const TUNING = Object.freeze({
  words: Object.freeze({ spread: 0.9, width: 4, steps: 4, floor: 0.02 }),
  deeds: Object.freeze({ weight: 3, days: 60, edge: 0.05, alike: 1.4 }),
  taste: Object.freeze({ prior: 0.6, edge: 0.05 }),
  claim: Object.freeze({ questions: 10, evidence: 20, sign: 5, many: 100, others: 99, seed: 1 }),
  lineup: Object.freeze({ words: 20, deeds: 40, taste: 40 }), // how much better than the average of 100 pictures the own one has to fit before the city says that it guesses better
});
/** Nothing is known yet. */
export const NO_WORDS = Object.freeze({ ids: Object.freeze([]), shares: Object.freeze([]), related: Object.freeze([]) });
export const NOBODY = Object.freeze({ answers: Object.freeze([]) });

const KEEP = ['id', 'board', 'day', 'of', 'days', 'marks']; // what of a question has to be remembered to work with its answer again
const SURE = 1.28; // four of five true values lie this many spreads around the guess
const sum = (list) => list.reduce((a, b) => a + b, 0);
const need = (ok, message) => { if (!ok) throw new Error(message); };
const whole = (x, low, high) => Number.isInteger(x) && x >= low && x <= high;
const boardOf = (item) => item.board ?? (item.scale ? 'words' : undefined);
const same = (a, b) => a.id === b.id && a.day === b.day;

/** @param {{items:object[], shares:{words:{ids:string[], shares:number[][], related:number[][]}, days:Object, taste?:Object<string,number>, scales?:object[]}, tuning?:object}} o
 *  items: lines of the questionnaire as in items.json; {id, board:'deeds'}; {id, board:'taste', marks:[[…]] for one thing or [[…], […]] for two}
 *  shares: words can be NO_WORDS for an unscored questionnaire; days gives {weekday, weekend} per deed; taste the share who say yes or take the second thing; scales as in items.json */
export function createForecasts({ items, shares, tuning = {} }) {
  need(Array.isArray(items) && items.length > 0, 'forecasts need a list of questions');
  need(shares?.words && shares.days, 'forecasts need the published shares: words and days');
  const T = Object.fromEntries(Object.entries(TUNING).map(([k, v]) => [k, { ...v, ...tuning[k] }])), byId = new Map(items.map((i) => [i.id, i]));
  need(byId.size === items.length, 'two questions have the same id');
  items.forEach((i) => need(['words', 'deeds', 'taste'].includes(boardOf(i)), `question ${i.id} belongs to no board`));
  const { ids } = shares.words, thousandth = (x) => x / 1000;
  const related = ids.map((_, i) => ids.map((_, j) => (i === j ? 1 : thousandth(shares.words.related[Math.max(i, j)][Math.min(i, j)]))));
  const MODEL = { words: createPicture({ ids, shares: shares.words.shares.map((s) => s.map(thousandth)), related, tuning: T.words }), deeds: createHabits({ shares: shares.days, tuning: T.deeds }), taste: createChoices({ shares: shares.taste, tuning: T.taste }) };
  const order = wayThroughLines();

  /** The best line of every scale first, then the second best: the fixed order that lost nothing against choosing anew each time. */
  function wayThroughLines() {
    const lines = items.filter((i) => boardOf(i) === 'words'), at = (l) => ids.indexOf(l.id), scaleOf = new Map(lines.map((l) => [l.id, l.scale]));
    const tells = (l) => (at(l) < 0 ? -1 : sum(ids.map((id, j) => (id !== l.id && scaleOf.get(id) === l.scale ? Math.abs(related[at(l)][j]) : 0))));
    const ranked = lines.map((l) => ({ l, tells: tells(l) })).sort((a, b) => b.tells - a.tells), rank = (x) => ranked.filter((y) => y.l.scale === x.l.scale).indexOf(x);
    return ranked.map((x) => ({ ...x, rank: rank(x) })).sort((a, b) => (at(a.l) < 0) - (at(b.l) < 0) || a.rank - b.rank || b.tells - a.tells).map((x) => x.l);
  }
  const checkKnown = (known) => need(Array.isArray(known?.answers), 'what is known must be { answers: [...] }');
  const checkItem = (item) => { need(item && (byId.has(item.id) || byId.has(item.of)), `unknown question ${item?.id}`); const board = boardOf(item); if (board === 'deeds') need(Number.isInteger(item.day), `question ${item.id} needs the day it is about`); return board; };
  const checkAnswer = (item, answer) => { const [low, high] = boardOf(item) === 'words' ? [1, 5] : [0, item.of ? item.days : 1]; need(whole(answer, low, high), `the answer to ${item.id} must be a whole number from ${low} to ${high}`); };
  const short = (item, board) => Object.fromEntries(KEEP.flatMap((k) => (k === 'board' ? [[k, board]] : item[k] === undefined ? [] : [[k, item[k]]])));
  const onBoard = (known, board) => known.answers.filter((a) => a.board === board && MODEL[board].has(a));

  /** Which question comes now, or null when there is none for today. day: today, counted from 1 January 1970 in the visitor's own time */
  function next(known, { day, seed }) {
    checkKnown(known); need(Number.isInteger(day), 'the day must be a whole number'); need(Number.isFinite(seed), 'a seed is needed');
    const has = new Set(known.answers.map((a) => a.id));
    return nextDeed(known, day - 1) ?? nextLine(has) ?? nextTaste(has, dice(seed));
  }
  function nextDeed(known, day) {
    for (const item of items.filter((i) => boardOf(i) === 'deeds')) {
      const mine = known.answers.filter((a) => (a.of ?? a.id) === item.id && a.day <= day && a.day >= day - T.deeds.days), done = mine.some((a) => a.day === day);
      if (!mine.length) return { item: { ...item, id: `${item.id}.week`, of: item.id, days: 7, day }, board: 'deeds', counted: false, why: 'First a look back over the week, so that I have something to go by. This answer is not part of the test.' };
      if (!done) return { item: { ...item, day }, board: 'deeds', counted: MODEL.deeds.has(item), why: MODEL.deeds.has(item) ? 'Yesterday is over, so my guess cannot change it any more.' : 'I have no figures about other people for this, so I make no guess.' };
    }
    return null;
  }
  function nextLine(has) {
    const item = order.find((l) => !has.has(l.id));
    if (!item) return null;
    const counted = MODEL.words.has(item), first = !order.some((l) => l.scale === item.scale && has.has(l.id));
    return { item, board: 'words', counted, why: !counted ? 'I do not know how other people answer this line, so I make no guess.' : first ? 'I have not asked about this side of you yet, and this line tells me most about it.' : 'I have a first idea about this side of you. This line checks it.' };
  }
  function nextTaste(has, toss) {
    const open = items.filter((i) => boardOf(i) === 'taste' && !has.has(i.id));
    return open.length ? { item: open[Math.floor(toss() * open.length)], board: 'taste', counted: true, why: 'I have not asked you about this yet.' } : null;
  }

  /** Both forecasts, before the answer. Five chances for a line (answers 1 to 5), otherwise [no, yes] or [first, second]. */
  function lock(item, known, at) {
    checkKnown(known); need(Number.isFinite(at), 'the time is missing');
    const board = checkItem(item), model = MODEL[board], row = short(item, board), rows = onBoard(known, board), answers = rows.map((r) => r.answer);
    need(!item.of && model.has(row), `nothing is published for ${item.id}, so there is no stranger to compare with`);
    need(!rows.some((r) => same(r, row)), `the answer to ${item.id} is known already`);
    return frozen({ item: row, at, behind: model.behind(row, rows, answers), stranger: model.stranger(row), city: model.follow([...rows, row], answers).at(-1) });
  }
  /** What the answer says about the two forecasts. On a line "right" goes to the one whose expected step was nearer. */
  function settle(locked, answer) {
    need(locked?.item && locked.city && locked.stranger, 'only a locked forecast can be settled'); checkAnswer(locked.item, answer);
    const { item, stranger, city } = locked, i = place(item, answer), far = (p) => Math.abs(sum(p.map((x, k) => x * (k + 1))) - answer), lead = far(stranger) - far(city);
    const hit = (p) => (p[i] > 0.5 ? 1 : p[i] === 0.5 ? 0.5 : 0);
    const right = boardOf(item) === 'words' ? { stranger: +(lead < -1e-9), city: +(lead > 1e-9) } : { stranger: hit(stranger), city: hit(city) };
    return frozen({ ...locked, answer, right, factor: city[i] / stranger[i] });
  }
  const place = (item, answer) => (boardOf(item) === 'words' ? answer - 1 : answer);

  /** A new picture with this answer in it. A second answer to the same question takes the place of the first. */
  function learn(known, item, answer, at) {
    checkKnown(known); need(Number.isFinite(at), 'the time is missing'); const board = checkItem(item); checkAnswer(item, answer);
    const row = short(item, board);
    return frozen({ ...known, answers: [...known.answers.filter((a) => !same(a, row)), { ...row, answer, at }] });
  }
  /** A new picture without this question; for a deed without all of its days. */
  function forget(known, itemId) { checkKnown(known); return frozen({ ...known, answers: known.answers.filter((a) => a.id !== itemId && a.of !== itemId) }); }

  /** How the city stands on one board. Half points (a guess of exactly one half) are rounded in the stranger's favour. @param settled everything settled on it, in the order in which it was asked */
  function board(settled) {
    need(Array.isArray(settled), 'a board needs a list of settled forecasts');
    const n = settled.length, name = n ? boardOf(settled[0].item) : null;
    need(settled.every((s) => s.right && boardOf(s.item) === name), 'one board at a time, and only settled forecasts');
    need(new Set(settled.map((s) => `${s.item.id} ${s.item.day}`)).size === n, 'a question is settled twice on this board');
    const city = Math.floor(sum(settled.map((s) => s.right.city))), stranger = Math.ceil(sum(settled.map((s) => s.right.stranger))), log = sum(settled.map((s) => Math.log(s.factor)));
    const { questions, evidence } = T.claim, mine = n >= questions && log >= Math.log(evidence) && city > stranger && lineup(settled, MODEL[name]) >= T.lineup[name];
    return { n, stranger, city, evidence: Math.min(1e12, Math.exp(log)), sentence: sentence({ n, k: city, s: stranger, log, mine, words: name === 'words' }, T.claim) };
  }
  /** How much better the own picture fits these answers than the pictures of 99 made-up people do on average: 1 is no better, 100 is as clear as it gets. */
  function lineup(settled, model) {
    const first = settled.filter((s, i) => s.behind > 0 && s.item.day !== undefined && settled.findIndex((o) => o.item.id === s.item.id) === i).map(({ item, behind }) => ({ id: `${item.id}.before`, of: item.id, days: behind, day: item.day - 1 }));
    const rows = [...first, ...settled.map((s) => s.item)], fits = (chances) => sum(settled.map((s, i) => Math.log(chances(i)[place(s.item, s.answer)]))), own = fits((i) => settled[i].city), toss = dice(T.claim.seed);
    const others = Array.from({ length: T.claim.others }, () => { const p = model.follow(rows, model.invent(rows, toss)); return Math.exp(fits((i) => p[first.length + i]) - own); });
    return (1 + T.claim.others) / (1 + sum(others));
  }

  /** The scales as far as the answers carry them, on the steps 1 to 5, pulled towards the average as much as few answers deserve. Four of five true values lie between low and high.
   *  step: how many standard deviations above the average of other people */
  function scales(known) {
    checkKnown(known);
    const given = new Map(known.answers.map((a) => [a.id, a.answer]));
    return (shares.scales ?? []).map((scale) => {
      const lines = items.filter((i) => i.scale === scale.id), from = lines.filter((l) => given.has(l.id)), { mean, sd, alpha } = perLine(scale, lines.length), about = { id: scale.id, name: scale.name, from: from.map((l) => l.id) };
      if (from.length < lines.length - 1 || !from.length) return { ...about, value: null, low: null, high: null, step: null, band: 'unknown' };
      const one = alpha / (lines.length - (lines.length - 1) * alpha), trust = from.length * one / (1 + (from.length - 1) * one), raw = sum(from.map((l) => (l.keyed === -1 ? 6 - given.get(l.id) : given.get(l.id)))) / from.length;
      const value = mean + trust * (raw - mean), off = SURE * sd * Math.sqrt(alpha * (1 - trust)), step = (value - mean) / sd;
      return { ...about, value: tenth(value), low: tenth(Math.max(1, value - off)), high: tenth(Math.min(5, value + off)), step, band: step < -0.5 ? 'lower' : step > 0.5 ? 'higher' : 'middle' };
    });
  }
  return { next, lock, settle, learn, forget, board, scales };
}
const tenth = (x) => Math.round(x * 10) / 10;
/** Some norms are sums over the lines of a scale and some are means; here everything is per line. */
function perLine({ norms: { mean, sd, range }, reliability: { alpha } }, lines) { const by = range[1] > 5 ? lines : 1; return { mean: mean / by, sd: sd / by, alpha }; }
/** A copy that nobody can change; what came in stays as it was. */
function frozen(x) { return !x || typeof x !== 'object' || Object.isFrozen(x) ? x : Object.freeze(Array.isArray(x) ? x.map(frozen) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, frozen(v)]))); }

/** Belongs beside a sentence that claims something: about one of four people who clicked without reading got that far too. */
export const CAUTION = 'This shows that your answers hang together. It does not show that they are true: clicking without reading can look the same.';

/** The one sentence under a board: short, and never more than the numbers carry. It speaks of guessing answers, not of knowing somebody. */
function sentence({ n, k, s, log, mine, words }, { questions, evidence, sign, many }) {
  const asked = `${n} ${n === 1 ? 'question' : 'questions'}`, top = Math.log(evidence), hint = Math.log(sign);
  const count = words ? `On ${k} of ${n} lines my guess was nearer to your answer, on ${s} a stranger's.` : `I was right ${k} times of ${n}, a stranger ${s} times.`;
  if (n < questions) return `I have asked ${asked}. That is too few to say anything.`;
  if (mine) return `I can guess your answers better than a stranger could. ${count} If you answered like the average person, I would get this far in fewer than ${Math.ceil(100 / evidence)} of 100 cases.`;
  if (log >= top) return k > s ? `My chances fit you better than a stranger's. But the picture of somebody else could fit you just as well. ${count}` : `My chances fit you better than a stranger's, but I have not been right more often. ${count}`;
  if (log >= hint) return `${k > s ? 'There are signs that I guess better than a stranger.' : 'My chances fit you a little better than a stranger\'s, but I have not been right more often.'} It can still be luck. ${count}`;
  if (log > -hint) return n >= many ? `After ${asked} I do no better than a stranger. My picture of you does not help here.` : `I cannot tell yet whether I guess better than a stranger. ${count}`;
  if (log > -top) return 'At the moment a stranger would guess better. Something in my picture of you may be wrong.';
  return 'My picture of you is wrong here. This is what I believed. Take out what is not true.';
}
