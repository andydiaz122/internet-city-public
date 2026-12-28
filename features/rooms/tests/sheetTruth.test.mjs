// Is every sentence on a sheet true, and how do we know? Sixteen invented visitors play in the engine with several seeds each; every time, every figure, every quotation
// and every name on their sheets is looked up again in the events of the evening, by other code than the one that wrote it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { library } from '../../../sim/content/library.js';
import { before, createPlay } from '../../../sim/play.js';
import { readByRules } from '../../../sim/read.js';
import { placesOf, sheetOf } from '../../../sim/sheet.js';
import { VISITOR } from '../../../sim/table.js';
import { isOwn } from '../../../sim/tonight.js';
import { ROOM, VISITORS, sitsDown } from './sheetVisitors.mjs';

const evenings = VISITORS.flatMap((visitor) => ['', 'a', 'b', 'c', 'd'].map((more) => {
  const { play, opening, said } = sitsDown(visitor, { seed: visitor.seed + more }), { talk, events } = play;
  return { id: `${visitor.id}${more && ` ${more}`}`, visitor, said, play, opening, talk, events, sheet: sheetOf(talk, events, library.moments, { title: ROOM.title, day: '2026-12-24', guessed: [{ count: 'openings', said: 3, was: 7 }] }) };
}));
const sheets = evenings.filter(({ sheet }) => sheet);
const sentencesOf = ({ head, after, fold }) => [...head, ...after, ...fold.guess, ...fold.places, ...fold.unasked];
const each = (check) => { for (const one of sheets) for (const sentence of sentencesOf(one.sheet)) check(sentence, one, `${one.id}: ${sentence.text}`); };

const mine = ({ who, kind }) => who === VISITOR && kind === 'line', toMe = ({ who, to, kind }) => who !== VISITOR && to === VISITOR && kind === 'line';
const sat = (events) => events.find(({ who, what }) => who === VISITOR && what === 'sits-down').at;
const clock = (events, at) => { const s = Math.floor(at - sat(events) + 1e-6); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const wordsOf = (text) => text.trim().split(/\s+/).length;
const middleOf = (list) => { const sorted = list.map(({ words }) => words).sort((a, b) => a - b); return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0; };
const outside = (text) => text.replace(/“[^”]*”/g, '“”');

/** The figures once more. Whoever changes a rule of counting has to change it here too, and to say why. */
const RECOUNT = {
  openings: (e) => e.filter(({ kind, at }) => kind === 'opening' && at >= sat(e)).length,
  spoke: (e) => e.filter(mine).length, minute: (e) => Math.floor((e.filter(mine).at(-1).at - sat(e)) / 60) + 1,
  asked: (e) => e.filter((x) => toMe(x) && x.asks && x.at >= sat(e)).length,
  answered: (e) => e.filter((x) => toMe(x) && x.asks && x.at >= sat(e)).filter((q) => { const next = e.find((x) => x.id > q.id && (mine(x) || (toMe(x) && x.asks) || (x.kind === 'silence' && x.why === 'asked'))); return next && mine(next); }).length,
  questions: (e) => e.filter((x) => mine(x) && (x.asks || x.text?.trim().endsWith('?'))).length,
  yours: (e) => e.filter(mine).length, middle: (e) => middleOf(e.filter(mine)), theirMiddle: (e) => middleOf(e.filter((x) => x.kind === 'line' && !mine(x) && x.at >= sat(e))),
  sorry: (e) => e.filter((x) => mine(x) && x.text?.toLowerCase().includes('sorry')).length,
  doubts: (e) => e.filter((x) => toMe(x) && x.act === 'object' && x.asks).length,
  quiet: (e) => Math.round(e.at(-1).at - e.filter(mine).at(-1).at), later: (e) => { const last = e.filter(mine).at(-1); return e.filter((x) => toMe(x) && x.asks && x.at > last.at).length; },
};
/** Figures that belong to one event: the words in it, or the length of the silence after it. */
const near = (value, events, list) => events.some(({ text, seconds }) => (text && wordsOf(text) === value) || Math.round(seconds) === value) || list.some((x) => x.kind === 'silence' && Math.round(x.seconds) === value && events.some(({ id }) => id < x.id));
const OF_EVENTS = ['words', 'answer', 'back', 'waited'];

test('eighty evenings give eighty sheets, or a reason why not', () => {
  assert.equal(evenings.length, 80);
  for (const { id, sheet, said } of evenings) assert.equal(Boolean(sheet), said.length > 0, id);
  for (const { id, sheet } of sheets) {
    assert.ok(sheet.lines.length >= 3 && sheet.lines.length <= 5, `${id}: ${sheet.lines.length} lines`);
    assert.ok(sheet.lines.some(({ here }) => here), `${id}: the place itself stands there`);
    assert.ok(sheet.head.length + sheet.after.length >= 1 && sheet.when, id);
  }
});

test('every figure in a sentence comes out the same when it is counted again', () => {
  const seen = new Set();
  each(({ counts, events: ids }, { events }, name) => {
    const own = events.filter(({ id }) => ids.includes(id));
    for (const [key, value] of Object.entries(counts)) {
      if (RECOUNT[key]) assert.equal(value, RECOUNT[key](events), `${name} (${key})`);
      else if (OF_EVENTS.includes(key)) assert.ok(near(value, own, events), `${name} (${key} ${value})`);
      else continue;
      seen.add(key);
    }
  });
  for (const key of ['openings', 'spoke', 'minute', 'asked', 'answered', 'questions', 'yours', 'middle', 'sorry', 'doubts', 'quiet', 'later', 'words', 'waited']) assert.ok(seen.has(key), `${key} was never on a sheet, so nothing is proven about it`);
});

test('no number stands in a sentence that was not counted', () => {
  each(({ text, counts }, one, name) => {
    const plain = outside(text).replace(/\d+:\d\d/g, '').replace(/and a half|one more thing|one of them|You were the one|No one|more than once/gi, ''), known = new Set(Object.values(counts).flatMap((n) => [n, Math.round(n / 60), Math.floor(n / 60)]));
    const inWords = [...plain.toLowerCase().matchAll(/\b(once|twice|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\b/g)].map(([word]) => ({ once: 1, twice: 2 })[word] ?? (NUMBERS.includes(word) ? NUMBERS.indexOf(word) : Number(word)));
    for (const n of inWords) assert.ok(known.has(n), `${name}: where does ${n} come from? ${JSON.stringify(counts)}`);
  });
});

test('every time and every quotation is one of the events that the sentence names', () => {
  let times = 0, quotes = 0;
  each(({ text, events: ids }, { events }, name) => {
    const own = events.filter(({ id }) => ids.includes(id)), plain = (words) => words.toLowerCase().replace(/\bi['’]m (?:so |really |very )?sorry\b|\bsorry\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    for (const [at] of outside(text).matchAll(/\d+:\d\d/g)) { times++; assert.ok(own.some((event) => clock(events, event.at) === at), `${name}: nothing of it was at ${at}`); }
    for (const [, words] of text.matchAll(/“([^”]*)”/g)) { if (words === 'sorry' || words === 'Sorry') continue; quotes++; assert.ok(own.some((event) => event.text && plain(event.text).includes(plain(words))), `${name}: nobody said “${words}”`); }
  });
  assert.ok(times > 200 && quotes > 200, `${times} times, ${quotes} quotations`);
});

test('a name in a sentence is somebody who says something in it, or to whom it is said', () => {
  each(({ text, events: ids }, { events, talk }, name) => {
    const doers = events.filter(({ id }) => ids.includes(id)).flatMap(({ who, to }) => [who, to]).map((id) => talk.graph.lives[id]?.name);
    for (const { name: whose } of Object.values(talk.graph.lives)) if (outside(text).includes(whose)) assert.ok(doers.includes(whose), name);
  });
});

test('“the next thing” is the next thing', () => {
  let checked = 0;
  each(({ text, events: ids }, { events }, name) => {
    const own = ids.map((id) => events.find((event) => event.id === id)), said = /(?:next thing you said|next words were|Then you said|What you said next|you said “)/.test(outside(text));
    if (!said) return;
    const next = own.filter(mine).at(-1), before = own[own.indexOf(next) - 1] ?? own[0];
    assert.equal(events.find((event) => event.id > before.id && mine(event) && event !== before)?.id, next.id, name);
    checked++;
  });
  assert.ok(checked >= 5, `${checked}`);
});

test('nobody asked means that nobody asked', () => {
  let checked = 0;
  each(({ text, events: ids }, { events }, name) => {
    if (!/Nobody asked about it/.test(text)) return;
    const story = events.find((event) => ids.includes(event.id) && mine(event)), next = events.find((event) => event.id > story.id && mine(event))?.id ?? Infinity;
    const asked = events.filter((event) => event.id > story.id && event.id < next && toMe(event) && event.asks && event.act === 'ask' && /^common\/(?:curious|on-)/.test(event.point ?? ''));
    assert.deepEqual(asked.map((event) => event.text), [], name);
    checked++;
  });
  assert.ok(checked > 5, `${checked}`);
});

/** What no sentence of ours says: a grade, advice, a reason, or what somebody is like. */
const NEVER = /\b(?:good|great|nice|well done|better|best|worse|bad|badly|should|must|ought|try|next time|always|usually|never|you are|you['’]re|too much|too long|too short|enough|only|just|brave|shy|quiet person|nervous|confident|because|so that|could have|would have|remember|don['’]t|mistake|wrong|right|fail|succe|score|points|unfortunately|sadly|luckily|chance)\b/i;
test('“something of your own” is about the visitor or their people, not everything that is sad to say', () => {
  const { scene } = sitsDown(VISITORS[0], { seed: 'own' }).play, own = (text) => isOwn(readByRules(text, scene).move);
  const theirs = ['My brother tunes pianos. He’d cry.', 'We had one like that at home. My mother sold it the week after the funeral.', 'I lost my job in March.', 'Let me say something. You sell it, you regret it. I’ve seen it with my brother’s boat.', 'I’m scared of Friday myself.'];
  const not = ['That sounds lonely.', 'In my opinion he was lonely.', 'I am. You’d miss it by Christmas.', 'I would keep it, and I would say so to the man on Friday, in one sentence, and then I would offer him a coffee so that he does not feel bad about the taxi.'];
  assert.deepEqual(theirs.filter((text) => !own(text)), []);
  assert.deepEqual(not.filter(own), []);
});

test('what stands in “If …” is asked only where it is a question', () => {
  const said = sheets.map(({ sheet }) => sheet.when).filter((when) => when.includes('“') && !/begin with/.test(when));
  assert.ok(said.length > 5);
  for (const when of said) assert.equal(/asks me “/.test(when), when.includes('?'), when);
});

test('what was doubted is what the visitor had said last before the doubt', () => {
  const said = ['a', 'b', 'c', 'd', 'e'].flatMap((more) => ['lena', 'mats', 'felix'].map((id) => sitsDown(VISITORS.find((one) => one.id === id), { seed: `fresh-${more}/${id}` }).play)); // in the third of Lena's the doubt comes one remark later
  const doubted = said.flatMap(({ talk, events }) => placesOf(talk, events, library.moments).filter(({ kind }) => kind === 'moment').map(({ own, trigger }) => {
    const { at } = events.find(({ id }) => id === trigger);
    return [own, events.filter((event) => mine(event) && event.at < at).at(-1).id];
  }));
  assert.ok(doubted.length > 5, `${doubted.length} doubts`);
  for (const [own, last] of doubted) assert.equal(own, last);
});

test('whoever doubts without a question has not asked', () => {
  const paul = VISITORS.find(({ id }) => id === 'paul'), after = ({ talk }, all) => sheetOf(talk, all, library.moments, { title: ROOM.title, day: '2026-12-24' }).after.find(({ text }) => text.includes('and the next thing you said was'));
  const evening = Array.from({ length: 80 }, (_, i) => `doubt ${i}/paul`).values().map((seed) => sitsDown(paul, { seed }).play).find((play) => after(play, play.events));
  const [doubt] = after(evening, evening.events).events, saying = (text) => after(evening, evening.events.map((event) => (event.id === doubt ? { ...event, text } : event))).text;
  assert.match(saying('Says who?'), /^\w+ asked, and the next thing you said was “/);
  assert.match(saying('Nah. Other way round, I\'d say.'), /^\w+ doubted it, and the next thing you said was “/);
});

test('no praise, no grade, no advice, no reason why, and nothing about what somebody is like', () => {
  each(({ text }, one, name) => assert.doesNotMatch(outside(text), NEVER, name));
  for (const { sheet } of sheets) { assert.doesNotMatch(sheet.when.replace(/“[^”]*”/g, ''), NEVER); assert.doesNotMatch(outside(sheet.ask), /should|better/); }
});

test('what is nobody’s business stands on no sheet, and no place is looked for beside it', () => {
  const olive = sheets.filter(({ visitor }) => visitor.id === 'olive');
  assert.equal(olive.length, 5);
  for (const { id, sheet, events } of olive) {
    const hidden = events.filter((event) => event.private);
    assert.ok(hidden.length, `${id}: the ear has heard that it is private`);
    for (const { text } of hidden) assert.ok(!JSON.stringify(sheet).includes(text), `${id}: ${text}`);
    assert.ok(sheet.lines.every(({ text, event }) => text !== null && !hidden.some((one) => one.id === event)), `${id}: she has said other things too, and the sheet is about one of them`);
    assert.equal(sheet.unkept, hidden.length);
  }
});

test('where a remark that is nobody’s business stands right beside the place, the sheet says only that there was one', () => {
  const { play } = sitsDown({ id: 'both', seed: 'p15', leaves: 22, does: [[5, 'I like it.'], [7, 'I was in rehab last year, there was one just like it in the hall.']] }), secret = play.events.find((event) => event.private), sheet = sheetOf(play.talk, play.events, library.moments, { title: ROOM.title, day: '2026-12-24' });
  assert.match(secret.text, /rehab/);
  assert.deepEqual(sheet.lines.filter(({ yours }) => yours).map(({ text }) => text), ['I like it.', null]);
  assert.doesNotMatch(JSON.stringify(sheet), /rehab/);
  assert.equal(sheet.unkept, 1);
});

test('the same evening gives the same sheet, and another evening other words', () => {
  const [{ talk, events, sheet }] = sheets, again = sheetOf(talk, events, library.moments, { title: ROOM.title, day: '2026-12-24', guessed: [{ count: 'openings', said: 3, was: 7 }] });
  assert.deepEqual(again, sheet);
  const wordings = new Set(sheets.filter(({ sheet: { place } }) => place.kind === 'went quiet').map(({ sheet: { after } }) => after[0].text.replace(/\d+:\d\d|“[^”]*”/g, '').split('.')[0].slice(0, 12)));
  assert.ok(wordings.size >= 2, [...wordings].join(' | '));
});

test('a run says nothing about anybody: the sheet refuses it', () => {
  const [{ talk, events }] = sheets;
  assert.throws(() => sheetOf({ ...talk, fast: true }, events, library.moments), /result of a run/);
});

test('“Say it now” leads to each of these places: what was said to the visitor has been said, nothing after it has, and what they say this time stands beside the first time', () => {
  const HEARD = ['was told something', 'heard a no', 'heard an objection', 'left a question open'], WORDS = 'I would keep it, because I heard it from the street.', seen = new Set();
  for (const { id, sheet, play, opening, events } of sheets) {
    const { back, event, kind } = sheet.place, again = createPlay(opening, { from: before(opening, play.record().inputs, back) }), inTime = (list) => [...list].sort((a, b) => a.at - b.at || a.id - b.id), lines = (list) => inTime(list).filter((one) => one.kind === 'line' && !one.private).map(({ text }) => text); // what is nobody's business comes back without its words
    assert.deepEqual(lines(again.events), lines(events.filter((one) => one.id < back)), `${id}: the evening up to there`);
    if (HEARD.includes(kind)) { assert.ok(event < back && again.events.some((one) => one.id === event), `${id}: ${kind}, and the words it is about are not gone`); assert.ok(!events.some((one) => one.kind === 'line' && one.id > event && one.id < back), `${id}: nobody has gone on`); }
    again.breath(true); again.advance(4); again.say(readByRules(WORDS, again.scene).move); again.breath(false); again.advance(8);
    const second = sheetOf(again.talk, inTime(again.events), library.moments, { title: ROOM.title, day: '2026-12-24', from: back, before: sheet });
    if (!second) { assert.ok(again.events.find(({ text, who }) => who === VISITOR && text === WORDS)?.private || again.talk.over, `${id}: a second try without a sheet`); continue; } // right after something that is nobody's business, more of it is taken to be that too
    assert.ok(second.lines.some(({ yours, text }) => yours && text === WORDS), id);
    assert.deepEqual(second.before.lines, sheet.lines, id);
    for (const { text } of [...second.head, ...second.after]) assert.doesNotMatch(outside(text), NEVER, `${id}: neither time is called the better one: ${text}`);
    seen.add(kind);
  }
  assert.ok(seen.size >= 9, [...seen].join(', '));
});

test('the other places are other places, and where there was more to hear nobody had asked', () => {
  let places = 0, unasked = 0, asked = 0;
  for (const { id, sheet, events } of sheets) {
    const more = sheet.fold.unasked.flatMap((one) => one.events);
    for (const { text, events: [event] } of sheet.fold.places) { places++; assert.ok(!sheet.lines.some((line) => line.event === event) && !more.includes(event), `${id}: it stands on the sheet already: ${text}`); }
    const about = events.filter((event) => mine(event) && event.asks && event.about).map((event) => event.about);
    asked += about.length;
    for (const { text, events: [event] } of sheet.fold.unasked) { unasked++; assert.ok(!about.includes(events.find((one) => one.id === event).point), `${id}: they did ask: ${text}`); }
  }
  assert.ok(places > 80 && unasked > 80 && asked > 5, `${places} places, ${unasked} with more, ${asked} questions about something`);
});

test('how far luck carries a count is said as sim/crowd says it, with a line only for a share', () => {
  const { talk, events } = sheets[0], rows = [{ count: 'turnShare', as: 'percent', yours: 0.1, low: 0.04, middle: 0.09, high: 0.2, next: { low: 0.02, high: 0.18 }, says: 'Your part of all remarks: 10 of 100. If you did everything the same again, luck alone could put it anywhere from 2 of 100 to 18 of 100.' }, { count: 'questions', as: 'whole', yours: 2, low: 1, middle: 2, high: 4, next: { low: 0, high: 5 }, says: 'Questions you asked: 2. If you did everything the same again, luck alone could put it anywhere from 0 to 5.' }];
  const { fold } = sheetOf(talk, events, library.moments, { title: ROOM.title, day: '2026-12-24', luck: rows });
  assert.deepEqual(fold.luck, [{ text: rows[0].says, low: 0.02, middle: 0.1, high: 0.18 }, { text: rows[1].says }]);
});

test('whoever has said nothing, or only what is nobody’s business, gets no sheet', () => {
  for (const does of [[], [[7, 'I was in rehab last year, there was one just like it in the hall.']]]) {
    const { play } = sitsDown({ id: 'silent', seed: 'p15', leaves: 40, does });
    assert.equal(sheetOf(play.talk, play.events, library.moments, { title: ROOM.title, day: '2026-12-24' }), null);
  }
});

test('a question that belongs to their own talk is not called a question about what the visitor said', () => {
  let about = 0, others = 0;
  for (const { id, sheet, events } of sheets) {
    if (sheet.place.kind !== 'left a question open') continue;
    const asked = events.find((event) => event.id === sheet.place.event), text = sheet.after.map((one) => one.text).join(' ');
    if (/doubted that|of doubt from|answer to that|more about that/.test(outside(text))) { about++; assert.ok(asked.point.startsWith('common/'), `${id}: “${asked.text}” belongs to the piano: ${text}`); assert.ok(mine(events.filter((one) => one.kind === 'line' && one.id < asked.id).at(-1)), id); } else others++;
  }
  assert.ok(about > 4 && others > 4, `${about} about their words, ${others} not`);
});

test('what the ear may have missed is not counted: “more than once” stands where there were two, and “once” nowhere', () => {
  let more = 0, all = 0;
  each(({ text, counts, events: ids }, { events }, name) => {
    if (/of your own|own people|asked them for|wanted something from|something you wanted/.test(outside(text))) { all++; assert.equal(counts.atLeast, ids.length, name); assert.equal(/more than once/i.test(text), ids.length > 1, name); assert.doesNotMatch(outside(text).replace(/more than once/gi, ''), /\b(?:once|twice|times|one thing|(?:two|three|four|five|six) things)\b/i, name); assert.ok(events.filter(({ id }) => ids.includes(id)).every(mine), name); }
    assert.ok(!/more than once/i.test(text) || counts.atLeast > 1, name);
    more += /more than once/i.test(text);
  });
  assert.ok(all > 5 && more > 2, `${all} sentences, ${more} with more than one`);
});
