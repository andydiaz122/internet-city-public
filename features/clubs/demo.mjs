// What the invented visitor of the demo has: a club of their own with somebody waiting at the door, a seat in another one, and an
// invitation to a third whose gate is still shut. Of the three at the door one has claimed something that nobody has looked at yet, one
// something that was seen, and one something that is not so. Nobody here exists. These clubs have no keys, so nothing of them can leave the computer.
import { openTable, say, sit } from './table.js';

const HOUR = 3_600_000, DAY = 24 * HOUR;
const ME = { id: 'robin', name: 'Robin Vale' }, MARA = { id: 'mara', name: 'Mara Made-Up' }, BEN = { id: 'ben', name: 'Ben Nobody' }, THEO = { id: 'theo', name: 'Theo Nowhere' }, ANNA = { id: 'anna', name: 'Anna Imagined' };
const member = (person, since) => ({ ...person, key: null, since });

/** Lets each of them say something, in the order of the times. What the table does not take is left out. */
function talk(table, turns) {
  return turns.reduce((state, [who, at, text]) => { const { table: next, refused } = say(state, who, text, at); return refused ? state : next; }, table);
}
/** @param {number} now  @returns {object[]} entries for the vault */
export function demo(now) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', book = 'one-book-slowly-d3m001', council = 'item-seven-on-the-agenda-d3m002', night = 'ward-at-night-d3m003', begun = now - 2 * DAY;
  const bookClub = { id: book, zone, name: 'One Book, Slowly', host: ME.id, deputy: null }, councilClub = { id: council, zone, name: 'Item Seven on the Agenda', host: THEO.id, deputy: null };
  let one = openTable({ id: `${book}.1`, club: bookClub, subject: 'Readers of long novels, one chapter a week', question: 'Middlemarch, chapter 10: What does Dorothea think she is marrying?', starter: ME, at: begun });
  one = sit(sit(one, MARA, begun + HOUR).table, BEN, begun + 2 * HOUR).table;
  one = talk(one, [
    [MARA, begun + 3 * HOUR, 'A library, I think. She has never been let near one, and here comes a man who seems to be made of books. What he is like at breakfast she does not ask.'],
    [BEN, begun + 5 * HOUR, 'I read it the other way round: she wants to be of use, and he is the only one who has ever said that he has work for her. It is not even flattery. He does need somebody to copy things.'],
    [MARA, begun + 28 * HOUR, 'That is what frightens me about the chapter. Both of them tell the truth, and neither hears what the other one has said.'],
  ]);
  let two = openTable({ id: `${council}.1`, club: councilClub, subject: 'People who read the papers of their town council', question: 'Who decided that the footbridge is closed, and in which paper does it stand?', starter: THEO, at: begun - DAY });
  two = sit(sit(two, ANNA, begun - DAY + HOUR).table, ME, begun - DAY + 2 * HOUR).table;
  two = talk(two, [
    [THEO, begun - DAY + 3 * HOUR, 'Item seven of the meeting in autumn. It is called “measures of traffic safety”, and the bridge comes on page four, in a table.'],
    [ME, begun + HOUR, 'I have found the report the table quotes. It asks for a new handrail. It says nothing about closing.'],
    [ANNA, begun + 30 * HOUR, 'Then the question for the meeting is short: which sentence of the report did you follow? I can go on Thursday.'],
  ]);
  const club = (id, name, about, rule, alone, more) => ({ id, name, about, rule, zone, times: 'hourly', deputy: null, me: ME.id, world: null, invitations: [], answered: [], wordsRead: null, alone, ...more });
  const text = (about, yes = 1) => ({ proof: 'written-answer', with: { yes, about } });
  const stands = (id, name, hours, about, seen, words) => ({ id, key: null, secret: '', at: now - hours * HOUR, name, fine: true, code: '', knows: '', words, claims: [{ proof: 'code-own-website', about, key: null, signature: null, seen: seen && { at: now - HOUR, ...seen } }] });
  return [
    { kind: 'club', source: 'clubs', id: council, at: begun - DAY, value: club(council, councilClub.name, two.subject, text('three lines: which item, where it stands, what follows from it'), '', { role: 'guest', since: begun - DAY, host: THEO.id, garden: 3, members: [member(THEO, begun - 40 * DAY), member(ANNA, begun - 12 * DAY), member(ME, begun - DAY)], seen: begun + 4 * HOUR }) },
    { kind: 'club', source: 'clubs', id: book, at: begun, value: club(book, bookClub.name, one.subject, { all: [text('100 words on the chapter of this week'), { proof: 'code-own-website' }] }, 'A reading diary, one page for each chapter. The next reader finds it on the table.', {
      role: 'founder', since: begun - 20 * DAY, host: ME.id, garden: 2, members: [member(ME, begun - 20 * DAY), member(MARA, begun - 9 * DAY), member(BEN, begun - 5 * DAY)], seen: now, wordsRead: { name: MARA.name, at: begun - 9 * DAY },
    }) },
    { kind: 'note', source: 'clubs', id: `clubs-door:${book}`, at: now - 2 * HOUR, value: { club: book, door: [
      stands('ines', 'Ines Invented', 5, 'ines.example', { ok: true, how: 'The code stood in the first page of the website', facts: { host: 'ines.example' }, mark: 'invented' }, 'Chapter 10 is the first one in which everybody talks about the wedding and nobody about the marriage. The dinner guests see it at once and say it to each other in the corners. I should like to know whether she hears them and does not want to have heard. There is one place, near the end, where I believe she does.'),
      stands('karl', 'Karl Fictitious', 3, 'karl.example', null, 'I read slowly and keep a diary of it on my own pages. What stays with me from this chapter is the ring and the bracelet: she takes them and keeps giving reasons for it, and nobody has asked her for one.'),
      stands('lena', 'Lena Unreal', 2, 'lena.example', { ok: false, why: 'The code does not stand on lena.example, neither in the file nor in the first page.' }, 'She thinks she is marrying a great work. Nobody has told her that it consists of notes, and he does not say so either.'),
    ] } },
    { kind: 'table', source: 'clubs', id: council, at: begun, value: { club: council, state: two, deeds: [], read: {}, unsent: [] } },
    { kind: 'table', source: 'clubs', id: book, at: begun, value: { club: book, state: one, deeds: [], read: {}, unsent: [] } },
    { kind: 'note', source: 'clubs', id: `clubs:${night}`, at: now - DAY, value: { id: night, state: 'invited', at: now - DAY, garden: 5, invitation: { v: 1, club: night, name: 'Ward at Night', about: 'People who look after a ward at night', question: 'What do you write into the hand-over that nobody asks for?', by: 'Olga Imaginary', world: null, secret: '', until: now + 13 * DAY, host: 'olga', key: '', rule: { all: [{ proof: 'dkim-mail', with: { domains: ['clinic.example'] } }, { proof: 'member-vouching', with: { vouchers: 1 } }] } } } },
    { kind: 'proof', source: 'clubs', id: 'code-own-website robin.example', at: now - 10 * DAY, value: { what: 'The website robin.example is yours', with: 'code-own-website', how: 'The code stood in a file of the website', code: 'QWERTZASDFGHJKLM', at: now - 10 * DAY, until: now + 170 * DAY, receipt: 'robin.example/.well-known/city-door.txt', about: 'robin.example', facts: { host: 'robin.example' } } },
  ];
}
