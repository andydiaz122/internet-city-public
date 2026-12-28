// The clubs in the city: what stands at the gates of the walled gardens, what hangs on the boards inside and at the desk of the Registry.
import { Vector3 } from 'three/webgpu';
import { GARDENS, REGISTRY } from '../../src/world/quarters/plan.js';
import { createGates } from './gates.js';
import { createLine } from './line.js';
import { drawClubs } from './sheets/clubs.js';
import { drawDoor } from './sheets/door.js';
import { drawFound } from './sheets/found.js';
import { loose } from './sheets/kit.js';
import { drawKnock } from './sheets/knock.js';
import { drawProofs } from './sheets/proofs.js';
import { drawTable } from './sheets/table.js';
import { addressOf, atGates, clubsOf, hasNews, heard, isOpen, peopleAt, plateOf, seenBy, waitingAt, waysOf } from './state.js';
import { sentence } from './sayings.js';

const EVERY = 60, READING = 2.5, FLOOR = 0.15; // seconds between two looks at the tables, because turns appear on the hour; seconds before a board until it counts as seen

export async function create(city) {
  const { me, travel, panes, pages, things, ui } = city, sheets = new Map(), shown = new Map(); // shown: garden -> the content that hangs there
  let gates = null, placed = new Map(), wait = 0, stood = 0, before = null, ready = [], started = false;
  const line = createLine({ talk: () => city.talk(), changed: () => redraw() });
  const clock = () => Date.now();
  /** What all pages share. `drafts` holds what is being typed, so that nothing is lost when a page is drawn anew or the line breaks. */
  const desk = { city, me, line, clock, drafts: new Map(), redraw: () => redraw(), follow: (to) => travel.follow(to), ready: () => ready, placed: () => placed, close: () => ui.card(null) };

  function sheetOf(kind, id, title, address, draw, more = {}) {
    const key = `${kind} ${id}`;
    if (!sheets.has(key)) sheets.set(key, city.sheet({ title, address, draw: (k) => draw(loose(k), desk, id), ...more }));
    return sheets.get(key);
  }
  const nameOf = (id) => clubsOf(me).find((c) => c.id === id)?.name ?? waysOf(me).find((w) => w.id === id)?.invitation.name ?? 'A club';
  const tableSheet = (id) => sheetOf('table', id, () => nameOf(id), addressOf(id), drawTable), doorSheet = (id) => sheetOf('door', id, () => `At the door of ${nameOf(id)}`, `${addressOf(id)}/door`, drawDoor), knockSheet = (id) => sheetOf('knock', id, () => nameOf(id), addressOf(id), drawKnock);
  const proofs = sheetOf('proofs', '', 'Prove something once', 'internet://registry/proofs', drawProofs), clubs = sheetOf('clubs', '', 'Clubs', 'internet://registry/clubs', drawClubs), found = sheetOf('found', '', 'Found a club', 'internet://registry/found', drawFound);
  const empty = (number) => sheetOf('empty', String(number), 'Nothing hangs here yet', `internet://gardens/${number}`, (k) => [k.large('This garden is free. The board, the table and the chairs wait for a club.'), k.p('A club is a few people, one table and one question at a time. You decide who comes in, together with a rule that everybody can read at the gate.'), k.p(k.link('Found a club here', () => foundAt(number)), '.')]);

  function foundAt(number) { desk.drafts.set('found garden', number); found.redraw(); return travel.follow('internet://registry/found'); }
  const redraw = () => { for (const sheet of sheets.values()) sheet.redraw(); };

  /** Gates, plates, lanterns and boards as the vault has it now. */
  function arrange({ quick = false } = {}) {
    placed = atGates(clubsOf(me), waysOf(me));
    for (const { id } of GARDENS.plots) {
      const number = Number(id.slice(7)), one = placed.get(number), table = one?.kind === 'club' ? seenBy(me, one.club, clock()) : null;
      gates?.set(number, plateOf(one, table, number), { quick });
      const sheet = !one ? empty(number) : isOpen(one) ? tableSheet(one.id) : knockSheet(one.id);
      if (shown.get(id) !== sheet.content && !(shown.get(id) && travel.inside?.pane === panes[id])) { shown.set(id, sheet.content); pages.setContent(panes[id], sheet.content); }
    }
  }
  let known = { clubs: [], ways: [] };
  const changed = () => {
    arrange({ quick: !started }); redraw();
    const now = { clubs: clubsOf(me), ways: waysOf(me) };
    if (started) for (const words of heard(known, now)) ui.tell(words);
    known = now;
  };

  gates = createGates({ materials: city.materials, ways: city.ways, calm: city.calm, onSwing: (one) => city.sound.play('door', { position: new Vector3(one.gate.x, 1.4, one.gate.z) }) });
  arrange({ quick: true });

  // ---- what one can walk up to ----
  const registry = things.add({ kind: 'desk', pane: panes.registry, name: 'the Registry', about: () => ({ verb: 'Read', title: REGISTRY.name, line: 'Prove something once. Clubs, and how to found one', address: 'internet://registry/proofs' }) });
  pages.setContent(panes.registry, proofs.content);
  const boards = new Map(GARDENS.plots.map(({ id }) => { const number = Number(id.slice(7)); return [number, things.add({ kind: 'desk', pane: panes[id], name: `the board in garden ${number}`, about: () => boardLine(number) })]; }));
  function boardLine(number) {
    const one = placed.get(number);
    if (!one) return { verb: 'Read', title: `Garden ${number}`, line: 'Nothing hangs here yet', address: `internet://gardens/${number}` };
    if (!isOpen(one)) return null; // whoever is not let in does not stand before the board either
    return { verb: 'Read', title: one.club.name, line: seenBy(me, one.club, clock())?.question ?? 'The table', address: addressOf(one.id) };
  }
  for (const { id, gate, side } of GARDENS.plots) {
    const number = Number(id.slice(7));
    const middle = new Vector3(gate.x, 1.35, gate.z + side * 0.5); // behind the bars, so that it is still in front of somebody who stands right at them
    things.add({ kind: 'desk', at: () => middle, stand: () => new Vector3(gate.x, FLOOR, gate.z - side * 1.5), reach: 3, size: 1.35, name: `gate ${number}`, about: () => gateLine(number), use: () => useGate(number), act: (word) => (word === 'read' ? travel.follow(addressOf(placed.get(number).id)) : null) });
  }
  function gateLine(number) {
    const one = placed.get(number);
    if (!one) return { verb: 'Found a club', title: `Garden ${number} is free`, line: 'A few people, one table, one question', address: 'internet://registry/found' };
    const { name, rule } = one.club ?? one.way.invitation;
    if (one.kind === 'club' && isOpen(one)) return { verb: 'Read', title: name, line: waitingAt(one.club) ? peopleAt(waitingAt(one.club)) : hasNews(one, seenBy(me, one.club, clock())) ? 'Somebody has said something since you were here' : 'The gate is open to you', address: addressOf(one.id) };
    if (one.club) return { verb: 'Read why', title: name, line: 'This gate is closed to you', address: addressOf(one.id) };
    return { verb: one.way.state === 'asked' ? 'Look' : 'Knock', title: name, line: one.way.state === 'asked' ? 'You have knocked. The host has not answered yet' : sentence(rule), address: addressOf(one.id) };
  }
  function useGate(number) {
    const one = placed.get(number);
    if (!one) return foundAt(number);
    if (isOpen(one)) return travel.follow(addressOf(one.id));
    city.sound.play('refuse', { position: new Vector3(gates.at(number).gate.x, 1.2, gates.at(number).gate.z) });
    ui.card(knockSheet(one.id).card);
    return null;
  }

  // ---- addresses ----
  travel.inner('registry', (page, { walk }) => {
    const sheet = { '': proofs, proofs, clubs, found }[page];
    return sheet ? travel.show(registry, sheet.content, { walk }) : null;
  });
  travel.inner('gardens', (page, { walk }) => {
    const [id, view = ''] = page.split('/'), at = [...placed].find(([, one]) => one.id === id), club = clubsOf(me).find((c) => c.id === id && !c.out);
    if (/^\d+$/.test(id) || !id) return null;
    if (club && at) return travel.show(boards.get(at[0]), (view === 'door' && [club.host, club.deputy].includes(club.me) ? doorSheet(id) : tableSheet(id)).content, { walk });
    if (club) return travel.show(registry, tableSheet(id).content, { walk }); // more clubs than gates
    if (at || waysOf(me).some((w) => w.id === id)) return travel.show(registry, knockSheet(id).content, { walk });
    return travel.show(registry, clubs.content, { walk }); // somebody else's club: there is a field for the invitation
  });
  city.home({ text: 'Your clubs', order: 40, run: () => travel.follow('internet://registry/clubs'), get note() { const all = clubsOf(me), host = all.find((c) => waitingAt(c)); if (host) return `${peopleAt(waitingAt(host)).toLowerCase()} of ${host.name}`; const news = [...placed.values()].filter((one) => one.kind === 'club' && hasNews(one, seenBy(me, one.club, clock()))).length; return !all.length ? 'none yet' : news ? `${news === 1 ? 'one table has' : `${news} tables have`} something new` : `${all.length}, nothing new`; } });
  city.home({ text: 'Prove something once', order: 41, note: 'for clubs that ask for it', run: () => travel.follow('internet://registry/proofs') });
  ui.pages('clubs', [{ name: 'Clubs', line: 'Yours, and invitations', address: 'internet://registry/clubs' }, { name: 'Found a club', line: 'A few people, one table, one question', address: 'internet://registry/found' }, { name: 'Prove something once', line: 'The Registry', address: 'internet://registry/proofs' }]);

  // ---- what comes later ----
  for (const kind of ['club', 'note', 'table', 'proof', 'world', 'name']) me.on(kind, changed);
  Promise.all(['note', 'table', 'proof'].map((kind) => me.load(kind))).catch(() => {}).then(() => { changed(); started = true; line.open(); });
  city.data('clubs.json').then((all) => { ready = ['one-book-slowly', 'second-start', 'item-seven'].map((id) => all.clubs.find((c) => c.id === id)).filter(Boolean); redraw(); }).catch(() => {});

  /** Whoever stands before the board has seen what is new on it: the lantern goes out. */
  function noticed() {
    const one = [...placed].find(([number]) => travel.inside?.pane === panes[`garden-${number}`])?.[1];
    if (one && hasNews(one, seenBy(me, one.club, clock())) && !line.busy('seen', one.id)) line.act('seen', { club: one.id }).catch(() => {});
  }
  return { group: gates.group, update(dt) {
    gates.update(dt); wait += dt; stood = travel.inside ? stood + dt : 0;
    if (before !== travel.inside) { before = travel.inside; stood = 0; arrange(); } // the board somebody stood at may have to show something else by now
    if (wait > EVERY) { wait = 0; changed(); }
    if (stood > READING) { stood = 0; noticed(); }
  } };
}
