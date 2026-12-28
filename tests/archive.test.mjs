import test from 'node:test';
import assert from 'node:assert/strict';
import { createArchive } from '../server/archive.mjs';
import { createCache } from '../server/cache.mjs';

const make = (answers, now) => {
  const asked = [];
  const fetchJson = async (url) => { asked.push(url); const next = answers.shift(); if (next instanceof Error) throw next; return next; };
  return { asked, archive: createArchive({ fetchJson, cache: createCache(), now }) };
};
const ROW = [['timestamp', 'original'], ['20060930214639', 'http://twitter.com/']];

test('finds the closest copy, once', async () => {
  const { archive, asked } = make([ROW]);
  const expected = { url: 'https://web.archive.org/web/20060930214639if_/http://twitter.com/', date: '2006-09-30', year: 2006 };
  assert.deepEqual(await archive.copy('https://twitter.com/', 2006), expected);
  assert.deepEqual(await archive.copy('https://twitter.com/', 2006), expected);
  assert.equal(asked.length, 1);
  assert.match(asked[0], /closest=20060701000000/);
});
test('asks the second index when the first is offline', async () => {
  const { archive } = make([new Error('503'), { archived_snapshots: { closest: { available: true, timestamp: '19981202230410', url: 'http://web.archive.org/web/19981202230410/http://google.com:80/' } } }]);
  assert.equal((await archive.copy('https://www.google.com/', 1998)).url, 'https://web.archive.org/web/19981202230410if_/http://google.com:80/');
});
test('says so when there is no copy, when nobody answers and when the year is before the archive', async () => {
  await assert.rejects(make([[]]).archive.copy('https://bikearoundnyc.com/', 1999), { code: 'no_copy' });
  await assert.rejects(make([new Error('a'), '<html>offline</html>']).archive.copy('https://a.com/', 2001), { code: 'archive_offline' });
  await assert.rejects(make([]).archive.copy('https://a.com/', 1990), { code: 'bad_year' });
});
test('an address inside an answer is only used when it is one', async () => {
  await assert.rejects(make([[['timestamp', 'original'], ['20060930214639', 'javascript:alert(1)']]]).archive.copy('https://a.com/', 2006), { code: 'no_copy' });
});
test('an outage is not remembered', async () => {
  const { archive } = make([new Error('a'), new Error('b'), ROW]);
  await assert.rejects(archive.copy('https://twitter.com/', 2006), { code: 'archive_offline' });
  assert.equal((await archive.copy('https://twitter.com/', 2006)).year, 2006);
});
test('Wikipedia is asked for the page people saw, not for its front door', async () => {
  const { archive, asked } = make([ROW]);
  await archive.copy('https://en.wikipedia.org/', 2006);
  assert.match(decodeURIComponent(asked[0]), /wiki\/Main_Page/);
});
test('an index that ran out of time has not said that there is no copy', async () => {
  // This is how it answers on a bad day, with status 200.
  const late = { url: 'twitter.com', archived_snapshots: {}, timestamp: '20060701', error: { code: 'timeout', message: 'client timeout at 5.0 seconds' } };
  const { archive } = make([new Error('503'), late, ROW]);
  await assert.rejects(archive.copy('https://twitter.com/', 2006), { code: 'archive_offline' });
  assert.equal((await archive.copy('https://twitter.com/', 2006)).year, 2006, 'and it is not remembered');
});
test('when the Archive asks for a pause it gets one', async () => {
  let clock = 1000;
  const { archive, asked } = make([Object.assign(new Error('answered with 429'), { status: 429 }), ROW], () => clock);
  await assert.rejects(archive.copy('https://twitter.com/', 2006), { code: 'archive_offline', message: /in 10 minutes/ });
  clock += 9 * 60_000;
  await assert.rejects(archive.copy('https://a.com/', 2001), { code: 'archive_offline', message: /in a minute/ });
  assert.equal(asked.length, 1, 'neither index hears from us meanwhile');
  clock += 2 * 60_000;
  assert.equal((await archive.copy('https://twitter.com/', 2006)).year, 2006);
});
