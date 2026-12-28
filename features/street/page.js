// Recommendations in the streets: advertising columns at the corners and market stalls on empty lots. The visitor runs into fifteen things a
// day, chosen on this computer from shelves that are fetched whole, and can see and change why each of them hangs there.
import { Batch } from '../../src/geometry/batch.js';
import { createSigns } from '../../src/materials/signs.js';
import { imageUrl } from '../../src/web/api.js';
import { buildColumn, createBand } from './column.js';
import { createHangings } from './hangings.js';
import { ADDRESS, drawStreets, drawWhy, homeNote, noticeFor } from './pages.js';
import { CORNERS as group, columnAt, footprints, noticeOf, placesOf } from './places.js';
import { authorOf, cut, hostOf } from './item.js';
import { buildBoard, buildStall } from './stall.js';
import { FEWER, createStreet } from './street.js';

const LONG = 4, NEAR = 1.5, STILL = 0.25; // seconds, metres and metres a second: who stands before a poster for longer than that reads it
const NARROW = 600; // px: a window like that of a phone

function loadPicture(url) {
  return new Promise((ok) => {
    const picture = new Image(), late = setTimeout(() => ok(null), 12_000), done = (result) => { clearTimeout(late); ok(result); };
    picture.onload = () => done(picture.width > 40 && picture.height > 40 ? picture : null);
    picture.onerror = () => done(null);
    picture.src = imageUrl(url);
  });
}

export async function create(city) {
  const { me, things, travel, ui, ways, lots, materials, walker, engine, scene } = city, places = placesOf(group), notice = noticeOf(group);

  // ---- what stands there ----
  const batch = new Batch(), frames = group.columns.map(columnAt);
  for (const frame of frames) buildColumn(batch.at(frame));
  const columns = batch.build(materials, { name: 'street columns' });
  columns.add(...createBand(frames));
  for (const column of group.columns) for (const box of footprints.column(column)) ways.add(box);
  const hangings = createHangings({ places: [...places, notice], load: loadPicture, calm: city.calm });

  // ---- what can be done there ----
  let open = null, done = '', all = false;
  const street = createStreet({ me, ask: (word, query) => city.ask(word, query, { limit: 25_000 }), group: group.id, places, changed });
  const page = city.sheet({ title: 'Your streets', address: ADDRESS, draw: (k) => drawStreets(k, { street, trouble: me.trouble, all, narrow: globalThis.innerWidth < NARROW, showAll: () => { all = true; page.redraw(); } }) });
  const card = city.sheet({ title: 'Why is this here?', address: ADDRESS, closed: () => { open = null; }, draw: (k) => drawWhy(k, { street, id: open, done, act: (what) => act(open, what) }) });
  function changed(what, ids = []) {
    for (const id of ids) hangings.show(id, street.at(id)?.item ?? null);
    hangings.show(notice.id, noticeFor(street));
    page?.redraw();
    if (open) card.redraw();
  }
  function act(id, what) {
    const item = street.at(id)?.item, topic = item?.subject;
    if (!item) return;
    done = '';
    if (what === 'why') { open = id; card.redraw(); ui.card(card.card); return; }
    if (what === 'less') { const name = street.less(id); if (name) done = `Nothing from ${name} will hang here again.`; }
    if (what === 'keep') done = street.keep(id) ? 'Kept. It is on the page of your streets.' : 'It is not kept any more.';
    if (what === 'more') { street.moreAbout(topic); done = `You ask for ${topic} now.`; }
    if (what === 'unask') { street.noMore(topic); done = `You do not ask for ${topic} any more.`; }
    if (what === 'fewer') { street.lessAbout(topic); done = `Nothing about ${topic} for ${FEWER} days.`; }
    if (done) ui.tell(done);
    if (open) card.redraw();
  }
  const about = (id) => () => {
    const x = street.at(id);
    if (!x) return { verb: 'Choose', title: 'what may hang here', line: { chosen: 'Nothing on the shelves of today fits', unreachable: 'The shelves cannot be reached at the moment', waiting: 'The shelves are on their way' }[street.state], links: [] };
    return {
      verb: 'Open', title: cut(x.item.title, 88), line: cut([authorOf(x.item), hostOf(x.item.url)].filter(Boolean).join(', '), 58),
      links: [{ act: 'why', text: 'Why is this here?' }, { act: 'less', text: 'Less of this' }, { act: 'keep', text: street.saved(id) ? 'Do not keep it' : 'Keep it' }],
    };
  };
  const stand = (place) => things.add({ kind: 'desk', name: place.kind === 'stall' ? 'a market stall' : 'a poster', at: () => place.at, stand: () => place.stand, size: 0.75, about: about(place.id), act: (what) => act(place.id, what), use: () => travel.follow(street.open(place.id) ?? ADDRESS) });
  for (const place of places) if (place.kind === 'column') stand(place);
  things.add({ kind: 'desk', name: 'the notice about the posters', at: () => notice.at, stand: () => notice.stand, size: 0.75, about: () => ({ verb: 'Choose', title: 'what hangs in your streets', address: ADDRESS, links: [] }), use: () => travel.follow(ADDRESS) });

  // ---- the stalls come and go: a house that rises on a lot needs all of it ----
  const stalls = new Map(places.filter((p) => p.kind === 'stall').map((place) => [place, null])), signs = createSigns(materials, { size: 1024 });
  function putUp(place) {
    const parts = new Batch();
    buildStall(parts.at(place.frame), place.id);
    buildBoard(parts.at(place.frame), signs);
    signs.finish();
    const stall = parts.build(materials, { name: place.id }), out = ways.add(footprints.stall(place.lot.id)), thing = stand(place);
    lots.show(place.lot.id, false, { quick: true });
    scene.add(stall);
    engine.replay?.add(stall);
    hangings.hide(place.id, false);
    stalls.set(place, () => { out(); things.remove(thing); engine.replay?.drop(stall); scene.remove(stall); stall.traverse((m) => m.geometry?.dispose()); hangings.hide(place.id, true); stalls.set(place, null); });
  }
  const tend = () => { for (const [place, takeDown] of stalls) if (place.lot.spec && takeDown) takeDown(); else if (!place.lot.spec && !takeDown) putUp(place); };
  tend();

  // ---- its address and its line at home ----
  travel.inner('home', (name, { walk }) => (name === 'streets' ? travel.show(travel.door('home'), page.content, { walk }) : null));
  const line = { text: 'Your streets', get note() { return homeNote(street); }, run: () => travel.follow(ADDRESS), order: 30 };
  city.home(line);
  ui.pages?.('streets', [{ name: 'Your streets', line: 'What hangs there, and why', address: ADDRESS }]);
  street.start().catch((error) => console.warn(`The streets start without a memory: ${error.message}`));

  let before = null, since = 0, tick = 0;
  /** Who stands still before a poster for a while is reading it. */
  function watch(dt) {
    const p = walker.position, here = walker.speed < STILL && places.find((place) => !place.lot?.spec && Math.hypot(p.x - place.stand.x, p.z - place.stand.z) < NEAR && street.at(place.id));
    if (here && here === before) { since += dt; return; }
    if (before && since > LONG) street.stayed(before.id, since);
    before = here || null; since = 0;
  }
  return {
    group: hangings.group, still: [columns],
    update(dt, t, real) {
      hangings.update(real ?? dt);
      watch(real ?? dt);
      if ((tick += dt) > 0.5) { tick = 0; tend(); street.turn(); }
    },
  };
}
