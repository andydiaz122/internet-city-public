// How the part joins the city: its addresses, its two boards, and the one line on the visitor's own page.
import test from 'node:test';
import assert from 'node:assert/strict';

import { looseMe } from '../../../src/app/me/loose.js';
import { demo } from '../demo.mjs';
import { create } from '../page.js';
import { createDusk } from '../dusk.js';
import { drawing, file, bill, harder, pretend } from './stand.mjs';

/** As much of a page as the subtitle needs. */
const node = () => ({ style: {}, textContent: '', isConnected: false, setAttribute() {}, append(...all) { for (const x of all) x.isConnected = true; }, replaceChildren() {}, remove() { this.isConnected = false; } });
globalThis.document ??= { body: node(), createElement: node };
globalThis.innerWidth = 1600; globalThis.innerHeight = 900;

async function join({ me = null } = {}) {
  const mine = me ?? await looseMe({}), shown = [], hung = new Map(), places = new Map(), lines = [], city = pretend({ me: mine }), pages = [];
  let route = null;
  Object.assign(city, {
    data: async (name) => ({ 'scenes.json': file, 'playbill.json': bill, 'harder.json': harder })[name],
    panes: { branches: 'the board behind the stage' }, memory: { get: () => ({}) },
    pages: { addPane: () => 'the board', setContent: (pane, content) => hung.set(pane, content) },
    things: { add: (o) => { places.set(o.pane, o); return o; } },
    travel: { inside: false, inner: (host, f) => { assert.equal(host, 'rehearsal'); route = f; }, show: (thing, content) => { shown.push([thing.pane, content]); return true; }, follow: (to) => shown.push(to), leave() {} },
    sheet: (o) => ({ ...o, page: () => drawing(o.draw), redraw() {}, content: { ...o, page: () => drawing(o.draw) }, card: { ...o, page: () => drawing(o.draw) } }),
    home: (line) => lines.push(line),
  });
  city.ui.pages = (name, list) => pages.push(...list);
  const part = await create(city);
  return { part, city, shown, hung, places, lines, pages, me: mine, open: (page) => { shown.length = 0; const found = route(page, { walk: false }); return found ? shown[0] : null; } };
}

test('every address leads to its page, a wrong one to the list, and what belongs to others is left to them', async () => {
  const { open, pages, hung } = await join();
  assert.equal(open('desk'), null);
  assert.equal(open('way/3'), null);
  assert.equal(open('stage')[1].title, 'Twelve talks, tried out first');
  assert.equal(open('stage/nobody')[1].title, 'Twelve talks, tried out first');
  assert.equal(open('stage/nobody/ways')[1].title, 'Twelve talks, tried out first');
  assert.equal(open('stage/oral-exam')[1].title, 'An oral exam');
  assert.equal(open('stage/notes')[1].title, 'What you have kept');
  const [pane, tree] = open('stage/oral-exam/ways');
  assert.equal(pane, 'the board behind the stage');
  assert.equal(tree.title(), 'An oral exam: every way');
  assert.equal(pages.length, 13, 'The stage and its twelve talks can be found by typing.');
  assert.ok(hung.get('the board') && hung.get('the board behind the stage'), 'Both boards have something on them from the start.');
});

test('the board behind the stage shows the last talk and leads to it', async () => {
  const { part, hung, places, city } = await join(), behind = places.get('the board behind the stage');
  assert.equal(behind.about().address, 'internet://rehearsal/stage/ask-for-pay/ways');
  part.play.begin('no-thanks');
  for (let i = 0; i < 6; i++) await new Promise((ok) => setImmediate(ok));
  for (let i = 0; i < 200 && part.play.state.mode === 'coming'; i++) part.update(0.1, i / 10);
  part.play.act.stop();
  assert.equal(part.play.state.mode, 'stopped');
  assert.equal(behind.about().address, 'internet://rehearsal/stage/no-thanks/ways');
  assert.equal(hung.get('the board behind the stage').title(), 'Say no to a drink: every way');
  part.play.leave();
  assert.equal(city.lying, null);
});

test('at home there is one line: it offers the stage, or asks how it was when the day has passed', async () => {
  const empty = await join();
  assert.equal(empty.lines.length, 1);
  assert.equal(empty.lines[0].text, 'The rehearsal stage');
  empty.lines[0].run();
  assert.equal(empty.shown.at(-1), 'internet://rehearsal/stage');
  const me = await looseMe({});
  for (const { kind, value, source } of demo(Date.now())) me.put(kind, value, { source });
  let known = false;
  const { lines, shown } = await join({ me: { ...me, all: (kind) => (known ? me.all(kind) : []), load: async () => { await new Promise((ok) => setTimeout(ok, 40)); known = true; }, on: me.on } });
  assert.equal(lines[0].text, 'The rehearsal stage', 'The stage does not wait for a slow vault …');
  await new Promise((ok) => setTimeout(ok, 80));
  assert.equal(known, true);
  assert.equal(lines[0].text, 'How was it?', '… and the line says it as soon as the vault has answered.');
  assert.match(lines[0].note, /ask for more pay/);
  lines[0].run();
  assert.equal(shown.at(-1), 'internet://rehearsal/stage/notes');
});

test('without a vault, and with one that never answers, the stage starts all the same', async () => {
  const me = await looseMe({}), began = Date.now();
  assert.ok((await join({ me: { ...me, load: async () => { throw new Error('no vault'); } } })).part.play);
  assert.ok((await join({ me: { ...me, load: () => new Promise(() => {}) } })).part.play);
  assert.ok(Date.now() - began < 4000);
});

test('when the lamps go out the picture gets dark and the card does not: slowly, or at once for whoever is calm', () => {
  const root = { hung: [], append(x) { this.hung.push(x); x.isConnected = true; } }, moves = [], dusk = createDusk({ root });
  assert.equal(root.hung.length, 0);
  dusk.fall(true);
  const [veil] = root.hung;
  veil.animate = (...all) => moves.push(all);
  assert.equal(dusk.dark, true);
  assert.ok(veil.style.opacity > 0.5 && veil.style.opacity < 0.8, 'One still sees who is there.');
  assert.match(veil.style.cssText, /pointer-events:none/);
  assert.ok(Number(veil.style.cssText.match(/z-index:(\d+)/)[1]) < 9, 'Under the subtitle (9) and the interface of the city (10).');
  dusk.lift();
  assert.equal(dusk.dark, false);
  dusk.fall();
  assert.equal(moves.length, 1);
  assert.equal(moves[0][0].at(-1).opacity, veil.style.opacity, 'It ends where it stays.');
});
