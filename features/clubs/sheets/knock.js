// In front of a closed gate: whose club it is, what its rule asks for, what is there already, and the knock.
import { freeWords, toShow } from '../door.js';
import { byPeople, conditions, leaving, listed, sentence } from '../sayings.js';
import { addressOf, clubsOf, waysOf } from '../state.js';
import { GAP, dayWords, draft, run, unexamined, wordCount } from './kit.js';

const HERE = ['code-own-website', 'code-github', 'code-orcid', 'dkim-mail', 'npi-registry', 'bar-register']; // what the Registry of this city can check
const WHERE = { 'written-answer': 'write it below', 'founder-judgement': 'the host decides when you knock', 'paper-code-in-town': 'type the code below', 'member-vouching': 'name them below' };

export function drawKnock(k, desk, id) {
  const { me, line, follow } = desk, way = waysOf(me).find((w) => w.id === id), now = desk.clock(), club = clubsOf(me).find((c) => c.id === id), out = club?.out && club;
  const form = draft(desk, `knock ${id}`, () => ({ words: way?.words ?? '', called: me.one('name') ?? '', code: '', knows: '', fine: null }));
  if (out) return [k.large('This gate is closed to you.'), out.out.reason ? k.quote(out.out.reason) : k.p('The host gave no reason that this computer could read.'), k.p(k.link('Take the club off your list', async () => { await run(desk, form, 'leave', { club: id, words: 'stay' }); follow('internet://registry/clubs'); }))];
  if (club) return [k.large('The host has said yes. The gate is open to you.'), k.p('You have a seat at the table and one turn a day.'), k.p(k.link('Go to the table', () => { desk.close(); follow(addressOf(id)); }))];
  if (!way) return [k.large('This gate is closed.'), k.p('You need an invitation. ', k.link('Paste one', 'internet://registry/clubs'), '.')];
  const { invitation } = way, proofs = me.all('proof').map((e) => e.value).filter((p) => p?.with), shown = toShow(invitation.rule, proofs, now), codes = shown.some((p) => p.code), rows = conditions(invitation.rule), typed = freeWords(invitation.rule), wants = new Set(rows.map((r) => r.id));
  const forget = k.link('Throw the invitation away', async () => { await run(desk, form, 'forgetWay', { club: id }); follow('internet://registry/clubs'); });
  const head = [k.p(`${invitation.by} has invited you. The club is for: ${invitation.about || 'whoever its rule lets in'}.`), k.p('On the table now: ', k.strong(invitation.question))];
  if (way.state === 'asked') return [...head, k.p(k.strong(`You knocked ${dayWords(way.asked, now)}. `), `${invitation.by} reads what you sent and says yes or no. A host answers at most three people a day.`), codes && k.p('Their computer looks for itself. So leave your code where it stands until you have an answer.'), way.unsent?.length > 0 && k.p('The world does not answer just now. Your knock goes out as soon as it does.'), way.words && k.quote(way.words), k.p(forget)];
  const state = ({ id: proof, asks }) => {
    const have = shown.find((p) => p.with === proof), less = !have && proofs.some((p) => p.with === proof && p.until > now);
    if (have) return [asks, k.quiet(`${GAP}${have.what ?? 'there'}, seen here ${dayWords(have.at, now)}`)];
    if (byPeople(proof)) return [asks, k.quiet(GAP, WHERE[proof] ?? 'the host talks with you')];
    return [asks, k.quiet(GAP + (less ? 'what you have is less than this. ' : 'not there yet. ')), HERE.includes(proof) ? k.link('Prove it', () => { Object.assign(draft(desk, 'proofs'), { open: proof, about: '', mail: '', mailName: '', news: '' }); desk.redraw(); desk.close(); follow('internet://registry/proofs'); }) : k.quiet('This city cannot check that yet.')];
  };
  const knock = () => run(desk, form, 'knock', { club: id, called: form.called, words: form.words, code: form.code, knows: form.knows, fine: form.fine }, (a) => (a.sent ? 'You have knocked.' : 'The world does not answer just now. Your knock waits here and goes out as soon as it does.'));
  return [
    way.state === 'no' && k.box(k.p(k.strong('The answer was no. '), 'The reason:'), k.quote(way.reason || 'None was given.'), k.small('You can knock once more when something has changed.')),
    ...head,
    k.heading('What the club asks for'), k.p(sentence(invitation.rule)), rows.length > 1 && k.list(rows.map(state)), rows.length === 1 && k.p(...state(rows[0]).slice(1)),
    typed.length > 0 && k.choice({ label: `The founder typed these words into the rule: “${typed.join('”, “')}”. You are the second person to read them. Do they ask for origin, faith, politics, health or the like?`, options: [{ id: true, name: 'No, they are fine' }, { id: false, name: 'Yes, they do' }], value: form.fine, onPick: (fine) => { form.fine = fine; desk.redraw(); } }),
    (wants.has('written-answer') || wants.has('founder-judgement') || wants.has('live-exam')) && k.field({ label: wants.has('written-answer') ? 'Your text' : 'A few words to the host', lines: 6, most: 1500, value: form.words, onInput: (words) => { form.words = words; }, hint: form.words ? `${wordCount(form.words)} words` : '100 to 200 words are enough.' }),
    wants.has('paper-code-in-town') && k.field({ label: 'The code on the paper', most: 40, value: form.code, onInput: (code) => { form.code = code; } }),
    wants.has('member-vouching') && k.field({ label: 'Which member knows you?', most: 60, value: form.knows, onInput: (knows) => { form.knows = knows; } }),
    k.field({ label: 'What shall they call you?', most: 40, value: form.called, onInput: (called) => { form.called = called; }, onEnter: knock }),
    k.p('What leaves your computer when you knock, closed so that only whoever has invited you can read it: this name, what you have typed here, ', shown.length ? `${listed(shown.map(leaving))}, so that their computer can look for itself. Nothing else.` : 'and nothing else.'),
    codes && k.p('That computer believes nothing that yours says: it looks whether your code stands there. Leave it there until you have an answer.'),
    k.p(line.busy('knock', id) ? k.quiet('Knocking.') : k.link('Knock', knock), GAP, forget),
    k.news(form.news),
    k.small(unexamined),
  ];
}
