// internet://gardens/<club>: the board inside. The question, what has been said, whose turn is still free, and the field to write in.
import { addressOf, clubsOf, keeps, pagesOf, seenBy, wouldAppear } from '../state.js';
import { clockWords, dayOf } from '../tableTime.js';
import { GAP, dayWords, draft, run, said, unexamined, wordCount } from './kit.js';

const TURN = 120;
const names = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const goneText = 'What others wrote about you in their own words stays.';

/** Who has not spoken today, as far as anybody can see: a turn that has not appeared yet stays its writer's secret. */
export function stillFree(table, zone, at) {
  const spoke = new Set(table.turns.filter((t) => dayOf(zone, t.at) === dayOf(zone, at)).map((t) => t.by));
  return table.seats.filter((s) => !s.you && !spoke.has(s.id)).map((s) => s.name);
}

export function drawTable(k, desk, id) {
  const { me, line, follow } = desk, now = desk.clock(), club = clubsOf(me).find((c) => c.id === id), form = draft(desk, `table ${id}`, () => ({ text: '', open: null, why: '' }));
  if (!club) return [k.large('This club is no longer in your vault.'), k.p('Nothing of it is left on this computer. ', k.link('Your other clubs', 'internet://registry/clubs'), '.')];
  const table = seenBy(me, club, now), host = club.members.find((m) => m.id === club.host)?.name ?? 'somebody', act = (name, given, done) => run(desk, form, name, { club: id, ...given }, done);
  if (club.out) return [k.large('This club is closed to you.'), club.out.reason ? [k.p('The host gave this reason:'), k.quote(club.out.reason)] : k.p('The host gave no reason that this computer could read.'), k.p('What you said there stays under “a former member”. The deputy can undo such a step.'), k.p(k.link('Take the club off your list', async () => { await act('leave', { words: 'stay' }); follow('internet://registry/clubs'); }))];
  if (!table) return [k.large('The table of this club cannot be read.'), k.p('What lies in your vault under its name is damaged or gone. Others in the club still have theirs.')];
  const leads = club.me === club.host || club.me === club.deputy, seated = table.seats.some((s) => s.you), over = ['ended', 'closed'].includes(table.phase);
  return [
    club.ended && k.box(k.p(k.strong(`The host closed this club on ${dayWords(club.ended.at, now)}.`), club.ended.words ? ` “${club.ended.words}”` : ''), k.small('What was said can still be read until its time is over.')),
    k.large(table.question),
    k.small(`${table.subject}. ${club.me === club.host ? 'You are the host' : `The host is ${host}`}. At the table: ${names(table.seats.map((s) => (s.you ? 'you' : s.name)))}.`),
    table.phase !== 'waiting' && before(k, desk, form, club),
    table.turns.map((turn) => turnOf(k, desk, form, act, turn, club, table.carried.findLast((c) => c.turn === turn.id))),
    !table.turns.length && table.phase === 'open' && k.p('Nothing has been said yet.'),
    table.page && [k.heading('What we know now'), k.quote(table.page.text), k.small(`The last page, written by ${table.page.name}.`)],
    table.waiting.map((w) => k.box(k.p(k.quiet(`Your turn appears ${clockWords(club.zone, w.appears)}, ${table.zone}. Until then the others do not see it.`)), k.quote(w.text), k.p(k.link('Take it back', () => act('takeBack', { turn: w.id }, 'You have it back.'))))),
    table.asked.map((q) => k.box(k.p(`${q.name} asks whether your turn may be told outside the club: “${q.text}”`), k.p(k.link('Yes', () => act('allow', { turn: q.id, yes: true }, 'Said yes.')), GAP, k.link('No', () => act('allow', { turn: q.id, yes: false }, 'Said no.'))))),
    table.received.map((r) => k.box(k.p(`${r.name} takes this along from what you wrote:`), k.quote(r.text))),
    k.rule(),
    !club.ended && (table.phase === 'waiting' ? alone(k, desk, form, act, club, leads) : over ? after(k, desk, form, act, table, leads, keeps(me, club)) : write(k, desk, form, act, table, club, now, seated)),
    said(k, form, 'say', 'takeBack', 'sit', 'allow', 'take', 'lastPage', 'nextTable', 'keep', 'write', 'tear', 'leave'),
    table.silence && k.box(k.p(`The host has asked you to be silent${table.silence.until ? ` until ${clockWords(club.zone, table.silence.until)}` : ''}. The reason:`), k.quote(table.silence.reason)),
    table.notes.map((n) => k.box(k.p(k.quiet(`This did not go on the table: ${n.why}`)), n.text && k.quote(n.text))),
    k.rule(),
    k.columns([k.p(k.strong('How this table works')), k.list(table.rules)], [k.p(k.strong('Around it')), k.list([
      leads && !club.ended && k.link(club.door?.length ? `At the door: ${club.door.length} waiting` : 'The door, the members, invitations', `${addressOf(id)}/door`),
      k.link('Your clubs', 'internet://registry/clubs'),
      k.link(form.open === 'leave' ? 'Stay after all' : 'Leave the club', () => { form.open = form.open === 'leave' ? null : 'leave'; desk.redraw(); }),
    ].filter(Boolean)), form.open === 'leave' && leaving(k, desk, act, club)]),
    k.small(club.world ? `The letters of this club go through ${club.world.replace(/^wss?:\/\//, '')}. ${unexamined}` : 'You have joined no world, so this club lives on this computer alone. Nobody else can read it, and nobody else can come.'),
  ];
}

const MAY = { true: 'You may tell this outside, word for word.', false: 'This stays inside: its writer said no.', null: 'You have asked whether you may tell this outside. Until the answer is yes it stays inside.' };
const turnOf = (k, desk, form, act, turn, club, asked) => {
  const open = form.open === turn.id, others = !turn.you && turn.by && !club.ended && !asked, toggle = () => { form.open = open ? null : turn.id; form.why = ''; desk.redraw(); };
  const ask = async () => { form.asked = turn.id; if (await act('carry', { turn: turn.id, why: form.why }, `${turn.name} is asked. Until the answer is yes it stays inside.`)) { form.open = null; form.why = ''; desk.redraw(); } };
  return k.box(
    k.p(k.strong(turn.you ? 'You' : turn.name), k.quiet(`${GAP}${clockWords(club.zone, turn.at)}`)), k.quote(turn.text),
    asked && k.small(MAY[String(asked.may)]),
    others && k.small(k.link(open ? 'Do not ask' : 'Ask whether you may tell this outside', toggle)),
    others && open && [k.field({ label: `Why? One sentence for ${turn.name}`, most: 300, value: form.why, onInput: (why) => { form.why = why; } }), k.p(k.link('Ask', ask))],
    form.asked === turn.id && said(k, form, 'carry'),
  );
};

/** What the founder wrote while nobody else was here. */
function before(k, desk, form, club) {
  const pages = pagesOf(desk.me, club.id), open = form.open === 'pages';
  return pages.length > 0 && [k.small(k.link(open ? 'Close the notebook' : `The notebook from before: ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`, () => { form.open = open ? null : 'pages'; desk.redraw(); })), open && pages.map((p) => k.box(k.p(k.strong(p.by), k.quiet(`${GAP}${clockWords(club.zone, p.at)}`)), k.quote(p.text)))];
}
function alone(k, desk, form, act, club, leads) {
  const pages = pagesOf(desk.me, club.id);
  return [
    k.p(k.strong('You are alone in this club so far. '), 'The table opens when a second person sits down. Until then the club is your notebook', club.alone ? `: ${club.alone.charAt(0).toLowerCase()}${club.alone.slice(1)}` : '.'),
    pages.map((p) => k.box(k.p(k.quiet(clockWords(club.zone, p.at))), k.quote(p.text), k.small(k.link('Tear this page out', () => act('tear', { page: p.id }, 'It is gone.'))))),
    k.field({ label: 'A page', hint: 'Whoever comes in later can read it.', lines: 4, most: 2000, value: form.text, onInput: (text) => { form.text = text; } }),
    k.p(k.link('Write it down', async () => { if (await act('write', { text: form.text }, 'It is written down.')) { form.text = ''; desk.redraw(); } })),
    leads && k.p(k.link('Invite somebody', `${addressOf(club.id)}/door`), '. They bring what the rule asks for, and you say yes or no.'),
  ];
}
function write(k, desk, form, act, table, club, now, seated) {
  const most = TURN, n = wordCount(form.text), free = stillFree(table, club.zone, now), soon = wouldAppear(desk.me, club, now);
  if (!seated) return k.p(table.freeSeat ? ['There is a free seat. ', k.link('Sit down', () => act('sit', {}, 'You have a seat.')), '.'] : 'All seats are taken. You can read along until the next table.');
  return [
    k.p(free.length ? `${names(free)} ${free.length === 1 ? 'has' : 'have'} not spoken today.` : 'Everybody else has spoken today.', table.turnsLeft > 0 && ` You have ${table.turnsLeft === 1 ? 'one turn' : `${table.turnsLeft} turns`} left today.`),
    table.notNow && table.notNow !== 'There are no words yet.' ? k.p(table.notNow) : [
      k.field({ label: 'Your turn', hint: `${most} words at most.${soon ? ` Put down now, it appears ${clockWords(club.zone, soon)}, ${table.zone}, and not before.` : ''}`, lines: 5, most: 4000, value: form.text, onInput: (text) => { form.text = text; const more = wordCount(text); if ((more > most) !== (n > most) || more % 20 === 0) desk.redraw(); } }),
      n > most * 0.8 && k.small(`${n} of ${most} words.`),
      k.p(desk.line.busy('say', club.id) ? k.quiet('Putting it on the table.') : k.link('Put it on the table', async () => { const answer = await act('say', { text: form.text }, (a) => (a.appears ? `It appears ${clockWords(club.zone, a.appears)}, ${table.zone}. Until then you can take it back.` : 'It is on the table.')); if (answer) { form.text = ''; desk.redraw(); } })),
    ],
  ];
}
function after(k, desk, form, act, table, leads, kept) {
  const give = () => act('take', { to: table.owed.to, text: form.text }, 'Given.').then((ok) => { if (ok) { form.text = ''; desk.redraw(); } });
  return [
    k.p(k.strong('This table has ended.'), ' What was said is deleted after thirty days, unless everybody who wrote wants to keep it. The question and the last page stay.'),
    table.turns.some((t) => t.you) && k.choice({ label: 'Do you want to keep the talk? It is kept when everybody who wrote says yes.', options: [{ id: true, name: 'Keep it' }, { id: false, name: 'Let it go after thirty days' }], value: kept, onPick: (yes) => act('keep', { yes }, yes ? 'You want to keep it.' : 'You want to let it go.') }),
    table.owed && [k.field({ label: `One sentence for ${table.owed.name}: what do you take along from what they wrote?`, lines: 2, most: 400, value: form.text, onInput: (text) => { form.text = text; } }), k.p(k.link('Give it', give))],
    table.phase === 'ended' && [k.field({ label: 'The last page: what does the table know now? A hundred words', lines: 4, most: 1200, value: form.page ?? '', onInput: (text) => { form.page = text; } }), k.p(k.link('Write the last page', () => act('lastPage', { text: form.page ?? '' }, 'It is written.')))],
    leads && [k.field({ label: 'The question of the next table', most: 300, value: form.next ?? '', onInput: (text) => { form.next = text; } }), k.p(k.link('Lay the next table', () => act('nextTable', { question: form.next ?? '' }, 'The next table is laid.')))],
  ];
}
function leaving(k, desk, act, club) {
  const alone = club.members.length === 1, go = async (words) => { const answer = await act('leave', { words }); if (answer) { desk.drafts.delete(`table ${club.id}`); desk.follow('internet://registry/clubs'); } };
  if (club.me === club.host && !alone && !club.ended) return k.p('You are the host. ', k.link('Hand the club over first, or close it', `${addressOf(club.id)}/door`), '.');
  if (alone) return [k.p('Nobody else is here. The club, its table and its key go for good.'), k.p(k.link('Take the club down', () => go('go')))];
  return [k.p('Your key for this club is thrown away. If you come back you come as a stranger.'), k.list([k.link('Leave, and let my words stay under “a former member”', () => go('stay')), k.link('Leave, and take my words along', () => go('go'))]), k.small(goneText)];
}
