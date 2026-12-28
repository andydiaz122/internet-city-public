// The pages of the stage and the tree: that a visitor who knows nothing finds everything on them, with nonsense in the vault as well.
import test from 'node:test';
import assert from 'node:assert/strict';
import { looseMe } from '../../../src/app/me/loose.js';
import { drawCard } from '../cards.js';
import { dayOf } from '../diary.js';
import { HELP } from '../help.js';
import { ADDRESS, createPapers } from '../papers.js';
import { createScene } from '../scene.js';
import { minutesOf, treeOf, wayThrough, wrap } from '../tree.js';
import { bill, drawing, file, harder, sceneOf } from './stand.mjs';

const NOW = new Date(2027, 0, 12, 12).getTime(), scenes = bill.order.map(sceneOf);
async function papers({ kept = {}, voice = true, last = new Map(), me = null } = {}) {
  const begun = [], settings = { hard: {}, aloud: true }, mine = me ?? await looseMe(kept);
  const sheet = (o) => ({ ...o, page: () => drawing(o.draw), redraw() {}, content: o });
  return { begun, settings, last, me: mine, ...createPapers({ sheet, me: mine, travel: {}, scenes, bill, harder, voice: { there: voice }, settings, begin: (id) => begun.push(id), last: (id) => last.get(id) ?? null, wipe: (id) => last.delete(id), now: () => NOW }) };
}

test('the board has all twelve talks, by what they are for, with who is opposite and how long', async () => {
  const { list } = await papers(), page = list.page();
  assert.equal(scenes.length, 12);
  assert.equal(new Set(bill.order).size, 12);
  for (const { id, counterpart } of scenes) {
    assert.equal(page.links.get(bill.scenes[id].for), `${ADDRESS}/${id}`);
    assert.ok(page.text.includes(counterpart.name), counterpart.name);
    assert.ok(bill.scenes[id].for.length <= 37, `${id}: the title does not fit on the card`);
  }
  assert.match(page.text, /invented/);
  assert.match(page.text, /written beforehand/);
  assert.ok(page.text.includes(HELP.short));
  assert.doesNotMatch(page.text, /score|points|best|percent|%/i);
});

test('every talk has a page: five sentences, how it shall go, and Begin', async () => {
  const p = await papers();
  for (const { id, counterpart } of scenes) {
    assert.equal(bill.scenes[id].told.length, 5, id);
    const page = p.pageOf(id).page();
    for (const sentence of bill.scenes[id].told) assert.ok(page.text.includes(sentence));
    page.links.get('Begin')();
    assert.equal(p.begun.at(-1), id);
    const { options, value } = page.choices.get('How shall it go?');
    assert.equal(value, 'written');
    assert.ok(options.length >= 3, id);
    page.choices.get('How shall it go?').onPick(options[1].id);
    assert.equal(p.pageOf(id).page().choices.get('How shall it go?').value, options[1].id);
    assert.ok(page.text.includes(HELP.short) && page.text.includes(counterpart.name));
  }
  assert.equal(p.pageOf('nobody'), null);
  assert.equal(p.waysOf('nobody'), null);
  assert.equal((await papers({ voice: false })).pageOf('no-thanks').page().checks.size, 0, 'Without a voice there is nothing to switch.');
});

test('no page praises, shouts, or uses a picture for a word', async () => {
  const p = await papers();
  const all = [p.list, p.diary, ...scenes.flatMap(({ id }) => [p.pageOf(id), p.waysOf(id)])].map((x) => x.page().text).join('\n').replace(/“[^”]*”/g, '');
  assert.doesNotMatch(all, /well done|great|good job|excellent|welcome to|congrat/i);
  assert.doesNotMatch(all, /!|\p{Extended_Pictographic}/u);
});

test('what was kept stands there, can be answered, and can be taken out; the question waits for the day', async () => {
  const p = await papers({ kept: { rehearsal: [{ scene: 'ask-for-pay', when: '2027-01-08', runs: 3, realDate: '2027-01-11', sentenceTried: 'Between 70,000 and 76,000.' }, { scene: 'no-thanks', when: '2027-01-09', runs: 1, realDate: '2027-02-01' }] } });
  let page = p.diary.page();
  assert.match(page.text, /Ask for more pay/); assert.match(page.text, /3 times/); assert.match(page.text, /was on 11 January 2027/); assert.match(page.text, /is on 1 February 2027/);
  assert.equal(page.all.filter((x) => x.name === 'How was it?').length, 1, 'Only the talk whose day has passed is asked about.');
  page.links.get('How was it?')();
  page = p.diary.page();
  assert.equal(page.fields.size, 4);
  page.fields.get('What came of it?').onInput('A second talk on 3 March.');
  assert.equal(p.diary.page().fields.get('What came of it?').value, 'A second talk on 3 March.', 'What was written stands there when the page is drawn again.');
  page.links.get('Keep it')();
  const kept = p.me.all('rehearsal').find((e) => e.value.scene === 'ask-for-pay');
  assert.equal(kept.value.result, 'A second talk on 3 March.');
  assert.equal(kept.value.sentenceTried, 'Between 70,000 and 76,000.', 'What stood there before is still there.');
  page = p.diary.page();
  assert.equal(page.links.has('How was it?'), false);
  page.all.filter((x) => x.name === 'Take it out').forEach((x) => x.to());
  assert.equal(p.me.all('rehearsal').length, 0);
  assert.match(p.diary.page().text, /Nothing yet/);
  assert.equal(p.list.page().links.has('What you have kept'), false);
});

test('a vault that is emptied while the page is open, and one with nonsense in it, break nothing', async () => {
  const p = await papers({ kept: { rehearsal: [{ scene: 'ask-for-pay', when: '2027-01-08', runs: 1, realDate: '2027-01-11' }] } });
  p.diary.page().links.get('How was it?')();
  p.diary.page().fields.get('What did they say first?').onInput('Sit down.');
  p.me.remove('rehearsal', p.me.all('rehearsal')[0].id);
  assert.match(p.diary.page().text, /Nothing yet/);
  const odd = await papers({ me: { all: () => [null, { value: null }, { id: 'x', value: { scene: 'talk-of-last-year', when: 'then', runs: 'many', realDate: 'never' } }, { id: 'y', value: { scene: 'no-thanks', when: 7, runs: -2, sentenceTried: '<b>x</b>'.repeat(200) } }], put() {}, remove() {} } });
  const page = odd.diary.page();
  assert.match(page.text, /not on this stage any more/);
  assert.doesNotMatch(page.text, /undefined|NaN|null|\[object/);
  assert.equal(page.links.has('How was it?'), false);
});

test('the tree shows the way that was taken once and strongly, everything else beside it, and all words inside the paper', () => {
  for (const scene of scenes) for (const words of ['No.', 'W'.repeat(700), 'I would like to say that on 3 March I did this with Tomas for 40 people, and it took 9 days.']) {
    const play = createScene(scene, file);
    let state = play.begin();
    for (let i = 0; i < 12 && !state.over; i++) ({ state } = play.hear(state, words));
    const { forks, end } = wayThrough(scene, state), tree = treeOf(scene, state);
    assert.equal(forks.length, state.heard.length, scene.id);
    assert.equal(end.id, state.end);
    for (const fork of forks) assert.equal(fork.branches.filter((b) => b.taken).length, 1, `${scene.id}/${fork.id}`);
    assert.equal(tree.lines.filter((l) => l.strong).length, forks.length);
    assert.equal(tree.lines.filter((l) => !l.strong).length, forks.reduce((n, f) => n + Math.min(5, f.branches.length - 1), 0));
    assert.equal(tree.texts.filter((t) => t.kind === 'said').length, forks.length);
    for (const t of tree.texts) {
      const wide = Math.max(...t.lines.map((l) => l.length)) * (t.kind === 'other' ? 6.5 : 7.5);
      assert.ok(t.x + wide <= tree.width + 26, `${scene.id}: "${t.lines[0]}" runs off the paper`);
      assert.ok(t.y - 14 >= tree.top && t.y + (t.lines.length - 1) * 16 <= tree.top + tree.height, `${scene.id}: "${t.lines[0]}" is cut off`);
    }
  }
});

test('before a talk the tree shows where the first answers lead, and nothing in it is strong', () => {
  for (const scene of scenes) { const tree = treeOf(scene); assert.ok(tree.texts.length > 3, scene.id); assert.equal(tree.lines.some((l) => l.strong), false); assert.equal(tree.dots.some((d) => d.strong), false); }
});

test('long words are cut and long lines end in dots', () => {
  assert.deepEqual(wrap('a bb ccc', 4), ['a bb', 'ccc']);
  assert.ok(wrap('x'.repeat(100), 10).every((l) => l.length <= 10));
  assert.equal(wrap('one two three four five six', 5, 2).length, 2);
  assert.match(wrap('one two three four five six', 5, 2).at(-1), /…$/);
  assert.deepEqual(wrap('', 5), ['']);
});

test('how long a talk takes is a range, from the shortest way to the longest', () => {
  for (const scene of scenes) { const [a, b] = minutesOf(scene); assert.ok(a >= 1 && b > a && b <= 6, `${scene.id} ${a} ${b}`); }
});

test('the page of every way says in words what the drawing shows', async () => {
  const play = createScene(sceneOf('no-thanks'), file);
  let state = play.begin();
  for (let i = 0; i < 9 && !state.over; i++) ({ state } = play.hear(state, 'No, thank you.'));
  const p = await papers({ last: new Map([['no-thanks', state]]) }), page = p.waysOf('no-thanks').page();
  assert.ok(page.text.includes('You: “No, thank you.”'));
  for (const h of state.heard) for (const b of sceneOf('no-thanks').beats.find((x) => x.id === h.beat).branches) assert.ok(page.text.includes(b.then), b.then);
  page.links.get('Wipe the board')();
  assert.equal(p.last.size, 0);
  assert.equal(dayOf(NOW), '2027-01-12');
});

test('one endless word finds places to break, wherever it is shown again', async () => {
  const word = 'W'.repeat(400), longest = (text) => Math.max(...text.split(/[\s\u200b]+/).map((w) => w.length));
  const play = createScene(sceneOf('no-thanks'), file);
  let state = play.begin();
  for (let i = 0; i < 9 && !state.over; i++) ({ state } = play.hear(state, word));
  const p = await papers({ last: new Map([['no-thanks', state]]), kept: { rehearsal: [{ scene: 'no-thanks', when: '2027-01-09', runs: 1, sentenceTried: word, result: word }] } });
  assert.ok(longest(p.diary.page().text) <= 26);
  assert.ok(longest(p.waysOf('no-thanks').page().text) <= 32);
  const act = {}, card = drawing((k) => drawCard(k, { mode: 'after', lines: [{ name: 'You', line: word }], end: { means: 'It is over.' }, remark: { sentence: word, missing: 'a no', why: '', sure: true }, keep: { date: '', only: true, done: false, news: '' } }, act));
  assert.ok(longest(card.text) <= 26);
  assert.ok(longest(drawing((k) => drawCard(k, { mode: 'stopped', stopped: 'We stop here.', lines: [{ name: 'You', line: word }] }, act)).text) <= 26);
});

test('whom to call stands on every page, and on the first two above what one would have to scroll to', async () => {
  const p = await papers({ kept: { rehearsal: [{ scene: 'no-thanks', when: '2027-01-09', runs: 1 }] } });
  for (const page of [p.list, p.diary, ...scenes.flatMap(({ id }) => [p.pageOf(id), p.waysOf(id)])]) assert.equal(page.page().text.split(HELP.short).length, 2);
  const list = p.list.page().text, one = p.pageOf('no-thanks').page().text;
  assert.ok(list.indexOf(HELP.short) < list.indexOf('Ask for more pay'));
  assert.ok(one.indexOf(HELP.short) < one.indexOf('You write what you say'));
});
