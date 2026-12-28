import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAUTION, createForecasts, NOBODY } from '../forecast.js';
import { dice } from '../normal.js';
import { WORDS, read } from './help.mjs';

const AT = 1.8e12, DAY = 20003, REVERSE = ['ipip-C1-1', 'ipip-C4-3']; // DAY is a Monday; the turned lines are made up for the test
const lines = WORDS.ids.map((id) => ({ id, scale: id.slice(0, -2), keyed: REVERSE.includes(id) ? -1 : 1 })), deeds = ['cook', 'sport'].map((id) => ({ id, board: 'deeds' }));
const taste = [['a', 'long', 'music'], ['b', 'short', 'music'], ['c', 'long', 'news']].map(([id, ...m]) => ({ id, board: 'taste', marks: [['plain'], m] }));
const days = { cook: { weekday: 0.6, weekend: 0.5 }, sport: { weekday: 0.2, weekend: 0.3 } };
const scale = (id, name, lines) => ({ id, name, norms: { mean: 14, sd: 3, range: [4, 20] }, reliability: { alpha: 0.8 }, lines });
const F = createForecasts({ items: [...lines, ...deeds, ...taste], shares: { words: WORDS, days, scales: [scale('ipip-C1', 'Self-efficacy'), scale('ipip-C4', 'Achievement')] } });
const line = (id) => lines.find((l) => l.id === id), deed = (id, day) => ({ id, board: 'deeds', day }), sum = (p) => p.reduce((a, b) => a + b, 0), expected = (p) => sum(p.map((x, i) => x * (i + 1)));
const tell = (list, known = NOBODY) => list.reduce((k, [item, answer]) => F.learn(k, item, answer, AT), known);
const itemsById = new Map(read('items').items.map((item) => [item.id, item]));
/** Generate consistent answers to the synthetic correlated questions. */
function person(toss) {
  const up = toss() < 0.5;
  return lines.map(({ id }) => {
    const value = 1 + Math.floor((up ? 2 : 0) + 3 * toss());
    return itemsById.get(id).keyed === -1 ? 6 - value : value;
  });
}
function walk(teach, real) { let known = NOBODY; const out = []; for (let q; (q = F.next(known, { day: DAY, seed: 1 }));) { if (q.board === 'words') { const i = lines.indexOf(q.item); out.push(F.settle(F.lock(q.item, known, AT), real[i])); known = F.learn(known, q.item, teach[i], AT); } else if (q.board === 'deeds') known = F.learn(known, q.item, 3, AT); else break; } return out; }

test('with nothing known the city says what a stranger says', () => {
  for (const item of [lines[3], deed('cook', DAY), taste[0]]) { const { city, stranger, behind } = F.lock(item, NOBODY, AT); assert.equal(behind, 0); city.forEach((p, i) => assert.ok(Math.abs(p - stranger[i]) < 0.004, `${item.id} ${p} ${stranger[i]}`)); assert.ok(Math.abs(sum(city) - 1) < 1e-9); }
});
test('chances keep to their limits even after the oddest answers', () => {
  const known = tell([...lines.slice(0, 39).map((l, i) => [l, i % 2 ? 1 : 5]), ...Array.from({ length: 50 }, (_, i) => [deed('sport', DAY + i), 1]), [taste[0], 1], [taste[1], 1]]);
  for (const p of [F.lock(lines[39], known, AT)].flatMap((l) => [l.city, l.stranger])) { assert.ok(Math.min(...p) >= 0.02 - 1e-9); assert.ok(Math.abs(sum(p) - 1) < 1e-9); }
  assert.ok(F.lock(deed('sport', DAY + 50), known, AT).city[1] <= 0.95 && F.lock(deed('sport', DAY + 50), known, AT).city[1] > 0.9); assert.ok(F.lock(deed('cook', DAY), known, AT).city[0] >= 0.05);
});
test('an answer moves the lines that hang together with it, up or down as they do', () => {
  let pair = [0, 1, 0], turn = [0, 1, 0]; WORDS.related.forEach((row, i) => row.forEach((r, j) => { if (r > pair[2]) pair = [i, j, r]; if (r < turn[2]) turn = [i, j, r]; }));
  for (const [i, j, r] of [pair, turn]) { const high = expected(F.lock(lines[i], tell([[lines[j], 5]]), AT).city), low = expected(F.lock(lines[i], tell([[lines[j], 1]]), AT).city); assert.ok((high - low) * r > 200, `${lines[i].id} with ${lines[j].id}: ${low} to ${high}`); }
});
test('a stranger learns nothing, and only the day of the question decides between weekday and weekend', () => {
  const known = tell([[deed('cook', DAY), 1], [deed('cook', DAY + 1), 1]]), at = (d) => F.lock(deed('cook', d), known, AT);
  assert.equal(at(DAY + 4).stranger[1], 0.6); assert.equal(at(DAY + 5).stranger[1], 0.5); assert.equal(at(DAY + 6).stranger[1], 0.5);
  assert.ok(Math.abs(at(DAY + 2).city[1] - (0.6 + 0.8 / 5)) < 1e-9); assert.ok(Math.abs(at(DAY + 5).city[1] - (0.5 + 0.8 / 5)) < 1e-9);
});
test('what is known already cannot be locked, and nothing without a published share', () => {
  assert.throws(() => F.lock(lines[0], tell([[lines[0], 3]]), AT), /known already/); assert.throws(() => F.lock(deed('cook', DAY), tell([[deed('cook', DAY), 1]]), AT), /known already/);
  const G = createForecasts({ items: [{ id: 'x-1', scale: 'x' }, { id: 'read', board: 'deeds' }], shares: { words: WORDS, days: {} } });
  assert.throws(() => G.lock({ id: 'x-1', scale: 'x' }, NOBODY, AT), /no stranger/); assert.throws(() => G.lock(deed('read', DAY), NOBODY, AT), /no stranger/); assert.equal(G.next(NOBODY, { day: DAY, seed: 1 }).counted, false);
});
test('settling: the factor is city over stranger, and nearer means nearer', () => {
  const locked = (item, stranger, city) => ({ item, at: AT, behind: 1, stranger, city }), low = [0.4, 0.3, 0.1, 0.1, 0.1], high = [0.1, 0.1, 0.1, 0.3, 0.4];
  const a = F.settle(locked(lines[0], low, high), 5); assert.equal(a.factor, 4); assert.deepEqual(a.right, { stranger: 0, city: 1 }); assert.deepEqual(F.settle(locked(lines[0], low, high), 1).right, { stranger: 1, city: 0 }); assert.deepEqual(F.settle(locked(lines[0], low, low), 1).right, { stranger: 0, city: 0 });
  const b = F.settle(locked(deed('cook', DAY), [0.4, 0.6], [0.8, 0.2]), 0); assert.equal(b.factor, 2); assert.deepEqual(b.right, { stranger: 0, city: 1 }); assert.deepEqual(F.settle(locked(taste[0], [0.5, 0.5], [0.3, 0.7]), 1).right, { stranger: 0.5, city: 1 });
});
test('no argument is ever changed, and what comes back cannot be', () => {
  const known = { answers: [{ id: lines[1].id, board: 'words', answer: 4, at: AT }] }, text = JSON.stringify(known), item = { ...lines[2] };
  const more = F.learn(known, item, 2, AT), locked = F.lock(lines[5], known, AT), settled = F.settle(locked, 2); F.forget(known, lines[1].id); F.board([settled]); F.scales(known); F.next(known, { day: DAY, seed: 2 });
  assert.equal(JSON.stringify(known), text); assert.deepEqual(item, lines[2]); assert.ok(![known, known.answers, known.answers[0], item].some(Object.isFrozen)); assert.ok(Object.isFrozen(more.answers[0]) && Object.isFrozen(locked.city)); assert.deepEqual(JSON.parse(JSON.stringify(more)), more);
  const pair = { id: 'a', board: 'taste', marks: [['x'], ['y']] }; F.learn(known, pair, 1, AT); F.lock(pair, known, AT); assert.ok(!Object.isFrozen(pair.marks) && !Object.isFrozen(pair.marks[0]));
});
test('a second answer replaces the first, and forgetting leaves no trace', () => {
  const one = tell([[lines[0], 5]]), two = tell([[lines[1], 1]], one), back = F.forget(two, lines[1].id); assert.deepEqual(back, one); assert.deepEqual(F.lock(lines[9], back, AT), F.lock(lines[9], one, AT)); assert.notDeepEqual(F.lock(lines[9], two, AT).city, F.lock(lines[9], one, AT).city);
  assert.deepEqual(tell([[lines[0], 2]], one).answers.map((a) => a.answer), [2]);
  const week = F.next(NOBODY, { day: DAY, seed: 1 }).item, cooked = tell([[week, 7], [deed('cook', DAY), 1], [deed('sport', DAY), 0]]); assert.equal(week.of, 'cook'); assert.deepEqual(F.forget(cooked, 'cook').answers.map((a) => a.id), ['sport']); assert.equal(F.lock(deed('cook', DAY + 1), F.forget(cooked, 'cook'), AT).behind, 0);
});
test('the way through the questions: first counts, then one line of every scale, then choices; tomorrow yesterday', () => {
  let known = NOBODY; const seen = []; for (let q; (q = F.next(known, { day: DAY, seed: 5 }));) { seen.push(q); known = F.learn(known, q.item, 1, AT); assert.ok(q.why.length > 10 && !/[!\u2014]/.test(q.why)); }
  assert.deepEqual(seen.slice(0, 2).map((q) => [q.item.of, q.item.day, q.counted]), [['cook', DAY - 1, false], ['sport', DAY - 1, false]]); assert.equal(new Set(seen.slice(2, 12).map((q) => q.item.scale)).size, 10); assert.equal(new Set(seen.slice(2, 22).map((q) => q.item.scale)).size, 10);
  const ties = (id) => { const i = WORDS.ids.indexOf(id); return sum(WORDS.ids.map((o, j) => (j !== i && line(o).scale === line(id).scale ? Math.abs(WORDS.related[Math.max(i, j)][Math.min(i, j)]) : 0))); }; for (const { item } of seen.slice(2, 12)) assert.ok(lines.every((l) => l.scale !== item.scale || ties(l.id) <= ties(item.id)), `${item.id} is not the best line of its scale`);
  assert.deepEqual(seen.map((q) => q.board), [...Array(2).fill('deeds'), ...Array(40).fill('words'), ...Array(3).fill('taste')]); assert.equal(F.next(known, { day: DAY, seed: 5 }), null);
  const q = F.next(known, { day: DAY + 1, seed: 5 }); assert.deepEqual([q.item.id, q.item.day, q.counted], ['cook', DAY, true]); assert.ok(F.next(known, { day: DAY + 90, seed: 5 }).item.of, 'after a long break it counts again');
  const only = (seed) => F.next(tell([...lines.map((l) => [l, 3]), ...deeds.map((d) => [{ ...d, day: DAY - 1 }, 1])]), { day: DAY, seed }).item.id; assert.equal(only(7), only(7)); assert.ok(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(only)).size > 1);
});
test('half points are rounded for the stranger, and no sentence shows one', () => {
  const pick = Array.from({ length: 11 }, (_, i) => F.settle({ item: { id: `pair-${i}`, board: 'taste', marks: [['x'], ['y']] }, at: AT, behind: 1, stranger: [0.5, 0.5], city: [0.45, 0.55] }, 1)), b = F.board(pick); assert.equal(b.stranger, 6); assert.equal(b.city, 11); assert.ok(!b.sentence.includes('.5'));
});
test('one sentence per state of the evidence', () => {
  const row = (factor, city, stranger, i = 0) => ({ item: { id: `line-${i}`, board: 'words' }, at: AT, behind: 0, stranger: [0.2, 0.2, 0.2, 0.2, 0.2], city: [0.2, 0.2, 0.2, 0.2, 0.2], answer: 3, right: { city, stranger }, factor }), say = (n, all, city, stranger) => F.board(Array.from({ length: n }, (_, i) => row(all ** (1 / n), +(i < city), +(i >= n - stranger), i))).sentence;
  assert.equal(F.board([]).sentence, 'I have asked 0 questions. That is too few to say anything.'); assert.equal(say(1, 30, 1, 0), 'I have asked 1 question. That is too few to say anything.'); assert.match(say(9, 1e6, 9, 0), /too few/);
  assert.match(say(20, 1.5, 9, 8), /^I cannot tell yet.*On 9 of 20 lines my guess was nearer to your answer, on 8 a stranger's\.$/); assert.match(say(100, 1.5, 50, 50), /^After 100 questions I do no better than a stranger/); assert.match(say(20, 6, 12, 8), /^There are signs.*luck/); assert.match(say(20, 25, 8, 12), /not been right more often/);
  assert.match(say(20, 0.15, 8, 12), /^At the moment a stranger would guess better/); assert.match(say(20, 0.04, 8, 12), /^My picture of you is wrong here/); assert.throws(() => F.board([row(1, 0, 0), { ...row(1, 0, 0), item: deed('cook', DAY) }]), /one board/); assert.throws(() => F.board([row(1, 0, 0), row(1, 0, 0)]), /settled twice/);
});
test('"I can guess better" needs a person the pictures of others do not fit as well, and no sentence says that the city knows somebody', () => {
  const habit = (toss) => { const p = [0.03, 0.97]; let known = NOBODY; const out = []; for (let d = DAY; d < DAY + 21; d++) for (let q; (q = F.next(known, { day: d, seed: 1 })) && q.board === 'deeds';) { const i = deeds.findIndex((x) => x.id === (q.item.of ?? q.item.id)), a = q.item.of ? [0, 7][i] : +(toss() < p[i]); if (q.counted) out.push(F.settle(F.lock(q.item, known, AT), a)); known = F.learn(known, q.item, a, AT); } return out; };
  const own = F.board(habit(dice(4))); assert.match(own.sentence, /^I can guess your answers better than a stranger could\. I was right \d+ times of 40, a stranger \d+ times\. .*fewer than 5 of 100/); assert.ok(own.evidence > 20 && own.city > own.stranger && own.n === 40);
  const vague = Array.from({ length: 60 }, (_, i) => F.settle({ item: { ...deed('sport', DAY + i) }, at: AT, behind: i, stranger: [0.55, 0.45], city: [0.48, 0.52] }, 1)); assert.match(F.board(vague).sentence, /picture of somebody else could fit you just as well/);
  assert.doesNotMatch(readFileSync(new URL('../forecast.js', import.meta.url), 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, ''), /I know (you|a)/); assert.match(CAUTION, /does not show that they are true/);
});
test('own answers gain, somebody else\'s lose', () => {
  const toss = dice(8), people = Array.from({ length: 24 }, () => person(toss)), gain = (shift) => sum(people.map((p, i) => sum(walk(people[(i + shift) % people.length], p).map((s) => Math.log(s.factor)))));
  assert.ok(gain(0) > 20, `own ${gain(0)}`); assert.ok(gain(1) < -5, `other ${gain(1)}`);
});
test('scales come from their own answers alone and say how loose they are', () => {
  const four = ['ipip-C1-1', 'ipip-C1-2', 'ipip-C1-3', 'ipip-C1-4'], known = tell(four.map((id) => [line(id), REVERSE.includes(id) ? 1 : 5])), [c1, c4] = F.scales(known);
  assert.deepEqual(c1.from, four); assert.equal(c1.value, 4.7); assert.equal(c1.band, 'higher'); assert.ok(c1.low < c1.value && c1.value < c1.high && c1.high <= 5); assert.deepEqual([c4.value, c4.low, c4.high, c4.band, c4.from.length], [null, null, null, 'unknown', 0]);
  const three = F.scales(F.forget(known, four[3]))[0], two = F.scales(F.forget(F.forget(known, four[3]), four[2]))[0]; assert.ok(three.value < c1.value && three.high - three.low >= c1.high - c1.low - 1e-9, 'fewer answers, nearer to the average'); assert.equal(two.value, null); assert.deepEqual(two.from, four.slice(0, 2));
});
test('wrong input is refused with a plain word', () => {
  assert.throws(() => createForecasts({ items: [], shares: {} }), /list of questions/); assert.throws(() => createForecasts({ items: lines }), /published shares/); assert.throws(() => createForecasts({ items: [lines[0], lines[0]], shares: { words: WORDS, days } }), /same id/); assert.throws(() => createForecasts({ items: [{ id: 'q' }], shares: { words: WORDS, days } }), /no board/);
  for (const a of [0, 6, 2.5, '3', null]) assert.throws(() => F.learn(NOBODY, lines[0], a, AT), /whole number from 1 to 5/); assert.throws(() => F.learn(NOBODY, deed('cook', DAY), 2, AT), /from 0 to 1/); assert.throws(() => F.learn(NOBODY, { id: 'cook', board: 'deeds' }, 1, AT), /needs the day/); assert.throws(() => F.learn(NOBODY, { id: 'nobody', scale: 'x' }, 1, AT), /unknown question/);
  assert.throws(() => F.learn(NOBODY, lines[0], 3), /time is missing/); assert.throws(() => F.lock(lines[0], NOBODY), /time is missing/); assert.throws(() => F.lock(lines[0], {}, AT), /what is known/); assert.throws(() => F.next(NOBODY, { day: 1.5, seed: 1 }), /whole number/); assert.throws(() => F.next(NOBODY, { day: DAY }), /seed/); assert.throws(() => F.settle({}, 1), /locked forecast/); assert.throws(() => F.board('all'), /list/);
});
