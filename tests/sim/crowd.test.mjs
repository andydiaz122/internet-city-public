// The runs: what a thousand evenings of our rules can say, and above all what they must never be taken for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { library as town } from '../../sim/content/library.js';
import { luck, normal } from '../../sim/chance.js';
import { HEART, RUNGS } from '../../sim/mind.js';
import { readByRules } from '../../sim/read.js';
import { castRoom } from '../../sim/room.js';
import { sceneOf } from '../../sim/scene.js';
import { FLOOR } from '../../sim/table.js';
import { open } from '../../sim/talk.js';
import { beginIn, branchesOf, took } from '../../sim/crowd/branches.js';
import { FACTOR, JUDGED, SWITCHES, versionOf, withoutThe } from '../../sim/crowd/constants.js';
import { bandFor, luckOf, quantile } from '../../sim/crowd/luck.js';
import { EXPLANATIONS, nextRoom } from '../../sim/crowd/next.js';
import { drained, evening, graphsOf, isRuns, refuseRuns, runRoom, runsOf } from '../../sim/crowd/run.js';
import { settles } from '../../sim/crowd/settles.js';
import { aboutStandIn, madeFrom, NOT_YOU, standIn, standInFor, wrong } from '../../sim/crowd/standIn.js';
import { cameToSay, STRATEGIES, wayOf } from '../../sim/crowd/strategies.js';
import { LONG, MIDDLE, OWN, SHORT } from '../../sim/crowd/words.js';
import { arno, library as small, nell, smallBar, theClock, theEvening, theKey, theQuestions, theStove } from './smallRoom.mjs';

const bar = smallBar(town);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const roomOf = (id, web, more = {}) => ({ format: 'room/1', id, title: `The room called ${id}`, people: ['nell'], cast: {}, parts: [{ webs: [web.id] }], ...more });
const rooms = {
  key: roomOf('key', theKey), questions: roomOf('questions', theQuestions), evening: roomOf('evening', theEvening), clock: roomOf('clock', theClock, { people: ['nell', 'arno'] }), stove: roomOf('stove', theStove, { people: ['nell', 'arno'] }),
};
const woven = new Map();
/** A room is woven once for all tests. Its graphs never change. */
function graphsFor(room, library) {
  if (!woven.has(room)) woven.set(room, graphsOf(room, library));
  return woven.get(room);
}
/** One evening of a way, with every remark it made and the scene it made it in. */
function watched(room, library, way, seed, more = {}) {
  const remarks = [];
  const eye = Object.assign((talk, draw, mine) => { const now = way(talk, draw, mine); if (now?.text) remarks.push({ move: now, scene: sceneOf(talk), talk }); return now; }, { id: way.id });
  return { ...drained(evening({ room, library, graphs: graphsFor(room, library), way: eye, seed, vary: [], mode: 'typed', ...more })), remarks };
}
const yours = (events) => events.filter((event) => event.kind === 'line' && event.who === 'you');

// ---- a run is no proof about anybody

test('a run is refused wherever somebody wants proof about the visitor', () => {
  const runs = runRoom({ room: bar, library: town, strategy: 'asks on', evenings: 4 });
  assert.equal(runs.format, 'runs/1');
  assert.ok(isRuns(runs));
  /** What the mirror and the memory do: they take evenings that were played, and nothing else. */
  const wantsEpisodes = (list) => { refuseRuns(list); return list.filter((one) => one.format === 'episode/1').length; };
  assert.equal(wantsEpisodes([{ format: 'episode/1', seed: 'evening 3' }]), 1);
  assert.throws(() => wantsEpisodes([{ format: 'episode/1', seed: 'evening 3' }, runs]), /This is a run/);
  assert.throws(() => refuseRuns(runs), /This is a run/);
  assert.throws(() => refuseRuns([runs.evenings[0]]), /This is a run/, 'one evening out of a run is refused as well');
  assert.throws(() => refuseRuns([{ ...runs.read[0], format: 'episode/1' }]), /This is a run/, 'even when it is dressed up as a play');
});

test('nothing in a run looks like a play, and nothing in it is about a person', () => {
  const runs = runRoom({ room: bar, library: town, strategy: 'talks a lot', evenings: 5 });
  const text = JSON.stringify(runs);
  assert.ok(!text.includes('episode/1'));
  for (const one of [...runs.evenings, ...runs.read]) assert.match(one.seed, /^run /);
  assert.match(runs.about, /our rules/);
  assert.ok(!('text' in runs.evenings[0]) && !JSON.stringify(runs.evenings).includes('piano, love'), 'the evenings carry counts and no lines');
});

/** The two parts of the city that take plays. They are other people's work, so their tests wait until both stand in one copy. */
const [plays, mirror, block] = await Promise.all(['../../sim/episode.js', '../../sim/self/mirror.js', '../../sim/self/questions.js'].map((path) => import(path).catch(() => null)));

test('sim/episode.js takes no run for a play', { skip: plays ? false : 'not in this copy yet' }, () => {
  const runs = runRoom({ room: bar, library: town, strategy: 'asks on', evenings: 2 });
  for (const one of [runs, runs.evenings[0], runs.read[0]]) assert.equal(plays.isEpisode(one), false);
  const { talk, events } = drained(evening({ room: bar, library: town, graphs: graphsFor(bar, town), way: STRATEGIES['asks on'], seed: 'run 0', vary: [], mode: 'typed' }));
  const play = { talk, events, clock: talk.clock, record: () => ({ seed: talk.seed, inputs: [], lines: [] }) };
  assert.throws(() => plays.played({ play, room: bar, library: town, at: 1, day: '2027-01-04' }), /run/, 'an evening of a run cannot be kept as a play');
});

test('the mirror refuses a run because it is a run', { skip: mirror ? false : 'not in this copy yet' }, () => {
  const runs = runRoom({ room: bar, library: town, strategy: 'asks on', evenings: 2 });
  const question = mirror.blockOf({ question: block.QUESTIONS[0].id, at: 0 });
  assert.equal(mirror.mirrorOf({ episodes: [], block: question }).plays, 0, 'without a run it answers');
  assert.throws(() => mirror.mirrorOf({ episodes: [runs], block: question }), /runs\/1/);
  assert.throws(() => mirror.mirrorOf({ episodes: runs, block: question }), /runs\/1/);
  assert.throws(() => mirror.mirrorOf({ episodes: runs.evenings, block: question }), /[Pp]lays/, 'nor one evening out of it');
  // A play that was begun in a chosen turn is a play, but its coin was picked: it is left out and counted as left out.
  const begun = { format: 'episode/1', room: bar.id, title: bar.title, day: '2027-01-04', at: 1, mode: 'typed', moments: [], parts: [{ seed: 'begin 0', inputs: [], lines: [] }], from: { branch: 'moment:doubted' } };
  assert.equal(mirror.mirrorOf({ episodes: [begun], block: question }).left.again, 1);
});

// ---- the same seeds, the same evenings

test('the same seeds give the same runs, and in slices as in one go', () => {
  const options = { room: bar, library: town, strategy: 'a bit of everything', evenings: 12, seed: 'same' };
  const once = runRoom(options);
  assert.deepEqual(runRoom(options), once);
  const slices = runsOf(options);
  let part = slices.next();
  let count = 0;
  while (!part.done) { count++; assert.equal(part.value.of, 12); part = slices.next(); }
  assert.deepEqual(part.value, once);
  assert.ok(count > 12 * 6, `an evening comes in several slices, not in one (${count})`);
  assert.notDeepEqual(runRoom({ ...options, seed: 'other' }).evenings.map((one) => one.counts), once.evenings.map((one) => one.counts));
});

test('getting ready is cut into slices as well, so no picture waits until all sentences are read', () => {
  const slices = [...runsOf({ room: bar, library: town, strategy: 'only listens', evenings: 0 })];
  assert.ok(slices.length > OWN.length + LONG.length + MIDDLE.length, `${slices.length} slices before the first evening`);
  assert.ok(slices.every(({ done, of }) => done === 0 && of === 0), 'and each says how far it is');
});

test('two ways have the same evening until one does what the other does not', () => {
  const graphs = graphsOf(bar, town);
  const of = (way, i) => drained(evening({ room: bar, library: town, graphs, way, seed: `run pair ${i}`, vary: [], mode: 'typed' })).events;
  const plain = ({ kind, who, text, at, what }) => JSON.stringify([kind, who, text, at, what]);
  let parted = 0;
  for (let i = 0; i < 12; i++) {
    const [a, b] = [of(STRATEGIES['asks on'], i), of(STRATEGIES['tells of their own'], i)];
    const differs = a.findIndex((event, k) => plain(event) !== plain(b[k] ?? {}));
    if (differs < 0) continue;
    parted++;
    assert.ok([a[differs], b[differs]].some((event) => event?.who === 'you' || event?.why === 'asked'), `evening ${i} parts at something that nobody at the table chose: ${plain(a[differs])} / ${plain(b[differs] ?? {})}`);
  }
  assert.ok(parted > 6, 'they do part');
  const twin = wayOf({ ...STRATEGIES['asks on'].manner });
  assert.deepEqual(of(twin, 3).map(plain), of(STRATEGIES['asks on'], 3).map(plain), 'the same way under another name has the same evening');
});

test('the evenings to read are the ones that were counted: low, middle and high', () => {
  const runs = runRoom({ room: bar, library: town, strategy: 'a bit of everything', evenings: 40, count: 'share' });
  assert.deepEqual(runs.read.map((one) => one.which), ['low', 'middle', 'high']);
  const [low, middle, high] = runs.read.map((one) => one.value);
  assert.ok(low < middle && middle < high);
  for (const one of runs.read) {
    const counted = runs.evenings.find((other) => other.seed === one.seed);
    assert.equal(counted.counts.share, one.value);
    assert.equal(one.lines.filter((line) => line.what === 'says' && line.who === 'you').length, counted.counts.turns, 'the evening that can be read is the evening that was counted');
    assert.ok(one.lines.every((line) => line.what !== 'says' || line.text));
  }
});

// ---- the ways

test('every remark of every way is what the reader of the city makes of the same words', () => {
  let count = 0;
  const fields = ({ act, key, asks, asksOn, links, depth, tone, words, marks, to, evades, on, has, lacks }) => ({ act, key, asks, asksOn, links, depth, tone, words, marks, to, evades, on, has, lacks });
  for (const [room, library] of [[bar, town], [rooms.key, small], [rooms.questions, small], [rooms.clock, small]]) {
    for (const way of Object.values(STRATEGIES)) for (const { move, scene } of watched(room, library, way, 'run read').remarks) { count++; assert.deepEqual(fields(move), fields(readByRules(move.text, scene).move), `${room.id}: ${move.text}`); }
  }
  assert.ok(count > 250, `${count} remarks`);
});

test('the ways do what they say', () => {
  const played = new Map();
  const of = (id) => { if (!played.has(id)) played.set(id, runRoom({ room: bar, library: town, strategy: id, evenings: 20, seed: 'ways', reads: false }).evenings); return played.get(id); };
  const average = (list, count) => mean(list.map((one) => one.counts[count] ?? 0));
  assert.ok(of('only listens').every((one) => one.counts.turns === 0));
  // "What do you play?" once more, because the answer was not understood, is asked as well.
  const asks = ({ to, asks: is, point = '' }) => to === 'you' && (is || point.startsWith('common/again'));
  for (let i = 0; i < 20; i++) { const { events } = watched(bar, town, STRATEGIES['answers when asked'], `run ways ${i}`); assert.ok(yours(events).length <= events.filter(asks).length, 'it never speaks unasked'); }
  assert.ok(average(of('asks on'), 'askedOn') > 3 * average(of('tells of their own'), 'askedOn') + 3);
  assert.ok(average(of('tells of their own'), 'ownStory') > 3 * average(of('asks on'), 'ownStory'));
  assert.ok(average(of('talks a lot'), 'share') > 1.5 * average(of('a bit of everything'), 'share') && average(of('talks a lot'), 'share') > 0.4, 'among five it takes nearly half of the time');
  assert.ok(average(of('gives way'), 'hedged') > 2 * average(of('holds an opinion'), 'hedged') + 1, 'it takes back what was doubted');
  assert.ok(of('leaves early').every((one) => one.over.why === 'you left'));
  assert.ok(mean(of('leaves early').map((one) => one.seconds)) < mean(of('a bit of everything').map((one) => one.seconds)) / 2);
});

test('a way brings what it came to say at once, late or never, in a room it does not know', () => {
  const said = (room, library, id) => {
    const { events, talk } = watched(room, library, STRATEGIES[id], 'run brings');
    const keys = new Set(cameToSay(talk));
    return yours(events).findIndex((event) => keys.has(event.key));
  };
  assert.equal(said(rooms.key, small, 'says it at once'), 0, 'the key is asked for with the first words');
  assert.equal(said(rooms.key, small, 'never says it'), -1);
  const asked = roomOf('asked', theQuestions, { toSay: [{ heard: 'the-questions/how-many', is: 'wants to know how many they are' }] });
  assert.equal(said(asked, small, 'says it at once'), 0, 'and so is what stands in the room file');
  assert.equal(said(asked, small, 'never says it'), -1);
  const table = { ...bar, toSay: [{ heard: 'the-old-piano/keep-it', is: 'would keep it' }] };
  const [first, last] = ['says it at once', 'says it late'].map((id) => mean(Array.from({ length: 12 }, (_, i) => { const { events } = watched(table, town, STRATEGIES[id], `run brings ${i}`); return yours(events).findIndex((event) => event.key === 'you:the-old-piano/keep-it'); }).filter((at) => at >= 0)));
  assert.ok(first < 1 && last >= 6, `at once is remark ${first}, late is remark ${last}`);
  // Somebody at the bar asks for exactly this opinion. Whoever never says it does not say it then either.
  const lines = Array.from({ length: 12 }, (_, i) => yours(watched(table, town, STRATEGIES['never says it'], `run brings ${i}`).events)).flat();
  assert.ok(lines.length > 100 && lines.every((event) => event.key !== 'you:the-old-piano/keep-it'));
});

test('a question that only one of them can answer says whom it is for', () => {
  const asked = Array.from({ length: 10 }, (_, i) => watched(bar, town, STRATEGIES['asks something new'], `run names ${i}`).remarks).flat().filter(({ move, talk }) => talk.minds[talk.graph.heard.get(move.key)?.about]);
  assert.ok(asked.length > 20, `${asked.length} questions about somebody`);
  for (const { move, talk } of asked) {
    const { about } = talk.graph.heard.get(move.key);
    assert.ok(talk.last.who === about || (move.text.includes(talk.graph.lives[about].name) && move.to === about), move.text);
  }
});

test('a way has one opinion and tells no story twice', () => {
  const beginning = (text) => text.split(/[.,]/)[0];
  let stories = 0;
  for (const id of ['a bit of everything', 'holds an opinion', 'tells of their own', 'talks a lot']) for (let i = 0; i < 10; i++) {
    const lines = yours(watched(bar, town, STRATEGIES[id], `run one ${i}`).events);
    const keys = lines.map((event) => event.key?.split('/')[1]);
    assert.ok(!(keys.includes('sell-it') && keys.includes('keep-it')), `${id} ${i}: "Sell it" and "Keep it" on one evening`);
    assert.ok(!(keys.includes('i-play') && keys.includes('i-dont-play')), `${id} ${i}: plays and cannot play`);
    const told = lines.map((event) => beginning(event.text)).filter((text) => [...OWN, ...LONG, ...MIDDLE].some((one) => beginning(one) === text));
    stories += told.length;
    assert.equal(new Set(told).size, told.length, `${id} ${i} tells something twice`);
  }
  assert.ok(stories > 300, `${stories} stories`);
});

test('nobody says the same thing twice in a row, and "once or twice a year" only where somebody asks how often', () => {
  let short = 0;
  for (const id of ['answers when asked', 'tells of their own', 'talks a lot']) for (let i = 0; i < 12; i++) {
    const { remarks } = watched(bar, town, STRATEGIES[id], `run twice ${i}`);
    for (const [k, { move, talk }] of remarks.entries()) {
      assert.notEqual(move.text, remarks[k - 1]?.move.text, `${id} ${i}`);
      if (SHORT.includes(move.text)) { short++; assert.match(talk.last.text, /\bdo you\b/i, `"${talk.last.text}" "${move.text}"`); }
    }
  }
  assert.ok(short > 5, `${short} short answers`);
});

test('whoever is doubted answers the doubt and does not begin a story', () => {
  const lines = Array.from({ length: 30 }, (_, i) => watched(bar, town, STRATEGIES['tells of their own'], `run doubt ${i}`).remarks).flat().filter(({ talk }) => talk.last?.point?.startsWith('common/doubts'));
  assert.ok(lines.length > 20, `${lines.length} doubts`);
  for (const { move, talk } of lines) assert.ok(![...OWN, ...LONG, ...MIDDLE].includes(move.text), `"${talk.last.text}" "${move.text}"`);
});

test('a question that wants a day and a deed gets one, and a vague way leaves them out', () => {
  const answers = (examples) => watched(rooms.questions, small, wayOf({ id: 'x', says: '', examples }), 'run list').events.filter((event) => event.who === 'you' && event.has);
  assert.ok(answers(1).length && answers(1).every((event) => event.has.includes('example') && event.has.includes('own')));
  assert.ok(answers(0).length && answers(0).every((event) => !event.has.includes('example')));
});

test('a way sees only what a visitor sees', () => {
  const altered = (talk) => ({ ...talk, minds: Object.fromEntries(Object.entries(talk.minds).map(([id, mind]) => [id, { ...mind, warmth: -1, trust: 1, interest: 0, rung: 3, wish: 9 }])), thoughts: [{ text: 'a thought' }] });
  for (const id of ['a bit of everything', 'says it late']) {
    let count = 0;
    const eye = (talk, draw, mine) => { const now = STRATEGIES[id](talk, draw, mine); count++; assert.deepEqual(STRATEGIES[id](altered(talk), draw, mine), now); return now; };
    for (const [room, library] of [[bar, town], [rooms.key, small], [rooms.evening, small]]) drained(evening({ room, library, graphs: graphsFor(room, library), way: eye, seed: 'run sees', vary: [], mode: 'typed' }));
    assert.ok(count > 30);
  }
});

// ---- luck

test('the band is read off so that nine of ten fresh evenings lie in it', () => {
  const hundred = Array.from({ length: 99 }, (_, i) => i + 1);
  assert.equal(quantile(hundred, 0.05), 5);
  assert.equal(quantile(hundred, 0.95), 95);
  // Many bands of a hundred numbers each, and fresh numbers from the same lopsided source.
  const draw = luck('band');
  const lopsided = (...names) => Math.exp(normal(draw(...names)));
  const inside = mean(Array.from({ length: 1500 }, (_, band) => {
    const { low, high } = luckOf({ evenings: Array.from({ length: 100 }, (_, i) => ({ counts: { words: lopsided(band, i) } })) }, 'words');
    return mean(Array.from({ length: 20 }, (_, i) => { const fresh = lopsided(band, 'fresh', i); return Number(fresh >= low && fresh <= high); }));
  }));
  assert.ok(Math.abs(inside - 0.9) < 0.01, `${(100 * inside).toFixed(1)} of 100`);
  // The same with evenings: three ways, so that the luck of one band does not decide.
  const evenings = mean(['answers when asked', 'asks on', 'holds an opinion'].map((strategy) => {
    const runs = (seed) => runRoom({ room: bar, library: town, strategy, evenings: 100, seed, reads: false });
    const { low, high } = luckOf(runs('band'), 'turnShare');
    return mean(runs('fresh').evenings.map(({ counts }) => Number(counts.turnShare >= low && counts.turnShare <= high)));
  }));
  assert.ok(evenings > 0.83 && evenings < 0.96, `${(100 * evenings).toFixed(0)} of 100 fresh evenings`);
});

test('too few evenings give no band', () => {
  assert.equal(luckOf(runRoom({ room: bar, library: town, strategy: 'asks on', evenings: 20, reads: false }), 'share'), null);
});

test('the band of a visitor lies around their evening and says what it is made of', () => {
  const { events } = watched(bar, town, STRATEGIES['asks on'], 'run one of them');
  const { counts, quiet, left } = madeFrom(events);
  const band = bandFor({ ...counts, ownStory: 0 }, bar, town, { quiet, left, evenings: 60 });
  assert.equal(band.about, NOT_YOU);
  const row = band.rows.find((one) => one.count === 'turnShare');
  assert.ok(row.low < row.yours && row.yours < row.high, JSON.stringify(row));
  assert.match(row.says, /luck alone/);
  const stories = band.rows.find((one) => one.count === 'ownStory');
  assert.equal(stories.yours, 0);
  assert.ok(stories.high >= 1, 'one evening without a story does not show that there never is one');
  for (const { as, next, says } of band.rows) {
    const [from, to] = says.match(/from ([\d.]+)(?: of 100)? to ([\d.]+)(?: of 100)?\./).slice(1).map((n) => Number(n) / (as === 'percent' ? 100 : 1));
    assert.ok(from <= next.low && to >= next.high && from >= 0, `written down, it never gets narrower: ${next.low} to ${next.high}: ${says}`);
    if (as === 'whole') assert.ok(Number.isInteger(from) && Number.isInteger(to), says);
  }
  assert.ok(!band.rows.some((one) => one.count === 'share'), 'a typed evening says nothing about seconds, so nothing is shown beside it');
});

test('whoever only gets up has gone as well: the hundred evenings are no longer than theirs', () => {
  const { events } = watched(bar, town, STRATEGIES['asks on'], 'run up early 2'), sat = events.find(({ what }) => what === 'sits-down'), until = events.filter(({ at, turn }) => at < sat.at + 60 && turn !== undefined), last = until.at(-1), up = { ...sat, id: last.id + 1, at: last.at, turn: last.turn, what: 'gets-up' };
  const { counts, quiet, left } = madeFrom([...until, up]);
  assert.equal(left, last.turn - sat.turn);
  assert.equal(madeFrom([...until, up, { ...up, id: up.id + 1, what: 'sits-down' }]).left, undefined, 'whoever sits down again has not');
  const rows = (more) => bandFor(counts, bar, town, { quiet, evenings: 40, ...more }).rows, of = (more) => rows(more).find(({ count }) => count === 'questions');
  assert.deepEqual([rows({ left }), rows({})].map((all) => all.filter(({ as }) => as === 'percent').length > 0), [false, true], 'of a short evening no share is told: the next one lies elsewhere too often');
  assert.ok(1.5 * of({ left }).middle < of({}).middle, 'and with the whole evening before them they would ask far more');
});

test('what is said about the next evening holds for the next evening, not only for the stand-in', () => {
  const of = (seed) => madeFrom(watched(bar, town, STRATEGIES['asks on'], seed).events);
  const fresh = Array.from({ length: 40 }, (_, i) => of(`run after ${i}`).counts).map(({ turns, of: lines }) => turns / lines);
  const rows = Array.from({ length: 6 }, (_, i) => { const { counts, quiet, left } = of(`run tonight ${i}`); return bandFor(counts, bar, town, { quiet, left, evenings: 60, seed: `${i}` }).rows.find((row) => row.count === 'turnShare'); });
  // Tonight was luck as well, so the next evening may lie further off than the evenings of the stand-in from each other.
  for (const { low, high, next } of rows) assert.ok(next.high - next.low > high - low, `${next.low} to ${next.high}, and not only ${low} to ${high}`);
  const inside = mean(rows.map(({ next }) => mean(fresh.map((share) => Number(share >= next.low && share <= next.high)))));
  assert.ok(inside > 0.82, `${(100 * inside).toFixed(0)} of 100 next evenings`);
});

// ---- somebody else in the chair

test('a stand-in asks as often and talks as long as the evening it is made from', () => {
  for (const id of ['asks on', 'tells of their own', 'a bit of everything', 'answers when asked']) {
    const { events } = watched(bar, town, STRATEGIES[id], 'run model');
    const { counts, quiet, left } = madeFrom(events);
    const way = standInFor(counts, { room: bar, library: town, quiet, left });
    const { evenings } = runRoom({ room: bar, library: town, strategy: way, evenings: 60, reads: false, seed: 'like you' });
    const perTurn = (key) => mean(evenings.map((one) => one.counts[key])) / mean(evenings.map((one) => one.counts.turns));
    const near = (key, slack) => assert.ok(Math.abs(perTurn(key) - counts[key] / counts.turns) < slack, `${id}: ${key} ${perTurn(key).toFixed(2)} for ${(counts[key] / counts.turns).toFixed(2)}`);
    near('questions', 0.12); near('ownStory', 0.12); near('hedged', 0.08);
    const share = mean(evenings.map((one) => one.counts.turns / one.counts.of));
    assert.ok(Math.abs(share - counts.turns / counts.of) < 0.06, `${id}: ${share.toFixed(2)} of all remarks for ${(counts.turns / counts.of).toFixed(2)}`);
    const words = mean(evenings.map((one) => one.counts.words));
    assert.ok(Math.abs(Math.log(words / counts.words)) < 0.3, `${id}: ${words.toFixed(1)} words for ${counts.words.toFixed(1)}`);
  }
  // Somebody who speaks only when asked, and then tells of their own: what they tell in answer counts like what they tell unasked.
  const told = { turns: 8, of: 60, words: 9, questions: 0, askedOn: 0, ownStory: 6, hedged: 0, asked: 9, answered: 8 };
  const { evenings } = runRoom({ room: bar, library: town, strategy: standInFor(told, { room: bar, library: town }), evenings: 40, reads: false, seed: 'only when asked' });
  const stories = mean(evenings.map(({ counts }) => counts.ownStory)) / mean(evenings.map(({ counts }) => counts.turns));
  assert.ok(Math.abs(stories - 0.75) < 0.15, `${stories.toFixed(2)} of its remarks are stories, for 0.75`);
});

test('a stand-in that fell silent falls silent, one that left leaves, and one that said nothing says nothing', () => {
  const counts = { turns: 8, of: 60, words: 7, questions: 2, askedOn: 2, ownStory: 2, hedged: 0, asked: 4, answered: 4 };
  const last = (way) => yours(watched(bar, town, way, 'run silent').events).at(-1)?.at ?? 0;
  assert.ok(last(standIn(counts, { quiet: { after: 60, for: 200 } })) < 75);
  assert.ok(last(standIn(counts, { quiet: { after: 150, for: 20 } })) > 75, 'the last remark before the end is no silence');
  assert.equal(watched(bar, town, standIn(counts, { left: 9 }), 'run gone').talk.over.why, 'you left');
  assert.equal(yours(watched(bar, town, standIn({ turns: 0, of: 40, words: null, asked: 3, answered: 0 }), 'run mute').events).length, 0);
});

test('a stand-in says that it is not the visitor, and keeps an open list of what it gets wrong', () => {
  const one = standIn({ turns: 6, of: 30, words: 8, questions: 1, askedOn: 1, ownStory: 1, hedged: 0, asked: 2, answered: 2 });
  assert.equal(aboutStandIn(one), 'This is not you. It asks as often as you and talks as long as you.');
  const other = wrong(wrong(one, 'I would not leave there'), 'I never talk about work');
  assert.deepEqual(other.wrongs, ['I would not leave there', 'I never talk about work']);
  assert.deepEqual(one.wrongs, [], 'the first one stays as it was');
  assert.deepEqual(other.manner, one.manner, 'the list is shown and corrects no number in secret');
  assert.match(aboutStandIn(other), /2 things wrong: "I would not leave there", "I never talk about work"/);
});

// ---- the judged numbers

test('the engine takes other numbers, and the tables as they stand change nothing', () => {
  const plays = (more) => runRoom({ room: bar, library: town, strategy: 'a bit of everything', evenings: 6, seed: 'tables', reads: false, ...more }).evenings;
  assert.deepEqual(plays({ heart: HEART, floor: FLOOR }), plays({}));
  const cold = { ...HEART, strikes: { ...HEART.strikes, 'took-up': { warmth: -0.5, interest: 0 }, 'told-own': { warmth: -0.5, trust: 0, interest: 0 } } };
  assert.ok(mean(plays({ heart: cold }).map((one) => one.feels.ines.warmth)) < mean(plays({}).map((one) => one.feels.ines.warmth)) - 0.2, 'other numbers for the feelings arrive');
  const later = open({ ...castRoom(bar, town, { seed: 'x' }), heart: cold });
  assert.equal(later.minds.ines.heart.strikes['took-up'].warmth, -0.5);
});

test('every judged number is drawn from its range, each for itself, and the same version comes back', () => {
  assert.deepEqual(versionOf('7'), versionOf('7'));
  const versions = Array.from({ length: 300 }, (_, i) => versionOf(i));
  const valueAt = (version, { where, path }) => path.split('.').reduce((inner, key) => inner[key], version[where]);
  for (const row of JUDGED) {
    const values = versions.map((version) => valueAt(version, row));
    const [low, high] = [Math.min(...values), Math.max(...values)];
    assert.ok(high > low, `${row.id} varies`);
    if (row.range) assert.ok(low >= row.range[0] && high <= row.range[1] && high - low > 0.9 * (row.range[1] - row.range[0]), row.id);
    if (row.as === 'size' && !row.most) assert.ok(Math.max(...values.map((value) => Math.abs(Math.log(value / row.value)))) <= Math.log(FACTOR) + 1e-9, row.id);
    if (row.as === 'chance') assert.ok(low > 0 && high < 1, row.id);
  }
  for (const { heart: { rungs, goes }, floor: { urge } } of versions) { assert.ok(rungs[1] <= rungs[2] && rungs[2] <= rungs[3] && goes.shows >= goes.interest && urge[0] <= urge[1]); }
  const [a, b] = ['heart.strikes.took-up.warmth', 'heart.strikes.took-up.interest'].map((id) => JUDGED.find((row) => row.id === id));
  const logs = (row) => versions.map((version) => Math.log(valueAt(version, row) / row.value));
  const [x, y] = [logs(a), logs(b)];
  assert.ok(Math.abs(mean(x.map((value, i) => value * y[i]))) < 0.02, 'two numbers are drawn apart from each other');
});

test('what has a source is not varied, and every number of the feelings is', () => {
  for (const path of ['spread', 'forget', 'wordsPerSecond', 'offset', 'nod']) assert.deepEqual(versionOf('s').floor[path], FLOOR[path]);
  const known = new Set(JUDGED.map((row) => row.id));
  for (const [what, step] of Object.entries(HEART.strikes)) for (const key of Object.keys(step)) assert.ok(known.has(`heart.strikes.${what}.${key}`));
  const off = withoutThe(SWITCHES.find((one) => one.id === 'strikes.insulted').rows).heart;
  assert.deepEqual(off.strikes.insulted, { warmth: 0, trust: 0, strain: 0 });
  assert.deepEqual(off.strikes.praised, HEART.strikes.praised);
});

// ---- what our rules settle, and what they only repeat

const FAST = { versions: 30, evenings: 8, closer: 60 };

test('what we wrote into the ways or into the feelings is not asked at all', () => {
  const ask = (count, ways = ['asks on', 'tells of their own']) => settles({ room: bar, library: town, ways, count }, FAST);
  for (const count of ['askedOn', 'words', 'warmth', 'trust']) { const answer = ask(count); assert.ok(answer.refused && !answer.settled, count); assert.match(answer.says, /We do not answer this/); }
  assert.ok(ask('talks longer', ['leaves early', 'asks on']).refused, 'whoever is written to leave has the shorter evening');
  assert.ok(ask('a secret', ['only listens', 'asks something new']).refused);
  assert.throws(() => ask('is happier'), /Nobody can ask/);
});

test('a lead that hangs on one thing of ours is refused, and the thing is named', () => {
  const answer = settles({ room: bar, library: town, ways: ['asks on', 'tells of their own'], count: 'is asked more' }, FAST);
  assert.ok(answer.in >= 0.8 * answer.of, 'it is as stable as can be');
  assert.ok(answer.refused && !answer.settled, answer.says);
  assert.equal(answer.by, 'common/asks after tell');
  assert.match(answer.why, /everybody asks back when you tell something/);
});

test('two ways that do the same in a room are not ranked there', () => {
  // Nobody came to the bar to say anything, so bringing it at once and bringing it late are the same evening.
  const answer = settles({ room: bar, library: town, ways: ['says it at once', 'says it late'], count: 'is asked more' }, { versions: 5, evenings: 3 });
  assert.deepEqual([answer.settled, answer.first, answer.in, answer.alike], [false, null, 0, 5]);
  assert.match(answer.says, /exactly alike/);
});

test('a question with nothing in it is not settled, however many versions are asked', () => {
  // The same way twice, with luck of its own: whatever comes first comes first by chance.
  // In a small room our numbers change little. If all versions had the same few evenings, one of the two would win in every version.
  const twin = (salt) => Object.assign((talk, draw, mine) => STRATEGIES['a bit of everything'](talk, draw.for(salt), mine), { id: `the same, ${salt}`, says: '', manner: { does: {} } });
  for (let i = 0; i < 8; i++) {
    const answer = settles({ room: rooms.clock, library: small, ways: [twin('one'), twin('two')], count: 'is spoken to more' }, { versions: 30, evenings: 4, seed: `nothing ${i}` });
    assert.ok(!answer.settled && !answer.refused, `${answer.says} ${JSON.stringify(answer.averages)}`);
  }
});

// ---- the branch nobody wants, and the next room

test('a room names the turns somebody may be afraid of, and each can be begun', () => {
  const room = { ...rooms.key, vary: [{ id: 'loud', title: 'It is loud', set: { 'place.noise': 0.7 } }, { id: 'shouts', title: 'She gets loud.', unwanted: true, set: { 'temper.nell': { touchy: 3 } } }], moments: ['doubted'] };
  const turns = branchesOf(room, small);
  assert.deepEqual(turns.map((one) => one.id), ['vary:shouts', 'moment:doubted', 'no:the-key']);
  assert.match(turns[2].says, /^Nell says no/);
  assert.deepEqual(beginIn(room, small, turns[0]).vary, ['shouts']);
  const doubt = branchesOf(bar, town).find((one) => one.id === 'moment:doubted');
  const played = (side, half, pair = 0) => took({ moments: [{ moment: 'doubted', side, pair, half, did: true }] }, doubt);
  assert.deepEqual([played('trigger', 0), played('control', 0), played('trigger', 1), played('trigger', 0, 1)], [true, false, false, false], 'a doubt that was only the first because its twin found no words is no beginning');
  for (const [i, way] of ['a bit of everything', 'talks a lot', 'gives way', 'tells of their own', 'a bit of everything', 'talks a lot', 'gives way', 'tells of their own'].entries()) {
    const { seed, from } = beginIn(bar, town, doubt, { seed: `begin ${i}` });
    assert.deepEqual(from, { branch: 'moment:doubted' }, 'its coin was picked, so the evening carries a mark');
    const { talk } = drained(evening({ room: bar, library: town, graphs: graphsFor(bar, town), way: STRATEGIES[way], seed, vary: [], mode: 'typed' }));
    assert.equal(talk.tosses[0].side, 'trigger', `${way}, ${seed}: the doubt comes first, whatever the visitor does`);
    assert.doesNotMatch(seed, /^run /, 'a play begins there, so it has no seed of a run');
  }
  const [wish] = branchesOf(rooms.evening, small);
  const no = beginIn(rooms.evening, small, wish);
  assert.ok(open(castRoom(rooms.evening, small, { seed: `${no.seed}/0` })).minds.nell.wish < 0.25, 'the wish was a no before the first word');
  assert.ok(took({ moments: [], matter: { stands: RUNGS[0] } }, turns[2]) && !took({ moments: [], matter: { stands: 'agree' } }, turns[2]));
});

test('two explanations are told apart in the room where they differ, and nowhere if they are the same', () => {
  const question = { one: EXPLANATIONS['waits to be asked'], other: EXPLANATIONS['quiet among many'] };
  const answer = nextRoom(question, [rooms.clock, bar], town.lives && { ...town, webs: { ...town.webs, ...small.webs }, lives: { ...town.lives, ...small.lives } }, { evenings: 50 });
  assert.ok(answer.best.apart > 0.6);
  assert.match(answer.says, /^Two explanations: .* Only your own evening there counts\.$/);
  assert.doesNotMatch(answer.says, /[Bb]oth fit/, 'nobody has compared them with the visitor here');
  assert.equal(answer.rooms.length, 2, 'the figures of every room are there');
  const same = nextRoom({ one: EXPLANATIONS['tires early'], other: Object.assign((...now) => EXPLANATIONS['tires early'](...now), { id: 'x', says: 'You tire.', manner: {} }) }, [bar], town, { evenings: 50 });
  assert.equal(same.room, null);
  assert.match(same.says, /No room here tells the two apart/);
  const doubted = nextRoom({ one: EXPLANATIONS['gives way when doubted'], other: EXPLANATIONS['hedges anyway'] }, [bar], town, { evenings: 60 });
  const apart = (count) => doubted.all.find((sign) => sign.count === count).apart;
  assert.ok(apart('pair:doubted') > 0.6 && apart('pair:doubted') > 2 * apart('hedged'), `how often somebody hedges says less than when they do it: ${apart('pair:doubted')}, ${apart('hedged')}`);
});
