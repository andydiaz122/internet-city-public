// Shelves full of invented posts by invented people, for the tests and for looking at the streets without the internet. Every name says
// that nobody is meant, and every address ends in .example, which never belongs to anybody.
const SAID = {
  space: ['A comet that was not there last week', 'Why the rings of Saturn rain', 'Forty hours of one star, in one picture', 'The moon has a new small neighbour', 'What a telescope sees when it looks at nothing', 'Dust from the far side', 'How to weigh a planet from here', 'A year without an eclipse', 'The slowest satellite', 'Listening to the sun', 'Two moons in one photograph', 'Where the night is still dark', 'I built a sundial that also tells the season. It is wrong by four minutes, and I know why now: the garden wall leans.'],
  science: ['Snails remember the way home', 'How cold can water be and still flow?', 'The oldest leaf in the drawer', 'We measured the same table 412 times', 'A frog that is quiet on purpose'],
  history: ['The baker who kept every receipt', 'A map with one street too many', 'Letters from a lighthouse, 1871', 'Who invented the pocket?', 'A tram ticket found in a violin', 'The town that moved its church twice', 'Shopping lists from 1903', 'A bridge nobody remembers ordering', 'The clockmaker’s apprentice writes home', 'Umbrellas, a short history', 'Why the market has always been on Thursday', 'The last lamplighter', 'Three keys and no door'],
  mathematics: ['A proof that fits on a postcard', 'Why 17 comes up so often', 'Knots nobody can untie', 'The shortest way through every room'],
  software: ['A text editor in 300 lines', 'Your build is slow because of one file', 'Reading a stack trace out loud', 'The bug was a leap second', 'I deleted half of the code and nobody noticed for a month. Then I deleted the other half. Now everybody is happier, and so is the computer.'],
  games: ['A game about waiting for the bus', 'Lighthouse Keeper, second night', 'Chess with a third colour', 'You are the fog'],
  projects: ['A clock that counts in tides', 'Kettle with a memory', 'Shelf made from one door', 'A radio you wind up', 'A map of every bench in town', 'Pocket loom', 'A bird table that counts', 'Paper boats, to scale', 'A lamp made from a colander', 'One-button weather station', 'The folding desk', 'A bell for shy visitors', 'Seeds in a matchbox', 'A bicycle for two umbrellas', 'Puppets from old gloves', 'A sundial for the kitchen', 'Letters you can plant', 'The quiet doorbell', 'A chessboard in a tin', 'Shoes for snowmen'],
  startups: ['Umbrellas you may leave anywhere', 'Bread by letterbox', 'One lamp, repaired for ever'],
  books: ['The Quiet Ferry', 'A Year of Small Rooms', 'How to Fold a River', 'Instructions for the Weather'],
  art: ['Forty portraits of one chair', 'Paint made from rust', 'A mural only trains can see', 'The colour nobody ordered'],
  cooking: ['Soup that is better on the third day', 'Can I freeze a pancake?', 'The crust is the point', 'Beans, slowly'],
  economics: ['What a queue is worth', 'The price of an empty seat', 'Who pays for free parking?', 'Two towns, one bridge, no toll'],
  law: ['May a neighbour own the shade?', 'A contract written on a napkin', 'The court that sat in a barn', 'What the small print really said'],
  philosophy: ['Is a mended cup the same cup?', 'On being nearly right', 'The question behind the question', 'Could a map ever be finished?'],
  music: ['An album recorded in a stairwell', 'Songs for the last bus', 'The violin with five strings', 'Silence, side two'],
  film: ['Fourteen minutes of rain', 'The last projectionist', 'A film without a single word', 'Shot entirely from a tram'],
  design: ['A chair for people who leave early', 'Signs that nobody needs to read', 'The handle tells you what to do'],
  careers: ['How I became a piano tuner at 50', 'Asking for less work, and getting it', 'The interview was in a greenhouse', 'Is it normal to like Mondays?'],
  security: ['The password was on the poster', 'A lock that explains itself', 'What a camera sees at the back door'],
  biology: ['Moss keeps the time', 'A fish that hums', 'How a seed decides'],
  sport: ['Ninth place, and delighted', 'The race everybody walked', 'A goalkeeper who knits'],
  weblogs: ['I walked to work backwards', 'My grandmother’s handwriting, letter by letter', 'Notes from a very small garden'],
  journalism: ['The village that prints its own news', 'Who checks the checkers?', 'A year of corrections'],
  climate: ['A street that stays cool', 'The bog that came back', 'Counting swallows again'],
  engineering: ['A bridge that hums at noon', 'Repairing a lift with a spoon', 'The quietest gearbox so far'],
  research: ['What 900 lost gloves have in common', 'A negative result, gladly published', 'Measuring a sigh'],
  data: ['Every train, on time and not', 'A hundred years of first frosts'], culture: ['The museum of things put back', 'How towns name their streets'],
  humanities: ['A dictionary of last words', 'The comma that moved a border'], podcasts: ['Two people, one kettle', 'The night shift'], medicine: ['Better sleep on night trains'],
  videos: ['A slow walk along a canal', 'How a bell is cast', 'Mending a net'], general: ['It snowed on one side of the street', 'The ferry was early', 'Somebody returned the garden gnome'],
};
const WHO = ['Ada Example', 'Bo Placeholder', 'Cleo Invented', 'Dan Nobody', 'Eve Sample', 'Finn Made-Up', 'Gus Pretend', 'Hana Fiction', 'Ivo Imaginary', 'Jo Nonesuch', 'Kit Dummy', 'Lena Notreal', 'Max Stand-In', 'Nia Standin', 'Otto Figment', 'Pia Supposed'];
const WHAT = { posts: ['post', 'A post'], videos: ['video', 'A film'], papers: ['link', 'A paper'], questions: ['link', 'A question'], books: ['link', 'A book'], albums: ['link', 'An album'], articles: ['link', 'An article'], podcasts: ['link', 'A podcast'] };
const TEXT = ['Nothing about it was planned, which is the best part.', 'It took one winter, a borrowed ladder and a good deal of tea. The second one will be quicker.', 'With drawings, and with everything that went wrong along the way.', '', 'Short, and worth the time.'];

/** @returns {{id:string, at:number, items:object[]}[]} one for each shelf, in the form in which the server half keeps them */
export function inventedShelves(shelves, now, { each = 9, pictures = [] } = {}) {
  let n = 0;
  return shelves.map(({ id, topic, makers, kind }, s) => {
    const titles = SAID[topic] ?? SAID.general, [itemKind, what] = makers && /projects|collection/.test(kind) ? ['product', 'Made by one person'] : WHAT[kind] ?? ['link', 'An article'];
    const same = shelves.filter((x) => (SAID[x.topic] ?? SAID.general) === titles).map((x) => x.id); // no two shelves tell the same story
    const items = Array.from({ length: each }, (_, i) => {
      const turn = n++, nth = i * same.length + same.indexOf(id), title = titles[nth % titles.length], part = Math.floor(nth / titles.length), who = `${WHO[turn % WHO.length]}${turn < WHO.length ? '' : ` ${Math.floor(turn / WHO.length) + 1}`}`, page = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
      return { id: `${id}:${i}`, shelf: id, subject: topic === 'general' ? null : topic, kind: itemKind, what, title: part ? `${title}, part ${part + 1}` : title, text: TEXT[(turn + s) % TEXT.length], author: { name: who, handle: `${who.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.example` }, url: `https://${topic}.example/${id}/${page}${i}`, at: new Date(now - (i + 1) * 5 * 3_600_000).toISOString(), ...(pictures.length && turn % 4 === 1 && { image: pictures[turn % pictures.length] }) };
    });
    return { id, at: now, items };
  });
}
