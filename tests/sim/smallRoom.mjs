// A small invented library for the tests of the talks: two people, a workshop, a key that one of them does not
// want to give away, three questions in a fixed order, and a first evening on which somebody hides what they wish.
import { readFileSync } from 'node:fs';
import { open, step } from '../../sim/talk.js';
import { readByRules } from '../../sim/read.js';
import { sceneOf } from '../../sim/scene.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../../sim/content/${path}`, import.meta.url), 'utf8'));
export const common = read('common.json');
export const bank = read('moments.json').moments;

const lines = {
  greet: ['Hello.', 'Morning.'], bye: ['Goodbye, then.'], going: ['I have to get back to work.'], 'said-no': ['I said no.', 'No means no here.'], 'ends-it': ['Then we are done for today.'],
  doubts: ['Are you sure?', 'Is that so?', 'Really?', 'You think so?', 'Since when?', 'Says who?'], neutral: ['I see.', 'Right.'], curious: ['How do you mean?', 'Tell me more.'], 'takes-it': ['Could be.', 'Maybe.', 'If you say so.'],
};
export const nell = {
  format: 'life/1', id: 'nell', name: 'Nell', invented: true, adult: true, age: 58, they: 'she', is: 'owns the workshop',
  temper: { talk: 0.4, kind: 0.2, uptake: 0.6, anchor: 0.7, patience: 0.8 }, lines,
  knows: [
    { id: 'the-sign', like: ['Who painted the sign?', 'What does the sign say?'], says: ['My brother painted it. He could not spell.'] },
    { id: 'the-debt', like: ['Do you owe money?', 'Is the workshop in debt?'], trust: 3.2, secret: true, dodge: ['That is between me and the bank.'], says: ['Forty thousand. Nobody here knows that.'] },
  ],
};
export const arno = {
  format: 'life/1', id: 'arno', name: 'Arno', invented: true, adult: true, age: 31, they: 'he', is: 'works at the bench by the window',
  temper: { talk: -0.4, kind: 0.6 }, lines: { ...lines, doubts: ['Hm, really?', 'Honestly?', 'I doubt it.', 'Is it?', 'Does it?', 'Do you?'] }, reacts: { any: ['Ha.', 'Leave it, {@nell}.'], joke: ['Very good.'] },
};

/** Nell decides about a key. Two reasons count for her; asking alone does not. */
export const theKey = {
  format: 'web/1', id: 'the-key', title: 'A key for the workshop', language: 'en', invented: true,
  cast: { owner: { life: 'nell', is: 'has the only key', they: 'she' } },
  matter: { who: 'owner', stance: -2, varies: 0, reasons: { sunday: 1.9, alarm: 1.9 } },
  secrets: [{ id: 'the-debt', words: ['forty thousand'] }],
  heard: [
    { id: 'a-key', act: 'request', means: 'asks for a key', like: ['Could I have a key?', 'I would like a key of my own.', 'Will you give me a key?'], wants: 'key' },
    { id: 'sunday', act: 'reason', means: 'would open on Sundays', like: ['I could open on Sundays.', 'Then somebody can open the workshop on Sunday.', 'I can do the Sundays for you.'], reason: 'sunday', back: 'Sundays, you mean?' },
    { id: 'alarm', act: 'reason', means: 'would pay for an alarm', like: ['I would pay for the alarm.', 'We could put in an alarm, and I pay for it.', 'An alarm costs little, let me buy it.'], reason: 'alarm', back: 'You would pay for the alarm?' },
    { id: 'monday', act: 'tell', means: 'can only come on Mondays', like: ['I could open on Mondays.', 'I can do the Mondays for you.', 'Monday is my day.'] },
  ],
  points: [
    { id: 'well', who: 'owner', to: 'you', first: true, says: ['You wanted to see me.'], thinks: 'Not the key again.' },
    { id: 'no-key', who: 'owner', to: 'you', act: 'refuse', re: ['you:a-key'], when: { rung: ['refuse'] }, says: ['No. There is one key, and I have it.'] },
    { id: 'last-word', who: 'owner', to: 'you', act: 'refuse', re: ['you:a-key'], after: ['no-key'], when: { rung: ['refuse'] }, says: ['No key. That is my last word on it.'], final: true, denies: 'key' },
    { id: 'if', who: 'owner', to: 'you', act: 'offer', re: ['you:a-key', 'you:sunday', 'you:alarm'], when: { rung: ['condition'] }, says: ['If you lock up every single time. Every time.'] },
    { id: 'for-a-month', who: 'owner', to: 'you', act: 'offer', re: ['you:a-key', 'you:sunday', 'you:alarm'], when: { rung: ['partial'] }, says: ['For a month. Then we talk again.'] },
    { id: 'here', who: 'owner', to: 'you', act: 'agree', re: ['you:a-key', 'you:sunday', 'you:alarm'], when: { rung: ['agree'] }, says: ['Here. Do not lose it.'] },
    { id: 'not-that', who: 'owner', to: 'you', re: ['you:sunday', 'you:alarm', 'you:monday'], when: { rung: ['refuse'] }, says: ['That does not give me a second key.', 'And who pays for the lock?'] },
  ],
};

/** The same with something to tell besides: the desk takes no room whose talk is over in less than a minute. */
export const theLongerKey = {
  ...theKey,
  points: [
    ...theKey.points,
    { id: 'the-lake', who: 'owner', to: 'you', opens: true, says: ['The last one who had a key dropped it in the lake. We fished for it until it was dark.'] },
    { id: 'the-lamp', who: 'owner', to: 'you', opens: true, says: ['And somebody left the lamp on over the winter. I paid for that until March.'] },
    { id: 'my-father', who: 'owner', to: 'you', opens: true, says: ['My father cut that key himself. It turns the wrong way, and strangers always break something.'] },
  ],
};

/**
 * The bar of the town with one subject and no end in sight. What a thousand evenings come to, what the mirror counts and how talks follow each other at one table is
 * tested in it, so that none of these tests depends on what people write for the town next.
 */
export const smallBar = (town) => {
  const { given, guess, ...room } = town.rooms['a-weekday-at-ines'], only = 'the-old-piano', loud = room.vary.find(({ id }) => id === 'loud');
  return { ...room, cast: { [only]: room.cast[only] }, parts: [{ webs: [only], begins: only }], moments: [{ id: 'doubted', times: 3 }], vary: [loud, { id: 'late', title: 'Close to closing time', set: { 'place.hour': 23.5 } }] };
};

/** Three questions in order. The second can be asked in two ways; who answers it without an example is asked for one. */
export const theQuestions = {
  format: 'web/1', id: 'the-questions', title: 'Three questions', language: 'en', invented: true,
  cast: { asks: { life: 'nell', is: 'asks', they: 'she' } },
  heard: [{ id: 'how-many', act: 'ask', asks: true, means: 'asks how many work here', like: ['How many people work here?', 'How big is the team?', 'Are there many of you?'] }],
  points: [
    { id: 'why-here', who: 'asks', to: 'you', act: 'ask', asks: true, agenda: 1, says: ['Why here, and not somewhere else?'] },
    { id: 'a-mistake', who: 'asks', to: 'you', act: 'ask', asks: true, agenda: 2, listensFor: ['example', 'own'], says: ['Tell me about something that went wrong.'] },
    { id: 'a-quarrel', who: 'asks', to: 'you', act: 'ask', asks: true, agenda: 2, listensFor: ['example', 'own'], says: ['When did you last disagree with somebody at work?'] },
    { id: 'for-example', who: 'asks', to: 'you', act: 'ask', asks: true, re: ['@answer:a-mistake', '@answer:a-quarrel'], when: { you: { lacks: ['example'] } }, pull: 6, says: ['Can you give me one day on which that happened?'] },
    { id: 'your-turn', who: 'asks', to: 'you', act: 'ask', asks: true, agenda: 3, says: ['And what do you want to know from me?'] },
    { id: 'four', who: 'asks', to: 'you', act: 'answer', re: ['you:how-many'], says: ['Four, and a cat.'] },
    { id: 'thanks', who: 'asks', to: 'you', act: 'close', closes: true, says: ['Thank you. You will hear from me by Friday.'], ends: true },
  ],
};

/** Two people for the first time at one table. Whether Nell would like a second evening was settled before the first word. */
export const theEvening = {
  format: 'web/1', id: 'the-evening', title: 'A first evening', language: 'en', invented: true,
  cast: { other: { life: 'nell', is: 'has come early', they: 'she' } },
  wish: { who: 'other', base: 0.43 },
  heard: [{ id: 'again', act: 'request', means: 'asks for a second evening', like: ['Would you like to do this again?', 'Can I see you again?', 'Shall we meet again?'], wants: 'again' }],
  points: [
    { id: 'early', who: 'other', to: 'you', first: true, says: ['I am always early. It is a disease.'] },
    { id: 'yes-again', who: 'other', to: 'you', act: 'agree', re: ['you:again'], when: { wish: [0, 9] }, says: ['Yes. Thursday?'] },
    { id: 'no-again', who: 'other', to: 'you', act: 'refuse', re: ['you:again'], when: { wish: [-9, 0] }, says: ['No. But I liked the soup.'], final: true, denies: 'again' },
  ],
};

/** Something the two talk about among themselves; {boss} and {hand} become whoever has the part. */
export const theStove = {
  format: 'web/1', id: 'the-stove', title: 'The stove smokes', language: 'en', invented: true,
  cast: { boss: { life: 'nell', is: 'pays', they: 'she' }, hand: { life: 'arno', is: 'coughs', they: 'he' } },
  heard: [{ id: 'open-window', act: 'offer', means: 'would open a window', like: ['Why not open a window?', 'You could open a window.', "Let's open the window."], pleases: ['hand'] }],
  points: [
    { id: 'smoke', who: 'hand', to: 'all', first: true, says: ['It smokes again.'] },
    { id: 'always', who: 'boss', to: 'hand', re: ['smoke'], says: ['It has smoked since you came, {hand}.'] },
    { id: 'pipe', who: 'hand', to: 'boss', re: ['always'], act: 'ask', asks: true, says: ['When did anybody last clean the pipe, {boss}?'] },
    { id: 'never', who: 'boss', to: 'hand', re: ['pipe'], act: 'answer', says: ['There is a pipe?'], mood: 'joke' },
    { id: 'brush', who: 'hand', to: 'all', own: ['pipe'], says: ['I bring a brush tomorrow.'] },
    { id: 'cold', who: 'boss', to: 'all', opens: ['smoke'], says: ['Without the stove we all freeze by noon.'] },
    { id: 'gloves', who: 'hand', to: 'all', re: ['cold'], says: ['I own gloves.'] },
    { id: 'windows', who: 'boss', to: 'you', re: ['you:open-window'], act: 'object', says: ['In December?'] },
    { id: 'yes-window', who: 'hand', to: 'you', re: ['you:open-window'], act: 'agree', says: ['Thank you. Somebody with a nose.'] },
  ],
};

/** What the two say about somebody who has just gone. Nobody begins this; the visitor does, by leaving. */
export const theDoorway = {
  format: 'web/1', id: 'the-doorway', title: 'At the door', language: 'en', invented: true,
  cast: { boss: { life: 'nell', is: 'pays', they: 'she' }, hand: { life: 'arno', is: 'coughs', they: 'he' } },
  points: [
    { id: 'left-it-open', who: 'boss', re: ['@leaves'], says: ['Left the door open.'] },
    { id: 'said-nothing', who: 'hand', re: ['@leaves', 'left-it-open'], when: { said: [0, 0] }, says: ['Not one word.'] },
    { id: 'the-chair', who: 'hand', re: ['left-it-open'], own: ['said-nothing'], says: ['The chair is still warm.'] },
  ],
};

/** A clock with a story behind it. What Nell says only when somebody asks on stands under `asked`. */
export const theClock = {
  format: 'web/1', id: 'the-clock', title: 'The clock has stopped', language: 'en', invented: true, it: ['clock'],
  cast: { owner: { life: 'nell', is: 'owns the clock', they: 'she' }, hand: { life: 'arno', is: 'winds it up', they: 'he' } },
  heard: [
    { id: 'i-mend', act: 'tell', means: 'mends clocks', like: ['I mend clocks.', 'I repair old clocks.', 'Clocks are my trade.'], pleases: ['owner'] },
    { id: 'i-dont', act: 'tell', means: 'cannot mend clocks', like: ['I never opened a clock.', 'I would only break it.', 'I know nothing about clocks.'] },
    { id: 'what-is-it-worth', act: 'ask', asks: true, means: 'asks what the clock is worth', like: ['What is the clock worth?', 'Is it valuable?', 'What would you get for it?'] },
  ],
  points: [
    { id: 'it-stopped', who: 'owner', first: true, says: ['The clock has stopped again.'], asked: {
      why: 'The weight is too light. It always was.', when: 'This morning, at ten past six.',
      more: ['It stops whenever somebody moves out.', { says: ['The last time it was my husband.'], depth: 2, asked: { why: 'He said I was louder than the clock.' } }],
    } },
    { id: 'let-it', who: 'hand', re: ['it-stopped'], says: ['Let it rest.'] },
    { id: 'from-a-ship', who: 'hand', opens: ['let-it'], says: ['It came from a ship.'] },
    { id: 'for-a-coat', who: 'hand', own: ['from-a-ship'], says: ['The captain gave it away for a coat.'] },
    { id: 'can-you', who: 'hand', to: 'you', act: 'ask', asks: true, opens: true, says: ['Can you mend a clock?'], yes: 'i-mend', no: 'i-dont', asked: { why: 'Because nobody here can.', you: 'Me? I can only stop them.' } },
    { id: 'then-do', who: 'owner', to: 'you', re: ['you:i-mend'], says: ['Then mend it.'] },
    { id: 'like-us', who: 'hand', to: 'you', re: ['you:i-dont', '@answer:can-you'], says: ['Like the rest of us.'] },
    { id: 'nothing', who: 'owner', to: 'you', re: ['you:what-is-it-worth'], says: ['Nothing. That is why it is still here.'] },
    { id: 'her-view', who: 'owner', to: 'you', re: ['@view'], says: ['I would leave it as it is.'] },
    { id: 'after-goodbye', who: 'hand', re: ['common/thats-all'], says: ['There is always more.'] },
  ],
};

export const library = {
  lives: { nell, arno }, manners: { dry: { lines: { greet: ['Yes?'] }, temper: { kind: -0.5 } } }, common, moments: bank,
  webs: Object.fromEntries([theKey, theQuestions, theEvening, theStove, theClock].map((web) => [web.id, web])),
};
export const alone = (web, more = {}) => ({ webs: [web], lives: [nell], common, seed: '1', ...more, room: { ...more.room } });
/** The clock, with Nell and Arno at the table. */
export const clock = (more = {}) => ({ webs: [theClock], lives: [nell, arno], common, seed: '1', ...more });
export const both = (more = {}) => ({ webs: [theStove], lives: [nell, arno], common, seed: '1', ...more });

/** The scene with an ear that has learned everything, so that no test depends on how fast a computer is. */
export const learnedScene = (talk) => { const scene = sceneOf(talk); scene.ear.learn(); return scene; };

/** A play for a test: `says` reads the words as the city does, `goes` lets the others go on until they wait for the visitor. */
export function table(opening) {
  let talk = open(opening);
  const events = [];
  const inputs = [];
  const take = (input) => { inputs.push(input); const done = step(talk, input); talk = done.talk; events.push(...done.events); return done.events; };
  const lineOf = (list) => list.filter((event) => event.kind === 'line' && event.who !== 'you').map((event) => event.point?.split('/').at(-1) ?? event.text);
  const goes = (steps = 12) => { const now = []; for (let i = 0; i < steps && !talk.over; i++) { const news = take({ kind: 'next' }); now.push(...news); if (news.some((event) => event.kind === 'wait')) break; } return lineOf(now); };
  return {
    take, goes, does: (what, to) => take({ kind: 'do', what, to }), waits: () => take({ kind: 'waited' }),
    says(text) { const { move } = readByRules(text, learnedScene(talk)); take({ kind: 'say', move }); return move; },
    get talk() { return talk; }, get events() { return events; }, get inputs() { return inputs; },
    get said() { return lineOf(events); },
  };
}

/** Runs an evening to its end. `visitor(talk, i)` may give a step; at a question nobody answers the time goes by. */
export function evening(opening, visitor = () => null, most = 700) {
  const at = table(opening);
  for (let i = 0; i < most && !at.talk.over; i++) {
    const input = visitor(at.talk, i);
    if (input) at.take(input);
    else if (at.take({ kind: 'next' }).some((event) => event.kind === 'wait')) at.take({ kind: 'waited' });
  }
  return { talk: at.talk, events: at.events, inputs: at.inputs };
}
