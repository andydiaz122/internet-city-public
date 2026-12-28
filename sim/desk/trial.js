// Plays a room some two hundred times before anybody sits down in it, with a guest who says what the room foresees and other
// things. `tryOut` in sim/check.js plays evenings on which nobody says a word: that shows a full table, and nothing at all of
// a room between two, where everything waits for the visitor.
//
// The guest is a rule and no visitor: what comes out says something about the room and nothing about anybody.
import { luck, pick } from '../chance.js';
import { readByRules } from '../read.js';
import { SLOT_NAMES, castRoom, goesOn, partsIn, varied } from '../room.js';
import { sceneOf } from '../scene.js';
import { inPairs, VISITOR } from '../table.js';
import { open, step, waitsFor } from '../talk.js';

const freeze = Object.freeze;
/** So many steps are more than any evening has; whoever needs more goes round in a circle. */
const MOST = 1200;
/** What somebody says who did not come for this, and how one answers a question that wants a story. */
const ANYTHING = freeze(["I'm not sure I understand.", 'Really?', 'Why?', 'And then?', 'Right.', 'What would you do?', "I don't know.", 'That is a good question.', 'I had not thought of that.', 'What do you think?',
  "I'm sorry.", "That's a stupid idea.", 'My father died last spring.', 'That was well said.']);
/** What stands on nobody's card, so that a line with a slot in it is tried as well. */
const NOBODYS = freeze({ ...Object.fromEntries(SLOT_NAMES.map((slot) => [slot, slot])), company: 'the firm', town: 'the town', dread: 'I had expected that.', need1: 'reliable', need2: 'careful', need3: 'on time', note: 'Came early.' });
const STORIES = freeze([
  'Last spring our order list was wrong every week. I asked the three people who used it, cut it from forty columns to nine, and in the end mistakes fell by half.',
  'I would say we always found a solution, because communication is really important to me and I am a team player.', 'Not really.',
  'At my last job I promised a date I could not keep. I told the customer two weeks before, brought half of it on time, and they stayed.',
]);

/** A guest who mostly says what is foreseen, sometimes something else, and now and then nothing. */
function guest(seed) {
  const draw = luck(`guest ${seed}`);
  const used = new Set();
  let since = 0;
  return (talk, waiting, i) => {
    if (talk.you.at !== 'in') return talk.turn > 5 ? { does: 'sits-down' } : null;
    since += 1;
    if (!waiting && !(since > 3 && draw('speaks', i) < 0.4)) return null;
    if (waiting && draw('stays silent', i) < 0.08) return null;
    since = 0;
    const scene = sceneOf(talk);
    if (scene.last?.listensFor && draw('something else', i) > 0.15) return { says: pick(draw('story', i), STORIES) };
    const all = scene.heard.filter((entry) => entry.web && talk.graph.webs.includes(entry.web) && (entry.act !== 'close' || draw('wants to go', i) < 0.1) && (!entry.reason || scene.asked || inPairs(talk)));
    // People say a thing twice when they got no answer, or not the one they wanted.
    const said = draw('once more', i) < 0.2 ? all.filter(({ key }) => used.has(key)) : [];
    const foreseen = said.length ? said : all.filter(({ key }) => !used.has(key));
    if (!foreseen.length || draw('something else', i) < 0.2) return { says: pick(draw('what else', i), ANYTHING) };
    const entry = pick(draw('which', i), foreseen);
    used.add(entry.key);
    return { says: pick(draw('how', i), entry.like), means: entry.key };
  };
}

/** Reading takes most of the time, and in two hundred evenings the same words come at the same place again and again. */
function reader() {
  const known = new Map();
  return (text, talk) => {
    const scene = sceneOf(talk);
    const { last, askable, owes, asked, heard } = scene;
    const key = JSON.stringify([text, last, askable, owes, asked, heard.length]);
    if (!known.has(key)) known.set(key, readByRules(text, scene).move);
    return known.get(key);
  };
}

/** One evening with this guest. `book` counts what was said, and how often a remark that was foreseen got only a general answer. */
function evening(opening, seed, book) {
  let talk = open(opening);
  const turn = guest(seed);
  let i = 0;
  let meant = null;
  for (; i < MOST && !talk.over; i++) {
    const said = turn(talk, waitsFor(talk), i);
    const input = said?.does ? { kind: 'do', what: said.does } : said ? { kind: 'say', move: book.reads(said.says, talk) } : { kind: waitsFor(talk) ? 'waited' : 'next' };
    if (said?.says) meant = said.means ?? null;
    const done = step(talk, input);
    talk = done.talk;
    for (const event of done.events) {
      if (event.kind !== 'line') continue;
      if (event.who !== VISITOR) {
        book.said.set(event.point, (book.said.get(event.point) ?? 0) + 1);
        if (meant) { book.asked += 1; if (/^common\//.test(event.point ?? '')) book.general += 1; }
        meant = null;
      }
    }
  }
  return { talk, circles: i >= MOST };
}

/** Is every example read as what it stands for? Asked at the moment when the visitor may speak for the first time. */
function misheard(opening) {
  let talk = open(opening);
  for (let i = 0; i < 40 && !talk.over && !(talk.you.at === 'in' && waitsFor(talk)); i++) talk = step(talk, talk.you.at !== 'in' && talk.turn > 5 ? { kind: 'do', what: 'sits-down' } : { kind: 'next' }).talk;
  const scene = sceneOf(talk);
  return scene.heard.filter(({ web }) => web && talk.graph.webs.includes(web)).map((entry) => {
    const wrong = entry.like.filter((text) => { const { move } = readByRules(text, scene); return move.key !== entry.key && !move.also?.includes(entry.key); });
    return { key: entry.key.slice(4), of: entry.like.length, wrong };
  }).filter(({ wrong }) => wrong.length);
}

const own = (id) => id && !/^(?:common\/|[\w-]+\/knows)/.test(id) && !id.includes('@');

/**
 * @param {object} room     a checked room
 * @param {object} library  the shelves, with the room's own webs and people on them
 * @returns {{ evenings, minutes, shortest, never, misheard, general, circles }}  `minutes` and `shortest`: the middle evening
 *   and the shortest tenth; `never`: lines that nobody ever said; `general`: how often of 100 a foreseen remark got only a general answer
 */
export function tryRoom(room, library, { evenings = 200 } = {}) {
  const parts = partsIn(room);
  const varies = [[], ...(room.vary ?? []).map(({ id }) => [id])];
  const book = { said: new Map(), asked: 0, general: 0, reads: reader() };
  const lasted = [];
  let circles = 0;
  for (let i = 0; i < evenings; i++) {
    let before;
    let seconds = 0;
    // Three of four evenings are the room as it stands; the others go through its variations.
    const vary = i % 4 === 3 ? varies[(i >> 2) % varies.length] : [];
    for (const part of partsIn(varied(room, vary)).keys()) {
      const { talk, circles: round } = evening(castRoom(room, library, { seed: `try-${i}/${part}`, part, vary, before, card: NOBODYS, fast: true }), `${i}/${part}`, book);
      seconds += talk.clock - talk.began;
      circles += Number(round);
      before = talk;
      if (!goesOn(talk.over)) break;
    }
    lasted.push(seconds / 60);
  }
  const sorted = lasted.sort((a, b) => a - b);
  const webs = [...new Set(parts.flatMap(({ webs: ids = [] }) => ids))].map((id) => library.webs[id]);
  const never = webs.flatMap((web) => web.points.map(({ id }) => `${web.id}/${id}`)).filter((id) => own(id) && ![...book.said.keys()].some((said) => said === id || said?.startsWith(`${id}@`)));
  return freeze({
    evenings, minutes: sorted[evenings >> 1], shortest: sorted[Math.floor(evenings / 10)], never: freeze(never), misheard: freeze(parts.flatMap((_, part) => misheard(castRoom(room, library, { seed: 'reads', part, fast: true })))),
    general: Math.round((100 * book.general) / Math.max(1, book.asked)), circles,
  });
}
