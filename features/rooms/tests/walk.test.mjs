// The whole way through these pages without a browser: from a sentence to a room, from the room to an evening, and back to where nothing of it is left.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../demo.mjs';
import { NOTE } from '../going.js';
import { leftOut } from '../keeping.js';
import { HEARD } from '../nights.js';
import { WRITTEN } from '../shelf.js';
import { DAY, NOW, nodes, open, vault } from './help.mjs';

const made = demo(NOW), ROOM = 'A weekday evening', BAR = 'a-weekday-at-ines';
const episodes = (o) => o.the.me.all('episode');
/** Sits down in the bar and says these things. */
async function talks(o, said) {
  await o.go('rooms'); await o.click(ROOM); await o.click('Begin');
  o.wait(12); await o.click('Sit down');
  for (const text of said) { await o.write('You say', text); await o.click('Say it'); o.wait(6); }
}
async function leaves(o) { await o.click('Get up'); await o.click('That is enough'); }

test('from the first sentence to the first line of a person it takes three clicks, and nothing is asked that could not be left empty', async () => {
  const o = await open();
  await o.write('In your own words', 'I have a second interview on Monday.'); await o.click('Look for a room'); await o.click(ROOM);
  for (const { args: [{ hint }] } of nodes(o.draw(), 'field')) assert.match(hint, /leave it empty/);
  assert.match(o.text(), /Of ten things said at the table, how many will be yours\?/, 'what is to be guessed is said');
  await o.click('Begin');
  assert.equal(o.the.at, 'internet://home/rooms/talk');
  const speaks = /(Ines|Tobin|Margo|Sunil): \S/;
  o.wait(1.5); assert.doesNotMatch(o.text(), speaks, 'first there is time to see who sits there');
  o.wait(1.5); assert.match(o.text(), speaks, 'and then somebody speaks, within three seconds');
});

test('an evening is kept when it is over, opens as a sheet, and is gone from every page when it is taken out', async () => {
  const o = await open();
  await talks(o, ['Who played it before you?', 'I moved here in the spring, from the coast.']);
  assert.equal(episodes(o).length, 0, 'nothing is kept while it goes on, besides the note for a reload');
  assert.equal(o.the.me.all('note').filter(({ id }) => id === NOTE).length, 1);
  await leaves(o);
  const [{ id, value }] = episodes(o);
  assert.equal(o.the.at, `internet://home/evenings/${id}`);
  assert.ok(value.sheet, 'the sheet lies in the evening'); assert.equal(value.counts.turns, 2);
  assert.equal(o.the.me.all('note').filter((one) => one.id === NOTE).length, 0, 'and the note is gone');
  await o.go('evenings');
  assert.match(o.text(), /Today: A weekday evening at Ines's You said 2 things, one of them a question\./);
  await o.click('Take it out'); await o.click('Take it out');
  assert.equal(episodes(o).length, 0); assert.match(o.text(), /None yet/);
  for (const page of ['rooms', 'evenings', 'mirror', `evenings/${id}/chair`]) { await o.go(page); assert.doesNotMatch(o.text(), /from the coast|2 things/, page); }
});

test('who stops and leaves it has nothing kept; of somebody who has only listened it is kept what the others said, so that they do not say it again', async () => {
  const o = await open(), notes = () => o.the.me.all('note');
  await talks(o, ['Who played it before you?']); await o.click('Stop');
  assert.match(o.text(), /It has stopped\. Nobody asks why\./); assert.match(o.text(), /nothing of it is kept/);
  await o.click('Leave it');
  assert.equal(episodes(o).length, 0); assert.equal(notes().length, 0);
  await talks(o, []); await leaves(o);
  assert.equal(episodes(o).length, 0); assert.deepEqual(notes().map(({ id }) => id), [`${HEARD}${BAR}`]);
  const [{ lines, far }] = notes()[0].value.evenings; assert.ok(lines.length > 1); assert.equal(far, false);
  await talks(o, ['Who played it before you?']); await o.click('Stop'); await o.click('Leave it');
  assert.deepEqual(notes()[0].value.evenings.map((one) => one.lines), [lines], 'what is left counts for nothing');
});

test('the same talk is there after the page was loaded again, and nobody goes on before the visitor does', async () => {
  const o = await open();
  await talks(o, ['Who played it before you?']);
  const before = o.shared.going.talking.rows.length, again = await open({ me: o.the.me });
  assert.match(again.text(), /You are in the middle of/);
  await again.click('Go back in');
  assert.match(again.text(), /You are back where you were\. They wait for you\./); assert.match(again.text(), /Who played it before you\?/);
  const { length } = again.shared.going.talking.rows;
  assert.ok(Math.abs(length - before) <= 2, `${length} rows of ${before}`);
  again.wait(30); assert.equal(again.shared.going.talking.rows.length, length);
  await again.click('Go on'); again.wait(20); assert.ok(again.shared.going.talking.rows.length > length);
  await again.write('You say', 'We tried both and took the cheaper one.'); await again.click('Say it'); await leaves(again);
  assert.equal(episodes(again)[0].value.counts.turns, 2);
});

test('back to a moment of the evening: the talk goes on from there, and it becomes an evening of its own that hangs on the first', async () => {
  const o = await open();
  await talks(o, ['Who played it before you?', 'I moved here in the spring, from the coast.']); await leaves(o);
  const [{ id, value }] = episodes(o), mine = value.parts[0].lines.filter(({ who }) => who === 'you');
  assert.equal(o.the.at, `internet://home/evenings/${id}`);
  await o.click('Go on'); await o.click('Say it now');
  assert.equal(o.the.at, 'internet://home/rooms/talk', 'the sheet leads back into the room');
  assert.equal(o.shared.sayFrom(id, { event: mine[1].id }), true);
  await o.the.going;
  assert.match(o.text(), /Who played it before you\?/); assert.doesNotMatch(o.text(), /from the coast/, 'what was said there is open again');
  await o.write('You say', 'We tried both and took the cheaper one.'); await o.click('Say it'); o.wait(5); await leaves(o);
  assert.equal(episodes(o).length, 2);
  const second = episodes(o).find((one) => one.id !== id).value;
  assert.deepEqual(second.from, { episode: id, event: mine[1].id });
  await o.go('evenings'); assert.match(o.text(), /one moment of it, said again/);
  assert.equal(o.shared.sayFrom(episodes(o).find((one) => one.id !== id).id, { event: 0 }), true, 'from the sheet of a second try');
  await o.the.going; await o.write('You say', 'I would leave it where it is.'); await o.click('Say it'); o.wait(5); await leaves(o);
  assert.deepEqual(episodes(o).filter((one) => one.id !== id).map(({ value: { from } }) => from), [second.from, second.from], 'every try goes back to the same moment of the first evening');
  o.shared.takeOut(id); assert.equal(episodes(o).length, 0, 'what was said again goes with it');
});

test('whoever has said more than they want to keep leaves the words out: they are gone from the evening, its sheet and what was said again from it', async () => {
  const words = 'My brother has not come home since the summer.', o = await open(), kept = () => JSON.stringify(o.the.me.all('episode')), one = (n) => episodes(o).find(({ value }) => Boolean(value.from) === Boolean(n)).value;
  await talks(o, [words, 'Who played it before you?']); await leaves(o);
  const [{ id, value: before }] = episodes(o), last = before.parts[0].lines.filter(({ who }) => who === 'you').at(-1);
  assert.equal(o.shared.sayFrom(id, { event: last.id }), true); await o.the.going;
  await o.write('You say', 'We tried both and took the cheaper one.'); await o.click('Say it'); o.wait(5); await leaves(o);
  assert.equal(episodes(o).length, 2); assert.ok(one(0).sheet.lines.some(({ text }) => text === words) || one(1).sheet.lines.some(({ text }) => text === words), 'a sheet shows them');
  await o.go('evenings'); await o.click('What you said'); assert.ok(o.text().includes(`“${words}”`));
  await o.click('Leave the words out'); assert.match(o.text(), /Leave these words out for good\?/); assert.ok(kept().includes(words), 'asked first');
  await o.click('keep them'); assert.ok(!o.links().includes('Leave them out')); await o.click('Leave the words out'); await o.click('Leave them out');
  assert.ok(!kept().includes('My brother'), 'nowhere in the vault'); assert.match(o.text(), /Those words are left out, also on the sheet/); assert.match(o.text(), /Something private\. Its words were not kept\./);
  assert.deepEqual(one(0).counts, before.counts); assert.ok(one(0).sheet && one(1).sheet, 'both sheets are made anew'); assert.deepEqual(one(1).from, { episode: id, event: last.id });
  assert.equal(o.shared.sayFrom(id, { event: last.id }), true, 'and one can still go back to a moment of it');
  const { library } = await import('../../../sim/content/library.js'), gone = leftOut(before, words, { ...library, rooms: {} });
  assert.equal(gone.sheet, null, 'a sheet that nobody can make anew would still hold them'); assert.ok(!JSON.stringify(gone).includes('My brother'));
});

test('when a room has been rewritten since, its sheet says at once that nothing leads back, and is still there to read', async () => {
  const note = made.find(({ id }) => id === `${WRITTEN}the-last-hour`), evening = made.find(({ kind, value }) => kind === 'episode' && value.room === 'the-last-hour');
  const sheetOf = async (now) => { const o = await open({ entries: [evening, { ...note, value: { ...note.value, room: { ...note.value.room, ...now } } }] }); await o.go(`evenings/${evening.id}`); if (o.links().includes('Go on')) await o.click('Go on'); return o; };
  const same = await sheetOf({}), other = await sheetOf({ patience: 99 });
  assert.doesNotMatch(same.text(), /There is no way back/);
  assert.match(other.text(), /The room has been rewritten since\. There is no way back into this evening\./); assert.ok(!other.links().includes('Say it now'));
});

test('what looks like markup stays what it is: words', async () => {
  const nasty = '<b>"Bold" & \'loud\'</b> <img src=x onerror=alert(1)>', room = { ...made.find(({ id }) => id === `${WRITTEN}the-last-hour`).value, webs: [], lives: [] };
  const o = await open({ entries: [{ kind: 'note', source: 'you', id: `${WRITTEN}nasty`, at: NOW, value: { ...room, room: { ...room.room, id: 'nasty', title: nasty, about: nasty } } }] });
  await o.go('rooms'); assert.ok(o.text().includes('<b>"Bold"'), 'on the desk');
  await o.click('<b>'); assert.equal(o.title(), nasty); await o.click('Begin'); o.wait(12); await o.click('Sit down');
  await o.write('You say', nasty); await o.click('Say it'); o.wait(4); assert.ok(o.text().includes("& 'loud'</b>"), 'in the talk');
  await leaves(o); await o.go('evenings'); assert.ok(o.text().includes('<b>"Bold"'), 'in the list');
  // Nothing here builds a page out of letters: every drawing goes through the kit, which sets text as text.
  const { readFileSync, readdirSync } = await import('node:fs');
  for (const file of readdirSync(new URL('../', import.meta.url)).filter((name) => name.endsWith('.js'))) assert.doesNotMatch(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), /innerHTML|insertAdjacentHTML|document\.write/, file);
});

test('every page can be read with an empty vault and with a full one: no hole, no praise, no exclamation mark', async () => {
  for (const [vault, entries] of [['empty', []], ['full', made]]) {
    const o = await open({ entries }), some = episodes(o)[0]?.id;
    for (const page of ['rooms', 'evenings', 'mirror', 'rooms/new', 'rooms/talk', ...(some ? [`evenings/${some}/chair`] : [])]) {
      await o.go(page);
      const text = o.text();
      assert.ok(text.length > 40, `${page} with an ${vault} vault says something`);
      assert.doesNotMatch(text, /undefined|NaN|\[object|null\b/, `${page}, ${vault}`);
      assert.doesNotMatch(text.replace(/“[^”]*”/g, ''), /!|great|well done|good job|congrat|bravo|awesome|streak|score|level up/i, `${page}, ${vault}`);
    }
  }
});

test('the address of an evening that is not there any more leads to the list, and says so', async () => {
  const o = await open({ entries: made });
  await o.go('mirror'); await o.go('evenings/there-is-none'); assert.match(o.text(), /^That evening is not here any more\./); assert.ok(o.links().includes('Open the sheet'));
  await o.go('evenings'); assert.doesNotMatch(o.text(), /not here any more/);
  await o.go('evenings/there-is-none/chair'); assert.match(o.text(), /not here any more/);
});

test('opening an address changes nothing in the vault', async () => {
  const o = await open({ entries: made }), all = () => JSON.stringify(['note', 'episode', 'wish', 'question'].map((kind) => o.the.me.all(kind))), before = all(), [{ id }] = episodes(o);
  for (const page of ['rooms', 'evenings', 'mirror', 'rooms/new', 'rooms/talk', `evenings/${id}`, `evenings/${id}/chair`, 'evenings/there-is-none', 'evenings/there-is-none/chair']) await o.go(page);
  assert.equal(all(), before);
});

test('what was asked the day after is asked once, kept as heard, and may be left out', async () => {
  const o = await open({ entries: made });
  assert.match(o.text(), /It was yesterday\. What did they ask first\?/);
  await o.write('It was yesterday', 'Why the shop closed.'); await o.click('Keep it');
  assert.doesNotMatch(o.text(), /What did they ask first/);
  await o.go('evenings'); assert.match(o.text(), /Heard: “Why the shop closed\.”/);
  const shy = await open({ entries: made }); await shy.click('Rather not');
  assert.doesNotMatch(shy.text(), /What did they ask first/); await shy.go('evenings'); assert.doesNotMatch(shy.text(), /Heard: “”/);
});

test('forget everything: no evening, no question, no written room, no running talk', async () => {
  const o = await open({ entries: [...made, { kind: 'wish', source: 'you', id: 'monday', at: NOW, value: { format: 'wish/1', said: 'I have a second interview on Monday.' } }, { kind: 'note', source: 'you', id: 'somebody-elses', at: NOW, value: { text: 'stays' } }] });
  await talks(o, ['Who played it before you?']);
  for (const kind of ['episode', 'wish', 'question']) assert.ok(o.the.me.all(kind).length > 0, `${kind}: there is something to forget`);
  assert.ok(o.the.me.all('note').some(({ id }) => id.startsWith(WRITTEN)), 'a written room as well');
  await o.go('evenings'); await o.click('Forget everything about these rooms'); assert.ok(episodes(o).length > 0, 'it is asked once more'); await o.click('Forget all of it');
  for (const kind of ['episode', 'wish', 'question']) assert.equal(o.the.me.all(kind).length, 0, kind);
  assert.deepEqual(o.the.me.all('note').map(({ id }) => id), ['somebody-elses'], 'what other parts of the city keep is not ours to forget');
  assert.equal(o.shared.going.talking, null);
  await o.go('mirror'); assert.doesNotMatch(o.text(), /On the table|Everything that was ever asked/);
});

test('four hundred evenings: the page shows thirty and draws in no time', async () => {
  const one = made.filter(({ kind }) => kind === 'episode'), many = Array.from({ length: 400 }, (_, i) => ({ ...one[i % one.length], id: `many-${i}`, at: NOW - i * DAY / 2, value: { ...one[i % one.length].value, at: NOW - i * DAY / 2 } }));
  const o = await open({ me: await vault(many) });
  for (const [page, most] of [['evenings', 60], ['rooms', 60], ['mirror', 400]]) {
    await o.go(page);
    const began = performance.now(); o.draw(); const took = performance.now() - began;
    assert.ok(took < most, `${page}: ${took.toFixed(0)} ms`);
  }
  await o.go('evenings'); assert.equal(o.links().filter((text) => text === 'Open the sheet').length, 30); await o.click('Show 30 more'); assert.equal(o.links().filter((text) => text === 'Open the sheet').length, 60);
});

test('the line of the desk in the town is a field, and it stands above the others', async () => {
  const o = await open(), [desk, evenings] = o.the.lines;
  assert.ok(desk.order < evenings.order);
  const field = desk.draw(new Proxy({}, { get: (_, tag) => (...args) => ({ tag, args }) })).args[0];
  assert.equal(field.label, 'What lies before you?');
  field.onInput('I have a second interview on Monday.'); field.onEnter('I have a second interview on Monday.'); await o.the.going;
  assert.equal(o.the.at, 'internet://home/rooms'); assert.match(o.text(), /second interview on Monday/);
});

test('after every step the keyboard stands in one place, on words that say where one is', async () => {
  const o = await open({ entries: made }), at = (pattern, about) => { const places = o.keyboard(); assert.equal(places.length, 1, `${about}: ${places.join(' | ') || 'nowhere'}`); assert.match(places[0], pattern, about); };
  const ask = async (text) => { await o.write('In your own words', text); await o.click('Look for a room'); };
  await o.go('rooms'); at(/In your own words/, 'the desk');
  await ask('My landlord wants more rent.'); at(/There is no room here/, 'nothing fits');
  await o.click('A weekday'); at(/Four people who have known each other/, 'the door of a room that asks something');
  await o.click('Another room'); await ask('I want to get to know people in a bar'); at(/A full house|A weekday evening/, 'rooms that fit');
  await o.click('A weekday'); await o.click('Begin'); at(/You say/, 'the talk');
  o.wait(12); await o.click('Sit down'); await o.click('Stop'); at(/Leave it/, 'after “Stop”'); await o.click('Leave it');
  await o.go('evenings'); at(/What did they ask first/, 'the evenings, the day after'); await o.click('Rather not'); at(/It will not be asked again/, 'the question is gone');
  await o.click('Beside the time before'); assert.deepEqual(o.keyboard(), [], 'the link that was used keeps it');
  await o.click('Take it out'); at(/^Take this evening out\?/, 'before an evening is taken out'); await o.click('Take it out'); at(/That evening is taken out/, 'afterwards');
  await o.go('evenings'); at(/^\S+.*: /, 'the evenings once more: the first of them');
  await o.go('mirror'); await o.click('Take it off the table'); at(/^Then it stands in the list below/, 'before a question goes'); await o.click('Take it off the table'); at(/\?$/, 'the next question');
  await o.click('Put it on the table'); at(/\.$/, 'the answer so far');
  await o.go(`evenings/${episodes(o).find(({ value }) => value.counts.turns > 1).id}/chair`); at(/how will it have sounded/, 'the other chair'); await o.click('Listen'); at(/Next line/, 'one line'); while (o.links().includes('Next line')) await o.click('Next line'); at(/You had not said/, 'at the end');
  await o.go('rooms/new'); at(/What lies ahead/, 'a room to be written');
  await o.go('evenings'); await o.click('Forget everything'); at(/^All evenings, all questions/, 'before everything goes'); await o.click('Forget all of it'); at(/is forgotten/, 'afterwards');
  await o.go('evenings'); at(/None yet/, 'an empty list');
});

test('a refusal takes nobody’s keyboard away while they write', async () => {
  const o = await open(); await o.go('rooms/new');
  await o.write('What lies ahead', 'I want to talk somebody into'); const [place] = o.keyboard();
  await o.write('What lies ahead', 'I want to scare my ex-girlfriend so that she comes back');
  assert.match(o.text(), /not practised|not written|no room/i); assert.deepEqual(o.keyboard().map((one) => one.slice(0, 15)), [place.slice(0, 15)]);
});
