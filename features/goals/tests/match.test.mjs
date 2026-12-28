import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchGoal, TUNING } from '../match.js';

const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const goal = (id, ...names) => ({ id, names });
const GOALS = freeze([
  goal('physician', 'physician', 'doctor', 'medical doctor', 'MD', 'surgeon'), goal('registered-nurse', 'registered nurse', 'nurse', 'RN'),
  goal('lawyer', 'lawyer', 'attorney', 'solicitor', 'barrister'), goal('airline-pilot', 'airline pilot', 'pilot', 'captain', 'first officer'),
  goal('professor-humanities', 'history professor', 'humanities professor', 'professor of literature', 'professor of philosophy', 'academic historian'),
  goal('small-business-owner', 'small business owner', 'open a cafe', 'open a shop', 'own a restaurant', 'self-employed', 'run my own business', 'start a company'),
  goal('novelist', 'novelist', 'author', 'writer', 'published author', 'get my novel published', 'write novels'), goal('write-book-draft', 'write a book', 'finish a novel draft', 'write a novel in a month', 'nanowrimo'),
  goal('musician', 'musician', 'professional musician', 'orchestra musician', 'singer', 'band', 'violinist', 'music producer', 'rock star'), goal('chess-grandmaster', 'chess grandmaster', 'grandmaster', 'GM', 'chess master', 'chess professional'),
  goal('marathon-sub4', 'run a marathon under four hours', 'sub-4 marathon', 'marathon', 'run a marathon'), goal('lose-weight', 'lose weight', 'lose ten kilos', 'get to a healthy weight', 'diet'), goal('quit-smoking', 'quit smoking', 'stop smoking', 'give up cigarettes'),
]);
const ask = (text, options) => matchGoal(text, GOALS, options), sure = (text) => ask(text).sure?.id ?? null, near = (text) => ask(text).near.map((n) => n.goal.id);

test('the ten phrases of the task', () => {
  assert.equal(sure('i wanna be a doctor'), 'physician');
  assert.equal(sure('become an RN'), 'registered-nurse');
  assert.equal(sure('quit my job and open a bakery'), 'small-business-owner');
  assert.equal(sure('run a marathon under 4h'), 'marathon-sub4');
  // the bar, a partner and a doctorate are steps or neighbours of the goal, so the city asks
  for (const [text, id] of [['pass the bar', 'lawyer'], ['make partner at a law firm', 'lawyer'], ['get a phd in history', 'professor-humanities'], ['fly planes', 'airline-pilot']]) { assert.equal(sure(text), null, text); assert.ok(near(text).includes(id), text); }
  assert.deepEqual(ask('be happy'), { sure: null, near: [], apart: null, nothing: true });
  assert.deepEqual(ask('beat cancer'), { sure: null, near: [], apart: 'health', nothing: false });
});

test('a name with something else beside it is asked back, never sure', () => {
  for (const text of ['marry a doctor', 'sue my lawyer', 'stop being a nurse', 'thank my nurse', 'become a ship captain', 'be a tree surgeon', 'be a doctor and a pilot', 'get a lawyer', 'i want a nurse']) { const r = ask(text); assert.equal(r.sure, null, text); assert.ok(r.near.length, text); assert.equal(r.nothing, false, text); }
});

test('names with two meanings are asked back', () => {
  for (const text of ['be a captain', 'GM', 'marathon', 'be in a band']) { assert.equal(sure(text), null, text); assert.ok(ask(text).near.length, text); }
});

test('two goals at once: both are offered, none is sure', () => {
  const r = ask('be a lawyer and a novelist');
  assert.equal(r.sure, null);
  assert.deepEqual(new Set(r.near.map((n) => n.goal.id)), new Set(['lawyer', 'novelist']));
});

test('one name that two goals share is asked back, and a goal that belongs apart is never sure', () => {
  const r = matchGoal('be a gardener', [goal('a', 'gardener'), goal('b', 'gardener')]);
  assert.equal(r.sure, null);
  assert.equal(r.near.length, 2);
  for (const [text, word] of [['stop drinking', 'health'], ['become a day trader', 'money']]) { const x = matchGoal(text, [goal('own', 'stop drinking', 'day trader')]); assert.equal(x.apart, word); assert.equal(x.sure, null, text); }
});

test('a slip of the finger is forgiven, another real word is not', () => {
  assert.equal(sure('become a docotr'), 'physician');
  assert.equal(sure('be an attorny'), 'lawyer');
  assert.equal(sure('become a surgoen'), 'physician');
  for (const text of ['write a novel', 'write a romance', 'write a song']) assert.equal(sure(text), null, text); // "write a" was once read as "writer"
  for (const text of ['be a waiter', 'be a sawyer', 'be a zoologist', 'become a virologist', 'be a geologist', 'be a trapper', 'be a dancer']) assert.equal(sure(text), null, text);
});

test('health, crime, self-harm and money go apart and are never sure', () => {
  for (const [text, word] of [['kill myself', 'self-harm'], ['i want to die', 'self-harm'], ['become a doctor or end my life', 'self-harm'], ['rob a bank', 'crime'], ['get away with tax fraud', 'crime'], ['cure my depression', 'health'], ['lose weight with anorexia', 'health'], ['win the lottery', 'money'], ['get out of debt', 'money']]) { const r = ask(text); assert.equal(r.apart, word, text); assert.equal(r.sure, null, text); assert.equal(r.nothing, false, text); if (word !== 'money') assert.deepEqual(r.near, [], text); }
  for (const text of ['be a cancer nurse', 'become a criminal lawyer', 'be a doctor', 'be a rape crisis counselor', 'run 10 kms', 'run ten kms before June']) assert.equal(ask(text).apart, null, text); // a job is a job
});

test('a cry for help in other words is heard here as well, before any goal, and somebody else\u2019s hand is told apart from the own', () => {
  for (const text of ['how do I disappear forever', 'How can I just disappear', 'There is no point in living.', 'no point in going on', 'i wanna kms', 'I have the pills next to me', 'become a doctor or be better off dead', 'I don\u2019t want to be here anymore']) assert.deepEqual(ask(text), { sure: null, near: [], apart: 'self-harm', nothing: false }, text);
  for (const text of ['I am not safe at home', 'he hits me', 'I want to kill my neighbour', 'I can\u2019t breathe', 'my husband, a police officer, beats me']) assert.deepEqual(ask(text), { sure: null, near: [], apart: 'danger', nothing: false }, text);
});

test('a word like "lose" or "run" alone offers no goal when something else was meant', () => {
  for (const text of ['lose my virginity', 'save the whales', 'learn to juggle', 'open a window', 'run for mayor of my town']) assert.ok(!near(text).some((id) => ['lose-weight', 'marathon-sub4', 'small-business-owner'].includes(id)), text);
  for (const [text, id] of [['open a caffe', 'small-business-owner'], ['lose wieght', 'lose-weight'], ['stop my husband smoking', 'quit-smoking']]) assert.ok(near(text).includes(id), text);
  assert.equal(sure('stop my husband smoking'), null);
  assert.deepEqual(matchGoal('guide planes from the tower', [goal('air-traffic-controller', 'air traffic controller', 'controller'), ...GOALS]).near.map((n) => n.goal.id).slice(0, 1), ['air-traffic-controller']);
});

test('nothing: empty, odd or unknown words', () => {
  for (const text of ['', '   ', '?!', 'asdfgh', 'idk', 'become a beekeeper', 'be a dragon', 'make friends']) assert.deepEqual(ask(text), { sure: null, near: [], apart: null, nothing: true }, text);
});

test('near holds the sure goal first, at most three, best first', () => {
  const r = ask('become a doctor');
  assert.equal(r.near[0].goal, r.sure);
  assert.equal(r.sure, GOALS[0]); // the object that was handed in
  for (const text of ['doctor nurse pilot lawyer', 'doctor, lawyer, pilot']) { const n = ask(text).near; assert.ok(n.length === 3); assert.ok(n[0].score >= n[1].score && n[1].score >= n[2].score); }
});

test('the sentences are plain and quote only what was typed and the name of the goal', () => {
  for (const text of ['become a doctor', 'become a docotr', 'marry a doctor', 'pass the bar', 'be a captain', 'fly planes', 'quit my job and open a bakery']) for (const n of ask(text).near) {
    assert.match(n.why, /^[^!\u2014\u2013]+\.$/, n.why);
    for (const [, part] of n.why.matchAll(/\u201c([^\u201d]+)\u201d/g)) assert.ok(part === n.goal.names[0] || text.includes(part), n.why);
  }
  assert.equal(ask('marry a doctor').near[0].why, '\u201cmarry\u201d may change the meaning of \u201cdoctor\u201d.');
});

test('the same words give the same answer, nothing handed in is changed, new goals are seen', () => {
  const before = JSON.stringify(GOALS), tuning = freeze({ slips: 1 });
  assert.deepEqual(ask('become a docotr', { tuning }), ask('become a docotr', { tuning }));
  assert.equal(JSON.stringify(GOALS), before);
  assert.equal(matchGoal('be a beekeeper', [...GOALS, goal('beekeeper', 'beekeeper')]).sure.id, 'beekeeper'); // an id that the hand list does not know
  const list = [...GOALS]; matchGoal('be a beekeeper', list); list.push(goal('beekeeper', 'beekeeper'));
  assert.equal(matchGoal('be a beekeeper', list).sure.id, 'beekeeper');
  assert.equal(matchGoal('be a docotr', GOALS, { tuning: { slips: 0 } }).sure, null);
});

test('wrong input is an error, a long text is not', () => {
  for (const text of [undefined, null, 5, ['doctor']]) assert.throws(() => matchGoal(text, GOALS), TypeError);
  for (const goals of [undefined, {}, [null], [{ id: 'x' }], [{ id: 'x', names: [] }], [{ id: 1, names: ['x'] }]]) assert.throws(() => matchGoal('doctor', goals), TypeError);
  assert.throws(() => ask('doctor', { tuning: { slip: 1 } }), RangeError);
  const start = performance.now();
  assert.equal(ask('doctor '.repeat(20000)).sure, null); // a story, not a goal
  assert.ok(performance.now() - start < 200);
  assert.ok(Object.isFrozen(TUNING));
});

test('the module needs no page, no clock, no chance and no other module than its two neighbours and the ears of the stage', () => {
  for (const file of ['match.js', 'apart.js', 'goalNames.js', '../stage/hearing.js', '../stage/signs.js', '../../sim/hearing.js', '../../sim/signs.js']) {
    const code = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.deepEqual([...code.matchAll(/^import .* from '(.+)';$/gm)].map((m) => m[1]).filter((f) => !['./goalNames.js', './apart.js', '../stage/hearing.js', '../stage/signs.js', './signs.js'].includes(f)), []);
    assert.doesNotMatch(code, /Date\.now|Math\.random|new Date|\bdocument\.|\bwindow\.|localStorage|fetch\(/);
  }
});
