// Other people. A visitor goes into a world, walks through the same streets as everybody there, and can close any door again.
import { Group, Vector3 } from 'three/webgpu';
import { renew } from '../../src/web/api.js';
import { LIMITS as RULES, cleanText, createAllowance } from '../../src/web/presence/rules.js';
import { createVisitors } from '../../src/people/visitors.js';
import { createAcquaintances, said } from './acquaintances.js';
import { buildBook } from './book.js';
import { createGoing } from './going.js';
import { createOwnSteps, createPeople } from './people.js';
import { ADDRESS as HOUSE, createHousePage } from './pages/housePage.js';
import { ADDRESS, createWorldsPage } from './pages/worldsPage.js';
import { LIMITS } from './protocol.js';

const NEWS = 1500; // ms: people who come within this time are announced in one sentence

/** @param {object} city see docs/FEATURES.md  @param {{draw?:Function}} o  draw: puts figures into the streets; for tests, which have no screen */
export function create(city, { draw = createVisitors } = {}) {
  const { me, ui, walker, sound, travel, things } = city, group = new Group();
  const street = { get people() { return people.all; }, unseen: 0 };
  let before = 'out', visitors = null, came = [], announcing = null;

  const people = createPeople({ silent: (key) => met.is(key, 'muted'), absent: (key) => met.is(key, 'shut') });
  const going = createGoing({
    talk: () => city.talk(), renew, still: (address) => me.all('world').some(({ id, value }) => id === address && !value.left),
    onBytes: (bytes) => { if (people.hear(bytes) === 'version') { going.out(); ui.tell('This world speaks another version than your city, so you cannot see the others. One of the two needs a newer program.'); } },
    onMessage: hear, onChange: changed,
  });
  const met = createAcquaintances({ me, where: () => (going.at.state === 'out' ? undefined : going.at.address), tellWorld: (id, on) => going.ask('shut', { id, on }) });
  const own = createOwnSteps({ send: going.bytes });
  const page = createWorldsPage(city, { going, street, met }), housePage = createHousePage(city);
  const mayTalk = createAllowance({ rate: RULES.talks.rate * 0.75, burst: RULES.talks.burst - 1 }, () => performance.now()), mayWave = createAllowance({ rate: RULES.waves.rate * 0.75, burst: RULES.waves.burst }, () => performance.now());
  const walks = () => going.at.state === 'in' && going.at.how === 'walk';

  function hear(message) {
    if (message.type === 'welcome') { street.unseen = message.unseen; if (message.seat !== null) own.begin(message.seat); }
    if (message.type === 'unseen') street.unseen = message.count;
    people.tell(message);
    page.tell(message);
  }
  /** The visit has another state. What the visitor cannot see by themselves is said in a sentence. */
  function changed() {
    const { state, name, how, message, card } = going.at, open = travel.inside?.thing === book;
    if (state === 'in' && before !== 'in') {
      visitors ??= meetThem();
      if (!open) ui.tell(before === 'lost' ? `You are in ${name} again.` : how === 'walk' ? `You are in ${name}, as ${card?.name || 'a visitor without a name'}.${ui.touch ? '' : ' T talk, G wave.'}` : `You are in ${name} without a card. Nobody sees you.`);
    }
    if (state === 'lost' && before === 'in' && !open) ui.tell(message);
    if (state === 'out') { people.clear(); street.unseen = 0; if (message && !open) ui.tell(message, { action: { label: 'Open the visitors\' book', run: () => travel.follow(ADDRESS) } }); }
    before = state;
    page.moved(going.at);
  }

  // ---- in the streets ----
  function meetThem() {
    const drawn = draw({ presence: Object.assign(people, { me: city.walker.position }), camera: city.camera, terrain: city.ways.height, materials: city.materials, calm: city.calm() });
    group.add(drawn.group);
    return drawn;
  }
  const standing = new Map(); // person -> the thing one can turn to
  people.onJoin((person, already) => {
    const at = new Vector3();
    // Without a card one is not there for them, so there is nothing to turn to either.
    if (person.key) standing.set(person, things.add({ kind: 'desk', at: () => at.set(person.x, city.ways.height(person.x, person.z) + 1.3, person.z), reach: 2.4, size: 0.6, name: person.name, about: (near) => about(person, near), use: () => ui.open('talk'), act: (what) => act(person, what) }));
    if (!already) { came.push(person); announcing ??= setTimeout(announce, NEWS); }
    page.redraw();
  });
  people.onLeave((person) => { if (standing.has(person)) things.remove(standing.get(person)); standing.delete(person); came = came.filter((p) => p !== person); page.redraw(); });
  people.onSay(({ person, text }) => { ui.heard({ name: person.name, text, mine: false }); sound.play('talk', { position: person.position }); });
  people.onWave(({ person }) => sound.play('wave', { position: person.position }));
  function announce() {
    announcing = null;
    const known = came.filter((p) => p.key), is = (p) => met.is(p.key, 'friend'), friends = known.filter(is).map((p) => p.name), others = known.filter((p) => !is(p)).map((p) => p.name);
    const list = (names) => `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}`;
    came = [];
    // The word friend stands before the colon and names stand behind it, because anybody can call themselves "your friend Ada".
    const words = [friends.length && `${friends.length === 1 ? 'A friend has' : 'Friends have'} come into your street: ${list(friends)}.`, others.length && `${list(others)} ${others.length === 1 ? 'has' : 'have'} come into your street.`].filter(Boolean);
    if (words.length) ui.tell(words.join(' '));
  }

  function about(person, near) {
    const muted = met.is(person.key, 'muted'), friend = met.is(person.key, 'friend');
    return {
      kind: 'person', verb: 'Talk to', title: person.name, line: muted ? 'You hear nothing of them' : person.line || (friend ? 'A friend' : ''),
      links: near ? [{ act: 'muted', text: muted ? 'Hear them again' : 'Hear no more of them' }, { act: 'shut', text: 'Shut the door on them' }, { act: 'friend', text: friend ? 'Not a friend any more' : 'Keep them as a friend' }] : [],
    };
  }
  async function act(person, what) {
    const { key, name, line } = person, on = !met.is(key, what), world = going.at.name, undo = { action: { label: 'Undo', run: () => met.set({ key, name, line }, what, !on) } };
    const kept = await met.set({ key, name, line }, what, on);
    if (what === 'shut' && on) people.tell({ type: 'leave', seat: person.seat });
    ui.tell(said(what, on, { name, world, kept }), undo);
    page.redraw();
  }

  // ---- what the visitor does there instead of on their own ----
  city.uses.say = (text) => {
    if (going.at.state === 'out') return null;
    if (going.at.how !== 'walk') return { ok: false, message: 'You are here without a card, so nobody hears you.' };
    const words = cleanText(text, LIMITS.talk), near = [...people.people.values()].filter((p) => Math.hypot(p.x - walker.position.x, p.z - walker.position.z) <= LIMITS.hears).length;
    if (!words) return { ok: false, message: 'There was nothing to say in that.' };
    if (!walks()) return { ok: false, message: 'The world cannot be reached just now, so nobody hears you.' };
    if (!near) return { ok: false, message: people.people.size ? 'Nobody is near enough to hear that. One is heard within 12 metres.' : 'Nobody else is in your street just now.' };
    if (!mayTalk()) return { ok: false, message: 'One thing after the other. Wait a second and say it again.' };
    going.ask('say', { text: words });
    return { ok: true, text: words };
  };
  city.uses.wave = () => {
    if (!walks()) return null;
    return mayWave() && own.wave() ? { ok: true } : { ok: false, message: 'You are still waving.' };
  };
  city.uses.people = () => [...people.people.values()].map((p) => ({ id: p.id, name: p.name || 'Somebody', x: p.x, z: p.z }));

  // ---- the book ----
  const { still, pane, stand, footprint } = buildBook(city), onPane = city.pages.addPane(pane);
  city.ways.add(footprint);
  city.pages.setContent(onPane, page.sheet.content);
  const place = () => (going.at.state === 'out' ? (me.all('world').some(({ value }) => !value.left) ? 'You are in no world just now' : 'You are alone in this city') : going.at.state === 'in' ? `You are in ${going.at.name}` : 'On the way');
  const book = things.add({ kind: 'desk', pane: onPane, stand, reach: 2.4, name: 'the visitors\' book', about: () => ({ verb: 'Open', title: 'the visitors\' book', line: place() }) });
  const papers = { worlds: page, 'worlds/house': housePage };
  travel.inner('home', (words, { walk }) => (Object.hasOwn(papers, words) ? travel.show(book, papers[words].sheet.content, { walk }) : null));
  city.home({ text: 'Other people', get note() { return place(); }, order: 30, run: () => travel.follow(ADDRESS) });
  ui.pages('worlds', [{ name: 'Other people', line: 'Worlds, and who you met there', address: ADDRESS }, { name: 'A house for your website', line: 'How it looks here, if you have one', address: HOUSE }]);
  for (const kind of ['world', 'met', 'look']) me.on(kind, () => {
    page.redraw();
    // The visitor has taken this world out of the vault, or everything: then they are not in it either.
    if (kind === 'world' && going.at.state === 'in' && !me.all('world').some(({ id, value }) => id === going.at.address && !value.left)) going.out();
  });
  const last = me.all('world').filter(({ value }) => !value.left)[0];
  if (last) ui.tell(`You are in no world just now. Last time you were in ${last.value.name}.`, { action: { label: 'Go in again', run: () => { travel.follow(ADDRESS); page.look(last.id); } } });

  return {
    group, still,
    update(dt, t) {
      visitors?.update(dt, t);
      if (walks()) own.move({ x: walker.position.x, z: walker.position.z, heading: walker.heading, speed: walker.speed });
    },
    going, people, page, // for the tests
  };
}
