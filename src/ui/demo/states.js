// Every state the interface can be in, by name. People, posts and houses are invented.
import { createSheet } from '../../web/sheet.js';
import { face, people, town } from './pretendWorld.js';

const LONG = `https://a-shop-with-a-very-long-name.example/catalogue/spring/${'walking-shoes-for-long-pavements/'.repeat(7)}size-42?colour=brown#reviews`;
const door = { kind: 'door', near: true, verb: 'Step inside', title: 'Bike Around NYC', line: 'Ride through New York', address: 'https://bikearoundnyc.com/', via: 'live', links: [] };
const post = {
  kind: 'post', near: true, verb: 'Read', title: 'Orla Finch', line: 'X, 21 December 2026', address: 'https://x.com/orla_finch/status/20', via: '',
  links: [{ url: 'https://bikearoundnyc.com/', text: 'bikearoundnyc.com', visited: true }, { url: 'https://museum-of-doorknobs.example/opening-hours', text: 'museum-of-doorknobs.example/open…', visited: false }],
};
const open = { address: 'https://en.wikipedia.org/wiki/Pavement_(architecture)', title: 'Pavement (architecture)', via: 'live', state: 'ready', message: '', canGoBack: true, year: null, years: [1996, 2026], filled: false };

const walk = (ui, address = 'internet://square', place = 'X Square') => { ui.here({ address, place }); ui.facing(null); ui.inside(null); };
export const STATES = {
  walking: (ui) => walk(ui),
  timeline: (ui) => walk(ui, 'internet://timeline/2023', 'The Timeline'),
  first: (ui) => walk(ui),
  door: (ui) => { walk(ui, 'https://bikearoundnyc.com/', 'X Square'); ui.facing(door); },
  'door-far': (ui) => { walk(ui); ui.facing({ ...door, near: false }); },
  outside: (ui) => { walk(ui, 'internet://.com/63', '.com Street'); ui.facing({ ...door, verb: 'Look at', title: 'Reddit', address: 'https://www.reddit.com/', via: 'outside' }); },
  post: (ui) => { walk(ui, 'internet://timeline/2026', 'The Timeline'); ui.facing(post); },
  'post-many': (ui) => { // more links than there are digits, short ones and long ones
    walk(ui, 'internet://timeline/2026', 'The Timeline');
    const places = ['museum-of-doorknobs.example/opening-hours/in-winter/and-on-public-holidays', 'slow-post.example', 'news.ycombinator.com/item?id=50997451', 'tea-map.example/lisbon', 'library-of-small-sounds.example/recordings/rain-on-a-tin-roof', 'orla.example', 'fold.example/crane', 'the-night-bus.example/timetable', 'bikearoundnyc.com', 'one-too-many.example'];
    ui.facing({ ...post, title: 'the_sunday_list', links: places.map((p) => ({ url: `https://${p}`, text: p, visited: p === 'bikearoundnyc.com' })) });
  },
  lot: (ui) => { walk(ui, 'internet://.org/27', '.org Street'); ui.facing({ kind: 'sign', near: true, verb: 'Build something', title: 'on this lot', line: 'Any address will do', address: '', links: [] }); },
  person: (ui) => { walk(ui); ui.facing({ kind: 'person', near: true, verb: 'Say hello to', title: 'Orla', line: '', address: '', links: [] }); },
  desk: (ui) => { walk(ui, 'internet://rehearsal', 'The Rehearsal'); ui.facing({ kind: 'desk', near: true, verb: 'Go to', title: 'Your goal', line: 'Nurse', address: '', links: [{ act: 'why', text: 'Why this?' }, { act: 'less', text: 'Less of this' }] }); },
  card: (ui) => { walk(ui); lay(ui, false); },
  'card-writing': (ui) => { walk(ui); talk(ui); lay(ui, true); },
  'long-title': (ui) => { walk(ui, LONG, '.com Street'); ui.facing({ ...door, title: 'The Honourable Society for the Slow and Complete Description of Every Pavement in Every City of the World', address: LONG }); },
  loading: (ui) => { walk(ui); ui.inside({ ...open, state: 'loading', canGoBack: false }); },
  open: (ui) => { walk(ui); ui.inside(open); },
  failed: (ui) => { walk(ui); ui.inside({ ...open, address: 'https://refuses.example/', title: 'refuses.example', state: 'failed', message: 'refuses.example does not let other pages show it.', canGoBack: false }); },
  old: (ui) => { walk(ui); ui.inside({ ...open, year: 2003 }); },
  filled: (ui) => { walk(ui); ui.inside({ ...open, filled: true }); },
  'filled-old': (ui) => { walk(ui); ui.inside({ ...open, filled: true, year: 1999 }); document.querySelector('[aria-controls="ui-years"]').click(); },
  'failed-old': (ui) => { walk(ui); ui.inside({ ...open, filled: true, state: 'failed', year: 1997, message: 'The Internet Archive has no copy of en.wikipedia.org from 1997.' }); document.querySelector('[aria-controls="ui-years"]').click(); },
  'long-address': (ui) => { walk(ui); ui.inside({ ...open, address: LONG }); },
  arabic: (ui) => { walk(ui); ui.inside({ ...open, address: 'https://موقع.وزارة-الاتصالات.مصر/ar/%D9%85%D8%B1%D8%AD%D8%A8%D8%A7', title: 'وزارة الاتصالات' }); },
  lookalike: (ui) => { walk(ui); ui.inside({ ...open, address: 'https://en.wikiped\u0456a.org/wiki/Main_Page' }); },
  'lookalike-filled': (ui) => { walk(ui); ui.inside({ ...open, filled: true, address: 'https://en.wikiped\u0456a.org/wiki/Main_Page' }); },
  asking: (ui) => { walk(ui); ui.open('address'); },
  typing: (ui) => { walk(ui); ui.open('address', { text: 'wiki' }); },
  'typing-words': (ui) => { walk(ui); ui.open('address', { text: 'how do magnets work' }); },
  'typing-handle': (ui) => { walk(ui); ui.open('address', { text: '@orla_finch' }); },
  'typing-address': (ui) => { walk(ui); ui.open('address', { text: 'some-new-site.example/a/page' }); },
  'typing-arabic': (ui) => { walk(ui); ui.open('address', { text: 'موقع.وزارة-الاتصالات.مصر' }); },
  'typing-filled': (ui) => { walk(ui); ui.inside({ ...open, filled: true }); ui.open('address', { text: 'the new york' }); },
  'typing-inside': (ui) => { walk(ui); ui.inside(open); ui.open('address', { text: 'the new york' }); },
  map: (ui) => { walk(ui); ui.open('map'); },
  'map-door': (ui) => { walk(ui); ui.open('map'); document.querySelector('.doors [data-lot="com-right-03"]').click(); },
  'map-large': (ui) => { walk(ui); ui.open('map'); for (let i = 0; i < 3; i++) document.querySelector('.tools .link').click(); },
  wardrobe: (ui) => { walk(ui); ui.open('wardrobe'); },
  'face-reading': (ui) => { walk(ui); face.act('off'); face.tell({ busy: 'Reading photo 2 of 3…' }); ui.open('wardrobe'); },
  face: (ui) => { walk(ui); face.act('read'); ui.open('wardrobe'); },
  'face-correcting': (ui) => { walk(ui); face.act('read'); ui.open('wardrobe'); [...document.querySelectorAll('.face .link')].find((b) => b.textContent === 'Correct it').click(); },
  said: (ui) => { walk(ui); talk(ui); ui.facing(door); },
  talking: (ui) => { walk(ui); talk(ui); ui.open('talk', { text: 'Is that the bike shop?' }); },
  notes: (ui) => { walk(ui); ui.tell('Orla is in the city.'); ui.tell('refuses.example does not let other pages show it.', { action: { label: 'Open it in your browser', run() {} }, stay: true }); },
  help: (ui) => { walk(ui); ui.open('help'); },
  settings: (ui) => { walk(ui); ui.open('settings'); },
  'settings-forget': (ui) => { walk(ui); ui.open('settings'); [...document.querySelectorAll('.settings .link')].find((b) => b.textContent === 'Forget everything').click(); },
};
/** A card at the side, as a part in features/ lays it there. */
function lay(ui, writing) {
  ui.card(createSheet({ title: 'The Slow Reading Society of Lisbon', address: '', follow() {}, draw: (k) => [
    k.quote('We read one chapter a week and talk about nothing else. Whoever has not read it listens.'), k.small('Written on its site on 20 December 2026.'),
    writing && k.field({ label: 'What do you want to say to them?', lines: 4, focus: true }), k.link('Come in', () => {}), k.table([['Seats', 5], ['Taken', 3]], { right: [1] }),
  ] }).card);
}
function talk(ui) {
  ui.heard({ name: 'Orla', text: 'Does anybody know where the library is?', mine: false });
  ui.heard({ name: 'Teo Brandt', text: 'Across the square, the one with the columns. It never closes.', mine: false });
  ui.heard({ name: 'You', text: 'Thank you', mine: true });
}
export function furnish(ui) {
  ui.you({ x: 0.4, z: 13.6, heading: Math.PI });
  ui.people(people);
  ui.town({ ...town, line: [{ x: 0.4, z: 13.6 }, { x: 2, z: 4 }, { x: 14, z: -16 }, { x: 16.5, z: -21 }] });
  ui.settings({ sound: true, quality: 'high', calm: false });
}
/** Which picture of the city stands behind which state, and where the pretend page is. */
export const BEHIND = { 'post-many': 'timeline', door: 'bikeshop', 'door-far': 'bikeshop', open: 'bikeshop', loading: 'bikeshop', failed: 'bikeshop', old: 'bikeshop', post: 'timeline', timeline: 'timeline', outside: 'facade', wardrobe: 'sidewalk', face: 'sidewalk', 'face-reading': 'sidewalk', 'face-correcting': 'sidewalk', said: 'sidewalk', talking: 'sidewalk' };
