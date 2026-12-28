// Public profiles one meets in the street, and the page at home about them. round.js chooses and asks, street.js walks, card.js and home.js write.
import { Group } from 'three/webgpu';
import { drawCard, titleOf } from './card.js';
import { drawHome } from './home.js';
import { keyOf } from './address.js';
import { createKeep } from './keep.js';
import { createRound } from './round.js';
import { createStreet } from './street.js';

const HOME = 'internet://home/people';

/** @param {object} city docs/FEATURES.md  @param {{street?:Function}} made tests bring their own street */
export async function create(city, { street: build = createStreet } = {}) {
  const { me, ui, travel } = city, keep = createKeep(me), paper = { typed: '', news: '', open: null }, card = { key: null, news: '' }, stage = { street: null };
  const round = createRound({ ask: city.ask, keep, changed: () => changed() });
  let quiet = false, last = 0;

  // ---- the card about one figure ----
  const one = () => round.find(card.key), quotes = new Map(); // what the program would choose stays the same as long as the profile does
  const chosen = (key) => { const at = round.known(key)?.at; if (quotes.get(key)?.at !== at) quotes.set(key, { at, quote: round.quote(key) }); return quotes.get(key).quote; };
  const slip = city.sheet({
    title: () => (one() ? titleOf(one()) : 'Gone'), address: HOME, closed: () => { card.key = null; stage.street?.hold(null); },
    draw: (k) => (one() ? drawCard(k, { one: one(), chosen: chosen(card.key), good: keep.good(card.key), news: card.news, now: Date.now() }, {
      mark: async (post) => { const key = card.key; card.news = ''; const no = await keep.mark(key, post?.id ?? null); card.news = typeof no === 'string' ? no : ''; slip.redraw(); },
      page: () => page(card.key), never: () => never(card.key), whom: () => { ui.card(null); travel.follow(HOME); },
    }) : [k.p('This figure is not in the street any more.')]),
  });
  function open(key) { if (!round.find(key)) return; Object.assign(card, { key, news: '' }); stage.street?.hold(key); slip.redraw(); ui.card(slip.card); }
  function page(key) { const { profile } = round.find(key) ?? {}; if (profile?.url) travel.follow(profile.url); else if (profile) ui.tell(`${profile.name} is invented, so there is no page to go to.`); }
  async function never(key) {
    const c = round.find(key);
    if (!c) return;
    if (card.key === key) ui.card(null);
    const no = await keep.never(c.person);
    ui.tell(no || `${c.profile.name} does not come again. You can take that back at ${HOME}.`);
  }

  // ---- the page at home ----
  const sheet = city.sheet({
    title: 'Whom you meet', address: HOME,
    draw: (k) => drawHome(k, { today: round.here(), added: keep.added().filter((p) => !round.sent(p)), away: keep.away(), counts: round.counts, from: round.from, busy: round.busy, trouble: round.trouble, off: keep.off, ...paper, profile: round.known }, {
      type: (text) => { paper.typed = text; },
      add: async (text) => {
        if (quiet) return;
        quiet = true;
        try {
          const { no, key } = await keep.add(text ?? paper.typed);
          Object.assign(paper, no ? { news: no } : { news: 'Added. The profile is being read.', typed: '', open: { key, what: 'known' } });
          sheet.redraw();
          if (key) { const answer = await round.look(key); paper.news = !answer || answer.away === 'failed' ? `Added, but the profile could not be read. ${answer?.words ?? ''}` : answer.away ? `This profile ${answer.words}. So nobody walks here for it.` : `Added. ${answer.name} may cross your way from now on.`; await round.again(); }
        } finally { quiet = false; sheet.redraw(); }
      },
      remove: (person) => { Object.assign(paper, { open: null, news: `${person.name} is off your list. What was read today is deleted by tomorrow.` }); round.forget(keyOf(person)); keep.remove(keyOf(person)); },
      again: keep.comeAgain,
      show: (key, what) => { paper.open = paper.open?.key === key && paper.open.what === what ? null : { key, what }; if (paper.open && !round.known(key)) round.look(key).then(() => sheet.redraw()); sheet.redraw(); },
      never,
      turn: keep.turn,
    }),
  });
  travel.inner('home', (name, { walk }) => (name === 'people' ? travel.show(travel.door('home'), sheet.content, { walk }) : null));
  ui.pages?.('people', [{ name: 'Whom you meet', line: 'Public profiles that walk through the city', address: HOME }]);
  city.home({ text: 'Whom you meet', note: 'public profiles in the street', run: () => travel.follow(HOME) });

  function changed() {
    stage.street?.set(round.here());
    if (card.key) slip.redraw();
    sheet.redraw();
  }
  // The vault says that something has changed, not what: other parts keep notes there as well.
  let before = '';
  const kept = () => { const state = keep.state(); if (state === before) return; before = state; if (card.key) slip.redraw(); if (!quiet) round.again(); };
  for (const kind of ['person', 'rule', 'note']) me.on(kind, kept);

  const group = new Group();
  group.name = 'people'; group.userData.bake = false;
  // Bodies and clothes take a moment. Neither the city nor the page at home waits for them, or needs them.
  const failed = (error) => console.warn(`people: ${error.stack || error}`);
  keep.ready().then(() => { before = keep.state(); return round.start(); }).catch(failed);
  build({ city, open, act: (key, id) => (id === 'page' ? page(key) : never(key)), good: (key) => { const id = keep.good(key); return id ? round.find(key)?.profile.posts.find((p) => p.id === id) ?? null : null; } })
    .then((street) => { stage.street = street; group.add(street.group); street.set(round.here()); }).catch(failed);
  return {
    group, round, stage,
    update(dt, t) {
      stage.street?.update(dt, t);
      if (t - last > 20) { last = t; round.walked(); round.tick(); }
    },
  };
}
