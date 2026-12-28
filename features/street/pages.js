// The two pages of the streets: the card that says why something hangs here, and internet://home/streets, where everything that decides about
// it can be read and changed.
import { ELSE } from './choose.js';
import { FEWER } from './street.js';
import { cut, dateOf, hostOf } from './item.js';
import { MOST_SUBJECTS, NEEDED, SURPRISE, said, subjectsOf, whoOf } from './wishes.js';

export const ADDRESS = 'internet://home/streets';
const STREETS = { timeline: 'The Timeline', com: '.com', org: '.org', localhost: 'Localhost Lane' }, SHOWN_WORDS = 24;
const whereIs = (place) => `${place.kind === 'stall' ? 'Market stall' : 'Column'}, ${STREETS[place.arm] ?? place.arm}${place.lot?.spec ? ', packed up while a house stands there' : ''}`;
/** Links one after another in a line, with room between them. */
const between = (list) => list.flatMap((x, i) => (i ? ['\u00a0\u00a0 ', x] : [x]));

/** @param {object} k the kit of a sheet @param {{street:object, id:string, done:string, act:(what:string)=>void}} o  done: what has just been changed */
export function drawWhy(k, { street, id, done, act }) {
  const x = street.at(id);
  if (!x) return [k.p('Nothing hangs here at the moment.'), k.p(k.link('Your streets', ADDRESS))];
  const { item } = x, topic = item.subject, wanted = street.wishes().asked, asked = topic && wanted.some((i) => i.subject === topic), who = whoOf(item).name;
  return [
    k.quote(item.title),
    ...street.reasons(id).map((text) => k.p(text)),
    k.small(`It was chosen on this computer. The city fetches all ${street.shelves.length || ''} shelves whole, the same for everybody, so no shelf learns what you like. How often others liked it was not looked at.${item.image ? ' Its picture was fetched by itself, together with those of the other posters: whoever keeps it could see that it was asked for.' : ''}`),
    done && k.news(done),
    k.list(
      topic && !asked && wanted.length < MOST_SUBJECTS && k.link(`More about ${topic}`, () => act('more')),
      topic && asked && k.link(`Stop asking for ${topic}`, () => act('unask')),
      topic && k.link(`Nothing about ${topic} for ${FEWER} days`, () => act('fewer')),
      k.link(`Never anything from ${who}`, () => act('less')),
      k.link(street.saved(id) ? 'Kept. Do not keep it' : 'Keep it', () => act('keep')),
    ),
    k.p(k.link('All of it: your subjects, your rules, what hangs today', ADDRESS)),
  ].filter(Boolean);
}

/** @param {{street:object, trouble:string, all:boolean, showAll:()=>void, narrow?:boolean}} o  all: every learned word and not only the strongest; narrow: the window has no room for a table */
export function drawStreets(k, { street, trouble, all, showAll, narrow = false }) {
  const wishes = street.wishes(), subjects = subjectsOf(street.shelves), asked = wishes.asked.map((i) => i.subject), left = NEEDED - asked.length, rules = street.rules(), kept = street.kept(), { hung } = street;
  const today = hung.map((x) => [k.link(cut(x.item.title, 74), x.item.url), whereIs(x.place), x.share === ELSE ? 'By lot' : !wishes.interests.some((i) => i.subject) ? 'All subjects take turns' : x.why.replace(/\.$/, '')]);
  const byLot = hung.filter((x) => x.share === ELSE).length, count = street.places.length;
  const pick = (name) => (asked.includes(name) ? street.noMore(name) : street.moreAbout(name));
  const words = wishes.learned.filter((i) => i.words), learned = wishes.learned.filter((i) => i.subject), shown = all ? words : words.slice(0, SHOWN_WORDS);
  const now = asked.length === 0 ? 'You have not named a subject yet, so all of them take turns.' : left > 0 ? `You have ${asked.length === 1 ? 'one subject' : 'two subjects'}. With three the streets are better mixed.` : asked.length >= MOST_SUBJECTS ? 'These are five. To choose another one, take one away first.' : 'Up to five fit into one look down a street.';
  return [
    k.large(asked.length ? 'What hangs in your streets, and why' : 'What should hang in your streets? Choose three subjects.'),
    trouble && k.news(trouble),
    k.box(
      asked.length > 0 && k.p('You ask for ', ...asked.flatMap((name, i) => [i ? ', ' : '', k.strong(name), ' ', k.quiet('('), k.link('take away', () => pick(name)), k.quiet(')')]), '.'),
      k.p(now),
      asked.length < MOST_SUBJECTS && subjects.length > 0 && k.p(...between(subjects.filter((s) => !asked.includes(s.name)).map((s) => k.link(s.name, () => pick(s.name))))),
      !subjects.length && k.p(street.state === 'unreachable' ? 'The shelves cannot be reached at the moment. What was chosen today stays where it is.' : 'The shelves are on their way.'),
    ),
    k.slider({ label: 'More of mine, or more surprises', value: wishes.surprise, min: SURPRISE.least, max: SURPRISE.most, shown: `${wishes.surprise} of ${SURPRISE.of} places by lot`, onInput: (n) => street.surprise(n) }),
    k.heading('Hanging today'),
    hung.length && narrow ? k.list(today.map(([title, where, why]) => [title, k.quiet(` ${where}. ${why}.`)]))
      : hung.length ? k.table(today, { head: ['What', 'Where', 'Why'] })
      : k.p(street.state === 'chosen' ? 'Nothing on the shelves of today fits what you want. The places stay empty.' : 'Nothing yet.'),
    k.small(`${hung.length} of ${count} places are filled, ${byLot} of them by lot. The choice is made once a day and stays until tomorrow. Asking again on the same day gives the same street.`),
    k.columns([
      k.heading('What walking has taught the city'),
      ...(wishes.learned.length ? [
        k.p('From what you opened, kept, or stood before for a while. Choose a word, and it counts no more.'),
        learned.length > 0 && k.p('Subjects: ', ...between(learned.map((i) => k.link(i.subject, () => street.forget(i))))),
        shown.length > 0 && k.p('Words: ', ...between(shown.map((i) => k.link(i.words, () => street.forget(i))))),
        words.length > shown.length && k.p(k.link(`All ${words.length} words`, showAll)),
      ] : [k.p('Nothing yet. It learns only from what you open, keep, or stand before for a while, never from walking past.')]),
      k.small('It counts when the streets are filled the next time, and always less than what you ask for yourself.'),
    ].filter(Boolean), [
      k.heading('Your rules'),
      rules.length ? k.list(rules.map((r) => [`${said(r.value)}. `, k.link('Take it back', () => street.takeBack(r.id))])) : k.p('None. “Less of this” before a poster makes one, and it holds from then on.'),
      k.heading('Kept'),
      kept.length ? k.list(kept.slice(0, 40).map((s) => [k.link(s.title, s.url), k.quiet(` ${[s.from, hostOf(s.url), dateOf(s.at)].filter(Boolean).join(', ')} `), k.link('Do not keep', () => street.unkeep(s.id))])) : k.p('Nothing. “Keep it” before a poster puts it here.'),
    ]),
    k.heading('Where it comes from'),
    k.p(`Every city like this one fetches the same ${street.shelves.length || ''} shelves: public lists of posts, papers, articles, films and things people have made. They are read whole, and the choice is made here. No network and no website is told what you like, and nobody can pay for a place. What carries pornographic, coarse or hateful words is left out: a list of words decides that, and it knows no meaning. Only the pictures on the posters are fetched one by one, all of a street at once and not when you walk past: whoever keeps such a picture can see that it was asked for.`),
    k.small('There is no shelf from X, LinkedIn or YouTube. YouTube asks programs to stay away from its lists, and the city does not ask the other two for any. A film on YouTube hangs here when somebody posts a link to it elsewhere.'),
  ].filter(Boolean);
}
/** What the city's own notice says, between the posters. */
export function noticeFor(street) {
  const n = street.wishes().asked.length;
  return { id: `notice ${n > 0}`, notice: true, what: 'A notice from the city', title: n ? 'These posters were chosen for you, on your own computer.' : 'What should hang here? Choose three subjects.', text: 'The posters on these columns and the market stalls are filled anew every day. Some go by lot, and you say how many. Nobody can pay for a place, and no network is told what you like.', link: n ? 'Change what hangs here' : 'Choose what hangs here', url: ADDRESS };
}
/** The one line on the visitor's own page. */
export const homeNote = (street) => { const { asked } = street.wishes(); return asked.length ? `You ask for ${asked.map((i) => i.subject).join(', ')}.` : 'Choose three subjects.'; };
