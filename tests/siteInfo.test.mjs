import runner from 'node:test';
import assert from 'node:assert/strict';
import { createCache } from '../server/cache.mjs';
import { framing } from '../server/framing.mjs';
import { decodeHtml, pickIcon, readColour, readHtml } from '../server/readHtml.mjs';
import { leftAlone, siteInfo } from '../server/siteInfo.mjs';
import { pretendInternet } from './pretendInternet.mjs';

/** Something that waits forever should fail under its own name. */
const test = Object.assign((name, work) => runner(name, { timeout: 10_000 }, work), { after: runner.after });
const CITY = 'http://127.0.0.1:4646';
const HTML = { 'content-type': 'text/html; charset=utf-8' }, NO_FRAMES = { ...HTML, 'x-frame-options': 'DENY' };

// ---- may a page be shown in a frame? Every verdict in these three lists is Chrome's own: it was shown each answer once, over http and https ----
const xfo = (value) => ({ 'x-frame-options': value }), csp = (value) => ({ 'content-security-policy': value });
const SHOWN = [
  {}, xfo('ALLOWALL'), xfo('ALLOW-FROM http://127.0.0.1:4646'), xfo('ALLOW-FROM https://example.com'), xfo('ALLOWALL, ALLOWALL'), xfo('foo, bar'), xfo('"DENY"'), xfo('DENY;'), xfo(''), xfo('SAMEORIGIN; mode=block'),
  csp('frame-ancestors *'), csp('frame-ancestors http:'), csp('frame-ancestors http://127.0.0.1:4646'), csp('frame-ancestors http://127.0.0.1:*'), csp('frame-ancestors http://*:*'), csp("frame-ancestors 'none' *"), csp('Frame-Ancestors HTTP:'),
  csp('frame-ancestors *, img-src *'), csp("frame-ancestors *; frame-ancestors 'none'"), csp("default-src 'none'; img-src *"), csp('frame-ancestors http://127.0.0.1:4646/'), csp('frame-ancestors http://localhost:4646 http://127.0.0.1:4646'),
  csp('frame-ancestors\thttp:'), csp(' ; ;frame-ancestors   http:  ; '), csp("frame-ancestors 'self' *"), csp('frame-ancestors HTTP://127.0.0.1:4646'), csp(''), csp('frame-ancestors *;'), csp('img-src * , '),
  { ...csp('frame-ancestors *'), ...xfo('DENY') }, { 'content-security-policy-report-only': "frame-ancestors 'none'" },
  { 'cross-origin-resource-policy': 'same-origin' }, { 'cross-origin-opener-policy': 'same-origin' }, { 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' },
];
const BLOCKED = [
  xfo('DENY'), xfo('deny'), xfo('SAMEORIGIN'), xfo('  SameOrigin '), xfo('DENY, SAMEORIGIN'), xfo('SAMEORIGIN, SAMEORIGIN'), xfo('SAMEORIGIN, ALLOWALL'), xfo('foo, DENY'), xfo(',DENY'), xfo('DENY, ALLOWALL'), xfo('ALLOWALL, foo'),
  csp("frame-ancestors 'none'"), csp("frame-ancestors 'self'"), csp('frame-ancestors https:'), csp('frame-ancestors http://127.0.0.1'), csp('frame-ancestors localhost:*'), csp('frame-ancestors http://localhost:*'), csp('frame-ancestors https://127.0.0.1:4646'),
  csp('frame-ancestors http://*'), csp('frame-ancestors'), csp("FRAME-ANCESTORS 'NONE'"), csp("frame-ancestors *, frame-ancestors 'none'"), csp('frame-ancestors http:, frame-ancestors https://example.com'), csp("frame-ancestors 'none'; frame-ancestors *"),
  csp('frame-ancestors http://127.0.0.1:4646/deep/path'), csp('frame-ancestors none'), csp("frame-ancestors 'unsafe-inline'"), csp('frame-ancestors data:'), csp('frame-ancestors ws:'), csp('frame-ancestors https://*.example.com https://example.com'), csp("frame-ancestors 'none'garbage"),
  { ...csp("default-src 'none'; img-src *"), ...xfo('DENY') }, { ...csp("frame-ancestors 'none'"), ...xfo('ALLOWALL') },
  { 'content-security-policy-report-only': "frame-ancestors 'none'", ...xfo('DENY') }, { 'content-security-policy-report-only': 'frame-ancestors *', ...xfo('DENY') },
];
// A source without a scheme means the scheme of the framed page, and our page is http.
const SHOWN_OVER_HTTP_ONLY = ['127.0.0.1:4646', '127.0.0.1:*', '*:4646', '*:*', '*.0.0.1:*'].map((source) => csp(`frame-ancestors ${source}`));

test('reads framing rules the way Chrome does', () => {
  const verdict = (headers, scheme) => framing(headers, { page: `${scheme}://site.example/`, ancestor: CITY }).allowed;
  for (const scheme of ['http', 'https']) {
    for (const headers of SHOWN) assert.equal(verdict(headers, scheme), true, `${scheme} ${JSON.stringify(headers)} is shown`);
    for (const headers of BLOCKED) assert.equal(verdict(headers, scheme), false, `${scheme} ${JSON.stringify(headers)} is blocked`);
    for (const headers of SHOWN_OVER_HTTP_ONLY) assert.equal(verdict(headers, scheme), scheme === 'http', `${scheme} ${JSON.stringify(headers)}`);
  }
  assert.equal(framing(xfo('SAMEORIGIN'), { page: `${CITY}/a`, ancestor: CITY }).allowed, true);
});

// ---- what a page says about itself ----
// Titles and descriptions as document.title and the DOM give them in Chrome, except where a line says otherwise.
const ODD_PAGES = [
  ["<title>No quotes</title><meta name=description content=word><meta content='turned around' name='og:title'>", 'No quotes', 'word'],
  ["<meta name='description' content='He said \"hi\"'><title>Single</title>", 'Single', 'He said "hi"'],
  ['<META   NAME = "Description"\n CONTENT\t=\n"Spaced &amp; loud"  / ><TITLE>Upper\n  case</TITLE >', 'Upper case', 'Spaced & loud'],
  ['<!-- <title>Wrong</title> --><title>Right</title><!-- <meta name=description content=wrong> --><meta name=description content=right>', 'Right', 'right'],
  ['<!--><title>After an empty comment</title>', 'After an empty comment', ''],
  ['<!---><title>After another</title>', 'After another', ''],
  ['<script>document.x = "<title>Wrong</title>"</script><style>/*<title>Wrong</title>*/</style><title>Right</title>', 'Right', ''],
  ['<body><svg><title>Drawing</title></svg><title>Late title</title>', 'Late title', ''],
  ['<title>First</title><title>Second</title><meta name=description content=first content=second><meta name=description content=other>', 'First', 'first'],
  ['<meta name="description" content="1 > 0 and <title>no</title>"><title>Greater</title>', 'Greater', '1 > 0 and <title>no</title>'],
  ['<title>Caf&eacute; &#8211; &copy2024 &amp;amp; &lt;b&gt;</title><meta name=description content="a?x=1&copy=2 &hellip; &rsquo;">', 'Café – ©2024 &amp; <b>', 'a?x=1&copy=2 … ’'],
  ['<meta/name="description"/content="slashes"><title/>Self closed</title>', 'Self closed', 'slashes'],
  ['<div title="<title>no</title>"><title>In a div</title></div>', 'In a div', ''],
  ['<noscript><title>Wrong</title><meta name=description content=wrong></noscript><title>Right</title>', 'Right', ''],
  ['<template><title>Wrong</title></template><title>Right</title>', 'Right', ''],
  ['<title>&Eacute;t&eacute; &NotAnEntity; &AMP;</title>', 'Été &NotAnEntity; &', ''],
  ['<title>&#150;&#x2014;&#X41;&#0;&#xD800;&#x110000;</title>', '–—A\ufffd\ufffd\ufffd', ''],
  ['<constructor><__proto__><title>Prototype</title><meta name="constructor" content="x"><meta name="__proto__" content="x">', 'Prototype', ''],
  ['<title>1 < 2 and </b> fine</title>', '1 < 2 and </b> fine', ''],
  ['<?php echo "<title>x</title>" ?><title>After php</title>', 'After php', ''], // the first ">" ends the odd tag, and with it the first <title>
  ['<title>\n\n   Many\n\t\tlines   </title>', 'Many lines', ''],
  ['<title></title><meta property="og:title" content="From og">', 'From og', ''], // Chrome: no title at all; a name for the house is better
  ['<title>\u202eevil\u202c\u200b\u0007 text</title>', 'evil text', ''], // Chrome keeps signs that turn writing around; on a sign over a door they only deceive
];
test('reads titles and descriptions out of odd HTML', () => {
  for (const [html, title, description] of ODD_PAGES) {
    const said = readHtml(Buffer.from(html));
    assert.deepEqual([said.title, said.description], [title, description], html);
  }
});
test('knows the name, the colour and the icon of a site', () => {
  const said = readHtml(Buffer.from(`<meta property="og:site_name" content="The Site"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111"><meta name="theme-color" content="rgb(10, 20, 30)">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="shortcut icon" href="/favicon.ico"><link rel="icon" sizes="16x16" href="/small.png"><link rel="apple-touch-icon" href="icons/touch.png"><base href="/deep/"><title>t</title>`));
  assert.equal(said.name, 'The Site');
  assert.equal(said.colour, '#0a141e');
  assert.equal(pickIcon(said, 'https://a.com/x/y'), 'https://a.com/deep/icons/touch.png');
  for (const odd of ['<link rel=icon href="data:image/png;base64,AA=="><link rel=icon href=/x.svg>', '<link rel=icon><link href=/x.png>', '<link rel=icon href="http://[">']) assert.equal(pickIcon(readHtml(Buffer.from(odd)), 'https://a.com/'), null, odd);
});
test('turns colours into six digits, or into nothing', () => {
  for (const [text, colour] of [['#fff', '#ffffff'], ['#11223344', '#112233'], ['#11223300', null], ['WHITE', '#ffffff'], ['rgb(1 2 3)', '#010203'], ['rgb(100%, 0%, 50%)', '#ff0080'], ['rgba(0,0,0,0)', null], ['hsl(210, 50%, 40%)', '#336699'], ['hsl(-30, 100%, 50%)', '#ff0080'], ['constructor', null], ['javascript:x', null], ['#ggg', null], ['', null]]) assert.equal(readColour(text), colour, text);
});
test('understands other encodings', () => {
  const read = (bytes, type) => decodeHtml(Buffer.from(bytes), type);
  assert.equal(read([0x93, 0x41, 0x94, 0xe9]), '\u201cA\u201d\u00e9'); // nothing said, not UTF-8: windows-1252
  assert.equal(read([0xe9, 0x74, 0xe9], 'text/html; charset=ISO-8859-1'), 'été');
  assert.equal(read([0xd0, 0xc5], 'text/html; charset=gb2312'), '信');
  assert.ok(read([...Buffer.from('<meta charset=shift_jis>'), 0x93, 0xfa]).endsWith('日'));
  assert.ok(read([...Buffer.from('<meta http-equiv=content-type content="text/html; charset=windows-1251">'), 0xcf, 0xf0]).endsWith('Пр'));
  assert.equal(read([0xff, 0xfe, 0x41, 0x00]), 'A');
  assert.equal(read([0xfe, 0xff, 0x00, 0x41]), 'A');
  assert.equal(read([0xef, 0xbb, 0xbf, 0xc3, 0xa9], 'text/html; charset=iso-8859-1'), 'é'); // the first bytes win
  assert.equal(read(Buffer.from('né'), 'text/html; charset=nonsense'), 'né');
});
test('no page can keep the reader busy', () => {
  const fill = (text) => Buffer.from(text.repeat(Math.ceil(1_000_000 / text.length)));
  for (const text of ['<meta ', '<!--', '<title>', '<a b="', `<a b='"`, '<script>', '<', '<meta name=description content=x>', '</a', '&', '<title>&a']) {
    const began = performance.now();
    readHtml(fill(text));
    assert.ok(performance.now() - began < 1000, `${text} took ${Math.round(performance.now() - began)} ms`);
  }
});

// ---- how a site may be shown ----
const net = await pretendInternet({
  'open/': { body: '<title>Open house</title><meta name=description content="Come in"><meta name=theme-color content=#123456><link rel=icon href=/icon.png>' },
  'closed/': { headers: NO_FRAMES, body: '<title>Closed shop</title>' },
  'ours/': { headers: { ...HTML, ...csp('frame-ancestors http://127.0.0.1:4646') } },
  'moved/': { status: 301, headers: { location: 'http://open.example.net/' } },
  'untitled/': { body: '<p>nothing' },
  'robots/': { status: 403, headers: HTML, body: '<title>Just a moment...</title>' },
  'cloud/': { status: 200, headers: { ...HTML, 'cf-mitigated': 'challenge' }, body: '<title>Just a moment...</title>' },
  'members/': { status: 401, headers: { ...HTML, 'www-authenticate': 'Basic' } },
  'mail/': { status: 302, headers: { location: 'http://accounts.example.net/signin?next=mail' } },
  'accounts/signin?next=mail': { headers: NO_FRAMES, body: '<title>Sign in</title>' },
  'club/': { status: 302, headers: { location: '/login' } },
  'club/login': { body: '<title>Club</title>' },
  'files/report.pdf': { headers: { 'content-type': 'application/pdf' }, body: '%PDF' },
  'files/photo%20one.jpg': { headers: { 'content-type': 'image/jpeg' }, body: 'x' },
  'files/list.txt': { headers: { 'content-type': 'text/plain' }, body: 'one' },
  'files/data.zip': { headers: { 'content-type': 'text/html', 'content-disposition': 'attachment; filename=data.zip' }, body: 'PK' },
  'plainly/': { headers: {}, body: '<title>No type at all</title>' },
  'huge/': { headers: NO_FRAMES, body: Buffer.alloc(3_200_000, 32) },
  'short/x': { status: 302, headers: { location: 'https://x.com/somebody/status/1' } },
  'trap/': { status: 302, headers: { location: 'http://192.168.0.1/admin' } },
  'circle/': { status: 302, headers: { location: '/' } },
});
test.after(() => net.close());
/** Every test gets a memory of its own. `said` is what the private browser answers. */
function ask(place, { said, ...more } = {}) {
  const probes = [], probe = said === undefined ? null : async (url) => { probes.push(url); return typeof said === 'function' ? said(url) : said; };
  return Object.assign(siteInfo(/^https?:/.test(place) ? place : `http://${place.replace('/', '.example.net/')}`, { policy: net.policy, cache: createCache(), log() {}, probe, ...more }), { probes });
}
const YES = { ok: true, title: 'Seen by the browser' }, NO = { ok: false, reason: 'refused', message: 'closed', title: 'Access denied' };

test('a site that allows frames is shown live, with everything it says about itself', async () => {
  const page = await ask('moved/#part');
  assert.deepEqual(page, {
    url: `${net.address('open/')}#part`, host: 'open.example.net', title: 'Open house', name: 'open.example.net', description: 'Come in', via: 'live',
    reason: 'open.example.net lets other pages show it.', colour: '#123456', icon: net.address('open/icon.png'), status: 200,
  });
});
test('a site that refuses frames goes to the private browser, and outside when that is turned away too', async () => {
  assert.equal((await ask('closed/')).via, 'stream');
  assert.equal((await ask('closed/', { said: YES })).via, 'stream');
  const refused = await ask('closed/', { said: NO });
  assert.equal(refused.via, 'outside');
  assert.equal(refused.title, 'Closed shop');
  assert.equal(refused.reason, 'closed.example.net does not let other pages show it and turns automated browsers away, so it opens in your own browser.');
  const { via, reason } = await ask('closed/', { said: { ok: false, reason: 'private', title: '' } }); // it led the browser into a private network
  assert.deepEqual([via, reason], ['outside', 'closed.example.net does not let other pages show it and cannot be shown by the private browser, so it opens in your own browser.']);
});
test('a private browser that fails or takes too long shuts no door', async () => {
  for (const reason of ['timeout', 'unreachable', 'trouble', 'busy']) {
    let probes = 0;
    const cache = createCache(), said = () => { probes++; return probes > 1 ? YES : { ok: false, reason, title: '' }; };
    assert.equal((await ask('closed/', { cache, said })).via, 'stream', reason);
    await ask('closed/', { cache, said });
    assert.equal(probes, 2, 'a passing trouble is not remembered');
  }
  assert.equal((await ask('closed/', { said: () => { throw Object.assign(new Error('no Chrome here'), { code: 'no_chrome' }); } })).via, 'stream');
  const began = performance.now();
  assert.equal((await ask('closed/', { said: () => new Promise(() => {}), patience: 120 })).via, 'stream');
  assert.ok(performance.now() - began < 1500);
});
test('a quick question does not wait for the private browser, and says so', async () => {
  let answer;
  const cache = createCache(), slow = { cache, said: () => new Promise((ok) => { answer = ok; }) }, began = performance.now();
  const first = await ask('closed/', { quick: true, ...slow });
  assert.ok(performance.now() - began < 1500);
  assert.deepEqual([first.via, first.unsure], ['stream', true]);
  const patient = ask('closed/', slow); // the same look at the site goes on
  answer(NO);
  const { via, unsure } = await patient;
  assert.deepEqual([via, unsure], ['outside', undefined]);
  const again = await ask('closed/', { quick: true, cache, said: () => assert.fail('it is remembered') });
  assert.deepEqual([again.via, again.unsure], ['outside', undefined]);
  for (const place of ['open/', 'members/', 'https://x.com/jack']) assert.equal((await ask(place, { quick: true, said: YES })).unsure, undefined, place);
});
test('the browser is only asked when frames are refused', async () => {
  const asking = ask('open/', { said: NO });
  assert.equal((await asking).via, 'live');
  assert.deepEqual(asking.probes, []);
});
test('an answer for robots says nothing about the page, not even its title', async () => {
  for (const place of ['robots/', 'cloud/']) {
    const seen = await ask(place, { said: YES }), unseen = await ask(place, { said: NO }), unknown = await ask(place);
    assert.deepEqual([seen.via, seen.title], ['stream', 'Seen by the browser']);
    assert.deepEqual([unseen.via, unseen.title], ['outside', place.replace('/', '.example.net')]);
    assert.equal(unknown.via, 'stream');
  }
});
test('what needs a login or is a file opens outside', async () => {
  for (const place of ['members/', 'mail/', 'files/report.pdf', 'files/data.zip']) assert.equal((await ask(place, { said: YES })).via, 'outside', place);
  assert.equal((await ask('files/report.pdf')).title, 'report.pdf');
  assert.equal((await ask('club/')).via, 'live'); // a login page that may be shown is a page like any other
  for (const place of ['files/photo%20one.jpg', 'files/list.txt', 'plainly/', 'untitled/']) assert.equal((await ask(place)).via, 'live', place);
  assert.equal((await ask('files/photo%20one.jpg')).title, 'photo one.jpg');
  assert.equal((await ask('untitled/')).title, 'untitled.example.net');
});
test('every reason is one sentence a visitor can read', async () => {
  for (const place of ['open/', 'closed/', 'robots/', 'members/', 'mail/', 'files/report.pdf', 'https://x.com/']) {
    for (const said of [undefined, YES, NO]) assert.match((await ask(place, { said })).reason, /^[^.\s]+(\.[a-z]+)+ [^.]+\.$|^This address of \S+ is a file[^.]+\.$/, place);
  }
});
test('a page over the limit still says how it may be shown', async () => {
  const page = await ask('huge/');
  assert.deepEqual([page.via, page.title, page.status], ['stream', 'huge.example.net', 200]);
});
test('some sites are never asked, also when a short link leads there', async () => {
  for (const url of ['https://x.com/jack', 'https://mobile.twitter.com/', 'https://www.instagram.com/a/', 'https://vm.tiktok.com/x', 'https://old.reddit.com/r/all', 'http://REDDIT.com']) {
    const page = await ask(url, { said: YES });
    assert.deepEqual([page.via, page.status], ['outside', 0], url);
  }
  assert.equal((await ask('https://www.reddit.com/r/a/comments/b/#c')).url, 'https://www.reddit.com/r/a/comments/b/#c');
  const led = await ask('short/x', { said: YES });
  assert.deepEqual([led.via, led.url], ['outside', 'https://x.com/somebody/status/1']);
  assert.deepEqual(net.strangers, []);
  assert.deepEqual(['https://platform.twitter.com/embed/Tweet.html?id=20', 'https://notx.com/', 'https://x.com.example.org/'].map(leftAlone), [null, null, null]);
});
test('dead ends are reported, unless the private browser gets through', async () => {
  await assert.rejects(ask('trap/', { said: YES }), { code: 'ip' });
  await assert.rejects(ask('circle/'), { code: 'redirects' });
  await assert.rejects(ask('circle/', { said: { ok: false, reason: 'unreachable' } }), { code: 'redirects' });
  const page = await ask('circle/', { said: YES });
  assert.deepEqual([page.via, page.title, page.status], ['stream', 'Seen by the browser', 0]);
  assert.equal((await ask('circle/', { said: { ok: false, reason: 'robot_check' } })).reason, 'circle.example.net stops automated browsers with a robot check, so it opens in your own browser.');
});
test('a site is asked once a day, and a closed door is tried again after an hour', async () => {
  let time = 1e12, turned = 0;
  const HOUR = 3_600_000, cache = createCache({ now: () => time }), before = net.asked.length;
  const look = (more) => ask('closed/', { cache, said: () => { turned++; return turned > 1 ? YES : NO; }, ...more });
  assert.deepEqual((await Promise.all([look(), look(), look()])).map((page) => page.via), ['outside', 'outside', 'outside']);
  time += HOUR - 1;
  assert.equal((await look()).via, 'outside');
  assert.deepEqual([net.asked.length - before, turned], [1, 1]);
  time += 2;
  assert.equal((await look()).via, 'stream');
  time += 22 * HOUR;
  assert.equal((await look()).via, 'stream');
  assert.deepEqual([net.asked.length - before, turned], [1, 2]);
  time += 2 * HOUR;
  await look();
  assert.equal(net.asked.length - before, 2);
});
test('what was seen is remembered, what follows from it depends on where the city is', async () => {
  const cache = createCache(), before = net.asked.length;
  assert.equal((await ask('ours/', { cache, ancestor: CITY })).via, 'live');
  assert.equal((await ask('ours/', { cache, ancestor: 'http://127.0.0.1:4647' })).via, 'stream');
  assert.equal(net.asked.length - before, 1);
});
test('a failure is not remembered', async () => {
  const cache = createCache();
  await assert.rejects(ask('nowhere/', { cache, fetch: async () => { throw Object.assign(new Error('x'), { code: 'timeout' }); } }), { code: 'timeout' });
  assert.equal((await ask('nowhere/', { cache })).status, 404);
});
