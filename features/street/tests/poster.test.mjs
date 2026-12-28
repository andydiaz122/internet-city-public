import assert from 'node:assert/strict';
import test from 'node:test';
import { authorOf, dateOf, hostOf, tidy } from '../item.js';
import { LAYOUTS, SIZE, drawPoster, layoutFor, rowsOf, setText } from '../poster.js';

/** A canvas that writes down what is written on it. Every letter is half as wide as it is high. */
function canvas() {
  const said = [], g = {
    said, font: '10px x', fillStyle: '', filter: 'none', textAlign: 'left', pictures: 0,
    measureText(text) { return { width: String(text).length * Number(/([\d.]+)px/.exec(g.font)[1]) * 0.5 }; },
    fillText(text, x, y) { said.push({ text, x, y, size: Number(/([\d.]+)px/.exec(g.font)[1]), align: g.textAlign, ink: g.fillStyle }); },
    drawImage() { g.pictures++; if (!/grayscale/.test(g.filter)) throw new Error('A picture is printed in black.'); },
    createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }),
  };
  for (const name of ['save', 'restore', 'clearRect', 'fillRect', 'strokeRect', 'scale', 'translate', 'rotate', 'beginPath', 'arc', 'ellipse', 'fill', 'stroke', 'moveTo', 'lineTo', 'closePath', 'clip', 'rect', 'quadraticCurveTo', 'bezierCurveTo', 'setLineDash']) g[name] = () => {};
  return g;
}
const item = { id: 'a', shelf: 's', kind: 'post', what: 'A post', title: 'A comet that was not there last week', text: 'It took one winter.', url: 'https://www.space.example/1', author: { name: 'Ada Example', handle: 'ada.example' }, at: '2026-12-22T10:00:00Z' }, picture = { width: 800, height: 500 };
const ORDINARY = Object.keys(LAYOUTS).filter((name) => name !== 'notice');
const drawn = (name, o = item, pic = null) => { const g = canvas(), size = LAYOUTS[name].wide ? SIZE.stall : SIZE.column; drawPoster(g, size, o, { layout: name, picture: pic, rng: () => 0.5 }); return { g, size, text: g.said.map((s) => s.text).join(' ') }; };

test('every layout says what it is, whose, when and from where', () => {
  for (const name of ORDINARY) for (const pic of name === 'picture' ? [picture] : [null, picture]) {
    const { text } = drawn(name, item, pic);
    for (const words of [/Ada Example/, /space\.example/, /A post/, ...(name === 'bill' ? [] : [/22 Dec(ember)? 2026/])]) assert.match(text, words, name);
    if (name !== 'words') assert.match(text, /comet/, name);
  }
});

test('nothing is written outside the sheet, however long or odd the words are', () => {
  const long = { ...item, title: 'Donaudampfschifffahrtsgesellschaft'.repeat(12), text: 'x'.repeat(900), author: 'N'.repeat(300), url: `https://${'very-long-name.'.repeat(12)}example/1`, what: 'W'.repeat(90) };
  for (const name of ORDINARY) for (const one of [long, { ...item, title: 'x' }, { ...item, title: 'a b c d e f g h i j k l m n o p q r s t u v w x y z '.repeat(20) }, { ...item, title: '雪が降った日', author: undefined, at: undefined, text: '' }]) {
    const { g, size: [w, h] } = drawn(name, one, picture);
    assert.ok(g.said.length > 0);
    for (const s of g.said) {
      const wide = s.text.length * s.size * 0.5, left = s.align === 'center' ? s.x - wide / 2 : s.align === 'right' ? s.x - wide : s.x;
      assert.ok(left >= 0 && left + wide <= w + 1 && s.y > 0 && s.y <= h, `${name}: "${s.text.slice(0, 30)}" lies at ${Math.round(left)} to ${Math.round(left + wide)}, ${Math.round(s.y)}`);
    }
  }
});

test('rows: words stay whole where they can, a word that is too long is cut, and what does not fit ends with dots', () => {
  const g = canvas();
  assert.deepEqual(rowsOf(g, 'one two three', 40), ['one two', 'three']);
  assert.deepEqual(rowsOf(g, 'abcdefghijkl', 25), ['abcde', 'fghij', 'kl']);
  assert.deepEqual(rowsOf(g, 'one two three four', 40, 2), ['one two', 'three\u2026']);
  assert.deepEqual(rowsOf(g, '', 40), []);
  assert.deepEqual(rowsOf(g, null, 40), []);
});

test('a short title is set large, a long one smaller, and none smaller than can be read from three metres', () => {
  const size = (text) => { const g = canvas(); setText(g, text, { x: 0, y: 0, width: 660, height: 700, most: 136, least: 54 }); return g.said[0].size; };
  assert.equal(size('Kites'), 136);
  assert.ok(size('A comet that was not there last week, and what became of it in the end') < 136);
  assert.equal(size('words '.repeat(300)), 54);
});

test('no two sheets on one column look alike, and a sheet looks the same all day', () => {
  for (let i = 0; i < 60; i++) {
    const taken = [];
    for (let j = 0; j < 3; j++) { const one = { ...item, id: `${i} ${j}`, kind: 'link' }, name = layoutFor(one, null, { taken }); assert.ok(!taken.includes(name)); assert.equal(layoutFor(one, null, { taken }), name); taken.push(name); }
  }
  assert.equal(layoutFor(item, picture), 'picture');
  assert.equal(layoutFor({ ...item, kind: 'video' }, picture), 'film');
  assert.equal(layoutFor(item, picture, { stall: true }), 'offer');
});

test('only a film that plays in The Picture House says that it does', () => {
  assert.match(drawn('film', { ...item, kind: 'video', url: 'https://youtu.be/abc' }).text, /It plays in The Picture House/);
  assert.doesNotMatch(drawn('film', { ...item, kind: 'video', url: 'https://films.example/abc' }).text, /Picture House/);
});

test('blue belongs to the address on white paper', () => {
  const ink = (name) => drawn(name).g.said.find((s) => s.text === 'space.example').ink;
  assert.equal(ink('plain'), '#0000ee');
  assert.notEqual(ink('black'), '#0000ee');
});

test('dates, hosts and names', () => {
  assert.equal(dateOf('2026-12-22T10:00:00Z'), '22 December 2026');
  assert.deepEqual([dateOf(undefined), dateOf('soon'), dateOf(null)], ['', '', '']);
  assert.deepEqual([hostOf('https://www.a.example/x'), hostOf('nonsense')], ['a.example', '']);
  assert.deepEqual([authorOf({ author: { handle: 'h' } }), authorOf({ author: 'Bo' }), authorOf({})], ['h', 'Bo', '']);
});

test('small pictures inside a title are not printed, letters and signs of all languages are', () => {
  const title = (text) => tidy({ ...item, title: text })?.title;
  assert.equal(title('\u{1f4e3} Snow \u2764\ufe0f in K\u00f6ln \u{1f468}\u200d\u{1f469}\u200d\u{1f467} today \u{1f1e9}\u{1f1ea}'), 'Snow in K\u00f6ln today');
  assert.equal(title('Made\u2122 by \u00a9 3 people #1'), 'Made\u2122 by \u00a9 3 people #1');
  assert.equal(title('\u{1f600}\u{1f600}'), undefined);
});

test('the notice of the city says what it is and where to go, and lies on the sheet', () => {
  const notice = { id: 'n', notice: true, what: 'A notice', title: 'What should hang here? Choose three subjects.', text: 'Words. '.repeat(30), link: 'Choose what hangs here', url: 'internet://home/streets' }, { g, text, size: [w, h] } = drawn('notice', notice);
  assert.equal(layoutFor(notice, null), 'notice');
  assert.match(text, /Choose what hangs here/); assert.match(text, /internet:\/\/home\/streets/);
  for (const s of g.said) assert.ok(s.x + s.text.length * s.size * 0.5 <= w && s.y < h);
});

test('no short word stands alone in the last row of a title', () => {
  const rows = (width) => { const g = canvas(); setText(g, 'Instructions for the Weather, part 7', { x: 0, y: 0, width, height: 420, most: 104, least: 54 }); return g.said.map((s) => s.text); };
  for (const width of [560, 600, 640, 660, 700, 760]) assert.ok(rows(width).length > 1 && rows(width).at(-1).length > 3, `${width}: ${rows(width).join(' / ')}`);
});

test('a short title with nothing beside it fills its sheet', () => {
  const alone = { ...item, kind: 'product', title: 'Tide clock', text: undefined }, title = (name) => drawn(name, alone).g.said.filter((s) => /Tide|clock/.test(s.text));
  for (const name of ['offer', 'plain', 'black']) assert.ok(title(name)[0].size >= 170, `${name}: ${title(name)[0].size}`);
  const { g, size: [, h] } = drawn('offer', { ...alone, title: 'Tides' }), one = g.said.find((s) => s.text === 'Tides');
  assert.ok(Math.abs(one.y - one.size * 0.33 - h * 0.47) < h * 0.08, `on a stall it stands in the middle: ${Math.round(one.y)} of ${h}`);
});

test('a film without a picture is a title card and has no empty frame', () => {
  const { g, size: [, h] } = drawn('film', { ...item, kind: 'video', what: 'A film', title: 'How a bell is cast', text: undefined }), title = g.said.filter((s) => /bell|cast/.test(s.text));
  assert.equal(g.said.filter((s) => s.text === 'A film').length, 1);
  assert.ok(title.length && title.every((s) => s.align === 'center' && s.size > 100));
  assert.ok(title.reduce((sum, s) => sum + s.y, 0) / title.length < h * 0.58, 'in the middle, and not below where a picture would be');
  assert.ok(drawn('film', { ...item, kind: 'video' }, picture).g.pictures === 1);
});

test('on a playbill no leftover of a few letters is blown up to the width of the sheet', () => {
  for (const title of ['New umbrellas this (bridge 38, clock 7)', 'Afternoons that umbrellas on a harbour in a chair (at 480)', 'Letters from a lighthouse, 1871, II', 'A tram ticket found in a violin']) {
    const rows = drawn('bill', { ...item, title, text: undefined }).g.said.filter((s) => title.includes(s.text)).map((s) => s.text), mean = title.length / rows.length;
    assert.ok(rows.length > 1 && rows.every((r) => r.length >= mean / 2), rows.join(' / '));
  }
});
