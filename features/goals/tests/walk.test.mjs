// The hundred on the way: where each of them is, and how the walk begins, ends and gives the camera back.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as part from '../page.js';
import { createChances, hundred } from '../chances.js';
import { createPlan, gatesAt, heightAt, LONGEST, mixed } from '../walk/plan.js';
import { compared, inOrder } from '../rows.js';
import { createWalkers } from '../walk/index.js';
import { createDesk } from '../desk.js';
import { drawWalk } from '../sheets/walk.js';
import { FILES, breath, openCity, vault } from './small.mjs';

const chances = createChances(FILES), EDGE = { west: 4.6, east: 21.6, south: 126, north: 187 }; // the way begins at the west, the wall stands in the east
const plans = chances.goals().flatMap(({ id }) => {
  const walk = chances.walk(id, {}, { withRange: false }), share = walk.whole?.middle ?? walk.upTo;
  if (!walk.chain.length) return [];
  const figures = inOrder(hundred(walk, { of: share < 0.01 ? 1000 : 100 }), walk.chain);
  return [{ id, walk, figures, plan: createPlan({ figures, chain: walk.chain, closed: !walk.whole }) }];
});
const apart = (list) => { let least = Infinity; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) least = Math.min(least, Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z)); return least; };

test('for every goal the walk is over in time, inside the walls, and nobody stands in anybody', () => {
  for (const { id, plan, figures } of plans) {
    assert.ok(plan.seconds > 3 && plan.seconds <= LONGEST, `${id}: ${plan.seconds} s`);
    for (const t of [0, plan.seconds]) {
      const all = figures.map((_, i) => plan.at(i, t));
      assert.ok(apart(all) > (plan.small ? 0.2 : 0.6), `${id} at ${t} s: ${apart(all).toFixed(2)} m`);
      for (const p of all) assert.ok(p.x > EDGE.west && p.x < EDGE.east && p.z > EDGE.south && p.z < EDGE.north, `${id}: ${p.x.toFixed(1)} ${p.z.toFixed(1)}`);
    }
    assert.ok(figures.every((_, i) => !plan.at(i, plan.seconds).moving), id);
  }
});
test('everybody ends where the figures say: at the finish, beside the gate that refused them, or before the shutter', () => {
  for (const { id, plan, figures, walk } of plans) {
    assert.deepEqual(plan.gates.map((g) => g.step), [...walk.chain, ...(walk.whole ? [] : [null])], id);
    assert.deepEqual(plan.gates.map((g) => g.closed), plan.gates.map((_, i) => i >= walk.chain.length), id);
    figures.forEach((f, i) => {
      const end = plan.at(i, 99), gate = plan.gates.find((g) => g.step === f.at);
      if (f.fate === 'through') assert.ok(end.z > plan.gates.at(-1).z && Math.abs(end.x - 9.5) < 4.6, id);
      else if (f.fate === 'unknown') assert.ok(end.z < plan.gates.at(-1).z && Math.abs(end.x - 9.5) < 4.6, `${id}: nobody goes past the shutter`);
      else assert.ok(end.x > 15 && end.z < gate.z, `${id}: beside the way, before the gate`);
    });
    for (const g of plan.gates) assert.equal(g.many, figures.filter((f) => f.at === g.step && ['stopped', 'elsewhere'].includes(f.fate)).length, id);
  }
});
test('nobody jumps, and the same walk always looks the same', () => {
  const { plan, figures, walk } = plans.find((p) => p.id === 'lawyer'), again = createPlan({ figures, chain: walk.chain });
  for (let i = 0; i < 100; i++) for (let t = 0, was = plan.at(i, 0); t < plan.seconds; t += 0.05) {
    const now = plan.at(i, t);
    assert.ok(Math.hypot(now.x - was.x, now.z - was.z) < 0.05 * 2.75 * plan.haste * 1.05 + 1e-6, `${i} at ${t.toFixed(2)} s`);
    assert.deepEqual(again.at(i, t), now);
    was = now;
  }
  assert.equal(figures.filter((f, i) => f.again.length && f.fate === 'through' && plan.people[i].legs.length > 3).length, figures.filter((f) => f.again.length && f.fate === 'through').length, 'whoever needs another try goes to the side and comes back');
});
test('the figures at the start are mixed, the gates stand apart, and the finish has steps', () => {
  for (const { figures, walk, id } of plans) for (const list of [figures, hundred(walk, { of: figures.length })]) {
    const lanes = list.length > 100 ? 25 : 10, rows = Array.from({ length: list.length / lanes }, () => 0), places = mixed(list, walk.chain, lanes);
    for (const { i, row } of places) if (['through', 'unknown'].includes(list[i].fate)) rows[row]++;
    assert.ok(Math.max(...rows) - Math.min(...rows) <= 1, `${id}: no row is luckier than another`);
    assert.equal(new Set(places.map((p) => `${p.row} ${p.column}`)).size, list.length, id);
  }
  assert.deepEqual([gatesAt(1).length, gatesAt(3)], [1, [147, 160.25, 173.5]]);
  assert.deepEqual([heightAt(170), heightAt(181.2), heightAt(186)], [0, 0.17, 0.52]);
});
test('where many leave at gates close to each other, their blocks stand one behind the other', () => {
  const chain = [...'abcdefgh'], figures = Array.from({ length: 100 }, (_, i) => (i < 40 ? { fate: 'stopped', at: 'a', again: [] } : i < 90 ? { fate: 'stopped', at: 'b', again: [] } : { fate: 'through', at: null, again: [] })), plan = createPlan({ figures, chain });
  const all = figures.map((_, i) => plan.at(i, plan.seconds));
  assert.ok(apart(all) > 0.6 && all.every((p) => p.x < EDGE.east && p.z < EDGE.north), `${apart(all).toFixed(2)} m`);
});
test('the only one of a thousand who gets through stands in the middle of the finish', () => {
  const { figures, plan } = plans.find((p) => p.id === 'pro-athlete'), arrived = figures.map((f, i) => [f, plan.at(i, 99)]).filter(([f]) => f.fate === 'through');
  assert.deepEqual([arrived.length, arrived[0][1].x.toFixed(2)], [1, '9.50']);
});
test('the slip offers to look at the finish only where somebody arrives there', async () => {
  const city = await openCity(part), desk = createDesk({ me: city.me }), go = { state: 'over', near: false, brief: false, walk() {}, look() {}, page() {} };
  desk.open(FILES);
  const slip = (id) => { const sheet = city.sheet({ title: id, address: 'internet://rehearsal/goal', draw: (k) => drawWalk(k, desk, id, go) }); city.shown = sheet.content; return city.read(); };
  assert.ok(slip('lawyer').has('Look at the finish') && slip('lawyer').has('Back to the page'));
  assert.ok(!slip('physician').has('Look at the finish') && slip('physician').has('Again'));
  assert.match(slip('physician').text, /What if.*\d more of 100 come past “Finish the science courses”/);
  assert.doesNotMatch(slip('physician').text, /more of 100 get through/);
});
test('who changes is known in the walk too', () => {
  const plain = hundred(chances.walk('lawyer')), more = chances.walk('lawyer', { levers: ['practice_testing_class'] }), figures = inOrder(compared(plain, hundred(more)), more.chain), plan = createPlan({ figures, chain: more.chain });
  assert.equal(plan.people.filter((p) => p.changed).length, figures.filter((f) => f.changed).length);
});

// ---- the walk itself, with the thousand small figures: the hundred need a graphics chip ----
const steps = (city, seconds, dt = 0.05) => { for (let t = 0; t < seconds; t += dt) city.part.update(dt); };
async function walking(more) {
  const city = await openCity(part, more), sheet = await city.open('internet://rehearsal/goal/pro-athlete');
  sheet.click('Let a thousand people walk it');
  await breath(); await breath();
  return city;
}
test('a thousand walk once, at most twenty seconds, and then stand still', async () => {
  const city = await walking();
  assert.equal(city.did.at(-2), 'leaves the page');
  assert.match(city.readCard().text, /1,000 people start where you start\..*not drawn by lot\..*Any key ends the walk\./);
  steps(city, 10);
  assert.match(city.readCard().text, /Any key ends the walk/);
  steps(city, 10.2);
  assert.match(city.readCard().text, /Of 1,000 people who start here, about 1 gets through/);
  assert.ok(['Again', 'Back to the page', 'Look at the finish'].every((l) => city.readCard().has(l)));
  assert.equal(city.part.group.children.length, 2, 'the gates and the people stay');
  assert.equal(city.homes[0].text, 'The goal desk', 'a walk alone writes nothing down');
});
test('any key ends the walk and is not heard by the city; then the keys for walking give the camera back', async () => {
  const city = await walking();
  steps(city, 1);
  assert.equal(city.page.press('KeyC', { metaKey: true }), false, 'a command of the computer is none of ours');
  assert.equal(city.page.press('Space'), true);
  steps(city, 0.1);
  assert.match(city.readCard().text, /about 1 gets through/);
  assert.equal(city.page.press('KeyM'), false, 'afterwards the keys belong to the city again');
  assert.ok(!city.did.includes('camera is free'));
  city.page.press('KeyW');
  assert.equal(city.did.at(-1), 'camera is free');
});
test('the second half of a double click does not fall through onto the desk in the street', async () => {
  const city = await walking();
  assert.deepEqual([city.page.click('the street'), city.page.click('a link on the slip')], [true, false]);
  await new Promise((ok) => setTimeout(ok, 520));
  assert.equal(city.page.click('the street'), false);
});
test('with calm movement there is only the picture at the end', async () => {
  const city = await walking({ calm: true });
  steps(city, 0.05);
  assert.match(city.readCard().text, /about 1 gets through/);
  assert.ok(city.did.includes('camera shows, 0 s') && !city.did.some((d) => /camera shows, (?!0 s)/.test(d)));
});
test('putting the slip away ends it, and whoever goes far away leaves nobody standing', async () => {
  const city = await walking();
  steps(city, 1);
  city.away = 80; steps(city, 21);
  assert.equal(city.part.group.children.length, 2, 'whoever came by the address line stands far away and looks on');
  city.away = 0; city.readCard().click('Again'); await breath(); await breath(); steps(city, 1);
  city.ui.card(null);
  steps(city, 0.1);
  assert.equal(city.did.at(-1), 'camera is free');
  assert.equal(city.part.group.children.length, 2);
  city.away = 80;
  steps(city, 0.1);
  assert.equal(city.part.group.children.length, 0);
});
test('whoever asks twice in one breath gets one walk', async () => {
  const city = await openCity(part), sheet = await city.open('internet://rehearsal/goal/pro-athlete');
  sheet.click('Let a thousand people walk it'); sheet.click('Let a thousand people walk it');
  await breath(); await breath();
  assert.equal(city.part.group.children.length, 2);
});
test('whoever is put at the end at once has not run there', async () => {
  const { page, ...city } = await openCity(part), { Group } = await import('three/webgpu'), shown = [];
  const walkers = createWalkers({ city, changed() {}, people: ({ count }) => ({ group: new Group(), count, show: (list) => shown.push(list) }) });
  await walkers.start(plans.find((p) => p.id === 'lawyer'));
  walkers.update(0.1); walkers.update(0.1); walkers.leave(); walkers.update(0.1);
  assert.ok(shown.at(-2).some((p) => p.speed > 0) && shown.at(-1).every((p) => p.jumped && p.speed === 0), 'a body that seems to run at 400 m/s would throw its legs about');
});
test('who comes too late does not take the place of those who walk already', async () => {
  const { page, ...city } = await openCity(part), { Group } = await import('three/webgpu'), made = [];
  const slowly = async ({ count }) => { await new Promise((ok) => setTimeout(ok, 30)); made.push(count); return { group: new Group(), count, show() {} }; };
  const walkers = createWalkers({ city, changed() {}, people: slowly }), of = (id) => plans.find((p) => p.id === id), first = walkers.start(of('lawyer')), second = walkers.start(of('pro-athlete'));
  await Promise.all([first, second]);
  assert.deepEqual([made, walkers.group.children.length, walkers.state], [[100], 2, 'walking']);
  page.written.length = 0;
  for (let t = 0; t < 21; t += 0.1) walkers.update(0.1);
  assert.equal(walkers.group.children[1].children[0]?.count, 1000, 'the thousand, who were asked for last');
});
test('what is painted on the ground is the step, its share, and how many left there', async () => {
  const city = await openCity(part), sheet = await city.open('internet://rehearsal/goal/pro-athlete');
  city.page.written.length = 0;
  sheet.click('Let a thousand people walk it');
  await breath(); await breath();
  assert.deepEqual(city.page.written.filter((t) => t !== 'PROFESSIONAL' && t !== 'ATHLETE'), ['PLAY FOR A COLLEGE', '10 OF 100 GET THROUGH', '900 GET NO FURTHER', 'BE DRAFTED BY A MAJOR LEAGUE', '1 OF 100 GETS THROUGH', '99 GET NO FURTHER']);
});
test('again, from close by, and back', async () => {
  const city = await walking();
  steps(city, 21);
  city.readCard().click('Look at the finish'); city.readCard().click('See the whole way');
  assert.ok(city.readCard().has('See the whole way'), 'a double click goes there, and not there and back');
  steps(city, 1);
  assert.equal(city.part.group.children[0].visible, false, 'the last gate would stand before the faces');
  city.readCard().click('Again');
  await breath(); await breath();
  assert.match(city.readCard().text, /Any key ends the walk/);
  assert.equal(city.part.group.children.length, 2, 'the old gates are gone');
  steps(city, 21);
  city.readCard().click('Back to the page');
  assert.equal(city.did.at(-1), 'to internet://rehearsal/goal/pro-athlete');
});
test('the board names the goal they walk for, and in a small window the slip is short', async () => {
  const city = await openCity(part, { size: { width: 390, height: 844 }, me: vault([{ kind: 'goal', source: 'you', id: 'lawyer', value: { words: 'x', goal: 'lawyer' } }]) }), board = city.hung['the board'], version = board.version();
  (await city.open('internet://rehearsal/goal/pro-athlete')).click('Let a thousand people walk it');
  await breath(); await breath();
  assert.ok(board.version() > version);
  const says = () => { city.page.written.length = 0; board.picture(1440, 304); return city.page.written.join(' '); };
  assert.equal(says(), 'PROFESSIONAL ATHLETE');
  steps(city, 1);
  assert.ok(!/Any key/.test(city.readCard().text), 'a telephone has none');
  city.readCard().click('Show the end'); steps(city, 0.1);
  assert.ok(city.readCard().has('Again'), 'the link ends the walk');
  assert.doesNotMatch(city.readCard().text, /do not get past|The rest is unknown/, 'only the sentence and the ways on');
  city.ui.card(null); city.away = 80; steps(city, 0.1);
  assert.equal(says(), 'LAWYER', 'when they are gone, the goal of the visitor stands there again');
  city.me.empty();
  assert.equal(says(), 'THE REHEARSAL');
});
test('whatever the vault does while the camera is up there, putting the slip away gives it back', async () => {
  const change = (city, value) => city.me.put('goal', { words: 'x', goal: 'pro-athlete', ...value }, { source: 'you', id: 'pro-athlete' }), { steps: all } = FILES.careers.careers.find((c) => c.id === 'pro-athlete');
  const midway = await walking();
  steps(midway, 1); change(midway, { first: { 'college-team': 'basketball' } }); await breath(); steps(midway, 0.1);
  assert.ok(midway.readCard().has('Again'), 'whoever changes something while they walk sees the new picture at its end');
  midway.ui.card(null);
  assert.equal(midway.did.at(-1), 'camera is free');
  const over = await walking();
  steps(over, 21); change(over, { own: Object.fromEntries(all.map((s) => [s.id, { tries: 1, passed: 1 }])) }); await breath();
  assert.match(over.readCard().text, /nothing to walk any more/);
  over.page.press('KeyW');
  assert.equal(over.did.at(-1), 'camera is free', 'the keys for walking give it back too');
  const closed = over.did.length; over.ui.card(null);
  assert.equal(over.did.length, closed, 'and only once');
});
test('those who stand in the street follow the vault: another group, and all forgotten', async () => {
  const city = await walking();
  steps(city, 21);
  const painted = (run) => { city.page.written.length = 0; run(); return city.page.written.filter((w) => /OF 100/.test(w)); }, camera = () => city.did.filter((d) => /camera/.test(d)).length, before = camera(), gates = city.part.group.children[0];
  assert.deepEqual(painted(() => city.me.put('goal', { words: 'x', goal: 'pro-athlete', first: { 'college-team': 'basketball' } }, { source: 'you', id: 'pro-athlete' })), ['6 OF 100 GET THROUGH', '1 OF 100 GETS THROUGH']);
  await breath(); steps(city, 0.1);
  assert.match(city.readCard().text, /do not get past “Play for a college”/);
  const { instanceMatrix, count } = city.part.group.children[1].children[0];
  assert.ok(Math.max(...Array.from({ length: count }, (_, i) => instanceMatrix.array[i * 16 + 14])) > 180, 'they stand where the way ends for them, and do not begin again');
  assert.equal(camera(), before, 'the camera stays where it is');
  assert.deepEqual(painted(() => city.me.put('goal', { words: 'other words', goal: 'pro-athlete', first: { 'college-team': 'basketball' } }, { source: 'you', id: 'pro-athlete' })), [], 'what looks the same is left standing');
  city.readCard().click('Look at the finish');
  assert.deepEqual(painted(() => city.me.empty()), ['10 OF 100 GET THROUGH', '1 OF 100 GETS THROUGH']);
  await breath(); steps(city, 0.1);
  assert.ok(city.readCard().has('See the whole way') && !city.part.group.children[0].visible, 'whoever stands before the finish stays there');
  assert.ok(city.part.group.children.length === 2 && city.part.group.children[0] !== gates);
  const { steps: all } = FILES.careers.careers.find((c) => c.id === 'pro-athlete');
  city.me.put('goal', { words: 'x', goal: 'pro-athlete', own: Object.fromEntries(all.map((s) => [s.id, { tries: 1, passed: 1 }])) }, { source: 'you', id: 'pro-athlete' });
  assert.equal(city.part.group.children.length, 0, 'nothing lies ahead: nobody walks');
  assert.match(city.readCard().text, /nothing to walk any more/);
});
