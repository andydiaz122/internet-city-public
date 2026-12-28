// The file in which a website says what its house looks like: whatever stands in it, only harmless and fitting things come out.
import assert from 'node:assert/strict';
import { GOODS as SHOWN } from '../../../src/world/shopfronts/goods.js';
import { createCache } from '../../../server/cache.mjs';
import { siteInfo } from '../../../server/siteInfo.mjs';
import { pretendInternet } from '../../../tests/pretendInternet.mjs';
import { GOODS, LIMITS, MATERIALS, PATH, frontOf, ownWords, paint, readHouse } from '../house.js';
import { visitor } from './paperCity.mjs';
import { city, test } from './smallWorld.mjs';

const whole = {
  name: 'The Invented Bakery', line: 'Bread that nobody has baked', material: 'brick', colour: '#8a5f4b', awning: '#7a2f2b', window: 'bread',
  links: [{ name: 'The Invented Mill', url: 'https://mill.example/' }], stall: [{ name: 'Rye loaf', line: 'Two pounds', url: 'https://bakery.example/rye' }, { name: 'Rolls' }],
};

test('a file that keeps to the rules comes out as it is', () => {
  assert.deepEqual(readHouse(JSON.stringify(whole)), whole);
  assert.deepEqual(frontOf(whole), { style: 'tenement', wall: '#8a5f4b', awning: '#7a2f2b', trade: ['bakery', 'bakery'] });
  assert.deepEqual(readHouse({ awning: false }), { awning: false });
  assert.deepEqual(frontOf({ awning: false }), { awning: false });
});

test('what is no such file is none', () => {
  for (const odd of ['', '<!doctype html><title>Not found</title>', 'null', '[]', '5', '{}', '{"name":5}', JSON.stringify({ name: 'x'.repeat(9000) }), null, undefined, 7, [whole]]) assert.equal(readHouse(odd), null, String(odd).slice(0, 40));
  assert.equal(ownWords.read('nonsense'), null);
  assert.equal(ownWords.read(JSON.stringify(whole)).front.style, 'tenement');
});

test('each field has its limit, and unknown ones do not get through', () => {
  const got = readHouse({ ...whole, name: 'A\u202e\n'.repeat(80), line: '<img src=x onerror=alert(1)>'.repeat(9), material: 'constructor', window: '__proto__', script: 'alert(1)', links: Array(50).fill(whole.links[0]), stall: Array(50).fill({ name: 'x'.repeat(200), html: '<b>' }) });
  assert.ok(got.name.length <= LIMITS.name && !/[\u202e\n]/.test(got.name) && got.line.length <= LIMITS.line);
  assert.deepEqual([got.material, got.window, got.script, got.links.length, got.stall.length, Object.keys(got.stall[0]), got.stall[0].name.length], [undefined, undefined, undefined, 8, 12, ['name'], 40]);
  assert.deepEqual(readHouse({ name: 'x', links: 'no', stall: { length: 3 } }), { name: 'x' });
});

test('links lead to https addresses on the web and nowhere else', () => {
  for (const url of ['http://mill.example/', 'javascript:alert(1)', 'data:text/html,x', 'https://user:word@mill.example/', 'https://127.0.0.1/', 'https://[::1]/', 'https://localhost/', 'https://mill.example:8443/', `https://mill.example/${'x'.repeat(300)}`, 'mill.example', '', 5, null]) {
    assert.equal(readHouse({ name: 'x', links: [{ name: 'Mill', url }] }).links, undefined, String(url));
    assert.deepEqual(readHouse({ stall: [{ name: 'Rye', url }] }), { stall: [{ name: 'Rye' }] });
  }
});

test('no house is louder, darker or brighter than its street', () => {
  const houses = ['#dcd6c8', '#b9c4bd', '#cbb994', '#9a4f38', '#7d4030', '#a9654a', '#8c6a52', '#d8c9a8', '#d9b9a2', '#cfc5b1', '#c4c8ca', '#3a3d40', '#e2ded6', '#8b4a35', '#6e4a3c']; // from src/world/additions.js
  for (const colour of houses) assert.equal(paint(colour), colour, `${colour} stands there already`);
  for (const colour of ['#ff00ff', '#00ff00', '#0000ee', '#ffff00', '#00ffff', '#000000', '#ffffff', '#ff0000', '#ff8800', '#010000']) {
    const parts = [1, 3, 5].map((i) => parseInt(paint(colour).slice(i, i + 2), 16) / 255), high = Math.max(...parts), low = Math.min(...parts), middle = (high + low) / 2;
    assert.ok(high - low < (/^#ff(00|88)00$/.test(colour) ? 0.4 : 0.2) && middle > 0.19 && middle < 0.89, `${colour} became ${paint(colour)}`);
  }
  assert.deepEqual(['#ff0000', '#ff00ff', '#0000ee', '#ffffff'].map((colour) => paint(colour)), ['#b14e4e', '#986798', '#5f5f8f', '#e0e0e0']);
  for (const odd of ['red', '#fff', 'url(x)', '#12345g', 5, null, {}]) assert.equal(paint(odd), null);
});

test('everything one can choose is there in the city', () => {
  assert.equal(city().part.house, ownWords, 'server/main.mjs asks this part for it');
  for (const [word, [goods]] of Object.entries(GOODS)) assert.equal(typeof SHOWN[goods], 'function', word);
  assert.equal(new Set(Object.values(MATERIALS)).size, 6);
});

test('the city asks a website that has answered for its file, once, and takes only what fits', async () => {
  const json = { 'content-type': 'application/json' }, page = { body: '<title>Bakery</title>' }, net = await pretendInternet({
    'bakery/': page, [`bakery${PATH}`]: { headers: json, body: JSON.stringify({ ...whole, script: 'x' }) },
    'none/': page, 'soft/': page, [`soft${PATH}`]: page, 'big/': page, [`big${PATH}`]: { headers: json, body: JSON.stringify({ name: 'x', more: 'y'.repeat(9000) }) },
    'moved/': page, [`moved${PATH}`]: { status: 302, headers: { location: `http://bakery.example.net${PATH}` } }, 'shut/': { status: 403, body: 'no' }, [`shut${PATH}`]: { headers: json, body: '{"name":"x"}' },
  });
  try {
    const cache = createCache(), ask = (name, more) => siteInfo(net.address(`${name}/`), { policy: net.policy, cache, log() {}, own: async () => ownWords, ...more });
    const { house } = await ask('bakery');
    assert.deepEqual([house.name, house.front, house.script], ['The Invented Bakery', frontOf(whole), undefined]);
    await ask('bakery');
    assert.equal(net.asked.filter((place) => place === `bakery${PATH}`).length, 1);
    for (const name of ['none', 'soft', 'big', 'moved', 'shut']) assert.equal((await ask(name)).house, undefined, name);
    assert.ok(!net.asked.includes(`shut${PATH}`), 'a site that has refused is not asked again');
    net.asked.length = 0;
    assert.equal((await ask('bakery', { cache: createCache(), own: null })).house, undefined);
    assert.equal((await ask('bakery', { cache: createCache(), own: async () => { throw new Error('the part is broken'); } })).title, 'Bakery');
    assert.deepEqual(net.asked, ['bakery/', 'bakery/']);
  } finally { await net.close(); }
});

test('the page for somebody who has a website: the file grows while they write, and holds only what a city reads', async () => {
  const a = visitor(), file = () => JSON.parse(/\{[^]*\n\}/.exec(a.read())[0]);
  assert.equal((await a.place.walk('worlds/house', {})).ok, true);
  assert.equal(await a.place.walk('worlds/elsewhere', {}), null);
  a.turnTo('internet://home/worlds/house');
  assert.match(a.read(), /It is written here while you fill in the sheet/);
  a.type('Name over the door', 'The Invented Bakery'); a.pick('Built of', 'Brick'); a.pick('In the window', 'Bread');
  assert.match(a.read(), /\[Built of: \(Brick\), Painted plaster/);
  a.type('Colour of the front', '#ff0000');
  assert.match(a.read(), /#ff0000 is louder, darker or brighter than the houses here. It becomes #b14e4e./);
  a.type('Colour of the front', 'red');
  assert.match(a.read(), /"red" is not a colour this page can read/);
  a.type('Colour of the front', '#8a5f4b'); a.type('Colour of the awning', 'none');
  a.type('Houses you point to', 'The Invented Mill https://mill.example/\nNo address'); a.type('Things for a stall', 'Rye loaf https://bakery.example/rye\nRolls');
  assert.match(a.read(), /A house you point to needs a name and an address that begins with https/);
  assert.deepEqual(file(), { name: 'The Invented Bakery', material: 'brick', colour: '#8a5f4b', awning: false, window: 'bread', links: [{ name: 'The Invented Mill', url: 'https://mill.example/' }], stall: [{ name: 'Rye loaf', url: 'https://bakery.example/rye' }, { name: 'Rolls' }] });
  assert.deepEqual(readHouse(file()), file());
  a.click('Copy it'); await a.sees('The browser does not let this page copy');
  const copied = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text) => { copied.push(text); } } });
  try { a.click('Copy it'); await a.sees('It is copied.'); } finally { delete navigator.clipboard; }
  assert.deepEqual(JSON.parse(copied[0]), file());
  a.click('Empty the sheet'); assert.match(a.read(), /It is written here/);
  a.click('Fill in an example'); assert.deepEqual([file().stall.length, file().links[0].url, /needs a name|has to begin/.test(a.read())], [2, 'https://mill.example/', false]);
  assert.equal(a.lines.length, 0, 'nothing of it goes anywhere');
});
