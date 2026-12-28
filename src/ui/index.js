// The interface of the city: one line of text and a few slips of paper over the picture. The contract is docs/INTERFACE.md.
import css from './style.css';
import { readAddress } from '../web/address.js';
import { action, afterSeen, el, isComposing, same, setAttr, setHidden, setText } from './dom.js';
import { plain } from './words.js';
import { fitHost, fitHosts, printAddress, sayAddress } from './addressText.js';
import { SLIPS } from './suggest.js';
import { createAsk } from './ask.js';
import { createNotes } from './notes.js';
import { createAddressField } from './addressField.js';
import { createPageLine } from './pageLine.js';
import { createFacingLine } from './facingLine.js';
import { createTalk } from './talk.js';
import { createMap } from './map/mapSlip.js';
import { createOthers } from './others.js';
import { createCard } from './cardSlip.js';
import { createWardrobe } from './wardrobe.js';
import { createFirstWords, createHelp } from './helpSlip.js';
import { createSettings } from './settingsSlip.js';

const LETTERS = { m: 'map', c: 'wardrobe', t: 'talk', h: 'help', '?': 'help', '/': 'address' };
const PLACES = { KeyM: 'm', KeyC: 'c', KeyT: 't', KeyH: 'h', KeyE: 'e', Slash: '/' }; // where those letters lie, for keyboards that write in other scripts
const OWNS_THE_KEYS = new Set(['address', 'map', 'wardrobe', 'talk', 'settings']); // while the help slip lies there you can walk on and try the keys
const PATIENCE = 700; // ms before a slow answer gets a word
const ENOUGH = 40; // a page that takes the keyboard so many times in one second never lets go of it
const READ = 10_000; // ms the first words lie there in a small place, where one looks at people and not down a street
const STRIP = 34; // px the page line takes when a page fills the window; src/web/pages.js leaves as much free

/** @param {object} o as in docs/INTERFACE.md, and two optional extras: first (somebody is here for the first time, so show the first words) and touch (words to tap instead of keys).
 *  `city.map` null: a place that is seen at one glance and has no map. Then nothing here speaks of one. */
export function createInterface({ root, sites, city, choices, look, name, actions, first, touch = matchMedia('(pointer: coarse)').matches }) {
  document.head.append(el('style', { 'data-of': 'interface', text: css }));
  const notes = createNotes();
  const ask = createAsk(actions, (text) => notes.tell(text));
  let panel = null, before = null, lastHere = null, takes = [], shown = true, place = null, stoodAt = null, lookingUp = () => {};
  let town = { visited: [], built: [], line: null, web: [] };
  const pages = new Map(); // whose they are -> the pages the parts of the city have at their desks and gates
  const visitedLots = () => new Set(town.visited), mapped = city.map !== null;

  // ---- the parts ----

  const where = el('button', { type: 'button', class: 'where fits', onclick: () => open('address') });
  const firstWords = createFirstWords({ touch });
  const placeNews = el('p', { class: 'unseen', role: 'status', 'aria-live': 'polite' });
  const here = el('div', { class: 'paper here' }, where, firstWords.root, placeNews);
  // Fingers have no keys: they get the words themselves, at the edge where the thumb is.
  const ways = touch && el('nav', { class: 'paper ways', 'aria-label': 'Slips of paper' }, SLIPS.filter((s) => s.id !== 'settings' && (mapped || s.id !== 'map')).map((s) => action(s.name, () => open(s.id))));
  const page = createPageLine({ ask, edit: () => open('address'), unroll: () => { if (panel !== 'talk' || talk.empty) close({ giveBack: false }); } });
  const field = createAddressField({
    town: () => { const lots = visitedLots(); return { sites, arms: city.arms, quarters: city.quarters, pages: [...pages.values()].flat(), visited: (id) => city.lots.some((l) => l.spec?.site === id && lots.has(l.id)) }; },
    read: readAddress,
    choose: (row, { walk }) => { close(); if (row.open) open(row.open); else go(row.intent, { walk, address: row.address }); },
    slip: (id) => { close(); open(id); },
    again: () => { const inside = page.now; close(); if (inside) ask('reload'); },
  });
  const facing = createFacingLine({ use: () => { firstWords.used('use'); ask('use'); }, follow: (link) => follow(link) });
  const talk = createTalk({ say: (text) => ask('say', text), wave: () => ask('wave'), stand: () => ask('stand'), close: () => { if (panel === 'talk') close(); }, writes: (on) => actions?.writes?.(on), touch, brief: !mapped });
  const map = mapped && createMap({ city, sites, town: () => ({ ...town, visited: visitedLots() }), intentOf: (door) => door.addition?.intent || (door.site && door.site !== 'home' ? { kind: 'site', url: door.url, id: door.site } : readAddress(door.url)), go: (intent, o) => { close(); go(intent, o); }, close: () => close() });
  const wardrobe = createWardrobe({ choices, look, name, ask, photos: typeof actions?.face === 'function', close: () => close() });
  const help = createHelp({ touch, mapped, close: () => close(), open: (id) => open(id) });
  const card = createCard({ close: () => close() }), others = createOthers();
  const settings = createSettings({ ask, close: () => close(), forget: async () => { const { ok } = await ask('forget'); if (!ok) return; wardrobe.name(''); notes.tell('Everything is forgotten.'); } });

  // It lies between an open page and the slip on it. A click beside the slip puts the slip away, and only that; so a page that has the keyboard all the same has taken it.
  const clearSheet = el('div', { class: 'clear', onclick: () => close() });
  const box = el('div', { class: `ui${touch ? ' touch' : ''}${mapped ? '' : ' small'}` },
    clearSheet, others.root,
    el('div', { class: 'top' }, page.root, here, notes.root),
    map && map.root,
    wardrobe.photo,
    el('div', { class: 'side' }, wardrobe.root, help.root, settings.root, card.root),
    el('div', { class: 'corner' }, talk.lines, talk.form, facing.root, ways));
  root.append(box);

  const addressPanel = {
    show(o = {}) {
      const host = page.now ? page.middle : here;
      field.moveTo(host);
      field.root.hidden = false;
      box.classList.add('asked');
      field.show({ text: o.text, now: (page.now || place)?.address || '' });
      setAttr(where, 'aria-expanded', 'true');
    },
    hide() { field.root.hidden = true; box.classList.remove('asked'); setAttr(where, 'aria-expanded', null); },
    focus: field.focus,
  };
  const panels = {
    address: addressPanel, ...(map && { map }), help, settings, card, talk,
    wardrobe: { ...wardrobe, show() { ask('wardrobe', true); wardrobe.show(); }, hide() { wardrobe.hide(); ask('wardrobe', false); } },
  };

  // ---- laying slips down and taking them away ----

  /** `busy`: a slip is open. `held`: it has the keyboard, so nothing else may promise that E does something. */
  const mark = () => { box.classList.toggle('busy', Boolean(panel)); box.classList.toggle('held', ownsKeys()); };
  const ownsKeys = () => OWNS_THE_KEYS.has(panel) || (panel === 'card' && card.typing);
  function open(id, options = {}) {
    if (id === 'map' && !mapped) { notes.tell('There is no map of this place. You can see all of it.'); return; }
    if (!Object.hasOwn(panels, id)) { console.warn(`The interface has no slip "${id}".`); return; }
    if (!shown) return;
    firstWords.used(id);
    const again = panel === id;
    if (!panel) before = document.activeElement;
    else if (!again) panels[panel].hide();
    panel = id;
    page.closeDial(); // the years are a slip like the others: one at a time
    mark();
    if (!again || options.text !== undefined || options.card) panels[id].show(options);
    mark();
    panels[id].focus();
  }
  function close({ giveBack = true } = {}) {
    if (!panel) return;
    const id = panel, active = document.activeElement;
    panel = null;
    mark();
    panels[id].hide();
    if (giveBack && (active === document.body || box.contains(active))) returnFocus();
    before = null;
    fitHosts(box); // what was hidden until now could not be measured
  }
  /** The keyboard goes back to where it was: to the page somebody was reading, or to the street. */
  function returnFocus() {
    if (before && before !== document.body && before.isConnected && before.getClientRects().length) before.focus({ preventScroll: true });
    else if (box.contains(document.activeElement)) document.activeElement.blur();
  }
  function escape() {
    if ((panel === 'map' && map.hush()) || (panel === 'wardrobe' && wardrobe.hush())) return true;
    if (panel) { close(); return true; }
    if (page.closeDial()) return true;
    if (page.now) { ask('leave'); return true; }
    return false;
  }

  const follow = (link) => (link.act ? ask('act', link.act) : go(readAddress(link.url), { address: link.url }));

  /** Goes somewhere and says so when it takes long. */
  async function go(intent, { walk = false, address = '' } = {}) {
    if (!intent) return;
    if (intent.kind === 'slip') { open(intent.id); return; }
    lookingUp();
    let gone = () => {};
    const timer = walk ? 0 : setTimeout(() => { gone = notes.tell(`Looking up ${sayAddress(address || intent.url || intent.query || '')}…`, { stay: true }); }, PATIENCE);
    const done = () => { clearTimeout(timer); gone(); };
    lookingUp = done;
    await ask('go', intent, { walk });
    done();
  }

  // ---- keys ----

  const isFrame = (node) => /^(IFRAME|CONTROLLEDFRAME)$/.test(node?.tagName); // the second one is what the city as an app shows sites in
  const isField = (node) => node instanceof Element && Boolean(node.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));
  const isGo = (e) => (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k';

  /**
   * Tab goes round through the words that are there, and past the street. Left to itself it would get lost in the pages that live behind the windows of the shops.
   * Between two words the browser finds the way, and behind the last one it finds an open page. True: the way was found here.
   */
  function round(back) {
    const at = document.activeElement, stops = [...box.querySelectorAll('button, input, [tabindex]')].filter((n) => n.tabIndex >= 0 && !n.disabled && n.checkVisibility({ visibilityProperty: true }));
    const start = stops.at(back ? -1 : 0), end = stops.at(back ? 0 : -1);
    if (!start || (box.contains(at) && at !== end) || (at === end && page.now && !panel)) return false;
    if (at === end && !panel) at.blur(); else start.focus();
    return true;
  }

  /** Every key the world gets is offered here first. True: it was ours. */
  function key(e) {
    if (!shown || isComposing(e)) return false;
    if (isGo(e)) { open('address'); return true; }
    if (e.metaKey || e.ctrlKey || e.altKey || isField(e.target)) return false;
    if (e.key === 'Escape') return escape();
    if (e.key === 'Tab') return round(e.shiftKey);
    if (e.repeat) return false;
    const letter = /^[\x20-\x7e]$/.test(e.key) ? e.key.toLowerCase() : PLACES[e.code] || e.key, id = LETTERS[letter];
    if (panel === 'card' && card.typing) return false; // somebody is writing: a letter beside the line must not take the card away
    if (id && !(id === 'wardrobe' && page.now)) { if (panel === id) close(); else open(id); return true; }
    if (page.now || ownsKeys() || !facing.now || facing.now.near === false) return false;
    if (letter === 'e') { firstWords.used('use'); ask('use'); return true; }
    const link = facing.link(Number(letter));
    if (link) { follow(link); return true; }
    return false;
  }
  // Keys that belong to a field or a focused word end here. All others go on to the world, which offers them to key().
  box.addEventListener('keydown', (e) => {
    if (isComposing(e)) { e.stopPropagation(); return; }
    if (isGo(e)) { e.preventDefault(); e.stopPropagation(); open('address'); return; }
    if (e.key === 'Escape' && escape()) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === 'Tab' && !(e.metaKey || e.ctrlKey || e.altKey) && round(e.shiftKey)) e.preventDefault();
    if (isField(e.target) || e.key === 'Enter' || e.key === ' ' || e.key === 'Tab') e.stopPropagation();
  });
  for (const type of ['keyup', 'keypress']) box.addEventListener(type, (e) => { if (isField(e.target)) e.stopPropagation(); });

  // ---- hands ----

  // A click on a word does what it says and leaves the keyboard where it was, so that W still walks.
  box.addEventListener('mousedown', (e) => { if (!isField(e.target)) e.preventDefault(); });
  // A click beside a slip puts it away, and only that.
  document.addEventListener('pointerdown', (e) => {
    if (!panel || box.contains(e.target)) return;
    if (panel === 'address' || panel === 'map' || panel === 'settings') { e.stopPropagation(); e.preventDefault(); close({ giveBack: false }); } else if (panel === 'talk' && talk.empty) close({ giveBack: false });
  }, true);
  box.addEventListener('focusout', (e) => { if (panel === 'address' && box.contains(e.relatedTarget) && !field.root.contains(e.relatedTarget)) close({ giveBack: false }); });
  box.addEventListener('focusin', (e) => { lastHere = e.target; if (e.target === talk.input && panel !== 'talk') { open('talk'); before = null; } }); // the field that lies there among people is taken up by touching it

  /**
   * A page has the keyboard only while it is open and no slip lies on it. But pages take it: when they arrive (src/web/pages.js, src/web/stream/hands.js), because
   * their script wants it, or even from their window in the street. Then it goes back to where it was, and the pen has not moved.
   */
  function whoHasTheKeys() {
    const at = document.activeElement, isPage = isFrame(at) || (isField(at) && !box.contains(at)); // a streamed page is typed into through a field
    const taken = isPage && (panel || !page.now);
    const lost = ownsKeys() && panel !== 'wardrobe' && !box.contains(at) && !touch && document.hasFocus(); // a finger that puts the keyboard of a telephone away means it
    if (taken) takes = [...takes, performance.now()].slice(-ENOUGH);
    if (taken && page.now && takes.length === ENOUGH && takes.at(-1) - takes[0] < 1000) { close(); notes.tell('This page keeps the keyboard for itself. Step outside first.'); }
    else if (taken && !panel) at.blur();
    else if (taken || lost) {
      lastHere?.focus({ preventScroll: true });
      if (!box.contains(document.activeElement)) panels[panel].focus();
    }
    page.hasKeys(!isFrame(document.activeElement));
  }
  // All these events come while the keyboard is still on its way, so the question waits until it has arrived: asked at once, a field that is just taking it from the
  // page would hear that the page has it.
  const askSoon = () => setTimeout(whoHasTheKeys);
  for (const type of ['blur', 'focus']) window.addEventListener(type, askSoon);
  for (const type of ['focusin', 'focusout']) document.addEventListener(type, askSoon);

  // The keyboard of a telephone covers half the window, and a post with many links half of the rest: slips have to know how much is left.
  function measure() {
    const view = visualViewport, seen = Math.round(view?.height || innerHeight);
    box.style.setProperty('--seen', `${seen}px`);
    box.classList.toggle('low', seen < 530 || seen - facing.root.offsetHeight < 480);
    box.style.setProperty('--covered', `${Math.max(0, Math.round(innerHeight - seen - (view?.offsetTop || 0)))}px`);
  }
  for (const type of ['resize', 'scroll']) visualViewport?.addEventListener(type, measure);
  window.addEventListener('resize', () => fitHosts(box));
  measure();

  // ---- what the world tells ----

  const ui = {
    here(next) {
      if (same(next, place)) return;
      const samePlace = place?.place === next.place;
      if (next.within) firstWords.used('use'); // whoever is in a house knows how one gets into it
      place = { ...next };
      where.replaceChildren(printAddress(place.address));
      fitHost(where);
      setAttr(where, 'aria-label', `You are at ${plain(place.place, 60)}, ${sayAddress(place.address)}. Go somewhere else`);
      if (!samePlace) setText(placeNews, plain(place.place, 60));
    },
    facing(f) { if (facing.set(f)) measure(); },
    inside(next) {
      const was = page.now;
      page.set(next);
      if (Boolean(was) === Boolean(next)) return;
      lookingUp();
      setHidden(here, Boolean(next));
      box.classList.toggle('reading', Boolean(next));
      if (panel === 'address') field.moveTo(next ? page.middle : here);
      if (next) { firstWords.used('use'); if (panel === 'help' || panel === 'card') close(); whoHasTheKeys(); } else if (!box.contains(before)) before = null; // a page that was left lives on behind its window, but is not to be typed into
      fitHosts(box);
    },
    you(p) {
      if (stoodAt === null) stoodAt = { x: p.x, z: p.z };
      if (Math.hypot(p.x - stoodAt.x, p.z - stoodAt.z) > 1.5) firstWords.used('walk');
      if (map) map.you({ x: p.x, z: p.z, heading: p.heading });
    },
    /** Who else is about. @param {object} [view] what the picture shows, see others.js: then whoever is not in it has a slip at its edge */
    people(list, view) { if (map) map.people(list || []); others.place(list || [], view); },
    town(part) {
      const next = { ...town, ...part }, rebuilt = !same(next.built, town.built), changed = rebuilt || !same(next.visited, town.visited) || !same(next.web, town.web);
      if (!changed && same(next.line, town.line)) return;
      town = next;
      if (rebuilt) lookingUp();
      if (map) map.town(changed);
    },
    heard: (said) => talk.heard(said),
    /** Somebody sits with the visitor and listens: { to: the name of whoever waits for an answer, or null }. null: nobody does. */
    listeners(who) { talk.listeners(who); box.classList.toggle('among', Boolean(who)); },
    tell: (text, options) => notes.tell(text, options),
    settings(s) { settings.set(s); box.classList.toggle('calm', Boolean(s?.calm)); },
    look: (l) => wardrobe.look(l),
    /** Optional preview for the interface demo. */
    face: (state) => wardrobe.face(state),
    beside: (print) => wardrobe.beside(print),
    name: (text) => wardrobe.name(text),
    show(on) {
      if (!on) close();
      shown = Boolean(on);
      setHidden(box, !shown);
      if (shown && first) { firstWords.show(true); if (!mapped) { firstWords.used('map'); afterSeen(firstWords.root, READ, firstWords.rest); } }
      if (shown) fitHosts(box);
    },
    open, close: () => close(),
    /** A card at the side: whom or what you have before you, and what you can do about it. null takes it away. @param {object|null} next see cardSlip.js */
    card(next) { if (next) open('card', { card: next }); else if (panel === 'card') close({ giveBack: false }); },
    /** The pages one part of the city has at its desks and gates, so that they are found by their names.  @param {{name:string, line?:string, address:string}[]} list */
    pages(whose, list) { pages.set(whose, list.map((p) => ({ ...p, intent: readAddress(p.address) }))); },
    key,
    /** Is this used with fingers? Then there are no keys to be named. */
    touch,
    get panel() { return panel; },
    get typing() { return ownsKeys() || (box.contains(document.activeElement) && isField(document.activeElement)); },
    /** Pixels the interface needs at the edges just now: a page that fills the window starts below `top`, a figure stands above `bottom` and left of `right`. */
    get room() {
      const slip = panel === 'wardrobe' ? wardrobe.root.getBoundingClientRect() : null, below = slip && slip.left < innerWidth * 0.2;
      return { top: STRIP, bottom: below ? Math.round(innerHeight - slip.top) : 0, right: slip && !below ? Math.round(innerWidth - slip.left) : 0 };
    },
  };
  return ui;
}
