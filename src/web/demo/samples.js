// Made-up posts by made-up people, for trying the cards without the internet. Every sheet made from them says that it is a sample.
const author = (name, handle, avatar = null) => ({ name, handle, url: `https://example.com/@${handle}`, avatar });
const picture = (file, width, height, alt, more) => ({ url: `https://pictures.example/${file}`, alt, width, height, ...more });
const post = (id, source, by, text, more = {}) => ({
  id: `sample-${id}`, source, url: `https://example.com/posts/${id}`, author: by, text, time: '2026-05-04T16:05:00.000Z', counts: { likes: 1204, reposts: 86, replies: 1 },
  links: [], images: [], embed: null, lang: 'en', sample: true, ...more,
});
const linked = (text, ...found) => ({ text, links: found.map(([words, url]) => ({ url, text: words, at: text.indexOf(words) })) });

const mira = author('Mira Sample', 'mira.example.com', 'https://pictures.example/face.svg'), otto = author('Otto Beispiel', 'otto@example.social');
const WEATHER = Array.from({ length: 52 }, (_, week) => ['\u2744\uFE0F', '\u{1F327}\uFE0F', '\u26C5', '\u2600\uFE0F', '\u{1F308}'][(week % 3) + (week > 12 && week < 40 ? 2 : 0)]).join('');
const LONG = 'The baker on our corner has kept the same sourdough alive since 1987. This morning she gave me a spoonful in a jam jar and a page of instructions, written by hand, with two spelling mistakes and one drawing of a cat.';

export const SAMPLES = [
  post('short', 'bluesky', mira, 'Hello, street.'),
  post('one-word', 'mastodon', otto, 'Rain!', { counts: {} }),
  post('emoji', 'bluesky', mira, 'Family trip \u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466} to the lighthouse \u{1F3F3}\uFE0F\u200D\u{1F308} with \u{1F44B}\u{1F3FD} from the \u{1F1EE}\u{1F1F8} team \u2764\uFE0F'),
  post('emoji-rows', 'mastodon', otto, `The weather of my year, week by week:\n\n${WEATHER}\n\nThe best of it: \u2764\uFE0F the lake in May, \u{1F468}\u200D\u{1F469}\u200D\u{1F467} all of us in July, \u{1F1E8}\u{1F1ED} a train over the Alps, and 5\uFE0F\u20E3 rainbows.\n\n\u0634\u0643\u0631\u0627 \u{1F64F}\u{1F3FD} \u0644\u0643\u0645 \u{1F389} \u062C\u0645\u064A\u0639\u0627 \u2764\uFE0F`),
  post('directions', 'bluesky', mira, '', linked(LONG + ' ' + LONG + '\n\nThey said \u0634\u0643\u0631\u0627 \u{1F389} \u0644\u0643\u0645 and waved.\nIt says \u0647\u0646\u0627 walks.example.org \u0627\u0644\u0622\u0646 on the door.\n\u0645\u0646 Paris \u{1F950} Rome \u{1F355} \u0625\u0644\u064A\u0643\u0645\n\u0627\u0644\u062E\u0631\u064A\u0637\u0629 Map: maps.example.org by Mira \u0647\u0646\u0627', ['walks.example.org', 'https://walks.example.org/'], ['maps.example.org', 'https://maps.example.org/'])),
  post('quote-marks', 'mastodon', otto, '\u201CMeasure twice, cut once,\u201D said my grandmother, and then she cut twice.'),
  post('middle', 'bluesky', mira, LONG),
  post('links', 'bluesky', mira, '', { ...linked('\u{1F9F5} New walk along the canal: example.com/walks/canal and the map is at maps.example.org, print it out before you go.', ['example.com/walks/canal', 'https://example.com/walks/canal'], ['maps.example.org', 'https://maps.example.org/']) }),
  post('landscape', 'bluesky', mira, 'The harbour at six in the morning.', { images: [picture('wide.svg', 1600, 900, 'A harbour with three boats at sunrise')] }),
  post('portrait', 'mastodon', otto, 'He has been waiting for me at the window again, and he wants me to know it.', { images: [picture('tall.svg', 900, 1200, 'A cat behind a window')] }),
  post('only-picture', 'bluesky', mira, '', { images: [picture('tall.svg', 900, 1200, 'A cat behind a window')] }),
  post('four-pictures', 'bluesky', mira, 'Four days, four skies.', { images: ['wide.svg', 'tall.svg', 'square.svg', 'wide.svg'].map((f, i) => picture(f, ...[[1600, 900], [900, 1200], [1000, 1000], [1600, 900]][i], `Sky ${i + 1}`)) }),
  post('missing-picture', 'mastodon', otto, 'This one got lost on the way.', { images: [picture('missing.png', 1200, 800, 'Two swans on a frozen pond')] }),
  post('film', 'bluesky', mira, 'Watch until the end.', { images: [picture('wide.svg', 1600, 900, '', { film: true })] }),
  post('story', 'hackernews', author('sample_reader', 'sample_reader'), 'Show HN: A clock that is only right when nobody looks', { title: 'Show HN: A clock that is only right when nobody looks', counts: { points: 412, replies: 97 }, links: [{ url: 'https://clock.example.com/', text: 'clock.example.com' }] }),
  post('story-with-words', 'hackernews', author('sample_reader', 'sample_reader'), `Ask HN: What do you print on paper?\n\n${LONG}\n\nI print maps, recipes and letters.`, { title: 'Ask HN: What do you print on paper?', counts: { points: 88, replies: 1 } }),
  post('card', 'bluesky', mira, 'Worth your ten minutes.', { card: { url: 'https://journal.example.org/bridges', title: 'Why old bridges hum in the wind', description: 'An engineer listens to seven bridges in seven towns and writes down their notes. The oldest of them, built of iron in 1874, hums a low F whenever the wind comes from the harbour; the youngest has never made a sound, and nobody can tell him why.', image: 'https://pictures.example/wide.svg' }, links: [{ url: 'https://journal.example.org/bridges', text: 'Why old bridges hum in the wind' }] }),
  post('quote', 'bluesky', mira, 'This. Every single word of it.', { quote: post('quoted', 'bluesky', otto, LONG) }),
  post('quote-picture', 'bluesky', mira, 'I could look at him all day.', { quote: post('quoted-picture', 'bluesky', otto, '', { images: [picture('tall.svg', 900, 1200, 'A cat behind a window')] }) }),
  post('quote-page', 'bluesky', mira, 'He is right about the harbour.', { quote: post('quoted-page', 'bluesky', otto, 'Notes from the pier: notes.example.org/pier', { links: [{ url: 'https://notes.example.org/pier', text: 'notes.example.org/pier', at: 21 }], card: { url: 'https://notes.example.org/harbour', title: 'What a harbour sounds like at night' }, note: 'It quotes a post that is not shown here.' }) }),
  post('quote-film', 'bluesky', mira, 'Look at the very last second.', { quote: post('quoted-film', 'bluesky', otto, '', { images: [picture('wide.svg', 1600, 900, 'The harbour, filmed from the pier', { film: true })] }) }),
  post('japanese', 'mastodon', author('\u898B\u672C \u82B1\u5B50', 'hanako@example.social'), '\u4ECA\u65E5\u306F\u5929\u6C17\u304C\u3044\u3044\u306E\u3067\u3001\u5DDD\u6CBF\u3044\u3092\u81EA\u8EE2\u8ECA\u3067\u8D70\u308A\u307E\u3057\u305F\u3002\u300C\u6A4B\u306E\u4E0B\u306E\u732B\u300D\u306B\u3082\u4F1A\u3048\u307E\u3057\u305F\u3002', { lang: 'ja' }),
  post('arabic', 'bluesky', mira, '\u0635\u0628\u0627\u062D \u0627\u0644\u062E\u064A\u0631 \u064A\u0627 \u0645\u062F\u064A\u0646\u0629. \u0627\u0644\u0634\u0645\u0633 \u0645\u0634\u0631\u0642\u0629 \u0627\u0644\u064A\u0648\u0645 \u0648\u0627\u0644\u0642\u0647\u0648\u0629 \u062C\u0627\u0647\u0632\u0629.', { lang: 'ar' }),
  post('cut', 'x', author('Sample Account', 'sample_account'), `${LONG} And then there is the matter of the\u2026`, { cut: true, time: '2025-02-02' }),
  post('list', 'mastodon', otto, 'Things in the shed:\n\n- a ladder\n- half a bicycle\n- eleven jam jars\n- the other half\n- one very old map\n- dust'),
  post('column', 'mastodon', otto, Array.from({ length: 5 }, (_, i) => `${['First', 'Then', 'After that', 'Later', 'In the end'][i]}: ${LONG}`).join('\n\n')),
  post('endless', 'hackernews', author('sample_reader', 'sample_reader'), Array.from({ length: 24 }, (_, i) => `Paragraph ${i + 1}. ${LONG}`).join('\n\n'), { counts: { points: 12, replies: 3 } }),
  post('long-address', 'mastodon', author('A Person With A Remarkably Long Display Name Who Did Not Know When To Stop', 'somebody_with_a_very_long_name@social.a-remarkably-long-domain-name.example'), 'https://archive.example.org/collections/maps/1887/survey-of-the-northern-harbour-sheet-14-of-32.html?view=full&lang=en', { links: [{ at: 0, url: 'https://archive.example.org/collections/maps/1887/survey-of-the-northern-harbour-sheet-14-of-32.html?view=full&lang=en', text: 'https://archive.example.org/collections/maps/1887/survey-of-the-northern-harbour-sheet-14-of-32.html?view=full&lang=en' }] }),
];

const chosen = (...ids) => SAMPLES.filter((p) => ids.includes(p.id.replace('sample-', '')));
const profile = (source, by, bio, counts, posts, more = {}) => ({ id: `sample-${by.handle}`, source, ...by, banner: null, bio, counts, links: [], posts, sample: true, ...more });
const WALKS = 'I walk along canals and write down what I see. \u{1F6A3} Maps at maps.example.org';
/** Made-up people. */
export const PEOPLE = [
  profile('bluesky', mira, WALKS, { followers: 1840, following: 212, posts: 973 }, chosen('landscape', 'links', 'short', 'quote', 'quote-picture', 'quote-page', 'card', 'film', 'middle'), { links: linked(WALKS, ['maps.example.org', 'https://maps.example.org/']).links }),
  profile('mastodon', { ...otto, avatar: 'https://pictures.example/square.svg' }, 'New here.', { followers: 1, following: 3, posts: 0 }, []),
  profile('x', author('', 'sample_account'), '', {}, [], { note: 'X shows profiles only on its own pages.' }),
  profile('bluesky', author('Quiet Sample', 'quiet.example.com'), '', { followers: 12, following: 340, posts: 57 }, []),
  profile('mastodon', author('A Person With A Remarkably Long Display Name Who Did Not Know When To Stop', 'somebody_with_a_very_long_name@social.a-remarkably-long-domain-name.example', 'https://pictures.example/missing.png'), Array(5).fill(LONG).join('\n\n'), { followers: 128_400_212, following: 0, posts: 88_123 }, chosen('endless', 'column', 'japanese', 'arabic', 'emoji', 'four-pictures'), { links: [1, 2, 3, 4].map((n) => ({ url: `https://example.org/${n}`, text: `example.org/a-page-with-a-rather-long-address-number-${n}` })) }),
];

const drawing = (width, height, inside) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#ddd"/>${inside}<text x="50%" y="${height - 30}" text-anchor="middle" font-family="Times" font-size="${width / 22}">a sample picture, ${width} \u00d7 ${height}</text></svg>`;
/** Drawings that stand in for photographs. */
export const PICTURES = {
  'wide.svg': drawing(1600, 900, '<circle cx="1180" cy="330" r="150" fill="#fff"/><path d="M0 620h1600v280H0z" fill="#999"/><path d="M300 560h300l-60 90H360zM440 560V360l130 200z" fill="#333"/>'),
  'tall.svg': drawing(900, 1200, '<path d="M150 120h600v800H150z" fill="#fff"/><path d="M450 120v800M150 520h600" stroke="#333" stroke-width="16"/><path d="M340 920V700l50 60h120l50-60v220z" fill="#333"/>'),
  'square.svg': drawing(1000, 1000, '<path d="M0 700L330 300l240 260 180-160 250 300v300H0z" fill="#888"/>'),
  'face.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect width="400" height="400" fill="#ccc"/><circle cx="200" cy="165" r="80" fill="#444"/><path d="M60 400c0-190 280-190 280 0z" fill="#444"/></svg>',
};
