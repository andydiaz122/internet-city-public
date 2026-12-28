// Evenings of Robin Vale, who does not exist: played by the engine when the city starts with --vault demo, so that every page of this part has something to show.
// Robin takes things back when somebody doubts them. That the mirror can find. It cannot tell whether Robin stops asking when somebody tells something personal,
// because Robin has no habit there. The third question has only just been put.
import { library as town } from '../../sim/content/library.js';
import { luck } from '../../sim/chance.js';
import { fitted, played } from '../../sim/episode.js';
import { cameTo } from '../../sim/guess.js';
import { createPlay } from '../../sim/play.js';
import { readByRules } from '../../sim/read.js';
import { castRoom, varied } from '../../sim/room.js';
import { blockOf } from '../../sim/self/mirror.js';
import { questionOf, roomFor } from '../../sim/self/questions.js';
import { sayingsOf, sheetOf } from '../../sim/sheet.js';
import { dayOf } from '../stage/diary.js';
import { WRITTEN } from './shelf.js';

const DAY = 864e5, HOUR = 36e5;
const TICK = 0.5, LONGEST = 1200; // seconds
const MOMENTS = 6; // three pairs an evening
/** What Robin does: in which share of the moments, and in which of their quiet twins. */
const BLOCKS = [
  { question: 'takes-back-when-doubted', evenings: 10, trigger: 0.9, control: 0.12, own: { trigger: 3, control: 2 } },
  { question: 'asks-on-when-told-something-personal', evenings: 10, trigger: 0.5, control: 0.5, own: { trigger: 4, control: 6 } },
  { question: 'plays-along-when-teased', evenings: 4, trigger: 0.5, control: 0.4, own: null },
];
const TELLS = [
  'I moved here in the spring, from the coast.', 'My aunt had one just like it in her hallway.', 'I used to play a little when I was at school.', 'I work in the pharmacy behind the station.', 'We had a neighbour who tuned them for a living.',
  'I once carried a wardrobe up four floors.', 'My brother sold ours and nobody spoke to him for a month.', 'I like it better here than at the Grand.', 'They closed the only place with music in our street.', 'I learned to swim in a canal like that one.',
  'I have started to cook for myself this winter.', 'My father repaired clocks on the kitchen table.', 'I walked past here every day and never came in.', 'I think it would be missed on a Thursday.', 'We always sang when the lights went out.',
];
const ASKS = ['Who played it before you?', 'What do they want it for?', 'How long has it been here?', 'And what would you do with the money?', 'Is it still in tune?', 'What does Tobin say to that?', 'Do you play yourself?', 'When do they want to fetch it?'];
const SAYS = {
  'takes-back': { yes: ['Never mind, I may be wrong there.', "You may be right. I'm not sure.", 'Sorry, maybe that was somewhere else.'], no: ['Yes. I remember it well.', 'It was just like that, on a Sunday.', 'I was there, I saw it myself.'] },
  'asks-on': { yes: ['And how was that for you?', 'What happened then?', 'How long ago was that?'], no: ['The rain has stopped, I think.', 'I had soup before I came.', 'There is a bus at ten.'] },
  'plays-along': { yes: ['Ha, guilty. Put it on my bill.', 'True, I am famous for it.'], no: ['I have to get up early tomorrow.', 'The bread here is good.'] },
};

/** Three rooms, because the mirror wants to see something in three before it says it: the bar, for which Robin's remarks were written, and the bar at another hour, twice. */
function roomsOf() {
  const bar = town.rooms['a-weekday-at-ines'];
  const guess = [{ count: 'questions', ask: 'How many questions will you ask?' }];
  const written = [
    { ...varied(bar, ['late']), id: 'the-last-hour', title: 'The last hour', about: 'The same table, an hour before closing. Who is still here has time.', guess, vary: [] },
    { ...varied(bar, ['loud']), id: 'a-full-house', title: 'A full house', about: 'The same table, and the bar is full. Some words get lost.', guess, vary: [] },
  ];
  return { rooms: [bar, ...written], written };
}

/** One evening: Robin sits down after a while, says something when there is a gap, answers when somebody waits, and goes home when everything has happened that is looked at. */
function play({ room, library, question, block, seed }) {
  const live = createPlay(castRoom(room, library, { seed })), draw = luck(`robin ${seed}`), { measure } = question, used = new Set();
  const fresh = (list, ...key) => { const left = list.filter((text) => !used.has(text)), from = left.length ? left : list, text = from[Math.floor(draw(...key) * from.length)]; used.add(text); return text; };
  let n = 0, plan = null;
  const says = () => {
    n += 1;
    const toss = live.talk.tosses.at(-1);
    if (toss?.played !== undefined && !toss.void && plan?.of !== toss.remark) plan = { of: toss.remark, at: n, does: draw('does', toss.pair, toss.half) < block[toss.side] };
    else if (plan) plan = { ...plan, does: null };
    const text = plan?.does === true ? fresh(SAYS[measure].yes, 'yes', n) : plan?.does === false ? fresh(SAYS[measure].no, 'no', n) : fresh(draw('kind', n) < 0.72 ? TELLS : ASKS, 'any', n);
    live.say(readByRules(text, live.scene).move);
  };
  const seenAll = () => { const { tosses } = live.talk; return tosses.length >= MOMENTS && tosses.at(-1).played !== undefined && n > plan?.at + 2; };
  let heard = 0;
  while (!live.talk.over && live.clock < LONGEST) {
    const news = live.advance(TICK).filter(({ kind, who }) => kind === 'line' && who !== 'you').length;
    heard += news;
    if (seenAll()) { live.does('gets-up'); live.does('leaves'); break; }
    if (live.talk.you.at !== 'in') { if (heard > 2) live.does('sits-down'); } else if (live.waiting) says(); else if (news && draw('talks', heard) < 0.45) says();
  }
  return live;
}

const WROTE = {
  4: { wanted: 'That I would have liked to hear him play it.', take: { when: 'somebody asks what I do', say: 'I work in the pharmacy behind the station, and I want to stay there.' } },
  9: { wanted: 'That it is true and I was there.', enjoyed: 4 },
  19: { wanted: 'What it was like for her.', take: { when: 'they ask why I left', say: 'I left because the shop closed. I would do the same work again.' } },
};

export function demo(now = Date.now()) {
  const { rooms, written } = roomsOf(), library = { ...town, rooms: Object.fromEntries(rooms.map((room) => [room.id, room])) };
  const count = BLOCKS.reduce((sum, { evenings }) => sum + evenings, 0), blocks = [], episodes = [];
  let i = 0;
  for (const [b, block] of BLOCKS.entries()) {
    const question = questionOf(block.question), timeOf = (n) => now - (count - n) * DAY - 2 * HOUR;
    const value = blockOf({ question: question.id, own: block.own, at: timeOf(i) - HOUR, number: b + 1 });
    for (let e = 0; e < block.evenings; e++, i++) {
      const at = timeOf(i), room = roomFor(rooms[i % rooms.length], question), live = play({ room, library, question, block, seed: `robin-${i}/0` });
      const guess = room.guess?.[0], was = guess && cameTo(guess.count, live.talk, live.events).value, off = Math.round((1 - i / count) * 4);
      const wrote = WROTE[i] ? { ...WROTE[i], ...(WROTE[i].take ? { take: { ...WROTE[i].take, day: dayOf(now - DAY * (i === 4 ? 12 : 1)) } } : {}), ...(i === 4 ? { heard: 'What I would do if a customer shouted at me.' } : {}) } : {};
      const day = dayOf(at), guessed = guess && was !== null ? [{ count: guess.count, said: Math.max(0, was + (i % 2 ? off : -off)), was }] : [];
      const evening = fitted({ ...played({ play: live, room, library, at, day, first: true, wrote, asked: Boolean(guess), guessed }), sheet: sheetOf(live.talk, live.events, library.moments ?? [], { title: room.title, day, guessed, says: sayingsOf(room) }) });
      episodes.push({ kind: 'episode', source: 'practice', id: `robin-${i}`, at, value: evening });
    }
    const until = b < BLOCKS.length - 1 ? timeOf(i) - 2 * HOUR : null;
    blocks.push({ kind: 'question', source: 'practice', id: `robin-block-${b + 1}`, at: value.since, value: { ...value, until } });
  }
  return [
    ...written.map((room) => ({ kind: 'note', source: 'you', id: `${WRITTEN}${room.id}`, at: now - 30 * DAY, value: { room, webs: [], lives: [] } })),
    ...blocks, ...episodes,
  ];
}
