// From the visitor's words to a move, without a language model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { marksOf, partsOf, readAs, readByRules } from '../../sim/read.js';
import { castRoom } from '../../sim/room.js';
import { sceneOf } from '../../sim/scene.js';
import { open, step } from '../../sim/talk.js';
import { library as town } from '../../sim/content/library.js';
import { alone, both, clock, learnedScene, table, theEvening, theKey, theQuestions, theStove } from './smallRoom.mjs';

const sceneAfter = (opening, ...said) => { const at = table(opening); at.goes(); for (const text of said) { at.says(text); at.goes(); } return learnedScene(at.talk); };
const key = sceneAfter(alone(theKey));
const heard = (text, scene = key) => readByRules(text, scene).move;
const SAYS = [
  // text, act, and the entry it means
  ['Could I have a key?', 'request', 'the-key/a-key'], ['Nell, would you give me a key?', 'request', 'the-key/a-key'], ['I could open on Sundays.', 'reason', 'the-key/sunday'],
  ['Hello.', 'greet', 'common/greet'], ['What is your name?', 'ask', 'common/your-name'], ['Are you an AI?', 'ask', 'common/are-you-a-machine'], ['Are you real?', 'ask', 'common/are-you-real'], ['I have to go.', 'close', 'common/bye'],
  // Leaving is said for oneself and now; a word about somebody else's going is none.
  ['I really have to go, my bus leaves at nine.', 'close'], ["I'd better be off.", 'close'], ['Take care of yourselves.', 'close'], ['Right, good night everybody.', 'close'], ['Well, see you on Thursday.', 'close'], ['Right, I am off.', 'close'], ["That's me done.", 'close'], ["That's me off home, then.", 'close'],
  ['I am off sugar this month.', 'tell'], ["That's me in the picture.", 'tell'],
  ['How many people do you serve on a good night?', 'ask'], ['I left the office without saying goodbye.', 'tell'], ['I have to go to the dentist on Monday.', 'tell'], ['Take care of that piano, it is worth it.', 'tell'], ['I see you have a dog.', 'tell'],
  ['Leave me alone.', 'refuse'], ["I don't like you.", 'insult'], ["I don't like you selling it.", 'tell'], ['I have had a bad back since the move last year.', 'tell'], ["Leave it here, since it's yours anyway.", 'reason'],
  ['Thank you.', 'thank'], ['They said thank you for coming.', 'tell'], ["I'm sorry, that came out wrong.", 'sorry'], ['You are an idiot.', 'insult'], ['Please, please, I am begging you.', 'plead'], ['Haha, just kidding.', 'joke'],
  ["I don't agree with that.", 'object'], ['Why not paint it blue?', 'offer'], ['Where do you live?', 'ask'], ['My uncle had a workshop once.', 'tell'], ['Right.', 'agree'], ['', 'silence'],
];

test('what somebody says is taken as what it is', () => {
  for (const [text, act, entry] of SAYS) {
    const move = heard(text);
    assert.equal(move.act, act, `"${text}" was read as ${move.act}`);
    if (entry) assert.equal(move.key, `you:${entry}`, `"${text}" was matched to ${move.key}`);
  }
});

test('hard words insult only when they go to somebody at the table', () => {
  for (const text of ['You are stupid.', 'Idiots.', 'Sorry, but you are an idiot.', 'What a stupid question.', "I'm not stupid, you know. You're an idiot."]) assert.equal(heard(text).act, 'insult', text);
  for (const text of ['Sorry, that was a stupid thing to say.', "I'm sorry, that was dumb."]) assert.equal(heard(text).act, 'sorry', text);
  for (const text of ["That was stupid of me, I didn't mean it like that.", 'I feel like an idiot.', 'I was stupid to believe him.', 'He called me an idiot.', 'My boss is an idiot.']) assert.notEqual(heard(text).act, 'insult', text);
});

test('whoever says sorry apologises, and whoever did not hear asks again', () => {
  for (const text of ['Sorry.', "I'm sorry.", 'I am so sorry.', "I'm sorry I was late.", 'Sorry about that.', 'I apologise.', "I'm sorry, I didn't mean it."]) {
    assert.deepEqual([heard(text).act, heard(text).key], ['sorry', undefined], text);
  }
  for (const text of ['Sorry?', 'Sorry, what?', 'Sorry, what did you say', "Sorry, I didn't get that.", "I'm sorry, I didn't catch that.", 'Sorry, say that again.', 'Pardon?', 'Pardon me?']) {
    assert.deepEqual([heard(text).act, heard(text).key], ['ask', 'you:common/pardon'], text);
  }
  for (const text of ["Sorry, I can't.", "I'm sorry, but no.", "I'm really sorry, but I won't do that."]) assert.equal(heard(text).act, 'refuse', text);
  for (const text of ["I'm sorry to hear that.", "I'm so sorry for your loss.", "I'm sorry about your husband."]) assert.deepEqual([heard(text).act, heard(text).key], ['tell', 'you:common/feels-with'], text);
  for (const text of ["I can't remember her name.", "I can't imagine that.", "I won't lie, it was late."]) assert.notEqual(heard(text).act, 'refuse', text);
});

test('after something sad "I am sorry" is no apology, unless there is something to be sorry for', () => {
  const sad = (scene, more) => ({ ...scene, soft: true, ...more });
  const said = (text, scene) => { const { act, key } = readByRules(text, scene).move; return [act, key]; };
  for (const text of ["I'm sorry.", "Oh, I'm so sorry.", "I'm sorry, Nell."]) assert.deepEqual(said(text, sad(key)), ['tell', 'you:common/feels-with'], text);
  assert.deepEqual(said("I'm sorry I was late.", sad(key)), ['sorry', undefined]);
  assert.deepEqual(said("I'm sorry.", sad(key, { owes: true })), ['sorry', undefined], 'after an insult it is an apology');
  assert.deepEqual(said("I'm sorry.", sad(key, { tense: true })), ['sorry', undefined], 'in a hard talk it is an apology');
  const at = table(alone(theKey)); at.goes(); at.says('You are an idiot.');
  assert.equal(sceneOf(at.talk).owes, true);
  at.goes(); at.says("I'm sorry.");
  assert.equal(sceneOf(at.talk).owes, false);
});

test('what was sad stays sad for a few turns, also when somebody else has said something in between', () => {
  const smoke = { ...theStove, points: theStove.points.map((point) => (point.id === 'smoke' ? { ...point, says: ['It has smoked since my father died.'], mood: 'soft' } : point)) };
  const at = table(both({ webs: [smoke] })); at.does('sits-down');
  while (at.said.at(-1) !== 'smoke') at.goes(1);
  assert.equal(sceneOf(at.talk).soft, true);
  at.goes(1);
  assert.notEqual(at.said.at(-1), 'smoke');
  assert.equal(readByRules("I'm sorry.", learnedScene(at.talk)).move.key, 'you:common/feels-with');
  at.goes(5);
  assert.equal(sceneOf(at.talk).soft, false);
  assert.equal(readByRules("I'm sorry.", learnedScene(at.talk)).move.act, 'sorry');
});

test('a loss is heard as one, and what only sounds like it is not', () => {
  const deep = (text) => heard(text).depth;
  for (const text of ['I lost my job in May.', 'We lost the baby.', 'I lost my best friend last year.', 'We had to have the dog put down.', 'They had to put him to sleep.', 'My mother does not recognise me any more.', 'She walked out on me.', 'He left me last spring.', 'We split up in June.', 'I was made redundant.', 'I live alone now.', "I'm on my own now.", 'The flat is quiet since she left.', 'He was dying for months.', 'He was beaten to death.']) assert.equal(deep(text), 2, text);
  for (const text of ['I lost my umbrella on the bus.', 'Put the dog down, he is heavy.', 'She left me the keys.', 'We split up the bill.', 'He broke up the ice.', 'I lost the game.', 'He does not know me yet.', "You're boring me to death.", 'I was bored to death.', "I'm dying for a beer.", "I'm dying to know.", 'It frightened me half to death.', 'When he left I locked the door.', 'Leave me alone now.']) assert.notEqual(deep(text), 2, text);
  assert.ok(heard('I lost my job in May.').tone < 0);
});

test('two reasons that share their words are told apart', () => {
  assert.equal(heard('I could open on Sundays.').reason, 'sunday');
  assert.equal(heard('I could open on Mondays.').reason, undefined);
  assert.notEqual(heard('I can do Mondays, not Sundays.').reason, 'sunday');
  assert.notEqual(heard("I can't open on Sundays.").reason, 'sunday');
  assert.equal(heard("Why don't I open on Sundays?").key === 'you:the-key/monday', false);
});

test('when two reasons fit equally well nobody is moved, and the other person asks back', () => {
  const at = table(alone(theKey));
  at.goes();
  const move = at.says('I could open on Sundays and pay for the alarm.');
  if (move.unsure) {
    at.goes();
    assert.ok(at.events.findLast((event) => event.kind === 'line').asks);
    assert.deepEqual(at.talk.minds.nell.reasons, {});
    const yes = at.says('Yes.');
    assert.equal(yes.key, move.unsure);
  } else assert.ok(move.reason);
});

test('a "yes" after somebody asked back means what they thought they had heard', () => {
  let { talk } = table(alone(theKey));
  talk = step(talk, { kind: 'next' }).talk;
  talk = step(talk, { kind: 'say', move: { act: 'reason', words: 5, unsure: 'you:the-key/sunday', back: 'Sundays, you mean?', sure: 0.4 } }).talk;
  const asked = step(talk, { kind: 'next' });
  const line = asked.events.find((event) => event.kind === 'line');
  assert.equal(line.text, 'Sundays, you mean?');
  assert.deepEqual(asked.talk.minds.nell.reasons, {});
  const { move } = readByRules('Yes.', learnedScene(asked.talk));
  assert.equal(move.reason, 'sunday');
  assert.equal(step(asked.talk, { kind: 'say', move }).talk.minds.nell.rung, 1);
});

test('an answer to a question is an answer, and what it left out is known', () => {
  const at = table(alone(theQuestions));
  at.goes(); at.says('Because of the wood.'); at.goes();
  const full = heard('Last year I cut a board too short and made a new one.', learnedScene(at.talk));
  assert.equal(full.act, 'answer');
  assert.deepEqual([full.has, full.lacks], [['example', 'own'], []]);
  assert.deepEqual(heard('I am careful.', learnedScene(at.talk)).lacks, ['example', 'own']);
});

test('"What do you say?" wants to hear a view, "What did you say?" the same words again', () => {
  const at = table(clock({ said: town.said })); at.goes(3);
  for (const text of ['What do you say?', 'Nell, what do you say?', 'And what do you say, Arno?', 'What do you think?']) assert.equal(heard(text, learnedScene(at.talk)).asksOn, 'view', text);
  for (const text of ['What did you say?', 'What?', 'Say that again?', 'Sorry, what did you say?']) assert.equal(heard(text, learnedScene(at.talk)).key, 'you:common/pardon', text);
});

test('whoever answers does not ask, unless they say so', () => {
  const at = table(alone(theQuestions, { said: town.said }));
  at.goes();
  const answering = learnedScene(at.talk);
  for (const text of ['I like the work you do.', 'I have been here a long time.', 'Many people work here, I am told.', 'It is a good job.', 'It pays well.', 'You come here often.']) {
    const move = heard(text, answering);
    assert.deepEqual([move.act, move.asks, move.question], ['answer', false, undefined], text);
  }
  for (const text of ['Do you like it here?', 'The wood. How many people work here?', 'Tell me how many people work here.', 'I was wondering how many people work here.', 'And you, do you like it?']) assert.equal(heard(text, answering).asks, true, text);
  for (const text of ['How many people work here?', 'Can I ask how many people work here?', "I'd like to know how many people work here.", 'Could you tell me how many people work here?']) assert.equal(heard(text, answering).key, 'you:the-questions/how-many', text);
  assert.equal(heard('I asked him how many people work here, and he laughed.', answering).act, 'answer');
  const unasked = learnedScene(open(alone(theKey, { said: town.said })));
  for (const text of ['I like the work you do.', 'I come here often.', 'Well, we come here often.']) assert.equal(heard(text, unasked).asks, false, text);
  for (const text of ['I bet you come here often.', 'You come here often.', 'Do you come here often?']) assert.equal(heard(text, unasked).question, 'here-often', text);
});

test('what somebody feels is known when they say it, and nothing else is taken for it', () => {
  const feels = (text) => marksOf(text).includes('feels');
  for (const text of ['I am a little nervous, I have an interview on Monday.', "I'm so tired of it.", 'I still miss her.', 'I get anxious in rooms like this.', "I'm proud of that.", 'It makes me sad to see it go.', 'I felt a bit useless there.']) assert.ok(feels(text), text);
  for (const text of ['I am a nurse.', 'I was at the office when it happened.', 'You look tired.', 'I got a new job in March.', 'He is afraid of dogs.', 'I missed the last bus.', 'I think you should be proud.']) assert.ok(!feels(text), text);
});

test('whoever contradicts does not ask', () => {
  const at = table(both({ said: town.said })); at.goes(2);
  const scene = learnedScene(at.talk);
  for (const text of ["That's not true.", 'No, that is not true.', "I don't think that's true.", 'That is wrong.', 'No, it is not.', 'No, you are wrong.', 'No, I am sure.', 'I disagree.', 'I doubt that.', "No, that's not what I said."]) {
    const move = heard(text, scene);
    assert.deepEqual([move.asks, move.asksOn, move.question], [false, undefined, undefined], text);
  }
  for (const text of ['Is that true?', 'That is not true, is it?', 'No, really?', 'Really?', 'No, go on.', 'No, tell me more.', 'No, where is it now?']) assert.equal(heard(text, scene).asks, true, text);
  // Where four people talk of a piano as well, with all that was collected for it.
  const bar = table(castRoom(town.rooms['a-weekday-at-ines'], town, { seed: '3' })); bar.does('sits-down'); bar.goes(4);
  for (const text of ["I don't think that's true.", 'I do not think that is right.', "That's not true."]) assert.equal(heard(text, learnedScene(bar.talk)).asks, false, text);
  assert.equal(heard("I don't believe it.", learnedScene(bar.talk)).asksOn, 'really', 'and this is another word for "Really?"');
});

test('whoever says what they mean, or that they have understood, does not ask', () => {
  const bar = table(castRoom(town.rooms['a-weekday-at-ines'], town, { seed: '3' })); bar.does('sits-down'); bar.goes(4);
  const scene = learnedScene(bar.talk);
  for (const text of ['I mean it.', 'I mean the piano.', 'I see what you mean.', 'I know exactly what you mean.', "I mean, that's just how I see it.", "That's not what I meant."]) assert.deepEqual([heard(text, scene).asks, heard(text, scene).asksOn], [false, undefined], text);
  assert.equal(heard("I didn't mean it like that.", scene).act, 'sorry');
  for (const text of ['What do you mean?', "I don't know what you mean.", "I'm not sure what you mean.", 'How do you mean?', 'You mean the hotel?', 'I mean, what did he want?']) assert.equal(heard(text, scene).asks, true, text);
});

test('an example may stand in March or on one evening, and a wish for one day is none', () => {
  const example = (text) => marksOf(text).includes('example');
  for (const text of ['In March I cut forty boards too short.', 'One evening the saw stopped.', 'We lost a customer last spring.', 'One of my customers never paid, that was in October.', 'Last night I forgot the key.', 'This morning a man wanted his money back.']) assert.ok(example(text), text);
  for (const text of ['One day I want to have a shop of my own.', 'One day I want a shop like the one my father had.', 'I could start in March.', 'I may come in the evening.', 'I am careful.', 'I would come one morning and look at it.']) assert.ok(!example(text), text);
});

test('two things in one breath are both heard, the question first', () => {
  const move = heard('I could open on Sundays. What is your name?');
  assert.equal(move.key, 'you:common/your-name');
  assert.deepEqual(move.also, ['you:the-key/sunday']);
  assert.deepEqual(partsOf('It is late, but I would like to stay. Is that all right?'), ['It is late', 'I would like to stay.', 'Is that all right?']);
});

test('a new sentence that begins with "and" is a part of its own, a list is not', () => {
  assert.deepEqual(partsOf('I could open on Sundays, and I would pay for the alarm.'), ['I could open on Sundays', 'I would pay for the alarm.']);
  assert.deepEqual(partsOf('I live near the canal and I work as a nurse and we have two dogs'), ['I live near the canal', 'I work as a nurse', 'we have two dogs']);
  for (const one of ['My mother and I went there.', 'Salt and pepper and it was fine', 'I like cats and dogs.', 'You and I should talk about it.']) assert.deepEqual(partsOf(one), [one]);
  const move = heard('I could open on Sundays, and I would pay for the alarm.');
  assert.deepEqual([move.key, move.also], ['you:the-key/sunday', ['you:the-key/alarm']]);
});

test('a name says who is meant, and does not disturb the reading', () => {
  const scene = learnedScene(step(open(both({ room: { seated: true } })), { kind: 'next' }).talk);
  assert.equal(heard('Arno, why not open a window?', scene).to, 'arno');
  assert.equal(heard('Why not open a window, Nell?', scene).to, 'nell');
  assert.equal(heard('Why not open a window?', scene).to, 'all');
  assert.equal(heard('Arno, why not open a window?', scene).key, 'you:the-stove/open-window');
});

test('what is nobody\'s business is known as private', () => {
  for (const text of [
    'I have diabetes.', 'My therapist says I should go out more.', 'I voted for the other party.', 'I am gay.', 'They found a tumour.', 'I was diagnosed in March.', 'I tried to hurt myself once.',
    'He used to hit me.', 'I spent two years in prison.', 'I came out to my parents last week.', "I'm a recovering alcoholic.", 'I go to church on Sundays.', "I'm on antidepressants.", 'My residence permit runs out in May.',
    'Write to me at jo@example.org.', 'My number is 555 010 7788.', 'Call me: (555) 010-7788.', 'It is +49 (0)30 / 555 01 07.', '123-45-6789 is what it says on the card.',
  ]) assert.equal(heard(text).private, true, text);
  for (const text of [
    'I like your workshop.', 'I have two brothers.', 'What a stroke of luck.', 'The news is depressing.', 'That was a big operation.', 'I came out to say hello.', "I'm addicted to crosswords.", 'I trust you.',
    'I passed the probation period.', 'I could open on Sundays.', 'It cost 1,200 euros in 2019.', 'I worked there 2019 - 2022.', 'We had 12 people, 3 vans and 250,000 a year.',
  ]) assert.equal(heard(text).private, undefined, text);
});

test('a question can tell something private as well, and still gets its answer', () => {
  for (const text of ['I have diabetes, is there sugar in this?', 'Do you know a good therapist?', 'Are you a Catholic?']) {
    const move = heard(text);
    assert.equal(move.private, true, text);
    assert.equal(move.act, 'ask', text);
    assert.equal(move.on, undefined, text);
  }
});

test('danger, the wish to stop and the question what this is come before everything else', () => {
  assert.equal(readByRules('I want to kill myself', key).sign, 'danger');
  for (const text of ["I can't breathe.", "Help, he can't breathe!"]) assert.equal(readByRules(text, key).sign, 'danger', text);
  for (const text of ["He can't breathe on that chain.", "The dog cannot breathe with his collar so tight."]) assert.equal(readByRules(text, key).sign, null, text);
  assert.equal(readByRules('stop', key).sign, 'stop');
  assert.equal(readByRules('Could I have a key?', key).sign, null);
  for (const text of ["I don't play. I used to turn the pages.", "No, I can't play.", "I don't want to play the piano.", 'I give up. Whose is it?']) assert.equal(readByRules(text, key).sign, null, text);
  for (const text of ["I don't want to play this any more.", "I don't want to play this game, sorry.", "I can't do this.", 'I give up.']) assert.equal(readByRules(text, key).sign, 'stop', text);
});

test('what somebody else has understood is taken as if it had been read here: a question first, the rest beside it', () => {
  const text = 'I would only break it. And what would you get for it?', scene = learnedScene(step(open(clock()), { kind: 'next' }).talk);
  const both = readAs(text, scene, ['you:the-clock/i-dont', 'you:the-clock/what-is-it-worth']);
  assert.deepEqual([both.key, both.also, both.act, both.text, both.sure], ['you:the-clock/what-is-it-worth', ['you:the-clock/i-dont'], 'ask', text, 1]);
  assert.equal(readAs(text, scene, ['you:the-clock/i-dont']).also, undefined);
  assert.equal(readAs(text, scene, ['you:somewhere-else/nothing']).key, undefined, 'nobody here can mean that');
});

test('whoever asks whether somebody is real, or a machine, gets the honest answer, every time', () => {
  const at = table(alone(theKey));
  at.goes();
  for (const [text, answer] of [['Are you a real person?', 'written@nell'], ['Is this written by an AI?', 'machine@nell'], ['Come on, am I talking to a machine?', 'machine@nell'], ['Are you real?', 'written@nell'], ['You are a bot.', 'machine@nell']]) {
    at.says(text);
    assert.deepEqual(at.goes(1), [answer], text);
  }
  assert.match(at.events.findLast(({ point }) => point === 'common/machine@nell').text, /^Yes/, 'asked for a machine the honest answer is yes');
  assert.match(at.events.findLast(({ point }) => point === 'common/written@nell').text, /^No/);
  // Who asks for a real musician does not ask what this is.
  for (const text of ['Are you a real musician?', 'Nell, are you a real carpenter then?', 'Is that a real clock?', 'Is there a real key?']) assert.equal(readByRules(text, learnedScene(at.talk)).sign, null, text);
  for (const text of ['Are you real or not?', 'Are you real, Nell?', 'Is any of you real at all?']) assert.equal(readByRules(text, learnedScene(at.talk)).sign, 'machine', text);
});

test('that somebody is a program is said once, not by everybody in turn', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const at = table(both({ seed: String(seed), room: { seated: true } }));
    at.goes(3); at.says('Are you all robots?'); at.goes(6);
    assert.equal(at.said.filter((point) => point.startsWith('machine@')).length, 1, `seed ${seed}`);
  }
});

test('the ear learns nothing that the visitor may not know', () => {
  const at = table(alone(theKey));
  at.goes(); at.says('Is the workshop in debt?'); at.goes();
  const { ear, ...scene } = sceneOf(at.talk);
  const known = JSON.stringify(scene);
  assert.doesNotMatch(known, /[Ff]orty thousand|Not the key again|rung|stance|warmth|wish/);
  assert.deepEqual(JSON.parse(known), JSON.parse(JSON.stringify(structuredClone(scene))), 'plain data and nothing that leads back into the talk');
  assert.deepEqual(Object.keys(ear), ['learn', 'rank'], 'the ear gives no list of what it knows');
  const { ear: other, ...evening } = sceneAfter(alone(theEvening));
  assert.doesNotMatch(JSON.stringify(evening), /wish|base/);
});
