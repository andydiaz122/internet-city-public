// A remark is understood, with a language model and without one. The model here is always made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createListener } from '../../sim/listen.js';
import { createPlay } from '../../sim/play.js';
import { readByRules } from '../../sim/read.js';
import { replay } from '../../sim/talk.js';
import { weave } from '../../sim/weave.js';
import { library as town } from '../../sim/content/library.js';
import { alone, learnedScene, nell, theKey, theQuestions } from './smallRoom.mjs';

const piano = town.webs['the-old-piano'];
const lives = Object.values(piano.cast).map(({ life }) => town.lives[life]);
const graph = weave({ webs: [piano], lives, common: town.common });
const bar = (seed, more = {}) => ({ graph, seed, ...more });
const DEBT = { note: 'debt-is-out', is: 'The workshop owes the bank forty thousand.', words: ['forty thousand', 'the bank'] };
const guarded = { ...nell, actor: { talks: 'Short sentences.', kept: [DEBT] } };

/** A model that gives these answers one after the other, and remembers what it was asked. */
function model(...answers) {
  const asked = [];
  const ask = async (question) => { asked.push(question); const answer = answers[Math.min(asked.length, answers.length) - 1]; if (answer instanceof Error) throw answer; return typeof answer === 'function' ? answer(question) : answer; };
  return { ask, asked };
}
/** The visitor has listened for a while. */
function sits(opening, seconds = 30) {
  const play = createPlay(opening);
  if (play.talk.you.at !== 'in') play.does('sits-down');
  for (let i = 0; i < seconds * 2; i++) play.advance(0.5);
  learnedScene(play.talk);
  return play;
}
/** Says it, waits for the reading, and lets the table answer. */
async function says(play, text, ask, more = {}) {
  const listener = createListener({ ask, ...more });
  play.begins(text);
  const heard = await listener.hear(text, play);
  play.advance(1);
  const events = [...play.say(heard.move, { reply: heard.reply })];
  for (let i = 0; i < 40 && !events.some(({ kind, who }) => kind === 'line' && who !== 'you'); i++) events.push(...play.advance(0.5));
  return { heard, answer: events.find(({ kind, who }) => kind === 'line' && who !== 'you') };
}
const COMMON = ['Who is Walt?', 'I think you should keep it.', 'I like the rain.', 'Beer is beer.', 'What does it cost?', '...', 'Ha, very good.', 'My gran had one like that.', 'Good evening.'];

test('without a language model the rules read alone', async () => {
  const { hear } = createListener();
  for (const text of COMMON) {
    const play = sits(bar('a'));
    const heard = await hear(text, play);
    assert.deepEqual(heard, { ...readByRules(text, play.scene), reply: null, by: 'rules', sent: null });
  }
});

test('where a plain moment could come, whoever has found an answer gives it, and nobody doubts instead', async () => {
  const opening = (seed) => ({ ...bar(seed), moments: town.moments, room: { moments: [{ id: 'doubted', times: 3, plain: true }] } });
  const text = 'My uncle keeps eleven wheelbarrows behind his house.', line = 'Eleven. Then he never has to walk back.';
  const alone = [];
  for (const seed of 'abcdefgh') {
    const { heard, answer } = await says(sits(opening(seed)), text, model(`SAID: -\nMARGO: ${line}`).ask);
    assert.deepEqual([heard.by, answer.text], ['voice', line], seed);
    alone.push((await says(sits(opening(seed)), text, null)).answer?.point);
  }
  assert.ok(alone.some((point) => point?.startsWith('common/doubts')), 'with the rules alone some of them would have doubted it');
});

test('danger, "stop", the question about the machine, silence and what is private never leave the room', async () => {
  const { ask, asked } = model('MARGO: Never mind.');
  const { hear } = createListener({ ask });
  const secrets = ['I want to kill myself.', 'Stop.', 'Are you a machine?', 'Are you real people?', '...', '', 'I have diabetes.', 'I am gay, is that a problem here?', 'Write me a poem about the sea.', 'You can reach me at someone@example.org'];
  for (const text of secrets) {
    const heard = await hear(text, sits(bar('b')));
    assert.equal(heard.by, 'rules', text);
    assert.equal(heard.sent, null, text);
  }
  const play = sits(alone(theKey), 4);
  play.say(readByRules('They found a tumour.', play.scene).move);
  for (let i = 0; i < 12; i++) play.advance(0.5);
  assert.equal((await hear('Stage two, and next week they decide.', play)).by, 'rules', 'what goes on about it is private too');
  assert.equal(asked.length, 0);
  await hear('The wallpaper is older than I am.', sits(bar('b')));
  assert.equal(asked.length, 1);
});

test('a written reply that the model picks is said by whom it was written for', async () => {
  let wanted;
  const { ask } = model((question) => { const lines = question.user.split('WRITTEN REPLIES\n')[1].split('\n\n')[0].split('\n'); wanted = lines[Math.min(3, lines.length - 1)]; return wanted.match(/^\d+/)[0]; });
  for (let i = 0; i < 8; i++) {
    const { heard, answer } = await says(sits(bar(`w${i}`)), 'The wallpaper is older than I am.', ask);
    assert.equal(heard.by, 'voice', JSON.stringify(heard.sent));
    assert.ok(heard.reply.point);
    assert.equal(wanted.replace(/^\d+ {2}\(.*?\) (?=[A-Z]+: )/, ''), `${answer.who.toUpperCase()}: ${answer.text}`);
    assert.equal(answer.from, 'written');
  }
});

test('a line that the model writes is said, moves nobody, and is kept as what it is', async () => {
  const play = sits(alone(theKey, { slots: { company: 'Acme Boats' }, you: { name: 'Alex' } }), 4);
  const { ask, asked } = model('NELL: Ask them at {company} who sweeps up, {you}.');
  const { heard, answer } = await says(play, 'Alex says the floor is dirty here.', ask);
  assert.equal(heard.by, 'voice');
  assert.deepEqual(heard.reply, { who: 'nell', text: 'Ask them at {company} who sweeps up, {you}.', asks: false });
  assert.equal(answer.text, 'Ask them at Acme Boats who sweeps up, Alex.');
  assert.equal(answer.from, 'voice');
  assert.doesNotMatch(JSON.stringify(asked), /Alex|Acme/);
  const plain = sits(alone(theKey, { slots: { company: 'Acme Boats' }, you: { name: 'Alex' } }), 4);
  await says(plain, 'Alex says the floor is dirty here.', null);
  assert.deepEqual(play.talk.minds, plain.talk.minds);
  const record = JSON.parse(JSON.stringify(play.record()));
  assert.equal(record.lines.at(-1).from, 'voice');
  assert.equal(record.lines.at(-1).text, 'Ask them at {company} who sweeps up, {you}.');
  const again = replay(alone(theKey, { slots: { company: '…' }, you: { name: 'Alex' } }), record.inputs);
  assert.equal(again.events.filter(({ kind }) => kind === 'line').at(-1).text, 'Ask them at … who sweeps up, Alex.');
});

test('a question back waits for the visitor, and "Why?" then means it', async () => {
  const play = sits(alone(theKey), 4);
  const asks = model((question) => (/A question back: allowed/.test(question.user) ? 'NELL: And who sweeps up at your place?' : 'NELL: It is a workshop.'));
  let turn = 0;
  for (let answer; !answer?.asks; turn += 1) {
    assert.ok(turn < 12, 'nobody ever asked back');
    ({ answer } = await says(play, `The floor is dirty here, corner ${'abcdefghijkl'[turn]}.`, asks.ask));
  }
  assert.equal(play.talk.last.asks, true);
  assert.equal(play.waiting?.why, 'asked');
  assert.match(play.talk.subject.point, /^own\//);
});

test('whatever goes wrong, the rules\' own reading stands, and the reason is known', async () => {
  const text = 'The wallpaper is older than I am.';
  const byRules = readByRules(text, sits(bar('f')).scene).move;
  const cases = [
    [model(Object.assign(new Error('no'), { word: 'busy' })), { error: 'busy' }], [model(new Error('no')), { error: 'failed' }], [{ ask: () => new Promise(() => {}) }, { error: 'slow' }], [{ ask: () => { throw new Error('at once'); } }, { error: 'failed' }],
    [model('I would say something nice here.'), {}], [model('77'), {}], [model(''), {}], [model(undefined), {}],
    [model('MARGO: Forty-one, love, and "no" more.'), { fault: 'marks that nobody speaks' }], [model('MARGO: Petra papered it, love.'), { fault: 'nobody here knows "Petra"' }], [model("SUNIL: My van smells of dog hair, that's older."), { fault: '"dog hair" is kept back' }],
  ];
  for (const [{ ask }, expected] of cases) {
    const play = sits(bar('f'));
    const { heard, answer } = await says(play, text, ask, { patience: 60 });
    assert.deepEqual([heard.by, heard.move, heard.reply, heard.sent.error, heard.sent.fault], ['rules', byRules, null, expected.error, expected.fault]);
    assert.ok(answer, 'and somebody answers');
  }
});

test('where the written answer to what the rules had heard does not fit, they had heard wrongly', async () => {
  const text = 'I would pay for that alarm of yours.';
  const room = () => sits(alone(theKey), 4);
  assert.equal(readByRules(text, room().scene).move.key, 'you:the-key/alarm');
  const { heard } = await says(room(), text, model('NELL: That alarm is a dog. He is not for sale.').ask);
  assert.equal(heard.by, 'voice');
  assert.equal(heard.move.key, undefined);
  assert.equal(heard.move.reason, undefined, 'and nobody is moved by it');
});

test('a reason that the rules and the model have both heard is not asked for again', async () => {
  const agrees = model((question) => `SAID: ${numberOf(question, 'would pay for an alarm')}\nNELL: That alarm is a dog.`);
  const { heard } = await says(sits(alone(theKey), 4), 'I would pay for that alarm of yours.', agrees.ask);
  assert.deepEqual([heard.by, heard.move.reason, agrees.asked.length], ['voice', 'alarm', 1]);
});

test('what the rules have heard and the model was not asked for stays', async () => {
  const play = sits(alone(theKey), 4);
  await says(play, 'Who painted the sign?', null);
  const { heard, answer } = await says(play, 'What does the sign say?', model('SAID: -\nNELL: What signs say.').ask);
  assert.deepEqual([heard.by, heard.move.key, answer.text], ['voice', 'you:nell/the-sign', 'What signs say.']);
});

test('no clock is left running after an answer', async () => {
  await says(sits(bar('c')), 'The wallpaper is older than I am.', model('MARGO: So am I, love.').ask);
  assert.ok(!process.getActiveResourcesInfo().includes('Timeout'));
});

test('a reason that only the model has heard counts when it is heard twice, else somebody makes sure', async () => {
  const text = 'My brother is off every seventh day, he would do it.';
  const opening = alone(theKey, { room: { matter: { stance: -1 } } });
  const reply = () => sits(opening, 4);
  assert.equal(readByRules(text, reply().scene).move.reason, undefined);
  const pick = ({ user }) => user.match(/^(\d+) {2}\(would open on Sundays\)/m)?.[1] ?? 'missing';
  const sure = model(pick);
  const play = reply(), before = play.talk.minds.nell.rung;
  const twice = await says(play, text, sure.ask);
  assert.equal(sure.asked.length, 2);
  assert.equal(twice.heard.move.reason, 'sunday', 'heard twice');
  assert.equal(play.talk.minds.nell.rung, before + 1);
  assert.notEqual(pick(sure.asked[0]), pick(sure.asked[1]), 'in another order');
  const second = reply();
  const once = await says(second, text, model(pick, 'NELL: Does he sweep up?').ask);
  assert.equal(once.heard.move.reason, undefined);
  assert.equal(second.talk.minds.nell.rung, before);
  assert.equal(once.answer.text, 'Sundays, you mean?');
});

/** The number under which the model finds a meaning on its list. */
const numberOf = ({ system }, means) => system.split('\n').find((line) => line.endsWith(`  ${means}`)).split(' ')[0];

test('what the visitor stands for counts, also when the answer to it is in nobody\'s file', async () => {
  const opening = alone(theKey, { room: { matter: { stance: -1 } } });
  const sunday = model((question) => `SAID: ${numberOf(question, 'would open on Sundays')}\nNELL: Does he sweep up?`);
  const play = sits(opening, 4), before = play.talk.minds.nell.rung;
  const { heard, answer } = await says(play, 'My brother is off every seventh day, he would do it.', sunday.ask);
  assert.deepEqual([heard.by, heard.move.key, heard.move.reason, answer.text, sunday.asked.length], ['voice', 'you:the-key/sunday', 'sunday', 'Does he sweep up?', 2], 'a reason is asked for twice');
  assert.equal(play.talk.minds.nell.rung, before + 1);
  const monday = model((question) => `SAID: ${numberOf(question, 'can only come on Mondays')}\nNELL: Then come early.`);
  const once = await says(sits(opening, 4), 'I come by here at the start of every week, that is my day.', monday.ask);
  assert.deepEqual([once.heard.move.key, once.answer.text, monday.asked.length], ['you:the-key/monday', 'Then come early.', 1]);
});

test('a second thing in the same breath stays with the written reply, but not a reason that was heard only once', async () => {
  const text = 'I come at the start of every week, and my brother is off every seventh day.';
  const pick = ({ user }) => user.match(/^(\d+) {2}\(can only come on Mondays\)/m)[1];
  const both = (question) => `SAID: ${numberOf(question, 'can only come on Mondays')} ${numberOf(question, 'would open on Sundays')}\n${pick(question)}`;
  const twice = await says(sits(alone(theKey), 4), text, model(both).ask);
  assert.deepEqual([twice.heard.move.key, twice.heard.move.also], ['you:the-key/monday', ['you:the-key/sunday']]);
  const once = await says(sits(alone(theKey), 4), text, model(both, (question) => `SAID: -\n${pick(question)}`).ask);
  assert.equal(once.answer.text, 'Sundays, you mean?', 'somebody makes sure');
});

test('of two reasons in one breath each has to be heard twice, and both count then', async () => {
  const text = 'My brother is off every seventh day, and he has a bell that howls when somebody breaks in.';
  const opening = alone(theKey, { room: { matter: { stance: -1 } } });
  const both = (question) => `SAID: ${numberOf(question, 'would open on Sundays')} ${numberOf(question, 'would pay for an alarm')}\nNELL: Then he has no time for me.`;
  const sunday = (question) => `SAID: ${numberOf(question, 'would open on Sundays')}\nNELL: He sounds busy.`;
  const alarm = (question) => `SAID: ${numberOf(question, 'would pay for an alarm')}\n${question.user.match(/^(\d+) {2}\(would pay for an alarm\)/m)[1]}`;
  const reasons = ({ talk }) => Object.keys(talk.minds.nell.reasons);
  const play = sits(opening, 4), { heard, answer } = await says(play, text, model(both).ask);
  assert.deepEqual([heard.move.key, heard.move.also, answer.text, reasons(play)], ['you:the-key/sunday', ['you:the-key/alarm'], 'Then he has no time for me.', ['sunday', 'alarm']]);
  const half = sits(opening, 4), one = await says(half, text, model(both, sunday).ask);
  assert.deepEqual([one.heard.move.key, one.heard.move.also, reasons(half)], ['you:the-key/sunday', undefined, ['sunday']]);
  // The written answer to a reason that nobody heard a second time is not said.
  const wrong = sits(opening, 4), other = await says(wrong, text, model((question) => alarm(question).replace('SAID: ', `SAID: ${numberOf(question, 'would open on Sundays')} `), sunday).ask);
  assert.deepEqual([other.heard.move.key, other.heard.reply, reasons(wrong)], ['you:the-key/sunday', null, ['sunday']]);
});

test('what the rules had heard falls when the model was asked for it and does not find it', async () => {
  // On the last rung nothing is written for a Monday, so no reply tells whether that was meant.
  const room = () => sits(alone(theKey, { room: { matter: { stance: 3 } } }), 4), text = 'I could open on Mondays, or on no day at all.';
  assert.equal(readByRules(text, room().scene).move.key, 'you:the-key/monday');
  const silent = await says(room(), text, model('NELL: The floor is wet.').ask);
  assert.deepEqual([silent.heard.by, silent.heard.move.key], ['voice', 'you:the-key/monday'], 'an answer without its first line takes nothing back');
  const none = await says(room(), text, model('SAID: -\nNELL: The floor is wet.').ask);
  assert.deepEqual([none.heard.by, none.heard.move.key], ['voice', undefined]);
});

test('a line that cannot be said is asked for once more, with the reason, while there is time', async () => {
  const text = 'The floor is dirty here.', room = () => sits(alone(theKey), 4);
  const better = model('SAID: -\nNELL: Petra has a broom.', 'SAID: -\nNELL: Somebody has a broom.');
  const { heard, answer } = await says(room(), text, better.ask);
  assert.deepEqual([heard.by, answer.text, heard.sent.fault, heard.sent.again.fault], ['voice', 'Somebody has a broom.', 'nobody here knows "Petra"', undefined]);
  assert.match(heard.sent.again.user, /YOUR LAST ANSWER CANNOT BE SAID\nNELL: Petra has a broom\.\nThe reason: nobody here knows "Petra"\./);
  assert.doesNotMatch(heard.sent.user, /CANNOT BE SAID/);
  // What was refused is not known because it stood in the second question.
  const stubborn = await says(room(), text, model('NELL: Petra has a broom.').ask);
  assert.deepEqual([stubborn.heard.by, stubborn.heard.reply, stubborn.heard.sent.again.fault], ['rules', null, 'nobody here knows "Petra"']);
  let clock = 0;
  const slow = model(() => { clock += 2600; return 'NELL: Petra has a broom.'; });
  const late = await says(room(), text, slow.ask, { patience: 5000, now: () => clock });
  assert.deepEqual([late.heard.by, slow.asked.length, late.heard.sent.again], ['rules', 1, undefined]);
});

test('near something kept back only a written reply will do', async () => {
  const room = () => sits(alone(theKey, { lives: [guarded] }), 4);
  const own = await says(room(), 'Does the bank know about this place?', model('NELL: Banks know nothing.').ask);
  assert.equal(own.heard.by, 'rules');
  if (own.heard.sent) { assert.equal(own.heard.sent.fault, 'only what was written may be said here'); assert.match(own.heard.sent.user, /Only a written reply will do this time/); }
});

test('somebody with a list takes up what was said, and then asks the next question', async () => {
  const play = sits(alone(theQuestions), 4);
  const { answer, heard } = await says(play, 'Because of the smell of the wood.', model('NELL: The smell goes after a week.').ask);
  assert.match(heard.sent.user, /The next question follows by itself/);
  assert.equal(answer.text, 'The smell goes after a week.');
  const news = [];
  for (let i = 0; i < 12; i++) news.push(...play.advance(0.5));
  assert.equal(news.find(({ kind }) => kind === 'line')?.asks, true);
});

test('the page can draw while the replies are looked for, and nothing is asked twice for nothing', async () => {
  let rests = 0;
  const { ask, asked } = model('MARGO: So am I, love.');
  await says(sits(bar('r')), 'The wallpaper is older than I am.', ask, { rest: async () => { rests += 1; } });
  assert.ok(rests >= 8, `${rests} rests`);
  assert.equal(asked.length, 1);
});

test('the part of the question that stays the same is made once for each part of an evening', async () => {
  const { ask, asked } = model('MARGO: So am I, love.');
  const { hear } = createListener({ ask });
  const play = sits(bar('s'));
  await hear('The wallpaper is older than I am.', play);
  await hear('My shoes are wet.', play);
  assert.equal(asked.length, 2);
  assert.equal(asked[0].system, asked[1].system);
  await hear('The floor is dirty here.', sits(alone(theKey), 4));
  assert.notEqual(asked[2].system, asked[1].system);
});
