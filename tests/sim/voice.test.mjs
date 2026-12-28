// What a language model gets to read when it lends the people here its voice, and what of its answer may be said.
import test from 'node:test';
import assert from 'node:assert/strict';
import { offersFor } from '../../sim/offers.js';
import { createPlay } from '../../sim/play.js';
import { castRoom } from '../../sim/room.js';
import { readByRules } from '../../sim/read.js';
import { open, step } from '../../sim/talk.js';
import { askText, factsOf, faultOf, roomText, understood, withoutNames } from '../../sim/voice.js';
import { weave } from '../../sim/weave.js';
import { library as town } from '../../sim/content/library.js';
import { alone, arno, common, learnedScene, nell, theKey, theQuestions } from './smallRoom.mjs';

const piano = town.webs['the-old-piano'];
const lives = Object.values(piano.cast).map(({ life }) => town.lives[life]);
const graph = weave({ webs: [piano], lives, common: town.common });
const bar = (seed, more = {}) => ({ graph, seed, ...more });
/** Nell with something that she keeps to herself. */
const DEBT = { note: 'debt-is-out', is: 'The workshop owes the bank forty thousand.', words: ['forty thousand', 'the bank'] };
const guarded = { ...nell, actor: { talks: 'Short sentences.', known: ['The lathe is older than she is.'], avoids: 'Money.', sounds: ['That lathe will outlive us all.', 'It cost me two hundred, that lamp.'], kept: [DEBT] } };

/** The visitor sits at the table for so many seconds and then says this. */
function said(opening, text, seconds = 30) {
  const play = createPlay(opening);
  if (play.talk.you.at !== 'in') play.does('sits-down');
  for (let i = 0; i < seconds * 2; i++) play.advance(0.5);
  play.begins(text);
  const { move } = readByRules(text, learnedScene(play.talk));
  const steps = offersFor(text, play.talk, { at: play.reading.at, move });
  let now = steps.next();
  while (!now.done) now = steps.next();
  return { play, text, move, offer: now.value };
}
const asked = ({ play, text, offer }) => askText({ talk: play.talk, events: play.events, text, offer });
const REMARKS = ['Who is Walt?', 'I think you should keep it.', 'It would be a shame to lose it.', 'I like the rain.', 'Has anybody asked Margo?', 'You could sell the fridge instead.', 'Four thousand is a lot of money.', 'My gran had one like that.', 'What do you want with a lobby?', 'Put a jar on the bar.', 'Can he play anything else?', 'Beer is beer.'];

test('a written reply that is offered is the line that comes when it is taken, however long the reading took', () => {
  let looked = 0;
  for (let i = 0; i < 36; i++) {
    const opening = bar(`o${i}`), { play, text, offer } = said(opening, REMARKS[i % REMARKS.length], 12 + 7 * (i % 9));
    const { inputs } = play.record();
    for (const [n, { who, point, text: words, move }] of (offer?.replies ?? []).entries()) {
      const again = createPlay(opening, { from: inputs });
      again.begins(text);
      for (let t = 0; t <= n % 4; t++) assert.deepEqual(again.advance(1).filter(({ kind }) => kind === 'line'), [], 'nobody speaks while the words are being read');
      const events = [...again.say(move, { reply: { who, point, text: words } })];
      const answer = () => events.find((event) => event.kind === 'line' && event.who !== 'you');
      for (let t = 0; t < 40 && !answer(); t++) events.push(...again.advance(0.5));
      assert.deepEqual([text, answer()?.who, answer()?.card ?? answer()?.text, answer()?.from], [text, who, words, 'written']);
      looked += 1;
    }
  }
  assert.ok(looked >= 200, `only ${looked} replies were offered`);
});

test('everything that was written for the likeliest meanings is offered, and of the others one line each', () => {
  const { offer, play } = said(bar('full'), "Well, I'd take the money for that old thing.");
  const byMeaning = Map.groupBy(offer.replies, ({ means }) => means), sizes = [...byMeaning.values()].map(({ length }) => length);
  assert.ok(sizes.filter((many) => many > 1).length >= 2 && sizes.slice(6).every((many) => many === 1), sizes.join());
  const sell = byMeaning.get('thinks the piano should be sold');
  assert.deepEqual([...new Set(sell.map(({ who }) => who))].sort(), ['ines', 'margo', 'sunil', 'tobin']);
  assert.equal(new Set(offer.replies.map(({ text, move }) => `${move.reason}${text}`)).size, offer.replies.length);
  assert.match(asked({ play, text: 'x', offer }), new RegExp(`WHO ANSWERS\\n${offer.who[0].toUpperCase()}\\..*\\nHow \\p{L}+ talks: ${play.talk.graph.lives[offer.who[0]].actor.talks.slice(0, 20)}`, 'su'));
});

test('nobody else is asked when the engine knows what to do: a coin, a goodbye, words nobody heard, asking again after a last word', () => {
  const coin = { ...bar('m'), moments: town.moments, room: { moments: [{ id: 'doubted', times: 3 }] } };
  assert.equal(said(coin, 'I think it would be a pity to lose it after forty years.').offer, null);
  assert.equal(said(bar('g'), 'I have to go, good night.').offer, null);
  assert.ok(said(bar('g'), 'The wallpaper is older than I am.').offer);
  const loud = Array.from({ length: 30 }, (_, i) => said(bar(`n${i}`, { room: { noise: 1 } }), 'The wallpaper is older than I am.').offer);
  assert.ok(loud.some((offer) => offer === null) && loud.some(Boolean), 'over the noise only some of it is heard');

  let talk = open(alone(theKey));
  for (let i = 0; i < 3; i++) {
    talk = step(talk, { kind: 'next' }).talk;
    talk = step(talk, { kind: 'say', move: readByRules('Could I have a key?', learnedScene(talk)).move }).talk;
  }
  assert.ok(talk.no, 'the last word has been said');
  talk = step(talk, { kind: 'next' }).talk;
  assert.deepEqual(offersFor('Please, give me the key.', talk).next(), { value: null, done: true });
});

test('almost the words of an example need no second reader', () => {
  assert.ok(said(alone(theKey), 'I could open on Sundays.', 4).offer === null);
  assert.ok(said(alone(theKey), 'My brother is off every seventh day, he would do it.', 4).offer);
});

test('whoever is called by name answers, and somebody who has questions of their own goes on with them', () => {
  for (const name of ['Margo', 'Tobin', 'Sunil', 'Ines']) {
    const { offer } = said(bar(`w${name}`), `${name}, my old teacher used to talk like that.`);
    assert.equal(offer.who[0], name.toLowerCase());
    assert.deepEqual([...offer.who].sort(), ['ines', 'margo', 'sunil', 'tobin']);
  }
  const { offer } = said(alone(theQuestions), 'Because of the smell of the wood.', 4);
  assert.equal(offer.goesOn, true);
  assert.equal(offer.asks, false);
});

test('what the model reads holds nothing that somebody keeps back, until it has been told', () => {
  const secret = /forty thousand|the bank/i;
  const opening = alone(theKey, { lives: [guarded] });
  const now = said(opening, 'How is business these days?', 4);
  assert.doesNotMatch(roomText(now.play.talk) + asked(now), secret);
  assert.match(roomText(now.play.talk), /That lathe will outlive us all\./);
  assert.doesNotMatch(roomText(now.play.talk), /two hundred/, 'a price in a sample line would be told before its time');
  assert.match(asked(said({ ...opening, notes: ['debt-is-out'] }, 'How is business these days?', 4)), /WHAT HAS COME OUT TONIGHT\n- The workshop owes the bank forty thousand\./);
  // The four of the bar: every word by which one would notice.
  const { play, text, offer } = said(bar('k'), 'What a nice evening this is.');
  const all = `${roomText(play.talk)}\n${askText({ talk: play.talk, events: play.events, text, offer })}`;
  for (const { actor } of lives) for (const { words } of actor.kept) for (const word of words) assert.ok(!all.toLowerCase().includes(word.toLowerCase()), word);
});

test('the name of the visitor and what stands on their card go in as gaps, and come back filled', () => {
  const card = { slots: { company: 'Acme Boats', wish: 'a job there' }, you: { name: 'Alex' } };
  assert.equal(withoutNames("I'm Alex, from ACME  boats, and I want a job there.", card), "I'm {you}, from {company}, and I want {wish}.");
  assert.equal(withoutNames('Alexandra knows the Acmed Boatsman.', card), 'Alexandra knows the Acmed Boatsman.', 'only whole words');
  assert.equal(withoutNames('York Boats is in York.', { slots: { town: 'York', company: 'York Boats' }, you: {} }), '{company} is in {town}.', 'the longer name first');
  assert.equal(withoutNames('I want a job at York Boats.', { slots: { company: 'York Boats', wish: 'a job at York Boats' }, you: {} }), 'I want {wish}.');
  const one = said({ ...alone(theKey), slots: card.slots, you: card.you }, 'Alex from Acme Boats needs more light in here.', 4);
  assert.match(asked(one), /THE VISITOR SAYS\n\{you\} from \{company\} needs more light in here\./);
  assert.doesNotMatch(roomText(one.play.talk) + asked(one), /Alex|Acme/);
  assert.match(roomText(one.play.talk), /\{company\}, \{wish\} and \{you\} stand for something that the program puts in/);
  one.play.say(one.move, { reply: { who: 'nell', text: 'Tell {company} to bring a lamp, {you}.', asks: false } });
  for (let i = 0; i < 20; i++) one.play.advance(0.5);
  assert.ok(one.play.events.some(({ text }) => text === 'Tell Acme Boats to bring a lamp, Alex.'));
  assert.doesNotMatch(JSON.stringify(one.play.record().lines.filter(({ who }) => who !== 'you')), /Acme|Alex/);
});

test('a part of the name is the name too, and a word that only looks like it stays a word', () => {
  const card = { slots: { company: 'Acme Boats of Bristol Ltd' }, you: { name: 'José van der Meer' } };
  const out = (text, more = {}) => withoutNames(text, { ...card, ...more });
  assert.equal(out("I'm jose, José's fine."), "I'm {you}, {you}'s fine.");
  assert.equal(out('Meer, as in the sea. Van der Meer.'), '{you}, as in the sea. Van der {you}.');
  assert.equal(out('I work for acme. At Acme we build boats, and Boats is what they call us.'), 'I work for {company}. At {company} we build boats, and {company} is what they call us.');
  assert.equal(out('Do you know the van of the bakery?'), 'Do you know the van of the bakery?');
  // Somebody called like a word, and somebody called like one of the people here.
  const { graph } = said(bar('w'), 'The wallpaper is older than I am.').play.talk;
  const named = (name, text) => withoutNames(text, { slots: {}, you: { name }, graph });
  assert.equal(named('Will Price', "will you play? What price? I'm will. Ask Will, or Price."), "will you play? What price? I'm {you}. Ask {you}, or {you}.");
  assert.equal(named('Walt', "Was Walt a good player? My name is Walt, and I'm walt to my friends."), "Was Walt a good player? My name is {you}, and I'm {you} to my friends.");
  // Somebody whose name has no part that would tell much, or marks inside.
  assert.equal(named('Al', "I'm Al. Al is short for Alfred, and al is no word."), "I'm {you}. {you} is short for Alfred, and {you} is no word.");
  assert.equal(named('Van', "I'm van. Is that your van? Van knows."), "I'm {you}. Is that your van? {you} knows.");
  assert.equal(named('J.P. Smith', 'J.P. Smith here. People say J.P., or Smith.'), '{you} here. People say {you}., or {you}.');
  assert.equal(named("Mary O'Brien", "O’Brien, two words? No, O'Brien. Or Mary."), '{you}, two words? No, {you}. Or {you}.');
  const works = (company, text) => withoutNames(text, { slots: { company }, you: {}, graph });
  assert.equal(works('H&M', 'I sell shirts at H&M. At h&m we close at eight.'), 'I sell shirts at {company}. At {company} we close at eight.');
  assert.equal(works('AT&T Mobility', 'At the office? AT&T, Mobility. At AT&T nobody sings.'), 'At the office? {company}, {company}. At {company} nobody sings.');
  assert.equal(works('EY', 'I am with EY, not with they.'), 'I am with {company}, not with they.');
  // A long name is cut between two words, so that no half of one is left.
  const { you } = castRoom(town.rooms['a-weekday-at-ines'], town, { seed: 'n', card: { name: 'Maximiliane Charlotte Wolfeschlegelsteinhausen' } });
  assert.equal(you.name, 'Maximiliane Charlotte');
});

test('what somebody says about the card goes in without it as well: in the talk so far and among the written replies', () => {
  const web = { ...theKey, points: [{ ...theKey.points[0], says: ['You are the one from {town}.'] }, ...theKey.points.slice(1), { id: 'mondays', who: 'owner', to: 'you', re: ['you:monday'], pull: 50, says: ['Is that how they do it in {town}?'] }] };
  const now = said(alone(web, { slots: { town: 'Porto' } }), 'I come by here at the start of every week, that is my day.', 4);
  assert.match(asked(now), /NELL: You are the one from \{town\}\./);
  assert.match(asked(now), /\d {2}\(can only come on Mondays\) NELL: Is that how they do it in \{town\}\?/);
  assert.doesNotMatch(asked(now), /Porto/);
  // Of two ways to put it the one that was chosen is said, also when there is a gap in it.
  const two = { ...web, points: web.points.map((point) => (point.id === 'mondays' ? { ...point, says: ['Is that how they do it in {town}?', 'In {town} they sleep on Mondays.', 'Mondays in {town}, I see.'] } : point)) };
  for (let i = 0; i < 6; i++) {
    const { play, offer } = said(alone(two, { slots: { town: 'Porto' }, seed: `two${i}` }), 'I come by here at the start of every week, that is my day.', 4);
    const { who, point, move } = offer.replies.find(({ point: id }) => id.endsWith('/mondays'));
    play.say(move, { reply: { who, point, text: 'In {town} they sleep on Mondays.' } });
    for (let t = 0; t < 12; t++) play.advance(0.5);
    assert.ok(play.events.some(({ text }) => text === 'In Porto they sleep on Mondays.'));
  }
});

test('something private that was said before stays in the room', () => {
  const play = createPlay(alone(theKey));
  for (let i = 0; i < 6; i++) play.advance(0.5);
  play.say(readByRules('They found a tumour.', learnedScene(play.talk)).move);
  for (let i = 0; i < 40; i++) play.advance(0.5);
  const offer = { replies: [], who: ['nell'], asks: true, goesOn: false, near: false, after: play.talk };
  const text = askText({ talk: play.talk, events: play.events, text: 'Could I have some water?', offer });
  assert.doesNotMatch(text, /tumour/);
  assert.match(text, /\(the visitor says something private\)/);
});

test('what was told long ago is still known, and what stands in the talk is not told twice', () => {
  const events = Array.from({ length: 24 }, (_, i) => ({ kind: 'line', who: 'nell', text: `This is line ${i}.`, ...([2, 20].includes(i) ? { tells: 'something' } : {}), ...(i === 3 ? { final: true } : {}) }));
  const offer = { replies: [], who: ['nell'], asks: true, goesOn: false, near: false, after: open(alone(theKey)) };
  const long = askText({ talk: open(alone(theKey)), events, text: 'Well.', offer });
  assert.match(long, /WHAT HAS COME OUT TONIGHT\n- NELL: This is line 2\.\n- NELL: This is line 3\.\n\nTHE TALK SO FAR\nNELL: This is line 8\./);
  assert.equal(long.split('This is line 20.').length, 2);
  const words = asked(said(bar('long'), 'The wallpaper is older than I am.', 100));
  const spoken = words.split('THE TALK SO FAR\n')[1].split('\n\n')[0].split('\n');
  assert.ok(spoken.length >= 14 && spoken.length <= 17, `${spoken.length} lines`);
  const all = words.split('\n').filter((line) => /^(?:- )?[A-Z]+: /.test(line)).map((line) => line.replace(/^- /, ''));
  assert.equal(new Set(all).size, all.length);
});

test('an answer is one of the numbers or a line for somebody who is there, and anything else is none', () => {
  const offer = { replies: [{ text: 'a' }, { text: 'b' }] }, lives = { margo: { id: 'margo', name: 'Margo' }, 'mr-pell': { id: 'mr-pell', name: 'Mr. Pell' } };
  const heard = new Map([['x', { key: 'x', web: 'w', means: 'likes it' }], ['y', { key: 'y', web: 'w' }], ['z', { key: 'z', web: 'common', means: 'says hello' }], ['g', { key: 'g', web: 'common', act: 'close', means: 'wants to go' }], ['v', { key: 'v', web: 'w', means: 'hates it' }]]);
  const read = (text) => { const told = understood(text, offer, { lives, heard, webs: ['w'] }); return told && !told.said ? Object.fromEntries(Object.entries(told).filter(([key]) => key !== 'said')) : told; };
  for (const text of ['2', '2.', ' 2) ', '#2', '**2**', '2  MARGO: b', '2  (says hello) MARGO: b', '2\nbecause it fits']) assert.equal(read(text)?.reply?.text, 'b', text);
  for (const text of ['MARGO: Never mind.', '**MARGO:** Never mind.', 'Margo: "Never mind."', 'margo : Never mind.\n(softly)']) assert.deepEqual(read(text), { who: 'margo', text: 'Never mind.' }, text);
  assert.deepEqual(read('MR. PELL: Good evening.'), { who: 'mr-pell', text: 'Good evening.' });
  for (const text of ['', '7', '0', 'WALT: Boo.', 'Never mind.', 'I would answer with 2', '22', 'MARGO:', '2 lamps are broken', 'SAID: S1', 'SAID: -\nNever mind.', '2\nSAID: S1\nMARGO: b'].slice(0, -1)) assert.equal(read(text), null, text);
  const keys = (text) => read(text).said.map(({ key }) => key);
  assert.deepEqual(keys('SAID: S1\n2'), ['x']);
  assert.deepEqual(keys('**SAID:** S3, s2, S3\nMARGO: Never mind.'), ['v', 'g'], 'what the subjects listen for, and a goodbye; not what has no words for its meaning, and not a hello');
  assert.deepEqual(keys('SAID: -\n2'), []);
  assert.deepEqual(keys('SAID: S9 S0 4\n2'), [], 'nothing that is not on the list');
});

test('a line of the model is refused when it invents, tells, decides, or does not sound like a table', () => {
  const now = said(alone(theKey, { lives: [guarded], slots: { company: 'Acme Boats' }, you: { name: 'Alex' } }), 'My neighbour Vera has two cats, on Mondays they come at 7. Not on a Saturday.', 4);
  const given = `${factsOf(now.play.talk)}\n${asked(now)}`;
  const fault = (text, more = {}) => faultOf({ who: 'nell', text }, { talk: now.play.talk, offer: { ...now.offer, ...more }, given });
  const fine = ['Cats. Then you have no mice.', 'Vera again. She never closes a door.', 'Two is company.', "Ask {company}, not me.", 'You brought me cats, {you}?', "I'd have thought more of them.", 'Cheddar. They like that.', 'Trouble is, they stay.', "You've brought them, then?", 'Unless they catch mice.', 'That lathe has seen worse than cats.', 'On a Monday. They know the fish van.', 'Saturdays they sleep.'];
  for (const text of fine) assert.equal(fault(text), null, `${text} → ${fault(text)}`);
  const refused = [
    ['...', /nothing is said/], [Array(31).fill('cat').join(' '), /31 words/], ['She said "no" to me.', /marks/], ['Look at www.cats.com', /marks/], ['(laughs) Cats.', /marks/],
    ['How can I help you with the cats?', /assistant/], ["That's a great question.", /assistant/], ['Good for you. The bank would like cats.', /"the bank" is kept back/], ['I owe forty thousand, what are cats to me?', /kept back/],
    ['Tell {town} about it.', /gap/], ['Tell {company about it.', /gap/], ['I had nine of them once.', /"nine" was never said/], ['Come on Thursday, then.', /"Thursday" was never said/], ['There were 14 in the yard.', /"14"/],
    ['Walter had cats.', /nobody here knows "Walter"/], ['My sister Petra has some.', /nobody here knows "Petra"/], ["Cats. Walter's were black.", /nobody here knows "Walter"/], ['Ask Mrs. Collins, she has nothing but cats.', /nobody here knows "Mrs"/], ['You can have it, then.', /decides/], ["That's a deal.", /decides/], ["You've convinced me.", /decides/], ["I'll give you one.", /decides/],
  ];
  for (const [text, why] of refused) assert.match(String(fault(text)), why, text);
  assert.equal(fault('No, they come for the milk.'), null, 'a no to something that nobody asked for decides nothing');
  assert.match(String(fault('No, not today.', { move: { act: 'request' } })), /decides/);
  assert.match(String(fault('Friday it is.', { move: { act: 'request' } })), /never said/);
  assert.match(String(fault('Two it is.', { move: { act: 'request' } })), /decides/);
  assert.match(String(fault('Cats.', { near: true })), /only what was written/);
});

test('whoever has nothing to decide may say yes and no', () => {
  const now = said({ webs: [theKey], lives: [nell, arno], common, seed: '1' }, 'Is that saw still any good?', 3);
  const given = `${factsOf(now.play.talk)}\n${asked(now)}`;
  const fault = (who, text) => faultOf({ who, text }, { talk: now.play.talk, offer: { ...now.offer, move: { act: 'request' } }, given });
  assert.equal(fault('arno', 'No, not with that saw.'), null);
  assert.match(String(fault('nell', 'No, not with that saw.')), /decides/, 'she has the key');
});
