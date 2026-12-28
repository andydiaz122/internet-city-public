// What somebody can do in a club, at this computer. Each act reads the vault, works, and writes back. What is refused changes nothing
// and says why in a sentence for the visitor.
import { randomBytes } from 'node:crypto';
import { cleanText } from '../../src/web/presence/rules.js';
import { claimsFrom } from './claims.mjs';
import { PROOFS, answersOf, confirmed, decide, freeWords, holderOf, isSeen, leaves, meets, problems } from './door.js';
import { closeAnswer, closeKnock, isClubId, MEMBERS, newSecret, readInvitation, RULE, writeInvitation, boxOf } from './lock.mjs';
import { byPeople, inPlainWords, listed, placeOf, titleOf } from './sayings.js';
import { pagesFrom } from './post.mjs';
import { headed, refuse, sealClub } from './shelf.mjs';
import { MORNING_AND_EVENING } from './tableRules.js';
import { checkZone, clockWords, dayOf } from './tableTime.js';
import * as at from './table.js';

export const DOOR = { perDay: 3, days: 14, invitations: 8 }; // people answered a day, days an invitation holds, invitations at a time
const DAY = 86_400_000, DEPUTY_FROM = 8;
export const TIMES = { hourly: {}, letters: MORNING_AND_EVENING };
const line = (value, most, missing) => { const text = cleanText(value, most); if (text.length < 2) throw refuse(missing); return text; };
const freshId = (name) => { const slug = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, ''), id = `${slug}-${randomBytes(3).toString('hex')}`; return isClubId(id) ? id : `club-${randomBytes(4).toString('hex')}x`; };
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const answeredToday = (club, now) => (club.answered ?? []).filter((a) => dayOf(club.zone, a.at) === dayOf(club.zone, now)).length;

/** @param {object} post createPost()  @param {Function} seeFor createLook(): how this computer looks for itself at what somebody claims */
export function createActs(post, seeFor) {
  /** Lets somebody do something at a table, keeps it, and tells the others. */
  async function atTable(shelf, id, what, act) {
    const { club, table } = shelf.mine(id), before = table.state;
    if (club.ended) throw refuse('The host has closed this club. What was said can still be read.');
    if (club.out) throw refuse('You no longer belong to this club.');
    const { table: after, refused } = act(before, club.me, shelf.now, club);
    if (refused) throw refuse(refused);
    table.state = after;
    await post.tellEvents(shelf, club, table, before, what);
    shelf.keepTable(table);
    return { club, table };
  }
  /** The members as they are from now on, told to those who were there before. */
  async function change(shelf, club, table, why, former = table.deeds[0]) {
    table.state = headed(table.state, club);
    if (!former) return null;
    const deed = sealClub(shelf, club, table);
    await post.tell(shelf, club, table, { do: 'deed', deed }, 'The list of members, closed', why, former);
    return deed;
  }
  const memberOf = (club, person) => { const found = club.members.find((m) => m.id === person); if (!found) throw refuse('This person does not belong to the club.'); return found; };

  return {
    // ---- founding ----
    async found(shelf, { name, about, question, rule, times = 'hourly', zone, garden = null, called, alone = '' }) {
      const title = line(name, 60, 'The club needs a name.'), subject = line(about, 160, 'Say in a line what the club is about.'), asks = line(question, 300, 'The first table needs a question.'), me = line(called, 40, 'Say what the others in the club shall call you.');
      const wrong = problems(rule);
      if (wrong.length) throw refuse(`This rule cannot be used. ${wrong.map(inPlainWords).join('. ')}.`);
      if (JSON.stringify(rule).length > RULE) throw refuse('This rule is too long to be read at a gate. Ask for fewer things.');
      const asked = leaves(rule).map((l) => l.proof);
      if (asked.some((id) => PROOFS[id].fact) && !asked.some((id) => ['member-vouching', 'register-callback'].includes(id))) throw refuse('A register only says that such a person exists, and this city cannot compare a mail with it. Ask for a member who knows them, too.');
      if (!Object.hasOwn(TIMES, times)) throw refuse('Choose when turns appear.');
      try { checkZone(zone); } catch { throw refuse('The city does not know this time zone.'); }
      const id = freshId(title), self = shelf.self(id), now = shelf.now;
      const club = { id, name: title, about: subject, role: 'founder', since: now, rule, zone, times, host: self.id, deputy: null, me: self.id, garden, world: null, members: [{ id: self.id, key: self.key, name: me, since: now }], invitations: [], door: [], answered: [], wordsRead: null, alone: cleanText(alone, 200) };
      const state = at.openTable({ id: `${id}.1`, club: { id, zone, name: title, host: self.id, deputy: null }, subject, question: asks, rules: TIMES[times], starter: { id: self.id, name: me }, at: now });
      shelf.keepClub(club);
      shelf.keepTable({ club: id, state, deeds: [], read: {}, unsent: [] });
      return { club: id };
    },
    // ---- the way in ----
    async invite(shelf, { club: id }) {
      const { club, table } = shelf.lead(id), now = shelf.now, self = shelf.self(id), live = club.invitations.filter((i) => i.until > now);
      if (club.ended) throw refuse('This club is closed.');
      if (club.members.length >= MEMBERS) throw refuse(`A club has room for ${MEMBERS} members. This one is full.`);
      if (live.length >= DOOR.invitations) throw refuse(`${DOOR.invitations} invitations are out already. Each is for one person and holds ${DOOR.days} days.`);
      const world = shelf.world(club);
      if (club.members.length > 1 && club.world && world !== club.world) throw refuse(`The members of this club write to each other through the world ${club.world}, and you have left it. Join it again, then invite somebody.`, 'no_world');
      club.world = world;
      if (!club.world) throw refuse('To invite somebody, both of you need to have joined the same world: it carries the closed letters. Join one first.', 'no_world');
      if (!table.deeds.length) sealClub(shelf, club, table);
      const secret = newSecret().toString('base64url'), until = now + DOOR.days * DAY;
      const text = writeInvitation(self, { club: id, name: club.name, about: club.about, rule: club.rule, question: at.look(table.state, club.me, now).question, by: club.members.find((m) => m.id === club.me).name, world: club.world, secret, until });
      club.invitations = [{ secret, until, text }, ...live];
      shelf.keepClub(club); shelf.keepTable(table);
      return { text, world: club.world };
    },
    async paste(shelf, { text, garden = null }) {
      const invitation = readInvitation(text);
      if (!invitation) throw refuse('This is not an invitation, or a part of it is missing. Copy all of it, from internet:// to the last letter.');
      if (invitation.until < shelf.now) throw refuse('This invitation has ended. Ask for a new one.');
      if (shelf.club(invitation.club)) throw refuse('You belong to this club already.');
      shelf.keepWay({ id: invitation.club, state: 'invited', at: shelf.now, garden, invitation: { ...invitation, name: cleanText(invitation.name, 60) || 'A club', about: cleanText(invitation.about, 160), question: cleanText(invitation.question, 300), by: cleanText(invitation.by, 40) || 'Somebody' } });
      return { club: invitation.club };
    },
    async knock(shelf, { club: id, called, words = '', code = '', knows = '', fine = null }) {
      const way = shelf.way(id), { invitation } = way ?? {};
      if (!way) throw refuse('You need an invitation to knock at this door.');
      if (way.state === 'asked') throw refuse('You have knocked already. The host has not answered yet.');
      if (invitation.until < shelf.now) throw refuse('Your invitation has ended. Ask for a new one.');
      const name = line(called, 40, 'Say what they shall call you.'), said = String(words).trim(), wants = leaves(invitation.rule).map((l) => l.proof);
      if (said.length > 1500) throw refuse('This is more than a host can read at a door. 200 words are enough.');
      if (wants.includes('written-answer') && !said) throw refuse('The rule asks for a short text. Write it before you knock.');
      if (freeWords(invitation.rule).length && fine === null) throw refuse('Say first whether the founder’s own words in the rule are in order.');
      if (!invitation.world || shelf.world({ world: invitation.world }) !== invitation.world) throw refuse(invitation.world ? `This club writes through the world ${invitation.world}. Join it first, then knock.` : 'The founder had joined no world when this invitation was written, so there is no way to send your knock. Ask for a new invitation.', 'no_world');
      const self = shelf.self(id), claims = claimsFrom(shelf, id, self.id, invitation.rule), sent = ['Your name and your words', ...claims.map((c) => `${c.head ? 'the head of a mail and ' : ''}that this is yours: ${placeOf(c)}`)].join('; ');
      Object.assign(way, { state: 'asked', name, words: said, asked: shelf.now, reason: null, unsent: way.unsent ?? [], read: way.read ?? {} });
      const letter = closeKnock(self, invitation, { at: shelf.now, name, words: said, code: cleanText(code, 40), knows: cleanText(knows, 60), fine: fine !== false, claims });
      await post.send(shelf, way.unsent, invitation.world, boxOf(Buffer.from(invitation.secret, 'base64url'), 'door'), letter, `${sent.slice(0, 600)}, closed`, `You knocked at “${invitation.name}”`);
      shelf.keepWay(way);
      return { sent: !way.unsent.length };
    },
    async forgetWay(shelf, { club: id }) { shelf.dropWay(id); shelf.leave(id); return {}; },
    // ---- the host at the door ----
    /** This computer looks for itself at everything that somebody at the door claims. Whom it asks was chosen by whoever knocks, so it asks
     *  only when the host wants it. Others may take their time: what was seen is written down afterwards, into the club as it is then. */
    async look(shelf, { club: id, who }, later = (write) => write(shelf)) {
      const { club } = shelf.lead(id), knocks = club.door.find((d) => d.id === who);
      if (!knocks?.claims.length) throw refuse(knocks ? 'This person claims nothing that could be looked at.' : 'Nobody by this name stands at the door any more.');
      if (!knocks.key) throw refuse('This person is invented, so nobody is asked about them.', 'invented');
      const seen = await Promise.all(knocks.claims.map((claim) => seeFor(shelf, { club: id, name: club.name, who, claim })));
      return later((now) => {
        const { club: today } = now.lead(id), still = today.door.find((d) => d.id === who);
        if (!still) throw refuse('Nobody by this name stands at the door any more.');
        // A source that is silent now takes nothing back of what it has said today.
        still.claims = knocks.claims.map((claim, i) => { const was = still.claims.find((c) => c.proof === claim.proof && c.about === claim.about); return { ...claim, seen: seen[i].ok === null && was && isSeen(was, now.now) ? was.seen : seen[i] }; });
        now.keepClub(today);
        return { silent: seen.filter((s) => s.ok === null).map((s) => s.why) };
      });
    },
    async answer(shelf, { club: id, who, yes, reason = '', heard = [] }) {
      const { club, table } = shelf.lead(id), knocks = club.door.find((d) => d.id === who), now = shelf.now;
      if (!knocks) throw refuse('Nobody by this name stands at the door any more.');
      if (answeredToday(club, now) >= DOOR.perDay) throw refuse(`You have answered ${DOOR.perDay} people today. The others are there tomorrow.`);
      const why = cleanText(reason, 300);
      if (!yes && why.length < 2) throw refuse('A no needs a reason. The person can read it.');
      const typed = freeWords(club.rule), former = table.deeds[0];
      let brought = [];
      if (yes) {
        if (club.members.length >= MEMBERS) throw refuse('The club is full.');
        if (typed.length && !club.wordsRead && !knocks.fine) throw refuse('This person says that your own words in the rule ask for something a club may not ask for. Close this club and found it with other words.');
        // Only what this computer has seen counts, and what people here say. That somebody claims it counts for nothing.
        const used = shelf.used(id), answers = answersOf(knocks.claims, used, club.members, now), { open, missing } = decide(club.rule, [...answers, ...confirmed(club.rule, heard.filter(byPeople), answers, now), { proof: 'founder-judgement', ok: true, at: now }], now);
        if (!open) {
          const taken = knocks.claims.map((c) => [c, holderOf(c, used, club.members)]).filter(([c, holder]) => holder?.here && missing.includes(c.proof)).map(([c, holder]) => ` ${capital(placeOf(c))} already belongs to ${holder.name} here.`);
          const unseen = knocks.claims.filter((c) => missing.includes(c.proof) && c.seen?.ok !== false && !isSeen(c, now)).map(placeOf);
          const less = answers.filter((a) => leaves(club.rule).some((l) => missing.includes(a.proof) && l.proof === a.proof && !meets(l, a.facts))).map((a) => ` ${capital(placeOf(a))} was seen, but it is less than the rule asks for.`);
          throw refuse(`The rule is not met yet. Missing: ${missing.map(titleOf).join('; ')}.${[...taken, ...less].join('')}${unseen.length ? ` Claimed, but not seen by this computer today: ${listed(unseen)}. Let it look first.` : ''}`);
        }
        brought = knocks.claims.filter((c) => isSeen(c, now) && !holderOf(c, used, club.members)?.here).map((c) => c.seen.mark);
        if (typed.length) club.wordsRead ??= { name: knocks.name, at: now };
        club.members.push({ id: knocks.id, key: knocks.key, name: knocks.name, since: now });
      }
      club.door = club.door.filter((d) => d.id !== who);
      club.answered = [...(club.answered ?? []), { at: now, yes }].slice(-60);
      if (yes) club.invitations = club.invitations.filter((i) => i.secret !== knocks.secret); // each is for one person
      const deed = yes && former ? await change(shelf, club, table, `Somebody has come into “${club.name}”`, former) : null;
      if (knocks.key && former) await post.send(shelf, table.unsent, club.world, boxOf(Buffer.from(knocks.secret, 'base64url'), 'answer'), closeAnswer(shelf.self(id), knocks, yes ? { club: id, yes, ...post.fitting({ deed, state: table.state, pages: table.pages }) } : { club: id, yes: false, reason: why }), yes ? 'Your yes and the table, closed' : 'Your no and its reason, closed', `Somebody knocked at “${club.name}”`);
      shelf.keepClub(club); shelf.keepTable(table);
      if (brought.length) shelf.keepUsed(id, [...shelf.used(id), { who: knocks.id, name: knocks.name, at: now, marks: brought }], club.members);
      return { name: knocks.name, yes };
    },
    // ---- alone, the club is a notebook ----
    async write(shelf, { club: id, text }) {
      const { club, table } = shelf.mine(id), said = String(text ?? '').trim();
      if (club.members.length > 1 || club.ended) throw refuse('This is the notebook of somebody who is alone in the club. Now there is the table.');
      if (!said) throw refuse('There are no words yet.');
      if (said.length > 2000) throw refuse('This is too long for one page. Make two of it.');
      table.pages = pagesFrom([...(table.pages ?? []), { id: randomBytes(4).toString('hex'), at: shelf.now, by: memberOf(club, club.me).name, text: said }]);
      shelf.keepTable(table);
      return {};
    },
    async tear(shelf, { club: id, page }) { const { table } = shelf.mine(id); shelf.keepTable({ ...table, pages: (table.pages ?? []).filter((p) => p.id !== page) }); return {}; },
    // ---- at the table ----
    say: async (shelf, { club, text }) => { const { table } = await atTable(shelf, club, 'Your turn at the table, closed', (state, me, now) => at.say(state, me, String(text ?? ''), now)), { waiting } = at.look(table.state, shelf.club(club).me, shelf.now); return { appears: waiting.at(-1)?.appears ?? null }; },
    takeBack: async (shelf, { club, turn }) => { await atTable(shelf, club, 'That you took a turn back, closed', (state, me, now) => at.takeBack(state, me, turn, now)); return {}; },
    sit: async (shelf, { club }) => { await atTable(shelf, club, 'That you have sat down, closed', (state, me, now, c) => at.sit(state, { id: me, name: memberOf(c, me).name }, now)); return {}; },
    carry: async (shelf, { club, turn, why }) => { await atTable(shelf, club, 'Your question whether a turn may be told outside, closed', (state, me, now) => at.carry(state, turn, me, String(why ?? ''), now, 'outside')); return {}; },
    allow: async (shelf, { club, turn, yes }) => { await atTable(shelf, club, 'Your answer whether a turn may be told outside, closed', (state, me, now) => at.allow(state, turn, me, yes === true, now)); return {}; },
    take: async (shelf, { club, to, text }) => { await atTable(shelf, club, 'Your sentence for somebody at the table, closed', (state, me, now) => at.take(state, me, to, String(text ?? ''), now)); return {}; },
    lastPage: async (shelf, { club, text }) => { await atTable(shelf, club, 'The last page of the table, closed', (state, me, now) => at.close(state, { by: me, words: String(text ?? ''), at: now })); return {}; },
    keep: async (shelf, { club, yes }) => { await atTable(shelf, club, 'Whether you want to keep the talk, closed', (state, me, now) => at.keep(state, me, yes === true, now)); return {}; },
    /** When a table has ended, the host lays the next one. The talk of the old one goes. */
    async nextTable(shelf, { club: id, question }) {
      const { club, table } = shelf.lead(id), asks = line(question, 300, 'The next table needs a question.'), { phase } = at.look(table.state, club.me, shelf.now), number = Number(table.state.id.split('.').at(-1)) + 1;
      if (club.ended || !['ended', 'closed'].includes(phase)) throw refuse('The table that is there has not ended yet.');
      table.state = at.openTable({ id: `${id}.${number}`, club: { id, zone: club.zone, name: club.name, host: club.host, deputy: club.deputy }, subject: club.about, question: asks, rules: table.state.rules, starter: { id: club.me, name: memberOf(club, club.me).name }, at: shelf.now });
      await post.tell(shelf, club, table, { do: 'table', state: table.state }, 'A new table and its question, closed', `You laid it in “${club.name}”`);
      shelf.keepTable(table);
      return {};
    },
    // ---- trouble, and handing over ----
    async quiet(shelf, { club: id, person, days, reason }) {
      if (days !== 0 && cleanText(reason, 300).length < 2) throw refuse('This needs a reason. The person can read it.');
      const { club, table } = await atTable(shelf, id, 'A step against a member and its reason, closed', (state, me, now) => at.quiet(state, person, days, cleanText(reason, 300), me, now));
      if (days === 'out') { await post.without(shelf, club, table, person); shelf.keepClub(club); shelf.keepTable(table); }
      return {};
    },
    async deputy(shelf, { club: id, person }) {
      const { club, table } = shelf.lead(id);
      if (club.me !== club.host) throw refuse('Only the host chooses the deputy.');
      if (person !== null && memberOf(club, person).id === club.host) throw refuse('The host cannot be the deputy as well.');
      club.deputy = person;
      await change(shelf, club, table, `“${club.name}” has another deputy`);
      shelf.keepClub(club); shelf.keepTable(table);
      return {};
    },
    async hand(shelf, { club: id, person }) {
      const { club, table } = shelf.lead(id);
      if (club.me !== club.host) throw refuse('Only the host can hand the club over.');
      if (memberOf(club, person).id === club.me) throw refuse('You are the host already.');
      Object.assign(club, { host: person, role: 'member', deputy: club.deputy === person ? null : club.deputy, invitations: [], door: [] });
      await change(shelf, club, table, `“${club.name}” has another host`);
      shelf.keepClub(club); shelf.keepTable(table); shelf.forgetDoor(id); // whoever is no longer the host needs to know nothing of the people at the door
      return {};
    },
    async leave(shelf, { club: id, words }) {
      const { club, table } = shelf.mine(id);
      if (words !== 'stay' && words !== 'go') throw refuse('Choose what is to happen to your words.');
      if (club.me === club.host && club.members.length > 1 && !club.ended) throw refuse('You are the host. Hand the club over first, or close it.');
      if (!club.out && !club.ended && table.state.events.length) {
        const before = table.state, { table: after, refused } = at.leave(before, club.me, shelf.now, { words });
        if (!refused) { table.state = after; await post.tellEvents(shelf, club, table, before, words === 'go' ? 'That you leave and take your words along, closed' : 'That you leave, closed'); }
        await post.tell(shelf, club, table, { do: 'leave' }, 'That you leave the club, closed', `You left “${club.name}”`);
      }
      shelf.drop(id); shelf.leave(id);
      return { unsent: table.unsent.length > 0 };
    },
    async end(shelf, { club: id, words = '' }) {
      const { club, table } = shelf.lead(id);
      if (club.me !== club.host) throw refuse('Only the host can close the club.');
      club.ended = { at: shelf.now, words: cleanText(words, 300) };
      Object.assign(club, { invitations: [], door: [] });
      await post.tell(shelf, club, table, { do: 'end', words: club.ended.words }, 'That the club is closed, and why, closed', `You closed “${club.name}”`);
      shelf.keepClub(club); shelf.keepTable(table);
      return {};
    },
    // ---- small things ----
    async place(shelf, { club: id, garden }) {
      if (!(garden === null || (Number.isInteger(garden) && garden >= 1 && garden <= 6))) throw refuse('There are six gardens.');
      const club = shelf.club(id), way = shelf.way(id);
      if (club) shelf.keepClub({ ...club, garden }); else if (way) shelf.keepWay({ ...way, garden });
      return {};
    },
    async seen(shelf, { club: id }) { const club = shelf.club(id); if (club) shelf.keepClub({ ...club, seen: shelf.now }); return {}; },
    /** Once a day: words whose time is over go. */
    async tidy(shelf) { for (const { id } of shelf.clubs()) { const table = shelf.table(id), state = table?.state && at.forget(table.state, shelf.now); if (state && state !== table.state) shelf.keepTable({ ...table, state }); } return {}; },
  };
}
export const deputyIsDue = (club) => club.members.length >= DEPUTY_FROM && !club.deputy;
export { clockWords };
