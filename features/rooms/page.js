// The way in without a square and a tree: what lies before you, the talk as text, the evenings, the mirror and the other chair, each as a page.
// Everything lies in the vault. What can be worked out without a page is worked out beside this file, and tested there.
import { library as town } from '../../sim/content/library.js';
import { dayOf } from '../stage/diary.js';
import { createChair } from './chairDesk.js';
import { createEvenings } from './eveningsDesk.js';
import { dayAfter, dayNear, eveningsIn } from './evenings.js';
import { createGoing } from './going.js';
import { createMirror } from './mirrorDesk.js';
import { createNights } from './nights.js';
import { createListener, voiceOf, voicePage } from './others.js';
import { createDesk } from './roomsDesk.js';
import { shelfOf } from './shelf.js';
import { byRules } from './talking.js';
import { createTalk } from './talkDesk.js';
import { createWriting } from './writeDesk.js';

const KINDS = ['note', 'episode', 'wish', 'question']; // what these pages read, and what goes with "Forget everything about these rooms"
const HOME = 'internet://home/';

const SOON = 50; // milliseconds: the page has drawn once more before something begins that keeps it waiting

/** @param {{now?:()=>number, toss?:()=>number, later?:(then:()=>void)=>void}} [o] for tests */
export function create(city, { now = Date.now, toss = Math.random, later = (then) => setTimeout(then, SOON) } = {}) {
  const { me } = city, pages = new Map(), voice = voiceOf(city);
  const listener = () => (voice.state === 'ready' ? createListener({ ask: voice.ask }) : byRules);
  /** What all pages of this part have in common. */
  const shared = {
    city, me, now, toss, later, voice, today: () => dayOf(now()), go: (address) => { city.travel.follow(address); },
    library: () => shelfOf(town, me.all('note')), evenings: () => eveningsIn(me.all('episode')), due: () => dayAfter(shared.evenings(), shared.today()), near: () => dayNear(shared.evenings(), shared.today()), nights: createNights(me),
    redraw: () => { for (const { sheet } of pages.values()) if (sheet.open !== false) sheet.redraw(); },
  };
  /** Whoever understands more than the rules do, for a talk that has its own way of reading by rules, or null when the visitor has switched on nobody. */
  shared.hears = () => (voice.state === 'ready' ? listener().hear : null);
  shared.going = createGoing({ me, library: shared.library, listener, now, toss, changed: () => pages.get('rooms/talk')?.sheet.redraw() });

  const parts = [createDesk, createTalk, createEvenings, createChair, createMirror, createWriting].map((make) => make(shared));
  for (const part of parts) {
    const sheet = city.sheet({ title: part.title, address: part.address, draw: part.draw });
    pages.set(part.address.replace(HOME, ''), { ...part, sheet });
  }
  const show = (content, walk) => city.travel.show(city.travel.door('home'), content, { walk });
  /** An evening has an address of its own, and so has the chair opposite: `evenings/<id>` and `evenings/<id>/chair`. Opening one changes nothing. */
  city.travel.inner('home', async (name, { walk }) => {
    const [, id, chair] = name.match(/^evenings\/([^/]+)(\/chair)?$/) ?? [];
    const page = pages.get(chair ? 'evenings/chair' : id ? 'evenings' : name);
    if (!page) return null;
    await loaded;
    if (id && !chair && shared.openEvening(id)) return { ok: true };
    page.opened?.(id);
    return show(page.sheet.content, walk);
  });

  city.home({ order: 1, text: 'What lies before you?', note: 'practise it with people who do not exist', run: () => shared.go(`${HOME}rooms`), draw: pages.get('rooms').onDesk });
  city.home({ order: 2, text: 'Your evenings', note: 'what was said, and what was different', run: () => shared.go(`${HOME}evenings`) });
  voicePage(city);
  city.ui.pages('rooms', [
    { name: 'What lies before you?', line: 'a talk to practise, and the people for it', address: `${HOME}rooms` },
    { name: 'Your evenings', line: 'every talk you have practised, to read again', address: `${HOME}evenings` },
    { name: 'The mirror', line: 'one question about yourself, and what can be said to it so far', address: `${HOME}mirror` },
  ]);
  const loaded = Promise.all(KINDS.map((kind) => Promise.resolve(me.load(kind)).catch((error) => console.warn(`The vault does not say what it has: ${error.message}`))))
    .then(() => { shared.going.restore(); shared.redraw(); });
  for (const kind of KINDS) me.on(kind, shared.redraw);
  for (const way of ['visibilitychange', 'pagehide']) globalThis.addEventListener?.(way, () => shared.going.save()); // whoever closes the page, or turns to another one on a telephone, finds the talk where it was
  voice.on?.(shared.redraw);
  return { pages, shared, loaded, update(_dt, _t, real) { for (const { sheet, update } of pages.values()) if (update && sheet.open) update(real); } };
}
