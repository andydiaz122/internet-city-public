// internet://registry/clubs: the clubs of the visitor, the invitations they have, and which club stands at which gate.
import { sentence } from '../sayings.js';
import { addressOf, clubsOf, hasNews, seenBy, waysOf } from '../state.js';
import { GAP, dayWords, draft, run } from './kit.js';

const WAY = { invited: 'you are invited', asked: 'you have knocked, the host has not answered yet', no: 'the answer was no' };

export function drawClubs(k, desk) {
  const { me, line, follow } = desk, form = draft(desk, 'paste', () => ({ text: '' })), clubs = clubsOf(me), ways = waysOf(me), now = desk.clock();
  const placed = new Map([...desk.placed()].map(([gate, one]) => [one.id, gate]));
  const gate = (id, name) => k.choice({ label: `${name} stands at gate`, options: [1, 2, 3, 4, 5, 6].map((n) => ({ id: n, name: String(n) })), value: placed.get(id) ?? null, onPick: (n) => run(desk, form, 'place', { club: id, garden: n }) });
  const paste = async () => { const answer = await run(desk, form, 'paste', { text: form.text }, 'The invitation is here. Read what the club asks for, then knock.'); if (answer) { form.text = ''; desk.redraw(); follow(addressOf(answer.club)); } };
  return [
    k.p('A club is a few people, one table and one question at a time. It has a rule that everybody can read at its gate, and a person who says yes or no. What is said inside can be read only inside.'),
    k.heading('Your clubs'),
    !clubs.length && !ways.length && k.p('You do not belong to a club yet. ', k.link('Found one', 'internet://registry/found'), ', or ask somebody who belongs to one for an invitation.'),
    clubs.map((club) => k.box(
      k.p(k.link(club.name, addressOf(club.id)), k.quiet(`${GAP}${club.out ? 'closed to you' : club.ended ? 'closed by its host' : club.role === 'founder' ? `you are the host, ${club.members.length === 1 ? 'and alone in it' : `${club.members.length} people`}` : `member since ${dayWords(club.since, now)}`}${hasNews({ kind: 'club', club }, seenBy(me, club, now)) ? ', something new on the table' : ''}`)),
    )),
    ways.map((way) => k.box(k.p(k.link(way.invitation.name, addressOf(way.id)), k.quiet(`${GAP}${WAY[way.state] ?? ''}`)), k.small(sentence(way.invitation.rule)))),
    k.heading('You have an invitation'),
    k.field({ label: 'Paste it here, all of it', hint: 'It begins with internet://gardens/ and is long. A whole mail that contains it is fine, too.', lines: 3, most: 20_000, value: form.text, onInput: (text) => { form.text = text; } }),
    k.p(line.busy('paste') ? k.quiet('Reading it.') : k.link('Read the invitation', paste)),
    form.news && k.news(form.news),
    clubs.length + ways.length > 0 && [k.heading('Which club stands where'), k.small('Six gardens, six gates. Only you see your clubs there.'), [...clubs, ...ways].map((one) => gate(one.id, one.name ?? one.invitation.name))],
    k.rule(),
    k.p(k.link('Found a club', 'internet://registry/found'), GAP, k.link('Prove something once', 'internet://registry/proofs')),
    k.small('There is no public list of clubs. One comes in through somebody who is inside.'),
  ];
}
