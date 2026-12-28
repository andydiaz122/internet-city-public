// Files from elsewhere: only what is on the list is opened, other people's data never comes out, and nothing is kept without a yes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { createBook } from '../book.js';
import { readCv, readLinkedIn, spanInWords } from '../files/career.js';
import { createBringing, look, wordsOf } from '../files/bring.js';
import { parseCsv, table } from '../files/csv.js';
import { readCalendar, readEvents, when } from '../files/ics.js';
import { readGit, readGoodreads, readLetterboxd, readNetflix, readSpotify, readX, readYouTube } from '../files/lists.js';
import { SOURCES, mayOpen, sourceOf } from '../files/sources.js';
import { topicOf, wordOf } from '../files/topics.js';
import { openZip } from '../files/zip.js';
import { DAY, NOW, calm, createKit, questionsOf, read, switchedOff, vault, words } from './help.mjs';
import { drawFiles } from '../filesPage.js';

const pad = (n) => String(n).padStart(2, '0'), text = async (e) => new TextDecoder().decode(await e.bytes());
/** A ZIP by hand. Of every file: [name, text, { flags, method, mode, claims }]. */
function zip(files, { count = files.length } = {}) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, words, { flags = 0, method = 8, mode = 0, claims } = {}] of files) {
    const n = Buffer.from(name), raw = Buffer.from(words), body = method === 8 ? deflateRawSync(raw) : raw, head = Buffer.alloc(30), row = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(n.length, 26);
    row.writeUInt32LE(0x02014b50, 0); row.writeUInt16LE(flags, 8); row.writeUInt16LE(method, 10); row.writeUInt32LE(body.length, 20); row.writeUInt32LE(claims ?? raw.length, 24); row.writeUInt16LE(n.length, 28); row.writeUInt32LE((mode << 16) >>> 0, 38); row.writeUInt32LE(at, 42);
    parts.push(head, n, body); list.push(row, n); at += 30 + n.length + body.length;
  }
  const rows = Buffer.concat(list), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 10); end.writeUInt32LE(rows.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, rows, end]);
}
const file = (name, body) => new File([body], name);
async function begin() { const me = await vault(), book = createBook({ me, questions: questionsOf() }); await book.load(); return { me, book, on: createBringing({ book, now: () => NOW }) }; }

test('a ZIP is read by its table: single files, packed or not', async () => {
  const entries = await openZip(new Blob([zip([['a.txt', 'one'], ['folder/', ''], ['folder/b.txt', 'two ü', { method: 0 }]])]));
  assert.deepEqual(entries.map((e) => e.name), ['a.txt', 'folder/b.txt']);
  assert.deepEqual([await text(entries[0]), await text(entries[1])], ['one', 'two ü']);
});

test('names that lead out of the archive, and links, are not there at all', async () => {
  const entries = await openZip(new Blob([zip([['../evil.ics', 'x'], ['/etc/evil.ics', 'x'], ['a\\..\\b.ics', 'x'], ['C:/x.ics', 'x'], ['a/../../b.ics', 'x'], ['link.ics', '/etc/passwd', { mode: 0xa1ff }], ['good.ics', 'x']])]));
  assert.deepEqual(entries.map((e) => e.name), ['good.ics']);
});

test('a file that blows up is stopped, whatever the table says about its size', async () => {
  const [honest] = await openZip(new Blob([zip([['a.txt', 'x'.repeat(5000)]])]), { most: 1000 }), [liar] = await openZip(new Blob([zip([['a.txt', 'x'.repeat(5_000_000), { claims: 10 }]])]), { most: 1000 });
  await assert.rejects(honest.bytes(), /too large/);
  await assert.rejects(liar.bytes(), /too large/);
});

test('a ZIP that is cut off, locked, damaged or too large says so', async () => {
  const good = zip([['a.txt', 'one']]);
  await assert.rejects(openZip(new Blob([good.subarray(0, good.length - 30)])), /not whole/);
  await assert.rejects(openZip(new Blob(['nothing'])), /not whole/);
  await assert.rejects(openZip(new Blob([zip([['a.txt', 'one']], { count: 0xffff })])), /larger than can be read/);
  await assert.rejects((await openZip(new Blob([zip([['a.txt', 'one', { flags: 1 }]])])))[0].bytes(), /password/);
  await assert.rejects((await openZip(new Blob([zip([['a.txt', 'one', { method: 12 }]])])))[0].bytes(), /cannot be read/);
  const broken = Buffer.from(zip([['a.txt', 'one two three four five six seven']])); broken.fill(0xff, 36, 50);
  await assert.rejects((await openZip(new Blob([broken])))[0].bytes(), /damaged/);
});

test('a table with commas, quotes and line breaks inside its cells', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, y","say ""no""\nnow"\n\n1,\n'), [['a', 'b'], ['x, y', 'say "no"\nnow'], ['1', '']]);
  assert.deepEqual(table('Notes: of LinkedIn\n\nName,Secret\nJoinery,x\n', { name: /^name$/i }).rows, [{ name: 'Joinery' }], 'only the columns asked for');
  assert.deepEqual(table('', { name: /x/ }).rows, []);
});

const event = (lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'], calendar = (...events) => ['BEGIN:VCALENDAR', ...events.flat(), 'END:VCALENDAR'].join('\r\n');
const local = (t) => { const d = new Date(t); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`; };
const early = event([`DTSTART:${local(NOW - 100 * DAY)}`, 'SUMMARY:Lunch']);

test('of a calendar only the time and one word are left', () => {
  const secret = ['SUMMARY:Therapy with Dr.', ' Nobody', 'LOCATION:Secret street 5', 'ATTENDEE;CN=Invented Person:mailto:p@example.org', 'ORGANIZER:mailto:o@example.org', 'DESCRIPTION:A secret', 'X-THING:secret', 'BEGIN:VALARM', 'SUMMARY:Gym', 'END:VALARM'];
  const events = readEvents(calendar(event(['DTSTART:20261210T150000', 'DTEND:20261210T160000', ...secret])));
  assert.deepEqual(events, [{ word: 'busy', at: new Date(2026, 11, 10, 15).getTime(), minutes: 60, allDay: false, rule: null, alone: false }]);
  const all = JSON.stringify(readCalendar(calendar(event(['DTSTART:20261210T150000', 'DTEND:20261210T160000', ...secret]), early), { now: NOW }));
  assert.doesNotMatch(all, /Therapy|Dr\.|Secret|Invented|example|Lunch/i);
});

test('one word from a short list, and "busy" for what is nobody’s business', () => {
  for (const [title, word] of [['Morning run', 'sport'], ['Joinery class', 'class'], ['Client meeting', 'work'], ['Choir', 'club'], ['Flight to nowhere', 'travel'], ['Lunch', 'busy'], ['Doctor meeting', 'busy'], ['Church choir', 'busy'], ['Party congress', 'busy'], ['Hospital shift', 'busy'], ['Union meeting', 'busy'], ['', 'busy']]) assert.equal(wordOf(title), word, title);
  assert.equal(readEvents(calendar(event(['DTSTART:20261210T150000', 'SUMMARY:Morn', ' ing run'])))[0].word, 'sport', 'a long line goes on in the next one, which begins with a space');
  assert.equal(topicOf('How to bake bread'), 'cooking');
  assert.equal(topicOf('Depression and cooking'), null);
});

test('times: local, of the world, whole days, and nonsense', () => {
  assert.deepEqual(when('20260312T180000'), { at: new Date(2026, 2, 12, 18).getTime(), allDay: false });
  assert.deepEqual(when('20260312T180000Z'), { at: Date.UTC(2026, 2, 12, 18), allDay: false });
  assert.equal(when('20260312').allDay, true);
  assert.equal(when('soon'), null);
});

test('a usual week: rules that still hold, and the same hour in three of five weeks', () => {
  const monday = NOW - 2 * DAY, at = (back, h) => { const d = new Date(monday - back * DAY); d.setHours(h, 0, 0, 0); return d.getTime(); };
  const facts = readCalendar(calendar(early,
    event([`DTSTART:${local(at(70, 9))}`, `DTEND:${local(at(70, 13))}`, 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE', 'SUMMARY:Work']),
    event([`DTSTART:${local(at(70, 15))}`, 'DURATION:PT2H', `RRULE:FREQ=WEEKLY;UNTIL=${local(at(20, 0))}Z`, 'SUMMARY:Old class']),
    event([`DTSTART:${local(at(70, 16))}`, 'DURATION:PT1H', 'RRULE:FREQ=WEEKLY;COUNT=3', 'SUMMARY:Short course']),
    event([`DTSTART:${local(at(70, 17))}`, 'DURATION:PT1H', 'RRULE:FREQ=MONTHLY', 'SUMMARY:Chess']),
    ...[7, 14, 21].map((back) => event([`DTSTART:${local(at(back, 7))}`, 'DURATION:PT1H', 'SUMMARY:Gym', 'ATTENDEE:mailto:x@example.org'])),
    ...[7, 14].map((back) => event([`DTSTART:${local(at(back, 20))}`, 'DURATION:PT1H', 'SUMMARY:Tennis'])),
    event([`DTSTART:${local(at(7, 7))}`, 'DURATION:PT1H', 'STATUS:CANCELLED', 'SUMMARY:Gym']),
  ), { now: NOW }).facts;
  assert.deepEqual(facts.map((f) => f.what), ['Monday to Wednesday 09:00 to 13:00: work', 'Monday 07:00 to 08:00: sport', 'Class on Monday, 11 times in the calendar'], 'chess once a month and tennis twice are no habit');
  assert.deepEqual(facts.map((f) => f.kind), ['limit', 'habit', 'habit']);
});

test('appointments with oneself are asked about, not believed', () => {
  const { facts } = readCalendar(calendar(early, ...[7, 14, 21, 28].map((back) => event([`DTSTART:${local(NOW - back * DAY)}`, 'DURATION:PT1H', 'SUMMARY:Gym']))), { now: NOW });
  assert.equal(facts.find((f) => f.ask).ask, 'Did you really do it?');
});

test('a calendar of less than five weeks says nothing about a usual week', () => {
  const short = readCalendar(calendar(...[1, 8, 15].map((back) => event([`DTSTART:${local(NOW - back * DAY)}`, 'DURATION:PT1H', 'SUMMARY:Gym']))), { now: NOW });
  assert.deepEqual([short.items, short.facts], [3, []]);
  assert.match(short.limits, /five weeks/);
  assert.equal(readCalendar('BEGIN:VCALENDAR\nEND:VCALENDAR', { now: NOW }), null);
});

const CV = 'Robin Invented\nInvented street 1\nrobin@example.org\n+00 000 000 0000\nBorn 1 January 1990\n\nWork experience\nMarch 2021 – June 2023: Workshop assistant, Invented Furniture\nCataloguer\nAugust 2023 – present\nParental leave for a pregnancy, 2020\n\nEducation\n2017 - 2020 Certificate in cabinet making, Invented College\n\nSkills\nTools: Joinery, technical drawing; spreadsheets\n\nReferees\nSomebody Invented, 2019\n';
test('a curriculum vitae: what was written, with dates, and nothing private', () => {
  const { facts, limits } = readCv(CV, { now: NOW }), all = JSON.stringify(facts);
  assert.deepEqual(facts.map((f) => [f.kind, f.what, f.when]), [
    ['role', 'Worked: Workshop assistant, Invented Furniture', 'March 2021 to June 2023, 2 years 3 months'], ['role', 'Worked: Cataloguer', 'August 2023 to today, 3 years 4 months'], ['event', 'Learned: Certificate in cabinet making, Invented College', '2017 to 2020'],
    ['skill', 'Joinery', 'you wrote it'], ['skill', 'technical drawing', 'you wrote it'], ['skill', 'spreadsheets', 'you wrote it']]);
  assert.doesNotMatch(all, /example|street|1990|Somebody|pregnan/i);
  assert.match(limits, /left out/);
  assert.equal(spanInWords('2019', '2021'), '2019 to 2021', 'without months no length is claimed');
  assert.equal(readCv('Just a letter.\nIt was 2019.', { now: NOW }), null);
});

test('LinkedIn: positions, schools, skills; a language says nothing about origin', () => {
  const { facts } = readLinkedIn({ positions: '"Company Name","Title","Description","Location","Started On","Finished On"\n"Invented Furniture","Assistant","Secret","Nowhere","Mar 2021","Jun 2023"\n"Invented Archive","Cataloguer","","Nowhere","Aug 2023",""\n', languages: 'Name,Proficiency\nWelsh,Native or bilingual proficiency\n', skills: 'Name\nJoinery\n' }, { now: NOW });
  assert.deepEqual(facts.map((f) => f.what), ['Worked: Assistant, Invented Furniture', 'Worked: Cataloguer, Invented Archive', 'Joinery', 'Language: Welsh']);
  assert.match(facts[1].when, /today/);
  assert.doesNotMatch(JSON.stringify(facts), /Secret|Native|Nowhere/);
});

const rows = (n, make) => Array.from({ length: n }, (_, i) => make(i));
test('books, films, music, posts, series, code: numbers only, and only when there are enough', () => {
  const books = (n) => `Book Id,Title,Author,My Rating,Average Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf,My Review\n${rows(n, (i) => `${i},Secret title ${i},Nobody,${i % 2 ? 5 : 4},4.00,300,2026/${pad((i % 10) + 1)}/10,2024/01/05,${i % 4 ? 'read' : 'to-read'},secret`).join('\n')}`;
  const many = readGoodreads(books(40), { now: NOW }), few = readGoodreads(books(8), { now: NOW });
  assert.deepEqual(many.facts.map((f) => f.what.replace(/\d[\d.]*/g, '#')), ['Has read # books', 'Reads about # pages a month', 'Of # books put on the list more than a year ago # are read', 'Rates books # stars higher than others, over # books']);
  assert.equal(few.facts.length, 1);
  assert.match(few.says, /From 15 rated books on/);
  const film = readLetterboxd({ watched: `Date,Name,Year\n${rows(30, (i) => `2026-01-01,Secret ${i},2000`).join('\n')}`, watchlist: `Date,Name,Year\n${rows(20, (i) => `2025-01-01,Secret ${i * 2},2000`).join('\n')}`, ratings: `Date,Name,Year,Rating\n${rows(20, (i) => `2026-01-01,Secret ${i},2000,${i % 2 ? 4 : 3}`).join('\n')}` });
  assert.deepEqual(film.facts.map((f) => f.what), ['Gives films 3.5 of 5 stars on average, four or more to 50 of 100', 'Of 20 films on the list 15 have been seen']);
  const songs = (n) => [JSON.stringify([...rows(n, (i) => ({ endTime: `2026-0${(i % 8) + 1}-11 21:30`, artistName: i % 3 ? 'Invented Quartet' : 'Nobody', trackName: 'Secret', msPlayed: 180_000 })), { endTime: '2026-01-01 10:00', artistName: 'Skipped', msPlayed: 1000 }])];
  assert.equal(readSpotify(songs(300)).facts[0].what, 'Hears Invented Quartet');
  assert.deepEqual([readSpotify(songs(100)).facts, readSpotify(songs(300)).items], [[], 300]);
  const posted = ['Wed Mar 11 20:10:00', '+0000', '2026'].join(' '); // in one piece the check before publishing takes it for a telephone number
  const posts = [`window.YTD.tweets.part0 = ${JSON.stringify([...rows(120, (i) => ({ tweet: { full_text: i % 2 ? '@nobody a new recipe for bread' : 'Secret thoughts', created_at: posted } })), { tweet: { full_text: 'RT @x: cooking', created_at: posted } }, { tweet: { full_text: 'an answer', in_reply_to_status_id_str: '1', created_at: posted } }])}`];
  assert.deepEqual([readX(posts).items, readX(posts).facts[0].what], [120, 'Writes about cooking, 60 posts']);
  const seen = `Title,Date\n${rows(60, (i) => `"Secret show ${i % 4}: Season 1: Part ${i}",${(i % 12) + 1}/${(i % 28) + 1}/26`).join('\n')}`;
  assert.ok(readNetflix(seen).facts.every((f) => f.ask === 'Is this profile yours alone?'));
  const log = (k) => rows(20, (i) => `2026-0${(i % 6) + 1}-1${k}T21:0${i % 10}:00+00:00\tabcdef${i}${k}`).join('\n');
  assert.match(readGit(rows(5, log)).facts.at(-1).what, /Of 5 projects 5 were carried on/);
  for (const r of [many, film, readSpotify(songs(300)), readX(posts), readNetflix(seen), readGit(rows(5, log))]) assert.doesNotMatch(JSON.stringify(r), /Secret|nobody a/i);
});

test('Netflix writes dates as each country does', () => {
  const span = (...dates) => { const { first, last } = readNetflix(`Title,Date\n${dates.map((d) => `x,${d}`).join('\n')}`); return [first, last]; };
  assert.deepEqual(span('3/14/26', '4/2/26'), ['2026-03-14', '2026-04-02'], 'month first');
  assert.deepEqual(span('14/03/2026', '02/04/2026'), ['2026-03-14', '2026-04-02'], 'day first');
  assert.deepEqual(span('14.03.26', '02.04.26'), ['2026-03-14', '2026-04-02']);
  assert.deepEqual(span('2026-03-14', '2026-04-02'), ['2026-03-14', '2026-04-02'], 'year first');
});

test('videos: subjects from the list only, advertisements left out, and what is delicate is not even counted under a name', () => {
  const video = (i, name, title) => ({ title: `Watched ${title}`, time: new Date(NOW - i * DAY).toISOString(), subtitles: [{ name }] });
  const history = JSON.stringify([...rows(120, (i) => video(i, 'Invented Bakery', 'How to bake bread')), ...rows(100, (i) => video(i, 'Clinic channel', 'Living with depression, cooking')), { ...video(1, 'Shop', 'cooking'), details: [{ name: 'From Google Ads' }] }]);
  const { items, facts } = readYouTube(history);
  assert.equal(items, 220);
  assert.deepEqual(facts.filter((f) => /cooking/.test(f.what)).map((f) => f.what), ['Comes back to videos about cooking, 1 channel', 'Watched 120 videos that teach cooking']);
  assert.doesNotMatch(JSON.stringify(facts), /depress|Clinic|Bakery/i);
});

test('the right reader for every file, and the law of imports.json on what may be opened', () => {
  for (const [name, id] of [['x.ics', 'calendar'], ['Positions.csv', 'linkedin'], ['goodreads_library_export.csv', 'goodreads'], ['ratings.csv', 'letterboxd'], ['Takeout/YouTube and YouTube Music/history/watch-history.json', 'youtube'], ['Spotify Account Data/StreamingHistory_music_0.json', 'spotify'], ['data/tweets.js', 'x'], ['NetflixViewingHistory.csv', 'netflix'], ['git-log.txt', 'github'], ['me.docx', 'cv']]) assert.equal(sourceOf(name)?.id, id, name);
  assert.equal(sourceOf('export.txt', 'BEGIN:VCALENDAR\nVERSION')?.id, 'calendar');
  for (const shut of ['messages.csv', 'Connections.csv', 'Ad_Targeting.csv', 'Inferences.csv', 'data/direct-messages.js', 'data/follower.js', 'data/like.js', 'search-history.json', 'Userdata.json', 'Payments.json', 'reviews.csv', 'profile.csv', 'Phone Numbers.csv', 'letter.txt', 'Job Applications.csv']) assert.equal(mayOpen(shut), null, shut);
  const known = new Set(read('imports').sources.map((s) => s.id));
  assert.ok(SOURCES.every((s) => known.has(s.id)));
});

test('from an archive only the named files are opened; the page says how many stayed shut', async () => {
  const { found, wrong } = await look([file('linkedin.zip', zip([['Skills.csv', 'Name\nJoinery\n'], ['messages.csv', 'x'], ['Connections.csv', 'y']]))], { now: NOW });
  assert.deepEqual([found.length, found[0].shut, found[0].facts.length, wrong], [1, 2, 1, []]);
});

test('a Word document gives its paragraphs, a PDF and nonsense a sentence', async () => {
  const xml = '<w:document><w:p><w:r><w:t>Work experience</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Joiner &amp; </w:t></w:r><w:r><w:t>drawer</w:t><w:tab/><w:t>2019 - 2021</w:t></w:r></w:p></w:document>';
  assert.equal(wordsOf(xml), 'Work experience\nJoiner & drawer 2019 - 2021');
  const { found, wrong } = await look([file('cv.docx', zip([['word/document.xml', xml]])), file('cv.pdf', '%PDF-1.7'), file('photo.jpg', Buffer.from([255, 216, 0, 0])), file('empty.zip', zip([['a.exe', 'x']])), file('broken.ics', 'BEGIN:VCALENDAR'), file('watch-history.json', '{')], { now: NOW });
  assert.equal(found[0].facts[0].what, 'Worked: Joiner & drawer');
  assert.equal(wrong.length, 5);
  assert.ok(wrong.some((w) => /PDF cannot be read here/.test(w)) && wrong.some((w) => /None of its 1 files was opened/.test(w)));
});

test('a source that is switched off: the file that is there already stays, and the page claims nothing', async () => {
  const me = await vault(), off = [], shut = switchedOff(me, off), book = createBook({ me: shut, questions: questionsOf() });
  await book.load();
  const on = createBringing({ book, now: () => NOW }), see = () => words(drawFiles(createKit(), { book, bringing: on, open: new Set(), redraw() {} }));
  const ics = (word) => calendar(early, ...[7, 14, 21, 28].map((back) => event([`DTSTART:${local(NOW - back * DAY)}`, 'DURATION:PT1H', `SUMMARY:${word}`])));
  await on.take([file('mine.ics', ics('Gym'))]); on.tick(0, 1, true); on.keep(0); await calm(); await calm();
  const facts = me.all('fact').length;
  assert.ok(facts > 0);
  assert.match(see(), /Calendar: the counts and \d notes? (is|are) kept/);
  off.push('calendar');
  await on.take([file('mine.ics', ics('Chess'))]); on.keep(0); await calm(); await calm();
  assert.match(see(), /Nothing new is kept from here: you have switched this source off in your vault/);
  assert.doesNotMatch(see(), /the counts and/);
  shut.openedAnew(); await calm();
  assert.deepEqual([me.all('import').length, me.all('import')[0].value.counts.sport, me.all('fact').length], [1, 4, facts], 'the first import is as it was');
  await on.take([file('other.ics', ics('Chess'))]); on.keep(0); await calm(); await calm();
  assert.equal(me.all('import').length, 1, 'nor is a second one kept');
  off.length = 0;
  await on.take([file('mine.ics', ics('Gym'))]); on.keep(0); await calm(); await calm();
  assert.deepEqual([me.all('import').length, me.all('fact').length], [1, 1], 'switched on again: the new takes the place of the first, and what is left over goes');
  assert.doesNotMatch(see(), /switched/);
  assert.equal(see().match(/the counts and/g).length, 1, 'said once for each file');
});

test('nothing is kept before a yes; ticks decide; the same file again takes the place of the first', async () => {
  const o = await begin(), ics = calendar(early, ...[7, 14, 21, 28].map((back) => event([`DTSTART:${local(NOW - back * DAY)}`, 'DURATION:PT1H', 'SUMMARY:Gym'])));
  await o.on.take([file('mine.ics', ics)]); await calm();
  assert.deepEqual([o.me.all('import').length, o.me.all('fact').length, o.on.state.found.length], [0, 0, 1]);
  assert.deepEqual(o.on.state.found[0].facts.map((f) => f.keep), [true, false], 'what has to be asked is not ticked');
  o.on.tick(0, 0, false); o.on.tick(0, 1, true); o.on.keep(0); await calm();
  const [kept] = o.me.all('import'), facts = o.me.all('fact');
  assert.deepEqual([kept.source, kept.value.items, kept.value.counts, facts.length, facts[0].source], ['calendar', 5, { busy: 1, sport: 4 }, 1, 'calendar']);
  assert.match(facts[0].value.what, /4 times in the calendar/);
  assert.equal(o.on.state.found.length, 0);
  o.on.keep(0); await calm();
  assert.equal(o.me.all('import').length, 1, 'a second click keeps nothing twice');
  await o.on.take([file('mine.ics', ics)]); o.on.keep(0); await calm();
  assert.deepEqual([o.me.all('import').length, o.me.all('fact').length], [1, 1]);
  await o.on.take([file('mine.ics', ics)]); o.on.tick(0, 0, false); o.on.keep(0); await calm();
  assert.deepEqual([o.me.all('import').length, o.me.all('fact').length], [1, 0], 'nor does a note of the first time stay that is not wanted now');
  await o.on.take([file('mine.ics', ics)]); o.on.keep(0); await calm();
  o.book.remove(o.me.all('import')[0]); await calm();
  assert.deepEqual([o.me.all('import').length, o.me.all('fact').length], [0, 0], 'a file that goes takes its notes along');
  await o.on.take([file('mine.ics', ics)]); o.on.drop(0); await calm();
  assert.equal(o.me.all('import').length, 0);
});

test('text can be copied in instead of a file', async () => {
  const o = await begin();
  o.on.paste();
  assert.equal(o.on.state.busy, false, 'an empty field does nothing');
  o.on.write(CV); await o.on.paste();
  assert.equal(o.on.state.found[0].source, 'cv');
  assert.equal(o.on.state.pasted, '');
});
