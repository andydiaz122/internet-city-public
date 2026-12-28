// internet://home/worlds, the visitors' book: which worlds there are for this visitor, what each of them has seen, and who they have met there.
import { cleanCard, goesAlong, LIMITS, readWorldAddress } from '../protocol.js';
import { DEFAULT_LOOK } from '../../../src/people/outfit.js';
import { said } from '../acquaintances.js';
import { alongIn, clothesIn, dayOf, lookOn, peopleAre, sameLook, timeOf } from '../card.js';

export const ADDRESS = 'internet://home/worlds';
const MANY = 12; // people named one by one

/** @param {object} city see docs/FEATURES.md  @param {{going:object, street:object, met:object}} o  street: { people, unseen }; met: see acquaintances.js */
export function createWorldsPage(city, { going, street, met }) {
  const { me, memory } = city;
  // What is written on the paper and not in the vault: the address being typed, the card being written, a question that waits for an answer.
  let typed = '', looked = null, asking = null, news = { text: '', at: 'top' }, view = '', draft = null, changing = false, leaving = null, failed = null, shown = null, naming = true; // naming: the world is told whom the visitor keeps as a friend there
  const known = () => me.all('world').filter(({ value }) => !value.left), left = () => me.all('world').filter(({ value }) => value.left);
  const worn = () => memory.get('look') || DEFAULT_LOOK;
  const card = () => cleanCard({ name: draft?.name ?? memory.get('name'), look: worn(), line: draft?.line ?? '' });
  /** Something else is on the paper than before: then it is read from the top. */
  function redraw() {
    const now = going.at.state === 'out' ? (looked ? 'card' : 'worlds') : going.at.state === 'connecting' ? 'way' : 'in', turned = now !== view;
    view = now;
    sheet.redraw();
    if (turned) queueMicrotask(() => { sheet.content.element().scrollTop = 0; });
  }
  /** at: where on the paper the answer belongs, which is where the question was */
  const say = (text, at = 'top') => { news = { text, at }; redraw(); };
  const answer = (k, at) => (news.at === at && (news.text || at === 'top') ? k.news(news.text) : at === 'top' && k.news(''));

  function look(address = typed, from = 'top') {
    const at = readWorldAddress(address);
    if (at.sorry) return say(at.sorry, from);
    asking = at.address; looked = null;
    going.ask('look', { address: at.address }).then((ok) => { if (!ok) { asking = null; say('Your own city does not answer. Reload the page.', from); } });
    return say(`Asking ${at.name} …`, from);
  }
  function write(entry) { const before = entry?.value.card; draft = { name: before?.name ?? memory.get('name') ?? '', line: before?.line ?? '' }; }
  const goIn = (how) => { const { address } = looked, mine = card(), walks = how === 'walk', { friends } = goesAlong(me.all('met'), address); looked = null; typed = ''; say(''); going.enter(address, how, walks ? mine : null, walks && naming ? friends : []); draft = null; };
  /** An entry about somebody, and the sentence that says what comes of it. */
  async function keep(key, person, what, on) {
    const { at } = going, here = at.state !== 'out' && (person.world ?? at.address) === at.address;
    const kept = await met.set({ key, name: person.name, line: person.line, world: person.world }, what, on);
    say(said(what, on, { name: person.name, world: here ? at.name : undefined, kept }));
  }

  // ---- the parts of the paper ----
  const writing = (k) => [
    k.field({ label: 'Your name there', value: draft.name, most: LIMITS.name, hint: 'Any name you like. Without one you are called Visitor and a number.', onInput: (text) => { draft = { ...draft, name: text }; redraw(); } }),
    k.field({ label: 'One sentence about you, if you like', value: draft.line, most: LIMITS.line, hint: `People read it when they turn to you. ${LIMITS.line} letters at most.`, onInput: (text) => { draft = { ...draft, line: text }; redraw(); } }),
  ];
  const cardOf = (k, { name, look: clothes, line }) => [k.p(k.strong(name || 'Visitor')), line && k.p(line), k.p(`${clothesIn(clothes)}. Your figure: its shape, height and build, and its colours.`)];
  const outside = (k) => [
    k.p(k.strong('And while you are there: '), 'where you walk, so also which houses you go up to; when you wave; what you say; on whom you shut a door; and your internet address, as with every website.'),
    k.p(k.strong('By what it knows you again: '), 'a key that your city has made for this world and shows to no other.'),
    k.p(k.strong('If a club of yours uses this world: '), 'your city leaves and fetches closed envelopes there by itself, also when you are not in it, under another key than the one on your card.'),
    k.p(k.strong('What stays here: '), 'what you read in a house, your goals, your answers, your files, the picture of your face, and whom you want to hear no more of.'),
  ];
  /** Whom the visitor knows there goes along with the card: only what they have entered themselves, and only people from this world. */
  function along(k) {
    const { friends, shut } = goesAlong(me.all('met'), looked.address), words = alongIn({ friends: naming ? friends.length : 0, shut: shut.length }, true);
    return [
      words && k.p(k.strong('And whom you know there: '), `${words}.`),
      friends.length > 0 && k.check({ label: 'Tell it whom I keep as a friend there', on: naming, note: 'For this visit. Without it you may come into another street than they.', onChange: (on) => { naming = on; redraw(); } }),
      shut.length > 0 && k.small('The doors you have shut always go along: otherwise they would stand open.'),
    ];
  }
  /** What one can do, one thing to a line, and what comes of it. */
  const ways = (k, ...list) => k.list(list.filter(Boolean).map(([text, run, note]) => [k.link(text, run), note && ['  ', k.quiet(note)]].flat().filter(Boolean)));

  const meeting = (k) => [
    k.large('Nobody else is in your city: it runs on your computer. The people in the streets are extras.'),
    k.p('To meet others, go into a world. That is a small meeting place on the internet which somebody runs. Everybody in it walks through these same streets, and you see and hear each other.'),
    k.field({ label: 'Address of a world', value: typed, placeholder: 'city.example', most: 200, onInput: (text) => { typed = text; }, onEnter: (text) => look(text) }),
    ways(k, ['Look who is there', () => look(), 'The world sees your internet address, as every website does, and nothing else of you.']),
    answer(k, 'top'),
    k.small('There is no list of worlds, because nobody keeps one. You get an address from somebody you know, or you open a world yourself: what it takes stands at the end of this page.'),
  ];
  const preview = (k) => [
    k.large(k.strong(looked.name), ` at ${readWorldAddress(looked.address).name}`),
    k.p(`${peopleAre(looked.people)} there just now.${looked.unseen ? ` ${lookOn(looked.unseen, looked.people > 0)}` : ''} This world says that it keeps nothing about people, and closed envelopes of clubs for ${looked.days} days. Nobody can check that from outside, so say there what you would say in the street.`),
    k.columns([k.heading('Write your card'), ...writing(k)], [k.heading('What this world gets'), ...cardOf(k, card()), ...along(k), ...outside(k)]),
    answer(k, 'top'),
    ways(k,
      ['Send this card and go in', () => goIn('walk')],
      ['Go in without a card', () => goIn('look'), 'Then this world gets your internet address and nothing else. Nobody sees you, and you see the others as grey shapes without names. They are told how many look on like that.'],
      ['Not now', () => { looked = null; draft = null; say(''); }]),
  ];

  function inside(k) {
    const { at } = going, { name = 'this world', how } = at, walks = how === 'walk', others = street.people;
    if (at.state === 'connecting') return [k.large(`On the way into ${readWorldAddress(at.address).name} …`), ways(k, ['Stay out', () => going.out()])];
    const shownCard = at.card, changed = walks && shownCard && !sameLook(shownCard.look, worn());
    return [
      k.large('You are in ', k.strong(name), walks ? `, as ${shownCard?.name || 'a visitor without a name'}.` : ', without a card.'),
      at.state === 'lost' && k.p(at.message),
      k.p(others.length ? `${peopleAre(others.length)} in your street${walks ? '' : others.length === 1 ? ', as a grey shape' : ', as grey shapes'}.` : 'Nobody else is in your street just now. You can walk on: whoever comes is announced.', street.unseen > (walks ? 0 : 1) ? ` ${lookOn(street.unseen - (walks ? 0 : 1), others.length > 0)}` : ''),
      walks && k.list(others.slice(0, MANY).map((p) => [k.strong(p.name), p.line && ` ${p.line}`, '  ', met.is(p.key, 'friend') ? k.quiet('a friend') : k.link('Keep as a friend', () => keep(p.key, p, 'friend', true)), met.is(p.key, 'muted') && k.quiet(', of whom you hear nothing')])),
      others.length > MANY && walks && k.small(`And ${others.length - MANY} more.`),
      walks && k.small(city.ui.touch ? 'What you say is heard within 12 metres. When you stand before somebody, the words under their name let you hear no more of them, shut the door between you two, or keep them as a friend.'
        : 'T talk, heard within 12 metres. G wave. When you stand before somebody, 1 lets you hear no more of them, 2 shuts the door between you two, 3 keeps them as a friend.'),
      changed && k.p('You wear other clothes than on your card. The others see the old ones. ', k.link('Send the new card', () => { going.wear(cleanCard({ ...shownCard, look: worn() })); say('The others see your new clothes.'); })),
      walks && changing && k.columns([...writing(k), ways(k, ['Send this card', () => { going.wear(card()); changing = false; draft = null; say('The others see your new card.'); }], ['Leave it as it is', () => { changing = false; draft = null; redraw(); }])], [k.p('What the others get:'), ...cardOf(k, card())]),
      answer(k, 'top'),
      leaving === at.address ? goodbye(k, at.address, name) : ways(k,
        walks && !changing && ['Change your card', () => { draft = { name: shownCard?.name ?? '', line: shownCard?.line ?? '' }; changing = true; redraw(); }],
        walks ? ['Walk on without a card', () => { changing = false; say(''); going.enter(at.address, 'look', null); }, 'You vanish for the others, and they become grey shapes.'] : ['Show a card', () => { const { address } = at; going.out(); look(address); }, 'Then the others see you, and you see who they are.'],
        ['Step out for now', () => { say(''); going.out(); }, `${name} forgets you as soon as you are out.`],
        ['Leave for good', () => { leaving = at.address; say(''); }, 'With a receipt, and a new key should you ever come back.']),
    ];
  }
  const goodbye = (k, address, name) => k.box(
    k.p(`${name} gets a signed "forget me" and answers with a signed receipt, which you keep. Your key for this world is thrown away: if you come back, you are a stranger there.`),
    ways(k,
      ['Leave for good', () => { say(`Waiting for the receipt of ${name} …`, address); going.ask('forget', { address }); }],
      failed === address && ['Leave without a receipt', () => { going.ask('forget', { address, without: true }); }, 'Your key is thrown away all the same.'],
      ['Stay', () => { leaving = failed = null; say(''); }]),
    answer(k, address));

  const worlds = (k) => { const list = known().filter(({ id }) => id !== going.at.address || going.at.state === 'out'); return list.length > 0 && [k.heading('Worlds you have been in'), ...list.map(({ id, value }) => k.box(
    k.p(k.strong(value.name), ` ${readWorldAddress(id).name || id}. `, value.how === 'look' || !value.card ? 'It has seen no card of you.' : ['It has seen: ', value.card.name || 'no name', value.card.line ? `, "${value.card.line}"` : '', `, ${clothesIn(value.card.look).toLowerCase()}`, `. Last there on ${dayOf(value.last)}.`]),
    leaving === id ? goodbye(k, id, value.name) : [ways(k, ['Go in', () => look(id, id)], ['Leave for good', () => { leaving = id; say(''); }]), answer(k, id)]))]; };
  const people = (k) => { const list = met.all().filter(({ value }) => value.friend || value.muted || value.shut); return list.length > 0 && [k.heading('People'), k.list(list.map(({ id, value }) => [k.strong(value.name), ' ', k.quiet(known().find((w) => w.id === value.world)?.value.name ?? 'a world you have left'), ' ',
    ...[value.shut && ['The door is shut, for both of you. ', k.link('Open it', () => keep(id, value, 'shut', false))], !value.shut && value.muted && ['You hear nothing of them. ', k.link('Hear them again', () => keep(id, value, 'muted', false))], !value.shut && !value.muted && ['A friend: you come into the same street. ', k.link('Not any more', () => keep(id, value, 'friend', false))]].filter(Boolean).flat()])), list.some(({ value }) => value.shut) && k.small('A door is shut on the key with which somebody came. Whoever comes back as a stranger, or looks on without a card, is not recognised: that no world can prevent.')]; };
  const receipts = (k) => { const list = left(); return list.length > 0 && [k.heading('Left for good'), ...list.map(({ id, value }) => k.box(k.p(k.strong(value.name), ` on ${dayOf(value.left)}. `, value.receipt ? `It has signed on ${timeOf(value.receipt.at)} that it has forgotten you: your card, your place in the street and the doors you shut. Closed envelopes of clubs go after ${value.receipt.days} days. It cannot open them; whoever runs it could note from which internet address they came. ` : 'Without a receipt, so whether it has forgotten you nobody can say. ',
    ), ways(k, value.receipt && [shown === id ? 'Put the receipt away' : 'Show the receipt', () => { shown = shown === id ? null : id; redraw(); }], ['Take this out of your city', () => me.remove('world', id)]),
    shown === id && value.receipt && [k.small('Word for word, as the world has signed it:'), k.quote(value.receipt.said), k.small(`Its signature: ${value.receipt.sign}. Your city has checked it against the key this world had when you came.`)]))]; };
  const own = (k) => [k.heading('A world of your own'), k.p('Anybody can open one: one program, no accounts. On this computer it takes one line in the folder of the city:'), k.quote('node features/worlds/world.mjs --name "The Corner"'), k.p('Then ', k.link('127.0.0.1:8790', () => look('127.0.0.1:8790', 'own')), ' is its address, for this computer alone. How others can come in is written in features/worlds/README.md.'), answer(k, 'own'),
    k.p('If you have a website, you can say what its house in this city looks like: ', k.link('a house for your website', `${ADDRESS}/house`), '.')];

  const sheet = city.sheet({
    title: 'Other people', address: ADDRESS,
    draw: (k) => [...(going.at.state !== 'out' ? inside(k) : looked ? preview(k) : meeting(k)), worlds(k), people(k), receipts(k), !looked && own(k)].flat().filter(Boolean),
  });
  return {
    sheet, redraw, look,
    /** What our own server has to say about it. */
    tell(message) {
      if (message.type === 'looked' && message.address === asking) {
        asking = null;
        if (!message.name) return say(message.message, news.at);
        looked = message; naming = true; news = { text: '', at: 'top' };
        write(me.all('world').find(({ id }) => id === message.address));
      }
      if (message.type === 'left') { if (message.receipt || message.message === 'You left without a receipt.') { leaving = failed = null; shown = message.receipt ? message.address : null; news = { text: '', at: 'top' }; } else { failed = message.address; return say(message.message, message.address); } }
      if (message.type === 'trouble') return say(message.message);
      return redraw();
    },
    /** The visitor is somewhere else now. */
    moved({ state, message }) { if (state === 'in') { news = { text: '', at: 'top' }; looked = null; } if (state === 'out') { changing = false; if (message) news = { text: message, at: 'top' }; } redraw(); },
  };
}
