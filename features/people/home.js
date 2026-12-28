// internet://home/people: whom the visitor meets, whom they have added, what is known about each, and a text to ask somebody to come. A drawing of what is given.
import { NETWORKS, keyOf, pageOf } from './address.js';
import { codeOf } from './claim.js';
import { breakable, clockOf, dayIn } from './fit.js';

const at = (person) => `@${person.handle}${person.network === 'invented' ? ', invented' : ` on ${NETWORKS[person.network]}`}`;

/** The words for somebody who does not know this place. The visitor sends them, in their own name, or does not. */
export const invitation = (person) => `Hello, I use a small city that stands for the internet and runs on my own computer. Your public profile can walk through it as a plain figure with your name and the word "unclaimed". It never pretends to be you: it shows your public posts with date and link, and only to me.

If you like that, put this line into your profile, and the figure is yours:
city: ${codeOf(pageOf(person) ?? '')}

You can add "quotes off" or "links only" to that line. If you do not want it, write "city: no", and the figure is gone the next time your profile is read, at the latest a day later.`;

function known(k, person, profile) {
  if (!profile) return [k.p('Being read just now.')];
  if (profile.away === 'failed') return [k.p(`Nothing is known, because the profile could not be read. ${profile.words}`)];
  if (profile.away) return [k.p(`This profile ${profile.words}. So nobody walks here for it, and nothing of it is kept.`)];
  return [
    k.table([
      ['Name', breakable(profile.name)], ['Profile', at(person)],
      ['About', profile.about ? k.quote(profile.about) : 'nothing'],
      ['Posts', profile.quotes ? `${profile.read} read, ${profile.posts.length} of them can be shown` : 'none are shown, its owner does not want that'],
      ['Newest', profile.posts[0] ? `${dayIn(profile.posts[0].time)}: ${profile.posts[0].text}` : 'none'],
      ['Claimed', profile.claimed ? 'yes, the line of this city stands in the profile' : 'no'],
      ...(person.network === 'invented' ? [] : [['Read', `today at ${clockOf(profile.at)}`], ['Forgotten', `tomorrow at ${clockOf(profile.until)}`]]),
    ]),
    k.small(person.network === 'invented' ? 'All of this is invented and comes from the demonstration.' : 'That is all. Everybody can read it on the profile itself. No numbers about followers, no guess at age, place, job or mood, and no picture are kept.'),
  ];
}

/** @param {{today:object[], added:object[], away:object[], counts:object, from:string|null, busy:boolean, trouble:string, off:boolean, typed:string, news:string, open:{key:string, what:string}|null, profile:(key)=>object|null}} s
 *  @param {{type(text), add(text), remove(person), again(id), show(key, what), never(key), turn(on)}} go */
export function drawHome(k, s, go) {
  const opened = (person) => { const key = keyOf(person); return s.open?.key !== key ? [] : s.open.what === 'ask' ? [k.field({ label: `A text for ${person.name}`, hint: 'Select it and copy it. You send it yourself, wherever you like: the city sends nothing.', value: invitation(person), lines: 17 })] : known(k, person, s.profile(key)); };
  const line = (person, ...links) => k.box(k.p(k.strong(breakable(person.name)), ' ', k.quiet(at(person)), k.quiet(person.why ? ` ${person.why}` : '')), k.p(...links.flatMap((link, i) => (i ? [' \u00a0 ', link] : [link]))), ...opened(person));
  const shows = (person) => s.open?.key === keyOf(person) && s.open.what === 'known';
  const ways = (person) => [k.link(shows(person) ? 'Close' : 'What is known', () => go.show(keyOf(person), 'known')), ...(pageOf(person) ? [k.link('Ask them to come', () => go.show(keyOf(person), 'ask'))] : [])];
  return [
    k.large('Up to eight of the people in the street stand for a public profile.'),
    k.p('An organisation is somebody with two boards that show the latest of its posts that can be shown here. A person is a plain grey figure with a name: it does not look, move or speak like them.'),
    k.p('"Unclaimed" means that nobody behind the profile knows about this city or controls the figure. They are silent, unless you have found one of their posts good.'),
    k.check({ label: 'Let such figures walk here', on: !s.off, onChange: go.turn }),
    k.heading('Out today'),
    ...(s.off ? [k.p('Nobody, you have switched them off.')] : s.today.length ? s.today.map((c) => k.box(k.p(k.strong(breakable(c.profile.name)), ' ', k.quiet(c.why), ...(c.person.added ? [] : [' ', k.link(shows(c.person) ? 'Close' : 'What is known', () => go.show(c.key, 'known')), ' \u00a0 ', k.link('Not again', () => go.never(c.key))])), ...(c.person.added ? [] : opened(c.person)))) : [k.p(s.busy ? 'Profiles are being read.' : s.trouble ? `Nobody. ${s.trouble}` : 'Nobody.')]),
    k.heading('Add somebody'),
    k.field({ label: 'A public profile', hint: 'A handle such as @name.bsky.social or @name@mastodon.social, or the address of the profile.', value: s.typed, most: 300, onInput: go.type, onEnter: go.add }),
    k.p(k.link('Add this profile', () => go.add(null))),
    k.news(s.news),
    k.heading(`Added by you: ${s.added.length || 'nobody'}`),
    ...s.added.map((person) => line(person, ...ways(person), k.link('Remove', () => go.remove(person)))),
    ...(s.away.length ? [k.heading('Not again'), k.list(s.away.map((e) => [`@${e.value.name} `, k.link('Let them come again', () => go.again(e.id))]))] : []),
    k.heading('Where the names come from'),
    k.p(`The city comes with a list of organisations, ${s.counts.organisations || 'none'} in all. `, s.from ? `${s.counts.persons} more profiles come from the file ${s.from} on this computer, which its owner has put there. ` : 'There is no list of persons: a person walks here only if you add them. ', 'From these the city chooses by the subjects you asked to see more of, then by lot, and nobody walks here two days in a row.'),
    k.p('A profile is read at most once a day and forgotten a day later. Whoever asks their network not to be found, or writes "city: no" into their profile, does not walk here. Nothing from LinkedIn is read, and nothing from X without a paid key of your own.'),
  ];
}
