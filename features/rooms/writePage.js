// internet://home/rooms/new: for a situation that nobody has written yet. Any assistant can write it: here is what to give it, and here comes back what it made of that.
// It is shown before it is copied, because what is pasted elsewhere leaves this computer.
import { field, first, row, set, several, soft } from './setting.js';

export const ADDRESS = 'internet://home/rooms/new';
const MOST_BACK = 400_000; // letters: a room with its web and people has some forty thousand
const SHOWN = 8; // findings at once: whoever repairs begins at the top

/** Before the brief: who it is, in habits that anybody may have. Every answer changes the text below at once. */
const drawAsks = (k, { questions, answers }, act) => questions.map(({ id, ask, choices, most }) => (!choices ? field(k, { label: ask, hint: 'You may leave it empty.', value: answers[id] ?? '', most: 140, onInput: (text) => act.answer(id, text) })
  : most > 1 ? several(k, { label: ask, options: choices.map((one) => ({ id: one.id, name: one.says })), chosen: answers[id] ?? [], onPick: (one) => act.pick(id, one, most) })
    : k.choice({ label: ask, options: choices.map((one) => ({ id: one.id, name: one.says })), value: answers[id] ?? null, onPick: (one) => act.answer(id, one) })));

/** A few words that a screen reader says as soon as they stand there. The place for them is there before. */
const said = (k, words) => set(k.quiet(words), { role: 'status' });

const drawBrief = (k, s, act) => [
  k.heading('1. Take this to an assistant'),
  k.p('Any assistant will do. Read it first: what you paste there leaves this computer. There should be no names in it. If one is left, change it above.'),
  field(k, { label: 'The brief', value: s.brief, lines: 8, most: MOST_BACK, onInput: () => {} }),
  row(k, k.link('Copy it', () => act.copy(s.brief, 'brief')), said(k, s.copied === 'brief' ? 'Copied.' : '')),
];

const finding = (k) => ({ says, do: how, file, at }) => [soft(says), how ? ` ${soft(how)}` : '', ' ', k.quiet(soft([file, at].filter(Boolean).join(', ')))];
function drawFound(k, s, act) {
  const { taken } = s, wrong = taken.findings.filter(({ level }) => level !== 'weak'), weak = taken.findings.length - wrong.length;
  if (wrong.length) {
    return [
      first(k.large(wrong.length === 1 ? 'One thing is not right yet.' : `${wrong.length} things are not right yet.`), 'wrong'),
      k.steps(...wrong.slice(0, SHOWN).map(finding(k))), wrong.length > SHOWN && k.small(`and ${wrong.length - SHOWN} more, all of them in the text to copy.`),
      s.repair && row(k, k.link('Copy what is to be repaired', () => act.copy(s.repair, 'repair')), said(k, s.copied === 'repair' ? 'Copied. Paste it into the same conversation.' : '')),
    ];
  }
  return [first(k.large(`“${soft(taken.room.title)}” can be played.`), 'fine'), k.p(soft(taken.room.about ?? '')), weak > 0 && k.small(`${weak === 1 ? 'One thing' : `${weak} things`} could be better. That stops nobody.`), row(k, k.link('Try it', act.tryIt))];
}

/** @param {object} s  said: the situation; questions, answers: at most three things that make the text better; brief; back: what came back; looks: is it being looked at? taken: { room, webs, lives, findings } or null; repair: the text for the assistant; written: rooms that were taken in before; no: why this is not written here */
export function drawWrite(k, s, act) {
  return [
    field(k, { label: 'What lies ahead', hint: 'Who is there, what you want to be able to do, what you are afraid of. Say “my boss”, not their name.', value: s.said, lines: 4, most: 2400, focus: !s.taken, onInput: act.says }),
    set(k.box(s.no && [k.large(soft(s.no)), s.instead && k.p(soft(s.instead))]), { role: 'status', style: 'margin:0;' }), // said aloud, but it takes nobody's keyboard away in the middle of a word
    !s.no && s.said.trim() && s.brief && [
      drawAsks(k, s, act),
      drawBrief(k, s, act),
      k.heading('2. Bring back what it wrote'),
      field(k, { label: 'What came back', value: s.back, lines: 5, most: MOST_BACK, hint: 'All of it, as it is. It is read and checked, never run.', onInput: act.brings }),
      row(k, k.link('Look at it', act.look), said(k, s.looks ? 'It is read, checked, and played two hundred times. That takes some seconds.' : '')),
      s.taken && drawFound(k, s, act),
    ],
    s.written.length > 0 && [k.heading('Written for you'), ...s.written.map(({ id, value }) => k.p(k.link(value.room.title, () => act.enter(value.room.id)), '   ', k.link('Take it out', () => act.throwOut(id))))],
    k.rule(), row(k, k.link('What lies before you?', act.desk)),
  ];
}
