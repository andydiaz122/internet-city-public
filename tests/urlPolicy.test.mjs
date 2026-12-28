import test from 'node:test';
import assert from 'node:assert/strict';
import { PolicyError, checkUrl, createLookUp, isPublicAddress, resolvePublic } from '../server/urlPolicy.mjs';

const refused = {
  'javascript:alert(1)': 'scheme', 'file:///etc/passwd': 'scheme', 'data:text/html,hi': 'scheme', 'ftp://example.com/': 'scheme',
  'https://user:pw@example.com/': 'credentials', 'https://user@example.com/': 'credentials',
  'http://example.com:8080/': 'port', 'http://example.com:22/': 'port',
  'http://127.0.0.1/': 'ip', 'http://2130706433/': 'ip', 'http://0x7f.1/': 'ip', 'http://0177.0.0.1/': 'ip', 'http://[::1]/': 'ip', 'http://[::ffff:10.0.0.1]/': 'ip', 'http://8.8.8.8/': 'ip',
  'http://localhost/': 'private', 'http://foo.localhost/': 'private', 'http://router.local/': 'private', 'http://intranet/': 'private', 'http://metadata.google.internal/': 'private', 'http://localhost./': 'private',
  'https://exa mple.com/': 'characters', 'https://example.com/\u0000': 'characters', 'https://example.com/a\nb': 'characters',
  '': 'empty', 'not an address': 'characters', 'nonsense': 'not_an_address', [`https://example.com/${'a'.repeat(2100)}`]: 'too_long',
};
for (const [address, code] of Object.entries(refused)) {
  test(`refuses ${JSON.stringify(address).slice(0, 60)}`, () => assert.throws(() => checkUrl(address), (e) => e instanceof PolicyError && e.code === code || assert.fail(`expected ${code}, got ${e.code || e}`)));
}
test('accepts ordinary addresses', () => {
  assert.equal(checkUrl('https://bikearoundnyc.com').href, 'https://bikearoundnyc.com/');
  assert.equal(checkUrl(' https://en.wikipedia.org/wiki/Internet?x=1#top ').href, 'https://en.wikipedia.org/wiki/Internet?x=1#top');
  assert.equal(checkUrl('http://info.cern.ch:80/').href, 'http://info.cern.ch/');
  assert.equal(checkUrl('https://EXAMPLE.com./').hostname, 'example.com');
  assert.equal(checkUrl('https://münchen.de/').hostname, 'xn--mnchen-3ya.de');
});
test('knows public from private addresses', () => {
  for (const a of ['1.1.1.1', '151.101.1.195', '2606:4700::1111', '2a00:1450:4001:80b::200e']) assert.equal(isPublicAddress(a), true, a);
  for (const a of ['0.0.0.0', '10.1.2.3', '100.64.0.1', '127.0.0.1', '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.168.1.1', '198.18.0.1', '224.0.0.1', '255.255.255.255',
    '::', '::1', 'fe80::1', 'fc00::1', 'fd12::1', '::ffff:127.0.0.1', '::ffff:8.8.8.8', '64:ff9b::7f00:1', '2002:7f00:1::', '2001::1', '2001:db8::1', 'ff02::1', 'nonsense', '']) assert.equal(isPublicAddress(a), false, a);
});
test('a host that leads inside is refused, a mixed answer uses only the public address', async () => {
  const says = (...list) => ({ lookup: async () => list.map(([address, family]) => ({ address, family })) });
  await assert.rejects(resolvePublic('inside.test-a.com', says(['10.0.0.5', 4])), { code: 'private' });
  await assert.rejects(resolvePublic('inside.test-b.com', says(['::ffff:169.254.169.254', 6])), { code: 'private' });
  assert.deepEqual(await resolvePublic('mixed.test-c.com', says(['127.0.0.1', 4], ['93.184.215.14', 4])), { address: '93.184.215.14', family: 4 });
});
test('without a network nobody says that a site does not exist', async () => {
  const lookup = (online) => async (name) => { if (online && name === 'example.com') return [{ address: '93.184.215.14', family: 4 }]; throw new Error('ENOTFOUND'); };
  await assert.rejects(resolvePublic('gone.test-d.com', { lookup: lookup(true) }), { code: 'unknown_host', message: 'No site called gone.test-d.com can be found.' });
  await assert.rejects(resolvePublic('gone.test-d.com', { lookup: lookup(false) }), { code: 'offline', message: /not seem to be connected/ });
});
test('look-ups leave room for others: three at a time, the same name once, and a failed one gives its place back', async () => {
  const asked = [], ends = new Map(), later = () => new Promise((ok) => setImmediate(ok));
  const lookUp = createLookUp((name) => { asked.push(name); return new Promise((ok, no) => { ends.set(name, { ok, no }); }); });
  const all = ['a', 'b', 'c', 'a', 'd', 'e'].map((name) => lookUp(name).then((found) => found, () => 'failed'));
  await later();
  assert.deepEqual(asked, ['a', 'b', 'c']);
  ends.get('b').no(new Error('ENOTFOUND'));
  await later();
  assert.deepEqual(asked, ['a', 'b', 'c', 'd']);
  for (const name of ['a', 'c', 'd']) ends.get(name).ok(name);
  await later();
  ends.get('e').ok('e');
  assert.deepEqual(await Promise.all(all), ['a', 'failed', 'c', 'a', 'd', 'e']);
  lookUp('a');
  await later();
  assert.deepEqual(asked, ['a', 'b', 'c', 'd', 'e', 'a'], 'later it is asked for anew');
});
test('the networks this computer is part of are private, whatever their addresses look like', async () => {
  const interfaces = () => ({
    en0: [{ address: '2607:fea8:5a:1::23', cidr: '2607:fea8:5a:1::23/64', family: 'IPv6', internal: false }, { address: '128.227.9.40', cidr: '128.227.9.40/22', family: 'IPv4', internal: false }],
    en1: [{ address: '2a02:1234:5678:9abc::5', cidr: '2a02:1234:5678:9abc::5/128', family: 'IPv6', internal: false }], // the provider's box may hand out single addresses
    tunnel: [{ address: '2a00:1450::7', cidr: '2a00:1450::7/3', family: 'IPv6', internal: false }, { address: '93.184.0.9', cidr: '93.184.0.9/1', family: 'IPv4', internal: false }],
    lo0: [{ address: '::1', cidr: '::1/128', family: 'IPv6', internal: true }],
  });
  let n = 0;
  const go = (address) => resolvePublic(`near-${n++}.test-e.com`, { interfaces, lookup: async () => [{ address, family: address.includes(':') ? 6 : 4 }] });
  // A home gets a /56 with 256 nets in it: one for guests, one for the things that hang on the wall. Ours is only one of them.
  const sameHome = ['2607:fea8:5a:2::1', '2607:fea8:5a::1', '2607:fea8:5a:ff:ffff::1', '2a02:1234:5678:9a00::99', '2a02:1234:5678:9aff::1'];
  for (const near of ['2607:fea8:5a:1::23', '2607:fea8:5a:1::1', ...sameHome, '128.227.9.40', '128.227.10.1', '2a00:1450::7', '93.184.0.9']) await assert.rejects(go(near), { code: 'private' }, near);
  for (const far of ['2607:fea8:5a:100::1', '2607:fea8:59:ff::1', '2a02:1234:5678:9b00::1', '2a02:1234:5678:99ff::1', '128.227.40.1', '2a00:1450:0:1::7', '2a00:1450:4001:80b::200e', '93.184.215.14']) assert.equal((await go(far)).address, far);
});
