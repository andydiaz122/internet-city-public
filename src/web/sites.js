// The directory of the city: every address that has a building from the start.
// `via` says how its page can be shown (checked on 2026-12-23 against the sites' own framing rules and by running them in a frame; the server re-checks):
//   'live'    the page allows framing, so the real page runs in the doorway
//   'stream'  it refuses framing, so a private browser on this computer opens it and its picture is shown, clickable
//   'outside' it refuses both, so the door opens it in your own browser
// A site with `copy` is a shop that keeps an old copy of `url`: how it looked in `year`, from the Internet Archive.
// Building colours are chosen by eye; names are written as plain text, never as copied logos.
// `heavy` marks a 3D world of its own: whoever uses it gets the whole graphics chip for it (see pages.js for those we do not know).
// `garage` marks a port of the visitor's own computer. What runs there is between that program and the visitor's browser (see travel.js).
const site = (id, url, name, via, line, look = {}, more = {}) => ({ id, url, name, via, line, look, ...more });

export const SITES = Object.fromEntries([
  // the square
  site('bikenyc', 'https://bikearoundnyc.com/', 'Bike Around NYC', 'live', 'Ride a bike through New York', { style: 'castiron', wall: '#e9e2d2', trim: '#23463a', sash: '#1c3a30', awning: '#23463a', sign: 'BIKE AROUND NYC' }, { heavy: true }),
  site('x', 'https://x.com/', 'X', 'outside', 'Posts, profiles and the home feed', { style: 'modern', wall: '#17181a', trim: '#0d0e10', sash: '#0d0e10', sign: 'x.com' }),
  site('youtube', 'https://www.youtube.com/', 'The Picture House', 'live', 'Films from YouTube', { style: 'cinema', wall: '#b9402f', trim: '#f0e4c8', sash: '#5d1c14', sign: 'PICTURE HOUSE' }),
  site('hackernews', 'https://news.ycombinator.com/', 'Hacker News', 'stream', 'Today\'s front page', { style: 'tenement', wall: '#a8552f', trim: '#e7dfd0', sash: '#33312e', awning: '#d8661f', sign: 'HACKER NEWS' }),
  site('wikipedia', 'https://en.wikipedia.org/wiki/Main_Page', 'Wikipedia', 'live', 'The free encyclopedia', { style: 'library', wall: '#d8cfbd', trim: '#cabfa9', sash: '#2b2f33', sign: 'WIKIPEDIA' }),
  site('archive', 'https://archive.org/', 'Internet Archive', 'live', 'Everything that was ever online', { style: 'temple', wall: '#e8e2d4', trim: '#d6cdb9', sash: '#4a3a2a', sign: 'INTERNET ARCHIVE' }),
  site('home', 'http://127.0.0.1/', 'Your place', 'home', 'There is no place like 127.0.0.1', { style: 'brownstone', wall: '#8a5f4b', trim: '#7b5442', sash: '#1f1d1b', door: '#7a1f22', sign: '127.0.0.1' }),
  site('example', 'https://example.com/', 'example.com', 'live', 'The model home of the internet', { style: 'painted', wall: '#e8e6df', trim: '#ffffff', sash: '#4b5d52', door: '#4b5d52', sign: 'example.com' }),
  // .com Street
  site('spotify', 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M', 'Spotify', 'live', 'Records and playlists', { style: 'warehouse', wall: '#4b4640', trim: '#1c1c1c', sash: '#16301f', awning: '#1b6b3a', sign: 'RECORDS' }),
  site('github', 'https://github.com/explore', 'GitHub', 'stream', 'Workshop for code', { style: 'warehouse', wall: '#7d3f2c', trim: '#d9d2c4', sash: '#1f2328', sign: 'GITHUB' }),
  site('excalidraw', 'https://excalidraw.com/', 'Excalidraw', 'live', 'Drawing board', { style: 'painted', wall: '#e6dfef', trim: '#ffffff', sash: '#5b53b8', door: '#5b53b8', awning: '#6a63c9', sign: 'Excalidraw' }),
  site('xkcd', 'https://xkcd.com/', 'xkcd', 'live', 'Comics', { style: 'tenement', wall: '#6d7f92', trim: '#f2f2ee', sash: '#22282e', awning: '#2e3b48', sign: 'xkcd' }),
  site('weather', 'https://embed.windy.com/embed.html', 'Weather', 'live', 'Wind, rain and forecasts, drawn by Windy', { style: 'modern', wall: '#c8d4da', trim: '#1d3f66', sash: '#1d3f66', awning: '#1d3f66', sign: 'WINDY  weather' }),
  site('bruno', 'https://bruno-simon.com/', 'Bruno Simon', 'live', 'Drive around a portfolio', { style: 'painted', wall: '#c96a4a', trim: '#f3dcc6', sash: '#40231b', door: '#40231b', awning: '#8c3a22', sign: 'BRUNO SIMON' }, { heavy: true }),
  site('stackoverflow', 'https://stackoverflow.com/questions', 'Stack Overflow', 'outside', 'Questions and answers', { style: 'castiron', wall: '#c9b79a', trim: '#e8dcc4', sash: '#3a3027', awning: '#b8621b', sign: 'STACK OVERFLOW' }, { reason: 'stackoverflow.com does not let other pages show it and stops automated browsers with a robot check, so it cannot open in this window.' }),
  site('nytimes', 'https://www.nytimes.com/', 'The New York Times', 'outside', 'Newspaper', { style: 'limestone', wall: '#cfc6b4', trim: '#bfb5a1', sash: '#1c1c1c', sign: 'nytimes.com' }),
  site('win98', 'https://98.js.org/', 'Windows 98', 'live', 'The desktop of 1998, still running', { style: 'tenement', wall: '#a2805e', trim: '#e6dfcc', sash: '#2a4a46', awning: '#2f6a66', sign: 'OLD COMPUTERS  bought & repaired' }),
  site('reddit', 'https://www.reddit.com/', 'Reddit', 'outside', 'A room for every subject', { style: 'tenement', wall: '#9c4a34', trim: '#efe7d8', sash: '#2c2622', awning: '#c2451e', sign: 'reddit.com' }),
  // The Timeline
  site('songmaker', 'https://musiclab.chromeexperiments.com/Song-Maker/', 'Song Maker', 'live', 'Write a tune with coloured squares', { style: 'painted', wall: '#2f4a42', trim: '#d8c79b', sash: '#1c2e28', door: '#1c2e28', awning: '#1f3a32', sign: 'SONG MAKER' }),
  site('poolsuite', 'https://poolsuite.net/', 'Poolsuite', 'live', 'Endless summer on the radio', { style: 'painted', wall: '#e9b7a4', trim: '#fff6e6', sash: '#c05a6a', door: '#c05a6a', awning: '#d9798a', sign: 'Poolsuite' }),
  site('threejs', 'https://threejs.org/', 'three.js', 'live', 'The engine this city runs on', { style: 'modern', wall: '#2a2c2f', trim: '#e6e6e6', sash: '#141517', sign: 'three.js' }, { heavy: true }),
  site('slowroads', 'https://slowroads.io/', 'Slow Roads', 'live', 'Drive through endless hills', { style: 'painted', wall: '#e3c04b', trim: '#fffbe9', sash: '#3b352a', door: '#b5442f', awning: '#b5442f', sign: 'SLOW ROADS  travel agency' }, { heavy: true }),
  site('messenger', 'https://messenger.abeto.co/', 'Messenger', 'live', 'Deliver letters on a tiny planet', { style: 'brownstone', wall: '#7a5a4a', trim: '#6b4d3e', sash: '#23201d', door: '#2f5d62', sign: 'MESSENGER' }, { heavy: true }),
  site('arena', 'https://www.are.na/', 'Are.na', 'live', 'Collections of ideas', { style: 'limestone', wall: '#d9d6cf', trim: '#c9c5bc', sash: '#2a2a2a', sign: 'Are.na' }),
  // The Timeline, further back: shops that kept the page of their year
  site('tumblr12', 'https://www.tumblr.com/', 'Tumblr, 2012', 'live', 'As it was in 2012', { style: 'tenement', wall: '#4a5a6a', trim: '#e9e3d6', sash: '#232c36', awning: '#35465c', sign: 'TUMBLR  2012' }, { year: 2012, copy: 'https://web.archive.org/web/20120601011656if_/https://www.tumblr.com/' }),
  site('vine13', 'https://vine.co/', 'Vine, 2013', 'live', 'Six seconds, again and again', { style: 'painted', wall: '#7fae95', trim: '#f6f0df', sash: '#1f3b2e', door: '#1f3b2e', awning: '#2f7a57', sign: 'VINE  2013' }, { year: 2013, copy: 'https://web.archive.org/web/20131101012906if_/https://vine.co/' }),
  site('nyan', 'https://www.nyan.cat/', 'Nyan Cat', 'live', 'Still flying since 2011', { style: 'painted', wall: '#e8b4ae', trim: '#fff6e6', sash: '#5a3a4a', door: '#a8435a', awning: '#c0607a', sign: 'NYAN CAT  bakery, est. 2011' }),
  site('geocities09', 'http://geocities.yahoo.com/', 'GeoCities, 2009', 'live', 'The last summer of the home page', { style: 'painted', wall: '#e0b04e', trim: '#fff2cf', sash: '#2f4f44', door: '#a83c2a', awning: '#a83c2a', sign: 'GEOCITIES  2009' }, { year: 2009, copy: 'https://web.archive.org/web/20091001034425if_/http://geocities.yahoo.com/' }),
  site('digg08', 'http://digg.com/', 'Digg, 2008', 'live', 'As it was in 2008', { style: 'castiron', wall: '#d9cdb2', trim: '#eee6d2', sash: '#3a4a54', awning: '#b8862a', sign: 'DIGG  2008' }, { year: 2008, copy: 'https://web.archive.org/web/20080526212033if_/http://digg.com/' }),
  site('apple07', 'https://www.apple.com/', 'Apple, 2007', 'live', 'The week of the first iPhone', { style: 'modern', wall: '#e4e2dc', trim: '#c4c2bc', sash: '#33353a', sign: 'apple.com  2007' }, { year: 2007, copy: 'https://web.archive.org/web/20070115023926if_/http://www.apple.com/' }),
  site('twitter06', 'https://twitter.com/', 'Twitter, 2006', 'live', 'Its first months', { style: 'painted', wall: '#a9cbd2', trim: '#ffffff', sash: '#2f5a64', door: '#2f5a64', awning: '#5a9aa8', sign: 'TWITTER  2006' }, { year: 2006, copy: 'https://web.archive.org/web/20061116082126if_/http://twitter.com/' }),
  site('pixels', 'http://www.milliondollarhomepage.com/', 'The Million Dollar Homepage', 'live', 'A million pixels, sold one by one in 2005', { style: 'tenement', wall: '#8c5a3c', trim: '#ece0c6', sash: '#3a2a22', awning: '#b5442f', sign: 'MILLION PIXELS  a dollar each' }),
  // .org Street
  site('openstreetmap', 'https://www.openstreetmap.org/export/embed.html?bbox=-0.16%2C51.49%2C-0.08%2C51.53&layer=mapnik', 'OpenStreetMap', 'live', 'The map everybody draws', { style: 'castiron', wall: '#dfe5d4', trim: '#5f7a4b', sash: '#33452a', awning: '#4d6a3b', sign: 'OPENSTREETMAP' }),
  site('gutenberg', 'https://www.gutenberg.org/', 'Project Gutenberg', 'live', 'Seventy thousand free books', { style: 'tenement', wall: '#7b4a38', trim: '#d8c9ad', sash: '#2f3b2c', awning: '#2f3b2c', sign: 'GUTENBERG BOOKS' }),
  site('nullschool', 'https://earth.nullschool.net/', 'Earth', 'live', 'The wind, right now', { style: 'limestone', wall: '#c5cbd0', trim: '#b3bac0', sash: '#1f2b38', awning: '#1f3247', sign: 'EARTH' }, { heavy: true }),
  site('arxiv', 'https://arxiv.org/list/cs.AI/recent', 'arXiv', 'stream', 'New papers', { style: 'brownstone', wall: '#93695a', trim: '#815a4c', sash: '#2a2422', door: '#6e1f1f', sign: 'arXiv' }),
  site('nasa', 'https://apod.nasa.gov/apod/astropix.html', 'Astronomy Picture of the Day', 'stream', 'One picture of the sky, every day', { style: 'modern', wall: '#20242b', trim: '#c9ccd2', sash: '#10131a', sign: 'APOD' }),
  site('lichess', 'https://lichess.org/tv/frame?theme=brown&bg=light', 'Lichess', 'live', 'The best game being played right now', { style: 'painted', wall: '#dcd3c2', trim: '#4a3a2c', sash: '#2e241b', door: '#2e241b', awning: '#3b2f25', sign: 'LICHESS' }),
  site('mdn', 'https://developer.mozilla.org/en-US/', 'MDN', 'stream', 'How the web works', { style: 'warehouse', wall: '#8c8379', trim: '#e9e4da', sash: '#24272b', awning: '#24272b', sign: 'MDN' }),
  site('w3', 'http://info.cern.ch/hypertext/WWW/TheProject.html', 'The First Website', 'live', 'CERN, 1991', { style: 'limestone', wall: '#d6cfc0', trim: '#c4bca9', sash: '#38342e', sign: 'info.cern.ch' }),
  // Localhost Lane: where programs under construction usually answer
  ...[
    [3000, 'Where Next.js and Rails begin', '#8b4a35', '#3c4a40'], [5173, 'Where Vite serves what you are building', '#7d4030', '#5a2a24'],
    [8000, 'Django, or python -m http.server', '#93796a', '#2d3a4a'], [8080, 'The second address of every web server', '#6e4a3c', '#54524a'],
    [8501, 'Streamlit apps', '#a9654a', '#6a3a2c'], [8888, 'Jupyter notebooks', '#8c6a52', '#4a4f3a'],
  ].map(([port, line, wall, door]) => site(`port${port}`, `http://localhost:${port}/`, `localhost:${port}`, 'live', line, { style: 'warehouse', wall, trim: '#cfc5b3', sash: '#2a2826', door, sign: String(port) }, { garage: true })),
].map((s) => [s.id, s]));

/** Buildings without a door you can use: the internet's jokes and ghosts. No blue on these. */
export const FILLERS = {
  forsale: { name: 'This domain is for sale', look: { style: 'tenement', wall: '#8b6a55', trim: '#cfc5b3', sash: '#3b3631', sign: 'THIS DOMAIN IS FOR SALE' } },
  cookies: { name: 'Accept All Bakery', look: { style: 'tenement', wall: '#b4663f', trim: '#f2e8d5', sash: '#4a2e20', awning: '#a8432f', sign: 'ACCEPT ALL  bakery & cookies' } },
  terms: { name: 'Terms & Conditions, solicitors', look: { style: 'limestone', wall: '#cbc1ad', trim: '#b9ae99', sash: '#2b2a28', sign: 'TERMS & CONDITIONS' } },
  construction: { name: 'Under construction since 1998', look: { style: 'warehouse', wall: '#95604a', trim: '#ddd3c0', sash: '#3a3a3a', sign: 'UNDER CONSTRUCTION SINCE 1998' } },
  lorem: { name: 'Lorem Ipsum & Sons', look: { style: 'castiron', wall: '#d6cdbb', trim: '#e9e3d6', sash: '#32414a', awning: '#32414a', sign: 'LOREM IPSUM & SONS' } },
  password: { name: 'Forgot Password? Locksmith', look: { style: 'tenement', wall: '#77493a', trim: '#d9cfbd', sash: '#2a2826', awning: '#5a4a1e', sign: 'FORGOT PASSWORD?  locksmith' } },
  spam: { name: 'Spam Folder Delicatessen', look: { style: 'painted', wall: '#d7a08a', trim: '#fff2e2', sash: '#56322a', awning: '#96402f', sign: 'SPAM FOLDER delicatessen' } },
  captcha: { name: 'Crosswalk & Traffic Light, opticians', look: { style: 'modern', wall: '#b8bcc0', trim: '#2c2f33', sash: '#2c2f33', sign: 'CROSSWALK & TRAFFIC LIGHT  opticians' } },
  laundry: { name: 'Clear Cache Laundry', look: { style: 'tenement', wall: '#a9674d', trim: '#ece3d3', sash: '#2f4650', awning: '#4b7f92', sign: 'CLEAR CACHE laundry' } },
  cafe: { name: 'Loading Bar', look: { style: 'castiron', wall: '#3d4a44', trim: '#cdbf98', sash: '#1f2724', awning: '#2c3632', sign: 'LOADING BAR' } },
  guestbook: { name: 'Sign My Guestbook, stationers', look: { style: 'painted', wall: '#9fb3a8', trim: '#f5f1e6', sash: '#34463d', awning: '#34463d', sign: 'SIGN MY GUESTBOOK' } },
  ringtone: { name: 'Ringtones', look: { style: 'tenement', wall: '#8f5a49', trim: '#d8cdb8', sash: '#3a2f45', awning: '#55407a', sign: 'RINGTONES' } },
};
