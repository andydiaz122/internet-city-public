// "Why?", "And then?", "What about you?": questions that only mean something after what was just said, and what people
// have behind their lines for whoever asks them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { asksOn } from '../../sim/askOn.js';
import { readByRules } from '../../sim/read.js';
import { sceneOf } from '../../sim/scene.js';
import { unaskedOf } from '../../sim/sheet.js';
import { alone, arno, bank, clock, common, learnedScene, nell, table, theKey } from './smallRoom.mjs';

const KINDS = {
  why: ['Why?', 'why', 'But why?', 'Why is that?', 'How come?', 'Why not?', 'What for?', 'Why do you say that?', 'Why did he do that?', 'What makes you say that?', 'Oh, why?', 'Why now?'],
  more: ['And?', 'And then?', 'Then what?', 'What happened then?', 'What happened next?', 'So what happened?', 'Tell me more.', 'Go on.', 'Please go on.', 'What was that like?', 'How was that?', 'What did you do?', 'What did he say?', 'And what did you do then?', "I'd like to hear more about that.", 'Tell me about it.', 'How did it end?', 'How did that go?'],
  really: ['Really?', 'Oh really?', 'Seriously?', 'No way!', 'Is that true?', 'Are you serious?', "You're kidding!", 'Did he?', 'She did?', "I can't believe it.", 'Are you sure?', 'Is that so?'],
  wow: ['Wow.', 'Oh no.', "That's crazy.", 'What a strange story.'],
  mean: ['What do you mean?', 'How do you mean?', 'What do you mean by that?', 'In what way?', 'Like what?', "I don't understand.", 'Meaning?'],
  how: ['How?', 'How did that happen?', 'How did you manage that?', 'How is that possible?'],
  who: ['Who?', 'Who was that?', "Who's that?", 'Who is she?', 'Who are they?', 'Who did that?'],
  when: ['When?', 'When was that?', 'How long ago was that?', 'Since when?', 'When did that happen?'],
  where: ['Where?', 'Where was that?', "Where's that?"],
  you: ['And you?', 'What about you?', 'How about you?', 'You?', 'A little. And you?', 'Not really, what about you?', 'I grew up by the sea. How about yourself?'],
  view: ['What do you think?', 'What would you do?', "What's your opinion?", 'What do you all think?', 'And what do you think?', 'How do you see it?'],
};

test('questions without a subject of their own ask on, each in its own way', () => {
  for (const [kind, texts] of Object.entries(KINDS)) for (const text of texts) assert.equal(asksOn(text), kind, `"${text}" was heard as ${asksOn(text)}`);
});

test('a question that has a subject, a greeting or a remark is no asking on', () => {
  for (const text of ['How are you?', 'What is your name?', 'Who wants to buy it?', 'Why are you selling the piano?', 'When do you close?', 'Where do you live?', 'How much is it?', 'Do you play?', 'What do I do now?', 'Hello.', 'Yes.', 'No.', 'I would go.', 'You are kind.', 'Then I should go.', 'What is this about?', 'Are you real?', 'May I sit here?', 'I think so too.', 'And I sold it.']) {
    assert.equal(asksOn(text), null, `"${text}" was heard as ${asksOn(text)}`);
  }
});

/** The clock, just after Nell has said that it stopped, or after Arno has asked the visitor something. */
const begins = (more) => { for (let i = 0; ; i++) { const at = table(clock({ seed: `c${i}`, ...more })); at.goes(1); at.does('sits-down'); if (at.said.at(-1) === 'it-stopped') return at; } };
const afterwards = (point, more) => {
  for (let i = 0; i < 400; i++) {
    const at = table(clock({ seed: `a${i}`, ...more }));
    at.goes(1); at.does('sits-down');
    for (let k = 0; k < 14 && !at.talk.over; k++) if (at.goes(1).at(-1) === point) return at;
  }
  throw new Error(`Nobody ever said "${point}".`);
};
const answer = (at) => at.goes(1).at(-1);

test('whoever is asked on has more to say, one layer after the other, and the reason, and the hour', () => {
  const at = begins();
  at.says('And then?');
  assert.equal(answer(at), 'it-stopped.more1');
  at.says('Really?');
  assert.equal(answer(at), 'it-stopped.more2');
  at.says('Why?');
  assert.equal(answer(at), 'it-stopped.more2.why');
  for (const [text, layer] of [['Why?', 'it-stopped.why'], ['When was that?', 'it-stopped.when'], ['How long ago was that, Nell?', 'it-stopped.when']]) {
    const other = begins(); other.says(text);
    assert.equal(answer(other), layer, text);
  }
});

test('the one who said it answers, and where nothing more is known they say so', () => {
  for (let i = 0; i < 12; i++) {
    const at = begins({ seed: `n${i}` });
    at.says('Where was that?');
    assert.equal(answer(at), 'thats-all@nell');
    assert.equal(at.events.findLast((event) => event.kind === 'line').who, 'nell');
  }
});

test('a tie to something that everybody can say means whoever says it', () => {
  let once = false;
  for (let i = 0; i < 40 && !once; i++) {
    const at = begins(); at.says('Where was that?'); answer(at);
    const other = table(clock({ seed: `t${i}` })); other.goes(1); other.does('sits-down'); other.says('Where was that?');
    once = other.goes(3).includes('after-goodbye');
  }
  assert.ok(once);
});

test('what somebody would have gone on to say comes when they are asked for it', () => {
  const at = afterwards('from-a-ship');
  at.says('Tell me more.');
  assert.equal(answer(at), 'for-a-coat');
});

test('asked by name, somebody explains what they said themselves, not what was said last', () => {
  const at = afterwards('let-it');
  at.says('Why, Nell?');
  assert.equal(answer(at), 'it-stopped.why');
});

test('"And then?" means the answer that the visitor was given, also when the others have gone on with something else', () => {
  const tells = { ...nell, knows: [{ ...nell.knows[0], asked: { more: 'He left the ladder here.', why: 'He was cheaper than a painter.' } }, nell.knows[1]] };
  const hears = (seed, lines) => { const at = begins({ lives: [tells, arno], seed }); at.says('Who painted the sign?'); assert.equal(answer(at), 'the-sign'); at.goes(lines); return at; };
  let others = 0;
  for (let i = 0; i < 8; i++) {
    const at = hears(`w${i}`, 2);
    assert.notEqual(at.said.at(-1), 'the-sign');
    at.says('And then?');
    assert.equal(answer(at), 'the-sign.more1');
    // Then there is no more of it, and the question is about what was said last.
    at.goes(1); at.says('And then?');
    assert.notEqual(answer(at), 'the-sign.more1');
    const named = hears(`w${i}`, 2); named.says('Why, Nell?');
    assert.equal(answer(named), 'the-sign.why');
    const other = hears(`w${i}`, 2);
    if (!other.talk.told.arno) continue;
    others += 1; other.says('Why, Arno?');
    assert.notEqual(answer(other), 'the-sign.why', 'somebody else is asked about what they said themselves');
  }
  assert.ok(others > 1);
  // After a while it is over, and the question means what is being talked about now.
  let over = 0;
  for (let i = 0; i < 40; i++) {
    const at = hears(`l${i}`, 0); const { turn } = at.talk; at.goes(7);
    if (at.talk.turn - turn < 5) continue;
    over += 1; at.says('And then?');
    assert.notEqual(answer(at), 'the-sign.more1');
  }
  assert.ok(over > 5, `${over} times`);
});

test('what somebody tells the visitor and does not tell lightly stands in the room for a moment', () => {
  const at = begins(); at.says('And then?'); at.goes(1);
  const light = at.take({ kind: 'next' });
  assert.ok(!light.some(({ why }) => why === 'stands in the room'));
  const other = begins(); other.says('And then?'); answer(other); other.says('Really?');
  assert.equal(answer(other), 'it-stopped.more2');
  const [lapse, opening] = other.take({ kind: 'next' }).filter(({ kind }) => kind !== 'reaction');
  assert.deepEqual([lapse.kind, lapse.why, opening.kind], ['lapse', 'stands in the room', 'opening']);
  assert.ok(lapse.seconds >= 1.7 && lapse.seconds <= 2.8, `${lapse.seconds} seconds`);
  // It is no end of the subject: whoever asks on now is still answered, and otherwise the table goes on.
  other.says('Why?');
  assert.equal(answer(other), 'it-stopped.more2.why');
});

test('"Why do you ask?" is answered, and the question is still open', () => {
  const at = afterwards('can-you');
  at.says('Why do you ask?');
  assert.equal(answer(at), 'can-you.why');
  assert.ok(sceneOf(at.talk).asked);
  const move = at.says('No.');
  assert.equal(move.key, 'you:the-clock/i-dont');
  assert.equal(answer(at), 'like-us');
});

test('"A little. And you?" gets the answer of the one who asked', () => {
  const at = afterwards('can-you');
  const move = at.says('I repair old clocks. And you?');
  assert.deepEqual([move.key, move.asksOn], ['you:the-clock/i-mend', 'you']);
  assert.equal(answer(at), 'can-you.you');
  assert.ok(at.goes(3).includes('then-do'), 'the others still hear what was said besides');
});

test('somebody who has been quiet can be asked what they think', () => {
  const at = afterwards('let-it');
  at.says('What do you think, Nell?');
  assert.equal(answer(at), 'her-view');
  const other = afterwards('let-it');
  other.says('And you, Arno?');
  answer(other);
  assert.equal(other.events.findLast((event) => event.kind === 'line').who, 'arno');
});

test('a question that ties on to the last line and that nobody foresaw is asked of whoever said it', () => {
  const at = begins();
  const move = at.says('Was he sad about it?');
  assert.deepEqual([move.key, move.asksOn, move.act], [undefined, 'more', 'ask']);
  assert.equal(answer(at), 'it-stopped.more1');
});

test('what a web foresees word for word comes before asking on', () => {
  const web = { ...theKey, heard: [...theKey.heard, { id: 'why-one', act: 'ask', asks: true, means: 'asks why', like: ['Why?', 'Why is there only one?', 'Why no second key?'] }], points: [...theKey.points, { id: 'the-lock', who: 'owner', to: 'you', re: ['you:why-one'], says: ['The lock is older than the shop.'] }] };
  const at = table(alone(web)); at.goes();
  assert.equal(readByRules('Why?', learnedScene(at.talk)).move.key, 'you:the-key/why-one');
});

test('a play in which somebody asked on can be run again', () => {
  const at = begins(); at.says('And then?'); at.goes(2); at.says('Why?'); at.goes(4);
  const { talk } = at;
  assert.ok(at.inputs.some((input) => input.move?.asksOn === 'more'));
  assert.ok(talk.said['the-clock/it-stopped.more1'] !== undefined);
});

test('whoever got a short answer and asks on hears the long one', () => {
  for (let i = 0; ; i++) {
    const at = table(alone(theKey, { seed: `s${i}`, moments: bank, room: { moments: ['short-answer'] } })); at.goes();
    at.says('Who painted the sign?');
    if (answer(at) !== 'short@nell') continue;
    at.says('Tell me.');
    assert.equal(answer(at), 'the-sign');
    break;
  }
});

test('"And you?" after a question about work is answered with their own work, when they have something to say about it', () => {
  const works = { ...nell, knows: [...nell.knows, { id: 'my-work', on: 'work', like: ['What do you do?', 'What is your job?'], says: ['I own this place, and it owns me.'] }] };
  const asksAboutWork = (life) => { for (let i = 0; ; i++) { const at = table({ ...alone(theKey, { seed: `w${i}` }), lives: [life] }); at.goes(); at.says('I am a nurse.'); if (answer(at) === 'on-work@nell') return at; } };
  const at = asksAboutWork(works);
  at.says('Ten years. And you?');
  assert.equal(answer(at), 'my-work');
  const other = asksAboutWork(nell);
  other.says('Ten years. And you?');
  assert.equal(answer(other), 'me-too@nell');
});

test('a small line can have something behind it as well', () => {
  const deep = { ...arno, lines: { ...arno.lines, idle: ['Rain.', { says: "My brother hasn't called since March.", asked: { why: 'I sold his bicycle.', more: ['He has a new number.'] } }] } };
  for (let i = 0; ; i++) {
    const at = table({ webs: [], lives: [nell, deep], common, seed: `i${i}`, room: { seated: true } });
    const line = at.goes(1).at(-1);
    if (line !== 'idles@arno-1') continue;
    at.says('Why?');
    assert.equal(answer(at), line + '.why');
    at.says('And then?');
    assert.equal(answer(at), line + '.more1');
    break;
  }
});

test('the sheet knows how much somebody still had to tell, and not what', () => {
  const at = begins();
  assert.deepEqual(unaskedOf(at.talk).map(({ point, who, left }) => [point, who, left]), [['the-clock/it-stopped', 'nell', 2]]);
  at.says('And then?'); answer(at);
  assert.equal(unaskedOf(at.talk)[0].left, 1);
  assert.ok(!JSON.stringify(unaskedOf(at.talk)).includes('husband'));
  at.says('And then?'); answer(at);
  assert.deepEqual(unaskedOf(at.talk), []);
});

test('asking on brings somebody closer, and what was said in the same breath still counts', () => {
  const at = afterwards('can-you');
  const before = at.talk.minds.arno;
  at.says('My father was a clockmaker, and I miss him. And you?');
  const { what } = Object.groupBy(at.talk.thoughts.filter(({ who, by }) => who === 'arno' && by), () => 'what');
  assert.deepEqual(what.map((one) => one.what).sort(), ['asked-me', 'told-own', 'took-up']);
  assert.ok(at.talk.minds.arno.warmth > before.warmth && at.talk.minds.arno.trust > before.trust);
});
