import assert from 'node:assert/strict';
import test from 'node:test';
import { readFeed } from '../feed.mjs';

const rss = (inner, channel = '') => `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:dc="x" xmlns:media="y"><channel><title>The paper</title><link>https://paper.example/</link>${channel}${inner}</channel></rss>`;
const one = (inner) => readFeed(rss(`<item>${inner}</item>`))[0];
const GOOD = '<title>Kites</title><link>https://paper.example/kites</link>';

test('RSS: title, link, date, author and text, with entities and CDATA', () => {
  const [a, ...rest] = readFeed(rss('<item><title>Kites &amp; <![CDATA[<b>strings</b>]]></title><link>https://paper.example/kites?a=1&amp;b=2</link><pubDate>Tue, 22 Dec 2026 09:00:00 GMT</pubDate><dc:creator><![CDATA[Ada Example]]></dc:creator><description>&lt;p&gt;Two &lt;i&gt;long&lt;/i&gt; strings.&lt;/p&gt;</description><guid>k1</guid></item>'));
  assert.deepEqual(rest, []);
  assert.deepEqual(a, { title: 'Kites & strings', url: 'https://paper.example/kites?a=1&b=2', at: '2026-12-22T09:00:00.000Z', author: 'Ada Example', text: 'Two long strings.', image: null, id: 'k1' });
});

test('Atom: the link of the page and not the one of the feed, the person behind the author', () => {
  const [a] = readFeed('<feed xmlns="http://www.w3.org/2005/Atom"><title>F</title><link href="https://f.example/"/><entry><title type="html">On &lt;em&gt;nearly&lt;/em&gt; right</title><link rel="self" href="https://f.example/feed/1"/><link rel="alternate" href=\'https://f.example/1\'/><updated>2026-12-20T10:00:00Z</updated><published>2026-12-19T10:00:00Z</published><author><name>Bo Placeholder</name><uri>https://bo.example</uri><email>bo@example.com</email></author><summary>Short.</summary><id>tag:1</id></entry></feed>');
  assert.deepEqual(a, { title: 'On nearly right', url: 'https://f.example/1', at: '2026-12-19T10:00:00.000Z', author: 'Bo Placeholder', text: 'Short.', image: null, id: 'tag:1' });
});

test('RSS 1.0 with a namespace before every name', () => {
  const [a] = readFeed('<rdf:RDF><rss:item rdf:about="x"><rss:title>Snow</rss:title><rss:link>https://s.example/1</rss:link><dc:date>2026-12-01</dc:date></rss:item></rdf:RDF>');
  assert.equal(a.title, 'Snow');
  assert.equal(a.at, '2026-12-01T00:00:00.000Z');
});

test('a tag of the same name deeper inside does not get in the way', () => {
  const a = one(`${GOOD}<media:group><media:title>Another title</media:title><media:link>https://wrong.example</media:link></media:group><source url="https://other.example"><title>The source</title></source>`);
  assert.equal(a.title, 'Kites');
  assert.equal(a.url, 'https://paper.example/kites');
});

test('entities that a document declares for itself are not followed, and nothing explodes', () => {
  const bomb = `<!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "${'&lol;'.repeat(10)}"><!ENTITY lol3 "${'&lol2;'.repeat(10)}"><!ENTITY file SYSTEM "file:///etc/passwd">]>`, [a] = readFeed(`${bomb}${rss(`<item><title>A &lol3; &file; b</title><link>https://a.example/1</link></item>`)}`);
  assert.ok(a.title.length < 40, a.title);
  assert.ok(!/lollol|root:/.test(a.title));
});

test('names of people, not their addresses', () => {
  assert.equal(one(`${GOOD}<author>ada@example.com (Ada Example)</author>`).author, 'Ada Example');
  assert.equal(one(`${GOOD}<author>ada@example.com</author>`).author, '');
  assert.equal(one(`${GOOD}<author>Ada &lt;ada@example.com&gt;</author>`).author, 'Ada');
});

test('a picture from the feed, or the first one in the text that is meant to be seen', () => {
  assert.equal(one(`${GOOD}<media:content url="https://p.example/a.jpg" medium="image"/>`).image, 'https://p.example/a.jpg');
  assert.equal(one(`${GOOD}<enclosure url="https://p.example/a.mp3" type="audio/mpeg"/>`).image, null);
  assert.equal(one(`${GOOD}<description><![CDATA[<img src="https://p.example/dot.gif" width="1" height="1"><img src="https://p.example/b.jpg" width="600">]]></description>`).image, 'https://p.example/b.jpg');
});

test('where the link is missing, a guid that is an address will do, and one that is none will not', () => {
  assert.equal(one('<title>A</title><guid>https://a.example/1</guid>').url, 'https://a.example/1');
  assert.equal(one('<title>A</title><guid isPermaLink="false">https://a.example/1</guid>'), undefined);
  assert.equal(one('<title>A</title><link>javascript:alert(1)</link>'), undefined);
  assert.equal(one('<link>https://a.example/1</link>'), undefined, 'without a title there is nothing to hang');
});

test('broken documents give what can be read and never an error', () => {
  for (const bad of ['', 'not xml', '<', '<rss', '<rss><channel><item>', '<item><title>A', '<item><title>A</title><link>https://a.example/1</link>', '</item></item>', '<item/><item/>', '<![CDATA[', '<!--', '<!DOCTYPE [', '<item a="', '<item><title>&#xFFFFFFFF;&bogus;</title></item>', '\u0000<a>\ud800</a>']) assert.ok(Array.isArray(readFeed(bad)), bad);
  assert.equal(readFeed(rss(`<item><title>First</title><link>https://a.example/1</link><b></item><item>${GOOD}</item>`)).length, 2, 'a tag that is not closed costs nothing else');
  assert.equal(one(`<title>No date</title><link>https://a.example/1</link><pubDate>last Tuesday</pubDate>`).at, null);
});

test('it takes only as much as it needs, and is quick with what is meant to be slow', () => {
  assert.equal(readFeed(rss(`<item>${GOOD}</item>`.repeat(500)), { most: 60 }).length, 60);
  const start = performance.now();
  readFeed(`<item>${'<a>'.repeat(200_000)}`); readFeed(`<item><title>${'<'.repeat(300_000)}`); readFeed(`<a ${'b="c" '.repeat(100_000)}`); readFeed('<!--'.repeat(100_000)); readFeed(`<item>${'</b>'.repeat(200_000)}`);
  assert.ok(performance.now() - start < 3000, `${Math.round(performance.now() - start)} ms`);
  assert.ok(one(`<title>${'x'.repeat(200_000)}</title><link>https://a.example/1</link>`).title.length <= 20_100);
});

test('what a document only declares is no item, and a stray end does not end the reading', () => {
  const declared = '<!DOCTYPE rss [<!ENTITY more "<b><item><title>Only declared</title><link>https://a.example/9</link></item>">]>';
  assert.deepEqual(readFeed(declared + rss(`<item>${GOOD}</item>`)).map((i) => i.title), ['Kites']);
  assert.deepEqual(readFeed(rss(`</b></item><item>${GOOD}</item></b><item><title>Second</title></i><link>https://a.example/2</link></item>`)).map((i) => i.title), ['Kites', 'Second']);
});
