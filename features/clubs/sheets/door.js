// internet://gardens/<club>/door: the page of whoever opens the door. Who stands there, what they claim and what this computer has seen of it, the
// members, invitations, trouble.
import { PROOFS, answersOf, confirmed, decide, freeWords, holderOf, isSeen, meets } from '../door.js';
import { askingFor, byPeople, conditions, listed, placeOf } from '../sayings.js';
import { addressOf, clubsOf, seenBy, usedAt, worldOf } from '../state.js';
import { dayOf } from '../tableTime.js';
import { GAP, copy, dayWords, draft, run, said } from './kit.js';

const PER_DAY = 3;
const HEARD = { 'written-answer': (w) => ((w.yes ?? 1) > 1 ? 'I and another member have read the text, and we say yes to it' : 'I have read the text, and it is what the rule asks for'), 'live-exam': (w) => `${(w.yes ?? 2) > 1 ? 'Two of us have' : 'One of us has'} talked with them about it, and it was what the rule asks for`, 'member-vouching': (w) => ((w.vouchers ?? 1) > 1 ? `${w.vouchers} members know them and stand by it` : 'A member knows them and stands by it'), 'paper-code-in-town': () => 'The code is the one on my paper', 'register-callback': () => 'I have reached them at the number or address in the register' };

export function drawDoor(k, desk, id) {
  const club = clubsOf(desk.me).find((c) => c.id === id), form = draft(desk, `door ${id}`, () => ({ heard: new Map(), reasons: new Map(), open: null, why: '' }));
  if (!club) return [k.large('This club is no longer in your vault.'), k.p('So there is no door to stand at. ', k.link('Your other clubs', 'internet://registry/clubs'), '.')];
  const now = desk.clock(), table = seenBy(desk.me, club, now), act = (name, given, done) => run(desk, form, name, { club: id, ...given }, done), today = (club.answered ?? []).filter((a) => dayOf(club.zone, a.at) === dayOf(club.zone, now));
  if (club.me !== club.host && club.me !== club.deputy) return [k.large('Only the host and the deputy stand at this door.'), k.p(k.link('Back to the table', addressOf(id)))];
  const left = Math.max(0, PER_DAY - today.length), door = club.door ?? [], refusals = (club.answered ?? []).filter((a) => !a.yes).length;
  return [
    k.p(k.link('Back to the table', addressOf(id))),
    !door.length && k.p('Nobody is at the door.'),
    door.length > 0 && !left && k.p(`You have answered ${PER_DAY} people today. ${door.length === 1 ? 'One more is' : `${door.length} more are`} there tomorrow.`),
    door.slice(0, left).map((who) => atDoor(k, desk, form, act, club, who, now)),
    door.length > left && left > 0 && k.small(`${door.length - left} more tomorrow: a host answers at most ${PER_DAY} people a day, so that nobody is waved through.`),
    said(k, form, 'answer', 'look'),
    k.heading('Invite somebody'),
    inviting(k, desk, form, act, club, now),
    k.heading('Who belongs to the club'),
    k.table(club.members.map((m) => [m.id === club.me ? `${m.name} (you)` : m.name, m.id === club.host ? 'host' : m.id === club.deputy ? 'deputy' : 'member', m.since ? `since ${dayWords(m.since, now)}` : '', m.id !== club.me && m.id !== club.host ? k.link(form.open === m.id ? 'Not now' : 'Something about this person', () => { form.open = form.open === m.id ? null : m.id; form.why = ''; desk.redraw(); }) : '']), { head: ['', '', '', ''] }),
    form.open && club.members.some((m) => m.id === form.open) && about(k, desk, form, act, club, table, club.members.find((m) => m.id === form.open)),
    said(k, form, 'quiet', 'deputy', 'hand', 'end'),
    club.members.length >= 8 && !club.deputy && k.p(k.strong('The club needs a deputy now. '), 'With eight members it should not hang on one person. Choose one under “Something about this person”.'),
    refusals > 0 && k.small(`You have said no ${refusals === 1 ? 'once' : `${refusals} times`}. Only you see this number.`),
    club.me === club.host && !club.ended && [k.heading('Close the club'), form.open === 'end'
      ? [k.field({ label: 'Why? Everybody can read it', most: 300, value: form.why, onInput: (why) => { form.why = why; } }), k.p(k.link('Close it for good', async () => { if (await act('end', { words: form.why }, 'The club is closed.')) { form.open = null; desk.redraw(); } }), GAP, k.link('Do not close it', () => { form.open = null; desk.redraw(); }))]
      : k.p('Nobody can write any more, what was said stays until its time is over. ', k.link('Close the club', () => { form.open = 'end'; form.why = ''; desk.redraw(); }))],
  ];
}

const onDay = (at, now) => { const day = dayWords(at, now); return day === 'today' ? day : `on ${day}`; };
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** A claim, and what this computer knows of it: nothing yet, that it is so, that it is not, or that the source was silent. */
function known(claim, condition, holder, now) {
  const { seen } = claim, place = capital(placeOf(claim));
  if (!seen) return `${place}: claimed, not looked at yet.`;
  if (seen.ok === null) return `${place}: claimed, not seen yet. ${seen.why}`;
  if (!seen.ok) return `${place}: not so. ${seen.why}`;
  if (!isSeen(claim, now)) return `${place}: seen by this computer ${onDay(seen.at, now)}. A look counts for one day, so look again.`;
  return [`${place}: seen by this computer ${dayWords(seen.at, now)}. ${seen.how}.`, !meets({ proof: claim.proof, with: condition }, seen.facts) && 'It is less than the rule asks for.', holder?.here && `It already belongs to ${holder.name} here, and nothing can stand for two members.`, holder && !holder.here && `It let ${holder.name} in ${onDay(holder.at, now)}, who no longer belongs to the club.`].filter(Boolean).join(' ');
}
/** Somebody at the door: what they have written, condition by condition what is there, and the two answers. */
function atDoor(k, desk, form, act, club, who, now) {
  const heard = form.heard.get(who.id) ?? new Set(), reason = form.reasons.get(who.id) ?? '', facts = conditions(club.rule), typed = freeWords(club.rule);
  const claims = who.claims ?? [], used = usedAt(desk.me, club.id), answers = answersOf(claims, used, club.members, now), records = claims.filter((c) => PROOFS[c.proof].fact).map((c) => c.about);
  const { open } = decide(club.rule, [...answers, ...confirmed(club.rule, [...heard], answers, now), { proof: 'founder-judgement', ok: true, at: now }], now);
  const state = ({ id, asks, with: given }) => {
    if (id === 'founder-judgement') return [asks, k.quiet(GAP + 'that is you, below')];
    if (!byPeople(id)) { const mine = claims.filter((c) => c.proof === id); return [asks, ...(mine.length ? mine.flatMap((c) => [GAP, isSeen(c, now) ? known(c, given, holderOf(c, used, club.members), now) : k.quiet(known(c, given, null, now))]) : [k.quiet(`${GAP}not claimed`)])]; }
    return [k.check({ label: `${HEARD[id]?.(given) ?? asks}${id === 'member-vouching' && records.length ? `, and that the number ${records.join(' and ')} in the register is theirs` : ''}`, on: heard.has(id), onChange: (on) => { const next = new Set(heard); if (on) next.add(id); else next.delete(id); form.heard.set(who.id, next); desk.redraw(); } })];
  };
  const yes = async () => { if (await act('answer', { who: who.id, yes: true, heard: [...heard] }, (a) => `${a.name} belongs to the club now.`)) form.heard.delete(who.id); };
  const look = () => act('look', { who: who.id }, (a) => (a.silent.length ? 'Not everybody who was asked has answered. Try those again later.' : 'This computer has looked.')), machine = facts.some((c) => !byPeople(c.id));
  return k.box(
    k.heading(who.name), k.small(`Knocked ${dayWords(who.at, now)}.${who.knows ? ` Says that this member knows them: ${who.knows}.` : ''}${who.code ? ` The code they give: ${who.code}.` : ''}`),
    who.words ? k.quote(who.words) : k.p('They wrote nothing.'),
    k.list(facts.map(state)),
    claims.length > 0 && k.p(desk.line.busy('look', club.id) ? k.quiet('Looking. A slow source may take a moment.') : k.link(claims.every((c) => isSeen(c, now)) ? 'Look again' : 'Look for yourself', look), `. Your computer then ${listed(claims.map(askingFor))}. Whoever is asked sees your internet address, as with every page.`),
    machine && k.small('What somebody claims counts for nothing until your computer has seen it, and no other program is believed. What it has seen counts for one day.'),
    typed.length > 0 && who.fine === false && k.p(k.strong('This person says that your own words in the rule ask for something a club may not ask for. '), 'The door stays shut for as long as the rule stands like this.'),
    k.p(desk.line.busy('answer', club.id) ? k.quiet('Telling them.') : open ? k.link(`Let ${who.name} in`, yes) : k.quiet(machine ? 'Yes is possible when your computer has seen, or you have said, what the rule asks for.' : 'Yes is possible when everything above is there.')),
    k.field({ label: `Or a reason for a no, which ${who.name} can read`, most: 300, value: reason, onInput: (text) => { form.reasons.set(who.id, text); } }),
    k.p(k.link(`Say no to ${who.name}`, () => act('answer', { who: who.id, yes: false, reason: form.reasons.get(who.id) ?? '' }, (a) => `${a.name} can read your reason.`))),
  );
}
function inviting(k, desk, form, act, club, now) {
  const live = (club.invitations ?? []).filter((i) => i.until > now);
  if (club.ended) return k.p('This club is closed.');
  if (club.members.length > 1 && club.world && worldOf(desk.me, club) !== club.world) return [k.p(`The members of this club write to each other through the world ${club.world}, and you have left it. Join it again, then invite somebody. `, k.link('Worlds', 'internet://home/worlds')), said(k, form, 'invite')];
  if (!worldOf(desk.me, club)) return [k.p('You have joined no world yet, so this club lives on this computer alone. To invite somebody, both of you need to have joined the same one: it passes on closed letters and cannot read them. ', k.link('Worlds', 'internet://home/worlds')), said(k, form, 'invite')];
  return [
    k.p('An invitation is a long text for one person. Hand it over by a way you trust, on paper or in a message: whoever holds it can knock once. It holds for fourteen days.'),
    live.map((i, n) => k.box(k.field({ label: `Invitation ${n + 1}, until ${dayWords(i.until, now)}`, lines: 3, most: 9000, value: i.text, onInput: () => desk.redraw() }), k.p(k.link(`Copy invitation ${n + 1}`, async () => { Object.assign(form, { act: 'invite', news: await copy(i.text) }); desk.redraw(); })))),
    k.p(desk.line.busy('invite', club.id) ? k.quiet('Writing it.') : k.link(live.length ? 'Write another invitation' : 'Write an invitation', () => act('invite', {}, 'Here it is.'))),
    said(k, form, 'invite'),
    k.small('Whoever is invited needs to have joined the same world as you.'),
  ];
}
/** Trouble, and what a member may become. */
function about(k, desk, form, act, club, table, person) {
  const steps = (table?.steps ?? []).filter((s) => s.person === person.id && !s.undone), next = [1, 7, 'out'][Math.min(2, steps.length)], host = club.me === club.host;
  const done = async (name, given, words) => { if (await act(name, given, words)) { form.open = null; form.why = ''; desk.redraw(); } };
  return k.box(
    k.p(k.strong(person.name)),
    steps.length > 0 && k.list(steps.map((s) => `${s.days === 'out' ? 'Out' : s.days === 1 ? 'One day of silence' : `${s.days} days of silence`}: ${s.reason}`)),
    k.field({ label: 'A step needs a reason that the person can read', most: 200, value: form.why, onInput: (why) => { form.why = why; } }),
    k.p(k.link(next === 'out' ? `Put ${person.name} out of the club` : `Ask ${person.name} to be silent for ${next === 1 ? 'one day' : 'seven days'}`, () => done('quiet', { person: person.id, days: next, reason: form.why }, 'It is said. They can read the reason.')), steps.length > 0 && next !== 'out' && [GAP, k.link('Undo the last step', () => done('quiet', { person: person.id, days: 0, reason: '' }, 'Undone.'))]),
    k.small('First one day, then seven, then out. No step can be left out.'),
    host && k.p(person.id === club.deputy ? k.link('No longer the deputy', () => done('deputy', { person: null }, 'The club has no deputy now.')) : k.link(`Make ${person.name} the deputy`, () => done('deputy', { person: person.id }, `${person.name} can open the door when you are away.`)), GAP, k.link(`Hand the club over to ${person.name}`, () => done('hand', { person: person.id }, `${person.name} is the host now.`))),
  );
}
