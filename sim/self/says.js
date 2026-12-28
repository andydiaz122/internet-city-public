// The words of the mirror. Each answer has one sentence and one line below it in small letters. A sentence says what
// happened how often; the small line says how sure that is and what it does not say. No praise, no advice, no "you are".
import { GATE, tooManyThrown } from './test.js';

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const word = (n) => NUMBERS[n] ?? String(n);
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const points = (share) => Math.round(Math.abs(share) * 100);
/** The counts go into the sentence, and so does the word between them: a question that is asked anew the other way round can come out the other way round again. */
const filled = (text, { trigger, control }) => text.replace('{t}', trigger.did).replace('{tn}', trigger.of).replace('{c}', control.did).replace('{cn}', control.of)
  .replace('{often}', control.did * trigger.of > trigger.did * control.of ? 'more often' : 'less often');

const sideBySide = ({ s, f }) => `Side by side, the two moments came out differently ${many(s + f, 'time')}: ${many(s, 'time')} as written down beforehand, ${many(f, 'time')} the other way round.`;
/** Of a hundred people in whom nothing is there, so many at most ever get a count like this. */
const byLuck = ({ e, among }) => Math.min(100, Math.max(1, Math.ceil((100 * among) / e)));
/** What stands below every sentence about the visitor. The coin makes up for mood, tiredness and practice, but not for this: they had put the question themselves. */
const stage = ({ plays, rooms, mode, among, number }) => `Seen on ${many(plays, 'evening')} in ${many(rooms.length, 'room')}, ${mode === 'spoken' ? 'spoken' : 'typed'}, on this stage only. You knew the question; what that did, I cannot tell. If the moment made no difference, at most 5 of 100 such blocks${among > 1 ? ` of ${word(among)} questions` : ''} would get this far.${number ? ` This is block ${number}.` : ''}`;

const saidBefore = ({ said }) => `Before these evenings you had said ${said.trigger} of ten, and ${said.control} of ten for the quiet moment.`;
/** What was wrong is never one number but the difference between the two: whoever says 5 and 4 may be right about the 5. */
const MISSED = Object.freeze({
  none: 'So the moment would have changed nothing. It did.', 'other-way': 'So it would have been the other way round.',
  smaller: 'So the difference would have been smaller than it was.', larger: 'So the difference would have been larger than it was.',
});
function aboutGuess(guess) {
  if (!guess) return 'You had not said beforehand what you expect, so I cannot say whether you knew it.';
  return `${saidBefore(guess)} ${guess.verdict === 'off' ? MISSED[guess.miss] : 'Whether that difference is right I cannot tell yet.'}`;
}

const fewRooms = ({ shownIn }) => shownIn < GATE.rooms;
const mostRooms = ({ shownIn, sameWay }) => sameWay >= GATE.sameWay * shownIn - 1e-9;
const whereSeen = (facts) => (fewRooms(facts) ? `Seen in ${word(facts.shownIn)} ${facts.shownIn === 1 ? 'room' : 'rooms'} only.` : mostRooms(facts) ? 'Not yet clear without one room.' : 'Not in all rooms.');
function whyRoom(facts) {
  if (fewRooms(facts)) return `Before it says anything about you, it has to come back in ${word(GATE.rooms)} rooms.`;
  if (!mostRooms(facts)) return `It went this way in ${facts.sameWay} of ${facts.shownIn} rooms. So it may be the room and not you.`;
  return `Without "${facts.loudest}" the other rooms are too few to show it by themselves: ${facts.rest.s} pairs went this way there and ${facts.rest.f} the other way. So it may still be the room and not you.`;
}

/** `{ sentence, small }` for each answer. The facts come from mirror.js; whatever is a number was counted there. */
export const SAYS = Object.freeze({
  'too-few': ({ last, plays, s, f }) => ({
    sentence: 'Too few to say anything about you.',
    small: `${last ? `Last time it was ${last.trigger.did} of ${last.trigger.of}, and ${last.control.did} of ${last.control.of} at the quiet moment. ` : ''}An answer needs at least ${GATE.plays} evenings, so far there ${plays === 1 ? 'is' : 'are'} ${plays}, and at least ${GATE.differing} pairs in which the two moments came out differently, so far ${s + f}.`,
  }),
  silent: ({ order, thrown, plays }) => ({
    sentence: 'Here I say nothing.',
    small: tooManyThrown(thrown, plays) ? `${thrown} of ${thrown + plays} evenings of this question were thrown away. If it was those that did not go well, what is left is no fair comparison.` : `Of the pairs that began with the moment itself, ${order.trigger.lost} of ${order.trigger.begun} were never finished; of those that began with the quiet one, ${order.control.lost} of ${order.control.begun}. What is left is no fair comparison.`,
  }),
  'not-found': (facts) => ({ sentence: 'Not found so far.', small: `${sideBySide(facts)} A coin does that as well.` }),
  'cannot-tell': (facts) => ({ sentence: 'I cannot tell.', small: `${sideBySide(facts)} After ${many(facts.plays, 'evening')} that can be luck.` }),
  trace: (facts) => ({
    sentence: 'A trace. It can still be luck.',
    small: `${sideBySide(facts)} ${facts.e < GATE.sentence * facts.among ? `With nothing there, up to ${byLuck(facts)} of 100 people would see as much at some point.` : 'That would be enough. But the first moment of each pair, taken alone, does not show it yet, and until then I say nothing about you.'} More evenings would tell.`,
  }),
  later: (facts) => ({
    sentence: 'Something is there, but the first moments alone do not show it yet.',
    small: `${sideBySide(facts)} The first moment of each pair, taken alone, leans to nothing so far. It may come only later, when the moment is over, and this town has no way to ask that. Or it is luck, and more evenings would tell. So I leave it open.`,
  }),
  opposite: (facts) => ({
    sentence: 'The opposite of what was written down.',
    small: `${filled(facts.question.opposite, facts)} It counts only when it comes out like that again: written down anew, with new evenings.`,
  }),
  small: (facts) => ({ sentence: `Real, but small: about ${points(facts.likely)} points of 100.`, small: `${filled(facts.question.found, facts)} ${stage(facts)}` }),
  'one-room': (facts) => ({ sentence: whereSeen(facts), small: `${filled(facts.question.found, facts)} ${whyRoom(facts)}` }),
  'you-knew': (facts) => ({ sentence: 'You knew this. It is so.', small: `${filled(facts.question.found, facts)} ${saidBefore(facts.guess)} ${stage(facts)}` }),
  found: (facts) => ({ sentence: filled(facts.question.found, facts), small: `${aboutGuess(facts.guess)} The difference is likely to be about ${points(facts.likely)} points of 100. ${stage(facts)}` }),
});

/**
 * What somebody has to know before they begin: for how many of 100 people a sentence stands there after so many evenings,
 * all gates included (tools/mirror.mjs --prove 3). `once` counts those for whom it had stood there on any evening until
 * then; it is more, because a sentence goes again when the count falls back. The habits are the shares, of 100, at the moment
 * itself and at the quiet one. A second count with people of another kind gave 45 to 49, 83 to 87 and 99 for a strong habit, and 10 to 11,
 * 29 to 33 and 67 to 72 for a clear one: so the sentence says "about".
 */
export const HOW_LONG = Object.freeze({
  evenings: Object.freeze([5, 10, 20, 40]),
  habits: Object.freeze([
    { is: 'strong', trigger: 60, control: 15, found: [0, 48, 84, 99], once: [0, 48, 88, 99] },
    { is: 'clear', trigger: 60, control: 30, found: [0, 13, 34, 65], once: [0, 13, 43, 76] },
    { is: 'slight', trigger: 60, control: 45, found: [0, 1, 4, 12], once: [0, 1, 6, 18] },
  ].map(Object.freeze)),
  sentence: 'Before ten evenings nothing is said about you. A clear habit, 60 times in 100 at such a moment and 30 times otherwise, is found for about 13 of 100 people after ten evenings, about 34 after twenty and about 65 after forty. A stronger one is found sooner, a slight one hardly ever. Most of the time the answer is "I cannot tell".',
});
