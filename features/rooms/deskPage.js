// internet://home/rooms: "What lies before you?" One field, below it the rooms that there are. Then, before the door, only what changes something:
// at most three questions, the card, one guess.
import { HELP } from '../stage/help.js';
import { notOnIt } from './card.js';
import { isOpen } from './planning.js';
import { GAP, field, first, narrow, row, sends, soft, stays } from './setting.js';
import { sizeOf } from './shelf.js';

export const ADDRESS = 'internet://home/rooms';
const DANGER = new Set(['help', 'ask']); // then nothing stands there but help
const EXAMPLE = 'For example: I have a second interview on Monday, and I am afraid they ask why I left.';

const roomLine = (k, { library, written }, act, { room, because, differs, focus }) => {
  const one = library.rooms[room], link = k.link(one.title, () => act.choose(room));
  return k.box(k.p(focus ? first(link, `room ${room}`) : link, ' ', k.quiet(sizeOf(one, library), written?.includes(room) && ' Written for you.')), k.p(soft(because ?? one.about), differs ? ` ${soft(differs)}` : ''));
};

/** People who can come. */
const helpers = (k, act) => [k.table(HELP.lines.map(([where, how]) => [where, k.strong(how)])), k.p(k.link(HELP.finder.name, () => act.outside(HELP.finder.url)), ` ${HELP.finder.line}.`)];

/** What the desk has understood, or why it will not. */
function found(k, s, act) {
  const { gate, found: rooms } = s.plan;
  if (gate.goes === 'help') return [first(k.large(gate.says), 'help'), helpers(k, act)];
  if (gate.goes === 'ask') return [first(k.large(gate.ask.ask), 'safe'), row(k, ...gate.ask.choices.map(({ id, says }) => k.link(says, () => act.safe(id)))), helpers(k, act)];
  if (!isOpen(gate)) return [first(k.large(soft(gate.says ?? 'This is not practised here.')), 'gate'), gate.instead && k.p(soft(gate.instead.says))];
  if (gate.goes === 'care' && rooms.length) return [k.heading(rooms.length > 1 ? 'These come nearest' : 'This comes nearest'), ...rooms.map((one, i) => roomLine(k, s, act, { ...one, focus: i === 0 })), k.p('How it is played: ', gate.care.join(' '))];
  if (!rooms.length) return [first(k.p(soft(s.none)), 'nothing fits'), row(k, k.link('Have a room written for this', act.write))];
  return [k.heading(rooms.length > 1 ? 'These come nearest' : 'This comes nearest'), ...rooms.map((one, i) => roomLine(k, s, act, { ...one, focus: i === 0 })), k.p(k.link('None of it? Have a room written for this', act.write))];
}

function drawAsk(k, s, act) {
  const { plan, library, evenings } = s, shown = new Set(plan.found?.map(({ room }) => room));
  const others = Object.values(library.rooms).filter(({ id }) => !shown.has(id));
  return [
    s.going && k.box(k.p(`You are in the middle of “${soft(s.going)}”. `, k.link('Go back in', act.back))),
    sends(field(k, { label: 'In your own words', hint: EXAMPLE, value: plan.said || s.draft, lines: 3, most: 1200, focus: plan.step === 'ask', onInput: act.draft }), act.ask),
    row(k, k.link('Look for a room', act.askIt), plan.step !== 'ask' && k.link('Something else', act.again)),
    s.last && plan.step === 'ask' && k.small(`Last time you wrote: “${soft(s.last)}” `, k.link('Take that', act.last), GAP, k.link('Take it out', act.forgetLast)),
    s.dayAfter,
    plan.step === 'found' && found(k, s, act),
    others.length > 0 && !DANGER.has(plan.gate?.goes) && [k.heading(plan.found?.length ? 'The other rooms' : 'Rooms you can walk into now'), ...others.map(({ id }) => roomLine(k, s, act, { room: id }))],
    k.rule(),
    row(k, k.link('Your evenings', act.evenings), k.link('The mirror', act.mirror), plan.step === 'ask' && k.link('Have a room written', act.write), s.alone && k.link('Walk through the town instead', act.town)),
    k.small(evenings ? '' : 'You talk with people who do not exist. Afterwards one sheet says what happened. What you do again and again takes ten evenings at least to see, mostly more. ', s.listens ? 'What you say in a room may go to the language model you have chosen.' : 'What you write here stays on this computer.'),
  ];
}

const chosenOf = (question, answer) => question.choices.map((one) => ({ id: one.id, name: one.says, on: one.id === answer }));
/** What Enter does before the door. */
const enters = ({ held }, act) => (held ? act.there : act.begin);
const questionOf = (k, s, act) => (question) => questionIn(k, s.plan, question, act, enters(s, act));
const questionIn = (k, plan, question, act, begin) => (question.choices
  ? k.choice({ label: question.ask, options: chosenOf(question, plan.answers[question.id]), value: plan.answers[question.id] ?? null, onPick: (id) => act.answer(question.id, id) })
  : field(k, { label: question.ask, hint: 'You may leave it empty.', value: plan.answers[question.id] ?? '', most: 140, onInput: (text) => act.answer(question.id, text), onEnter: begin }));

/** What was guessed stands in the second ink and says so, until somebody has agreed to it or changed it. */
function cardLine(k, one, { open, touched }, act) {
  if (open === one.slot) return field(k, { label: one.label, value: one.value, most: 140, focus: true, hint: 'Enter puts it on the card.', onEnter: (text) => act.correct(one.slot, text) });
  const link = k.link('Change', () => act.openCard(one.slot)), change = touched === one.slot ? first(link, `changed ${one.slot}`) : link, leave = (words, out) => stays(k.link(words, () => act.leaveOut(one.slot, out)), `leave ${one.slot}`);
  if (!one.on) return k.p(k.quiet(`${one.label}: left out`), GAP, leave('Put it back', false));
  if (one.from === 'guessed') return k.p(`${one.label}: `, k.quiet(`${soft(one.value)} (guessed${one.because ? `, ${one.because}` : ''})`), GAP, k.link('That is so', () => act.agree(one.slot)), GAP, change, GAP, leave('Leave it out', true));
  return k.p(`${one.label}: `, k.strong(soft(one.value)), GAP, change, GAP, leave('Leave it out', true));
}
const drawCard = (k, { plan }, act) => plan.card.length > 0 && [k.heading('Your card'), k.small('These words may be said in the room. ', notOnIt(plan.card, plan)), ...plan.card.map((one) => cardLine(k, one, plan, act))];

/** In the town the question stands in one line beside a chair. Here is room to say what is meant. */
const MEANT = Object.freeze({ openings: 'Somebody looks at you, or nobody speaks: that is a moment to come in. ' }), MEASURES = new Set(['seconds', 'minutes', 'words']);
const hintOf = ({ count, unit }) => `${MEANT[count] ?? ''}A guess${MEASURES.has(unit) ? ` in ${unit}` : ''}, and you may leave it empty. Afterwards it stands beside what it was.`;

function drawDoor(k, s, act) {
  const { plan, library } = s, room = library.rooms[plan.room], about = k.large(soft(room.about));
  const different = plan.again && k.choice({ label: 'One thing different', options: [{ id: null, name: 'As it is' }, ...room.vary.map(({ id, title }) => ({ id, name: title }))], value: plan.different, onPick: act.different });
  return [
    plan.open || plan.touched ? about : first(about, `door ${plan.room}`), k.p(soft(room.you?.task ?? ''), ' ', k.quiet(sizeOf(room, library))),
    ...plan.questions.map(questionOf(k, s, act)),
    drawCard(k, s, act),
    different,
    plan.guess && narrow(field(k, { label: plan.guess.ask, hint: hintOf(plan.guess), value: plan.guessed, type: 'number', most: 4, onInput: act.guess, onEnter: enters(s, act) })),
    row(k, s.held && k.link('Begin in the town', act.there), k.link(s.held ? 'Begin as text' : 'Begin', act.begin), k.link('Another room', act.again)),
    plan.card.length === 0 && k.small('Nothing about you goes into this room.'),
    k.small(HELP.short),
  ];
}

/** @param {object} s  plan: see planning.js; held: can it be played in the town?; library; draft; last: what was written here before; evenings: how many there have been; going: the title of a talk that is still going on */
export const drawDesk = (k, s, act) => (s.plan.step === 'door' ? drawDoor(k, s, act) : drawAsk(k, s, act));
export const titleOf = ({ plan, library }) => (plan.step === 'door' ? library.rooms[plan.room].title : 'What lies before you?');
