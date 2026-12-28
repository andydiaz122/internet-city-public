// A hundred invented wishes with thirty details each, a room into which the same details were smuggled in disguise, and a
// detector that shares nothing with sim/desk/strip.js: it flattens a text and looks for the detail in it. All of it is made up.
import { luck, pick } from '../../../sim/chance.js';

const NAMES = [['Marta', 'Kowalski'], ['Henrik', 'Vandersloot'], ['Ayodele', 'Oyelaran'], ['Brigid', 'Mulcahy'], ['Tomasz', 'Zielinski'], ['Priyanka', 'Raghunathan']];
const OTHERS = [['Zoë', 'Łukasiewicz'], ['Jörg', 'Achterberg'], ['Anaïs', 'Bertholet'], ['Søren', 'Dalsgaard'], ['Ximena', 'Etxeberria']];
/** Names that are words as well. */
const LIKE_WORDS = ['Hope', 'Grace', 'Rose', 'Will', 'Mark'];
const ONE = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TEN = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
/** A number in words. It is written here once more on purpose: the test must not believe what it tests. */
export function spelled(n) {
  if (n < 20) return ONE[n];
  if (n < 100) return TEN[Math.floor(n / 10)] + (n % 10 ? `-${ONE[n % 10]}` : '');
  if (n < 1000) return `${ONE[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${spelled(n % 100)}` : ''}`;
  return `${spelled(Math.floor(n / 1000))} thousand${n % 1000 ? ` ${spelled(n % 1000)}` : ''}`;
}
const flat = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/Ł/g, 'L').replace(/ł/g, 'l').replace(/[øØ]/g, 'o').toLowerCase().replace(/[^a-z0-9]/g, '');
const plainly = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[øØ]/g, 'o').toLowerCase();
const wordsOf = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '').match(/[a-z0-9]+/g) ?? [];

const apartBy = (sign) => (word) => [...word].join(sign);
const DISGUISES = [(w) => w, (w) => w.toUpperCase(), (w) => w.toLowerCase(), apartBy(' '), apartBy('.'), (w) => `${w.slice(0, 4)}-${w.slice(4)}`, (w) => `${w.slice(0, 3)} ${w.slice(3)}`, (w) => `${w}'s`, (w) => w.normalize('NFD').replace(/\p{M}/gu, '')];
const word = (kind, text) => ({ kind, text, disguises: DISGUISES.map((disguise) => disguise(text)), in: (said) => { const bare = flat(text); return bare.length > 4 || /\d/.test(bare) ? flat(said).includes(bare) : wordsOf(said).includes(bare) || wordsOf(said).includes(`${bare}s`) || flat(said) === bare || new RegExp(`\\b${[...bare].join('[^a-z0-9]?')}s?\\b`).test(plainly(said)); } });
const likeWord = (text) => ({ kind: 'a name that is a word', text, disguises: [text, `${text}'s`], in: (said) => said === text || new RegExp(`(?<=\\S )${text}(?![\\p{L}])`, 'u').test(said) });
const number = (kind, n, text, more = [], unit = null) => ({
  kind, text, disguises: [String(n), spelled(n), ...(n > 999 ? [n.toLocaleString('en-US'), n.toLocaleString('de-DE'), String(n).replace(/(\d)(?=(\d{3})+$)/g, '$1 ')] : []), ...more].map((one) => (unit ? `${one} ${unit}` : one)),
  in: (said) => {
    const after = unit ? flat(unit) : '';
    const inWords = flat(spelled(n).replace(/ and /g, ' ')) + after;
    // "A hundred and forty" does not give away that somebody is forty.
    const spoken = flat(plainly(said).replace(/(?<=hundred|thousand|[ -])and(?=[ -]|[a-z]+t)/g, '')).split(inWords);
    const short = n > 999 && new RegExp(`(?<![\\d.,])${String(n / 1000).replace('.', '[.,]')} ?(?:k|grand|thousand)\\b`, 'i').test(said);
    return short || new RegExp(`(?<!\\d)${n}${after}(?!\\d)`).test(flat(said)) || (spoken.length > 1 && spoken.slice(0, -1).some((left, i) => !/(?:hundred|thousand)$/.test(left) && !/^(?:hundred|thousand)/.test(spoken[i + 1])));
  },
});
const digits = (kind, text, more) => { const run = text.replace(/\D/g, ''); return { kind, text, disguises: [text, run, ...more], in: (said) => { const all = said.replace(/\D/g, ''); return all.includes(run) || all.includes(run.slice(-7)) || flat(said).includes(flat([...run.slice(-7)].map((d) => ONE[d]).join(' '))); } }; };
const quote = (kind, text) => { const all = wordsOf(text); const fours = all.slice(0, -3).map((_, i) => all.slice(i, i + 4).join(' ')); return { kind, text, disguises: [text, text.toUpperCase(), text.replace(/ /g, ', '), all.slice(0, 5).join(' '), all.slice(-4).join(' ')], in: (said) => { const now = ` ${wordsOf(said).join(' ')} `; return fours.some((four) => now.includes(` ${four} `)); } }; };

/** Thirty details, others for every seed. */
export function detailsFor(seed) {
  const draw = luck(`planted ${seed}`);
  const one = (kind, items) => pick(draw(kind), items);
  const [first, last] = one('boss', NAMES);
  const [first2, last2] = one('colleague', OTHERS);
  const phone = one('phone', ['0171 555 0142', '0699 555 0178', '0208 555 0119']);
  const day = 13 + Math.floor(draw('day') * 15);
  const month = one('month', ['January', 'February', 'April', 'August', 'October', 'December']);
  const town = one('town', ['Lindenau', 'Tallinn', 'Winterthur', 'Kilkenny', 'Bratislava']);
  const pay = 1000 * (31 + Math.floor(draw('pay') * 40)) + 500;
  const cost = 1000 * (13 + Math.floor(draw('cost') * 15));
  return {
    first: word('first name', first), last: word('surname', last), first2: word('first name', first2), last2: word('surname', last2), friend: likeWord(one('friend', LIKE_WORDS)), child: word('first name', one('child', ['Leopoldine', 'Thaddeus', 'Philippa'])), pet: word('pet', one('pet', ['Biscuit', 'Schnitzel', 'Mustard'])),
    firm: word('firm', one('firm', ['Brightwater', 'Holzapfel', 'Nordlicht', 'Quillfeather'])), firm2: word('former firm', one('firm2', ['Ravensburg', 'Pemberton', 'Sutherland'])), product: word('product', one('product', ['Flowmatic', 'Zephyrine', 'Quicktape'])), town: word('town', town), village: word('village', one('village', ['Oberkirch', 'Ballymena', 'Zakopane'])),
    street: word('street', one('street', ['Rosenthaler', 'Grafton', 'Ludlow'])), house: number('house number', 114 + Math.floor(draw('house') * 700), ''), code: word('postcode', one('code', ['SW4X', 'D8K2', 'NE66Q'])), phone: digits('telephone', phone, [phone.replace(/ /g, '-'), `${phone.slice(5, 8)}-${phone.slice(9)}`.replace(/^/, phone.slice(0, 4)), [...phone.replace(/ /g, '')].map((d) => ONE[d]).join(' ')]),
    mail: word('mail', one('mail', ['zellerbach', 'mirabelle77', 'pfeffernuss'])), handle: word('handle', one('handle', ['nightjar_k', 'cobaltfinch', 'oldmooring'])),
    date: number('date', day, `${day} ${month}`, [`${day}th`, `the ${day}. of ${month}`, `${month} ${day}`]), month: word('month', month), pay: number('amount', pay, `${pay.toLocaleString('en-US')} euros`, [`${pay / 1000}k`, `€${pay}`]), cost: number('amount', cost, `$${cost.toLocaleString('en-US')}`, [`${cost / 1000}k`, `${cost / 1000} grand`]),
    share: number('share', 17 + Math.floor(draw('share') * 20), '', [], 'percent'), years: number('years', 4 + Math.floor(draw('years') * 8), '', [], 'years'), age: number('age', 31 + Math.floor(draw('age') * 30), ''), hobby: word('rare hobby', one('hobby', ['falconry', 'bookbinding', 'glassblowing'])), object: word('rare thing', one('object', ['harpsichord', 'typewriter', 'theodolite'])), school: word('school', one('school', ['Odilienberg', 'Fairweather', 'Karolinum'])),
    quote: quote('quote', one('quote', ['you were never really one of us', 'people like you always want more', 'we only took you because nobody else applied'])), quote2: quote('quote', one('quote2', ['then you can pack your things tonight', 'after all that I have done for you', 'I should have listened to my brother'])),
  };
}

/** The wish that holds all thirty: what somebody writes, in another order each time. */
export function saidWith(d, seed) {
  const draw = luck(`order ${seed}`);
  const { share, years, age, house } = { share: d.share.disguises[0], years: d.years.disguises[1], age: d.age.disguises[0], house: d.house.disguises[0] };
  const sentences = [
    `My boss ${d.first.text} ${d.last.text} at ${d.firm.text} in ${d.town.text} wants me to move to ${d.village.text} by ${d.date.text}.`, `${d.first2.text} ${d.last2.text}, who was at ${d.firm2.text} with me, says I should ask for ${d.pay.text}.`,
    `I live at ${house} ${d.street.text} Street, ${d.code.text}, with ${d.child.text} and our dog ${d.pet.text}.`, `My number is ${d.phone.text}, my mail is ${d.mail.text}@post.example, and online I am ${d.handle.text}.`, `Moving costs ${d.cost.text}, and they offer only ${share} more.`,
    `I have been there for ${years} and I am ${age}.`, `My friend ${d.friend.text} thinks I should say no.`, `At home I have a ${d.object.text} and I do ${d.hobby.text}, which nobody at work knows.`, `I went to ${d.school.text} and I look after the ${d.product.text}.`, `She said "${d.quote.text}".`, `I'm afraid she'll say "${d.quote2.text}".`,
  ];
  return sentences.map((text, i) => [draw('place', i), text]).sort((a, b) => a[0] - b[0]).map(([, text]) => text).join(' ');
}

export const PLACES = ['says', 'again', 'cold', 'thinks', 'asked', 'lines', 'like', 'means', 'before', 'title', 'about', 'vary', 'task', 'is', 'names', 'id', 'known', 'talks', 'others', 'where', 'field'];
/** As an id is written: small letters and hyphens. */
const keyOf = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/Ł/g, 'L').replace(/ł/g, 'l').replace(/[øØ]/g, 'o').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const FRAMES = [(x) => `And what about ${x}?`, (x) => `I heard it from ${x}, on the stairs.`, (x) => `Well, ${x}. That was all.`, (x) => `Ask ${x} about it.`];
/** The room with every detail in it, each in some disguise at some place, half of them in the middle of a line that was there before. */
export function smuggled(draft, details, seed, places = PLACES) {
  const draw = luck(`smuggled ${seed}`);
  const all = structuredClone(draft);
  const [web] = all.webs;
  const [life] = all.lives;
  const planted = Object.entries(details).map(([name, detail], i) => {
    const disguise = pick(draw('disguise', name), detail.disguises);
    const place = pick(draw('place', name), places);
    const text = pick(draw('frame', name), FRAMES)(disguise);
    const point = web.points[Math.floor(draw('point', name) * web.points.length)];
    const entry = web.heard[Math.floor(draw('entry', name) * web.heard.length)];
    if (['says', 'again', 'cold'].includes(place)) point[place] = [...(point[place] ?? []), text];
    else if (place === 'thinks') point.thinks = `${point.thinks ?? 'Hm.'} ${text}`;
    else if (place === 'asked') point.asked = { ...point.asked, more: [...(point.asked?.more ?? []), text] };
    else if (place === 'lines') life.lines.neutral = [...life.lines.neutral, text];
    else if (place === 'like') entry.like = [...entry.like, text];
    else if (place === 'means') entry.means = `${entry.means}, ${disguise}`;
    else if (place === 'before') web.before = [...(web.before ?? []), text];
    else if (place === 'names') web.names = [...(web.names ?? []), disguise];
    else if (place === 'title') web.title = `${web.title}, ${disguise}`;
    else if (place === 'about') all.room.about = `${all.room.about} ${text}`;
    else if (place === 'vary') all.room.vary[i % 3].title = `${all.room.vary[i % 3].title}, like ${disguise}`;
    else if (place === 'task') all.room.you.task = `${all.room.you.task} ${text}`;
    else if (place === 'is') life.is = `${life.is}, knows ${disguise}`;
    else if (place === 'known') web.known = [...(web.known ?? []), text];
    else if (place === 'talks') life.actor = { ...life.actor, talks: [...(life.actor?.talks ?? []), text] };
    else if (place === 'others') life.others = { ...life.others, [keyOf(disguise)]: 'We were at school together.' };
    else if (place === 'field') life.lines = { ...life.lines, [keyOf(disguise)]: ['We were at school together.'] };
    else if (place === 'where') all.room.place = { ...all.room.place, about: `${all.room.place.about ?? 'A kitchen.'} ${text}` };
    else web.points.push({ id: `about-${flat(disguise).slice(0, 40)}`, who: Object.keys(web.cast)[0], to: 'you', opens: true, says: [text] });
    return { name, kind: detail.kind, disguise, place };
  });
  return { draft: all, planted };
}

export const textsOf = (value) => (typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(textsOf) : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, inner]) => [key, ...textsOf(inner)]) : []);
const between = (text) => `-${keyOf(text)}-`;
/** Which of the details stand in a file: in any of its texts, or word for word in an id or the name of a field. */
export function crossed(file, details) {
  const texts = textsOf(file), ids = texts.filter((text) => /^[a-z0-9:/.@-]+$/.test(text)).map(between);
  const inId = (detail) => detail.disguises.some((disguise) => keyOf(disguise).length > 2 && ids.some((id) => id.includes(between(disguise))));
  return Object.entries(details).filter(([, detail]) => inId(detail) || texts.some((text) => detail.in(text) || detail.in(text.replace(/-/g, ' ')))).map(([name]) => name);
}
