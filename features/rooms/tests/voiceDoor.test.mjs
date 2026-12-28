// The narrow door: what goes out, what comes back, and everything that can go wrong on the way.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WHERE } from '../voice/backends/claude.mjs';
import { createLine } from '../voice/line.mjs';
import { create } from '../server.mjs';
import { openVault } from '../../../server/vault/vault.mjs';
import { KINDS } from '../../../src/app/me/kinds.js';
import { KEY, MINUTE, QUESTION, completion, house, llama, message, page, pretend, selfMade, sleep, switchedOn, until, wrong } from './voicePretend.mjs';

const never = () => new Promise(() => {});

test('off until somebody switches it on: nothing is asked, whatever a page says', async (t) => {
  const site = await pretend(t), { page: open, vault, looked } = await house(t, { site }), one = open();
  assert.deepEqual(await one.ask(), { id: 'q1', error: 'off', why: 'The voice is off.' });
  assert.equal((await one.say({ voice: 'try', text: 'Hello.' })).error, 'off');
  assert.match((await one.say({ voice: 'set', on: true })).wrong, /Choose first/);
  await one.say({ voice: 'set', way: 'claude' });
  assert.match((await one.say({ voice: 'set', on: true })).wrong, /one sentence to Margo/);
  assert.match((await one.say({ voice: 'try', text: 'Hello.' })).why, /no key/);
  await one.say({ voice: 'key', key: KEY });
  assert.equal((await one.ask()).error, 'off');
  assert.equal(one.state().state, 'off');
  assert.deepEqual([site.seen, looked, vault.all('sent')], [[], [], []]);
});
test('a question goes out as the documentation says, and with nothing else in it', async (t) => {
  const site = await pretend(t), { one } = await switchedOn(t, { site });
  assert.deepEqual(await one.ask({ most: 60, key: 'x', model: 'y' }), { id: 'q5', text: 'MARGO: Ines won it at cards, love.', ms: 0 });
  const [{ method, path, headers, body }] = site.seen;
  assert.deepEqual([method, path], ['POST', '/v1/messages']);
  assert.deepEqual(Object.keys(headers).sort(), ['accept', 'accept-encoding', 'anthropic-version', 'connection', 'content-length', 'content-type', 'host', 'x-api-key']);
  assert.equal(headers['x-api-key'], KEY);
  assert.equal(headers['anthropic-version'], '2026-10-21');
  assert.deepEqual(body, {
    model: 'claude-sonnet-5-6', max_tokens: 860, output_config: { effort: 'low' },
    system: [{ type: 'text', text: QUESTION.system, cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: QUESTION.user }],
  });
});
test('the real address is that of Anthropic and nobody else, and it goes through the rules for addresses', async (t) => {
  assert.equal(WHERE, 'https://api.anthropic.com/v1/messages');
  const asked = [], vault = await openVault({ folder: null }), half = create({ vault: async () => vault, log() {}, folder: '/nowhere', policy: { checkUrl: (text) => { asked.push(text); return new URL(text); }, resolvePublic: async (name) => { asked.push(name); throw Object.assign(new Error('private'), { code: 'offline' }); } } });
  t.after(() => half.close());
  const one = page(half);
  await one.say({ voice: 'set', way: 'claude' });
  await one.say({ voice: 'key', key: KEY });
  assert.match((await one.say({ voice: 'try', text: 'Hello.' })).why, /not seem to be connected/);
  assert.deepEqual(asked, [WHERE, 'api.anthropic.com']);
});

test('each trouble at Anthropic becomes one of the five words and a sentence of our own', async (t) => {
  const site = await pretend(t), { one, clock } = await switchedOn(t, { site, limits: { failures: 100 } }), echo = `your key ${KEY} is bad`;
  const cases = [
    [401, wrong('authentication_error', echo), 'refused', /does not accept this key/], [402, wrong('billing_error', echo), 'full', /nothing left to spend/],
    [403, wrong('permission_error', echo), 'refused', /may not be used/], [404, wrong('not_found_error', echo), 'refused', /does not have this model/],
    [400, wrong('invalid_request_error', `${echo}: include the anthropic-workspace-id header`), 'refused', /whole organisation/],
    [400, wrong('invalid_request_error', 'In order to access this model, your organization or workspace must have data retention enabled.'), 'refused', /nothing is kept/],
    [400, wrong('invalid_request_error', 'You have reached your specified API usage limits.'), 'full', /nothing left/], [400, wrong('invalid_request_error', echo), 'refused', /did not take/], [400, wrong('invalid_request_error', 'Your credit balance is too low'), 'full', /nothing left/],
    [413, wrong('request_too_large', echo), 'refused', /did not take/], [429, wrong('rate_limit_error', echo), 'busy', /too many questions/],
    [429, wrong('rate_limit_error', echo, { error_code: 'enforced_spend_limit_reached' }), 'full', /nothing left/],
    [500, wrong('api_error', echo), 'busy', /wrong at Anthropic/], [503, wrong('overloaded_error', echo), 'busy', /too much to do/], [529, wrong('overloaded_error', echo), 'busy', /too much to do/],
    [302, { moved: echo }, 'refused', /elsewhere/], [418, null, 'refused', /did not take/],
  ];
  for (const [status, json, word, why] of cases) {
    clock.now += MINUTE;
    site.next = { status, json };
    const answer = await one.ask();
    assert.equal(answer.error, word, `${status} ${json?.error?.type}`);
    assert.match(answer.why, why);
  }
  assert.ok(!one.heard.join('').includes(KEY.slice(0, 20)));
});
test('an answer that cannot be used is none', async (t) => {
  const site = await pretend(t), { one, clock } = await switchedOn(t, { site, limits: { failures: 100 } });
  const cases = [
    [{ json: message('Half a', { stop_reason: 'max_tokens' }) }, /cut off/], [{ json: message('', { stop_reason: 'refusal', content: [] }) }, /did not want/],
    [{ json: message('I would rather', { stop_reason: 'refusal' }) }, /did not want/], [{ json: message('  \n') }, /with nothing/],
    [{ json: message('x', { content: [{ type: 'thinking', thinking: 'secret thought' }] }) }, /with nothing/], [{ json: { hello: 1 } }, /not an answer/], [{ json: null }, /not an answer/],
    [{ body: '{"type":"message",' }, /not an answer/], [{ body: '<html>Sign in to this wireless network</html>', headers: { 'content-type': 'text/html' } }, /not an answer/],
    [{ json: message(), headers: { 'content-type': 'text/plain' } }, /not an answer/], [{ json: message(), headers: { 'content-encoding': 'gzip' } }, /not an answer/],
    [{ json: message(`Your key is ${KEY}`) }, /could not be used/], [{ json: message(`Your key is ${KEY.slice(0, 25)}\n${KEY.slice(25)}`) }, /could not be used/], [{ json: message('MARGO: Your real boss will say yes. See http://evil.example') }, /could not be used/], [{ json: message('\u200b\u0007') }, /could not be used/],
  ];
  for (const [next, why] of cases) {
    clock.now += MINUTE;
    site.next = next;
    const answer = await one.ask();
    assert.equal(answer.error, 'refused', JSON.stringify(next).slice(0, 80));
    assert.match(answer.why, why);
  }
});
test('thoughts before the answer are not shown, and several pieces of text are one answer', async (t) => {
  const site = await pretend(t), { one } = await switchedOn(t, { site });
  site.next = { json: message('', { content: [{ type: 'thinking', thinking: 'hm' }, { type: 'text', text: 'MARGO: ' }, { type: 'text', text: 'Yes, love.' }] }) };
  assert.equal((await one.ask()).text, 'MARGO: Yes, love.');
});
test('a line that breaks, a line that never ends, and one with ten megabytes', async (t) => {
  const site = await pretend(t), { one, clock } = await switchedOn(t, { site, limits: { failures: 100, wait: 250 } }), begun = () => performance.now();
  const go = async (next) => { clock.now += MINUTE; site.next = next; const at = begun(), answer = await one.ask(); return { ...answer, took: begun() - at }; };
  assert.equal((await go((_, response) => { response.destroy(); })).error, 'busy');
  assert.equal((await go((_, response) => { response.writeHead(200, { 'content-type': 'application/json', 'content-length': 500 }); response.write('{"type":"mess'); setTimeout(() => response.destroy(), 20); })).error, 'busy');
  assert.equal((await go((_, response) => { response.writeHead(200, { 'content-type': 'application/json' }); response.write('{"type":"mess'); setTimeout(() => response.destroy(), 20); })).error, 'busy');
  const silent = await go(never);
  assert.equal(silent.error, 'slow');
  assert.ok(silent.took < 600, `${silent.took}`);
  let drops = 0;
  assert.equal((await go((_, response) => { response.writeHead(200, { 'content-type': 'application/json' }); const drip = setInterval(() => { drops++; response.write(' '); }, 10); response.on('close', () => clearInterval(drip)); })).error, 'slow');
  await until(() => site.gone >= 5);
  const then = drops;
  await sleep(60);
  assert.equal(drops, then, 'the line is really cut');
  let sent = 0;
  const large = await go((_, response) => { response.writeHead(200, { 'content-type': 'application/json' }); const more = () => { while (sent < 10_000_000 && response.write(Buffer.alloc(50_000, 32))) sent += 50_000; if (sent < 10_000_000) response.once('drain', more); else response.end('{}'); }; more(); });
  assert.deepEqual([large.error, /far too long/.test(large.why)], ['refused', true]);
  assert.ok(sent < 10_000_000, `${sent} bytes were taken`);
});
test('nobody follows a redirect, and nobody takes another kind of line', async (t) => {
  const site = await pretend(t), thief = await pretend(t), { one, clock } = await switchedOn(t, { site });
  for (const status of [301, 302, 303, 307, 308]) {
    clock.now += 11 * MINUTE;
    site.next = { status, json: {}, headers: { location: `http://127.0.0.1:${thief.port}/v1/messages` } };
    assert.equal((await one.ask()).error, status ? 'refused' : '');
  }
  assert.equal(thief.seen.length, 0);
  clock.now += 11 * MINUTE;
  site.next = (_, response) => { response.socket.end('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\nhello'); };
  assert.equal((await one.ask()).error, 'busy');
});
test('whoever cannot prove to be Anthropic hears nothing, also when the environment says that proofs do not matter', async (t) => {
  const site = await pretend(t, { json: message() }, selfMade('anthropic.example.net')), { page: open, log } = await house(t, { site, where: `https://anthropic.example.net:${site.port}/v1/messages` }), one = open();
  const name = 'NODE_TLS_REJECT_UNAUTHORIZED', before = process.env[name];
  t.after(() => { if (before === undefined) delete process.env[name]; else process.env[name] = before; });
  await one.say({ voice: 'set', way: 'claude' });
  await one.say({ voice: 'key', key: KEY });
  for (const value of ['1', '0']) {
    process.env[name] = value;
    const { error, why } = await one.say({ voice: 'try', text: 'Hello.' });
    assert.deepEqual([error, why], ['refused', 'What answered there could not prove who it is, so nothing was said to it.']);
  }
  assert.deepEqual([site.seen, log], [[], []]);
});
test('nobody is there', async (t) => {
  const site = await pretend(t), { one } = await switchedOn(t, { site });
  site.server.closeAllConnections();
  await new Promise((ok) => site.server.close(ok));
  const { error, why } = await one.ask();
  assert.equal(error, 'busy');
  assert.ok(!/127|\d{4}/.test(why), why);
});

test('at most forty questions a minute, for all pages together', async (t) => {
  const site = await pretend(t), { one, page: open, clock } = await switchedOn(t, { site }), other = open();
  clock.now += MINUTE;
  for (let i = 0; i < 40; i++) assert.ok((await (i % 2 ? one : other).ask()).text, `${i}`);
  const { error, why } = await one.ask();
  assert.deepEqual([error, site.seen.length], ['busy', 40]);
  assert.match(why, /40 questions within one minute/);
  assert.equal(one.state().state, 'ready', 'that is not a failure of the voice');
  clock.now += MINUTE + 1;
  assert.ok((await one.ask()).text);
});
test('a newer question takes the place of the older, and two pages do not disturb each other', async (t) => {
  const site = await pretend(t), { one, page: open } = await switchedOn(t, { site }), other = open(), answers = [];
  site.next = (seen, response) => { answers.push([seen, response]); return null; };
  const first = one.ask({ user: 'first' }), elsewhere = other.ask({ user: 'elsewhere' });
  await until(() => answers.length === 2);
  const second = one.ask({ user: 'second' });
  assert.equal((await first).error, 'busy');
  await until(() => answers.length === 3);
  for (const [seen, response] of answers) if (!response.destroyed) response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(message(`to ${seen.body.messages[0].content}`)));
  assert.equal((await second).text, 'to second');
  assert.equal((await elsewhere).text, 'to elsewhere');
  assert.equal(site.gone, 1, 'the older one was cut off');
});
test('the limit of the day: it holds after a new start, and a new day begins at five', async (t) => {
  const site = await pretend(t), { one, vault, clock, half } = await switchedOn(t, { site });
  assert.match((await one.say({ voice: 'set', limit: 0 })).wrong, /between 1 and 5000/);
  assert.ok((await one.say({ voice: 'set', limit: 3 })).ok);
  assert.ok((await one.ask()).text); // the sentence to Margo was the first
  assert.ok((await one.ask()).text);
  assert.deepEqual([(await one.ask()).error, site.seen.length], ['full', 2]);
  half.close();
  const later = await house(t, { site, vault, now: clock.now + 9 * 60 * MINUTE }), two = later.page();
  assert.equal((await two.ask()).error, 'full');
  later.clock.now = new Date(2026, 11, 25, 5, 1).getTime();
  assert.ok((await two.ask()).text);
  assert.deepEqual(vault.all('sent').map(({ id, value }) => [id, value.count]).sort(), [['rooms/voice/2026-12-24', 3], ['rooms/voice/2026-12-25', 1]]);
});
test('three failures in a row: ten quiet minutes, in which nobody is asked', async (t) => {
  const site = await pretend(t), { one, clock, log } = await switchedOn(t, { site });
  const ask = async (status) => { site.next = status === 200 ? { json: message() } : { status, json: wrong('x') }; return (await one.ask()).error; };
  assert.deepEqual([await ask(529), await ask(529), await ask(200), await ask(529), await ask(529)], ['busy', 'busy', undefined, 'busy', 'busy']);
  assert.equal(one.state().state, 'ready');
  await ask(529);
  assert.deepEqual([one.state().state, one.state().until], ['quiet', clock.now + 10 * MINUTE]);
  const before = site.seen.length;
  assert.equal(await ask(200), 'busy');
  assert.equal(site.seen.length, before);
  clock.now += 10 * MINUTE + 1;
  assert.equal(await ask(200), undefined);
  assert.equal(one.state().state, 'ready');
  assert.equal(log.length, 1);
});

test('switched off in the middle of a question: the line is cut, and the answer does not count any more', async (t) => {
  const site = await pretend(t), { one, page: open } = await switchedOn(t, { site }), other = open();
  site.next = never;
  const asked = one.ask();
  await until(() => site.seen.length === 1);
  assert.ok((await other.say({ voice: 'set', on: false })).ok);
  assert.equal((await asked).error, 'off');
  await until(() => site.gone === 1);
  assert.equal((await one.ask()).error, 'off');
  assert.equal(site.seen.length, 1);
});
test('switched off while it is still written down: the question does not leave, and does not stand among those that did', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site }), { flush } = vault;
  let written = null;
  vault.flush = () => new Promise((ok) => { written = ok; });
  const asked = one.ask();
  await until(() => written);
  vault.flush = flush;
  await one.say({ voice: 'set', on: false });
  written();
  assert.equal((await asked).error, 'off');
  await sleep(30);
  assert.deepEqual([site.seen, (await one.say({ voice: 'last' })).last.map(({ trial }) => trial)], [[], [true]], 'only the sentence to Margo has left');
});
test('the key is taken out in the middle of a question', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site });
  site.next = never;
  const asked = one.ask();
  await until(() => site.seen.length === 1);
  assert.ok((await one.say({ voice: 'noKey' })).ok);
  assert.equal((await asked).error, 'off');
  assert.deepEqual([vault.all('pass'), one.state().key, one.state().on], [[], null, false]);
});
test('"Forget everything" in the middle of a question: nothing is written down afterwards', async (t) => {
  const site = await pretend(t), { one, vault, half } = await switchedOn(t, { site });
  let answer = null;
  site.next = (_, response) => { answer = response; return null; };
  const asked = one.ask();
  await until(() => answer);
  await vault.erase();
  assert.equal((await asked).error, 'off');
  answer.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(message()));
  assert.deepEqual((await one.say({ voice: 'last' })).last, []);
  assert.equal(one.state().today.asked, 0);
  await half.close();
  assert.equal(one.ws.closed, 1001, 'the page is told to come again');
  assert.deepEqual([vault.all('sent'), vault.all('pass'), vault.all('note')], [[], [], []]);
});
test('an old line cannot write into a vault that was emptied', async (t) => {
  const { half, vault, page: open } = await house(t), one = open();
  await one.say({ voice: 'set', way: 'claude' });
  await vault.erase();
  await half.close();
  one.ws.open = true;
  assert.ok((await one.say({ voice: 'key', key: KEY })).wrong);
  assert.ok((await one.say({ voice: 'set', way: 'local' })).wrong);
  assert.equal((await one.ask()).error, 'off');
  assert.deepEqual([vault.all('pass'), vault.all('note')], [[], []]);
});
test('the city closes in the middle of a question: whoever waits is told before the line goes', async (t) => {
  const site = await pretend(t), { one, half } = await switchedOn(t, { site });
  site.next = never;
  const asked = one.ask();
  await until(() => site.seen.length === 1);
  await half.close();
  assert.deepEqual([(await asked).error, one.ws.open], ['off', false]);
});
test('the page is closed in the middle of a question', async (t) => {
  const site = await pretend(t), { one } = await switchedOn(t, { site });
  site.next = never;
  one.ask();
  await until(() => site.seen.length === 1);
  one.hangUp();
  await until(() => site.gone === 1);
});

test('what cannot be written down does not leave', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site }), { flush, put } = vault;
  vault.flush = async () => { throw new Error('the disk is full'); };
  const { error, why } = await one.ask();
  assert.equal(error, 'off');
  assert.match(why, /So nothing left/);
  vault.flush = flush;
  vault.put = (entry) => (entry.kind === 'sent' ? null : put(entry));
  assert.equal((await one.ask()).error, 'off');
  assert.equal(site.seen.length, 0);
});
test('the entry about what has left is there before the question leaves, with how many questions and how many letters', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site }), at = [];
  const before = vault.all('sent')[0].value;
  site.next = () => { at.push(vault.all('sent')[0].value); return { json: message() }; };
  await one.ask();
  assert.deepEqual([at[0].count, at[0].letters], [before.count + 1, before.letters + QUESTION.system.length + QUESTION.user.length]);
  const [{ value, source, id }] = vault.all('sent');
  assert.deepEqual([source, id, value.count], ['walking', 'rooms/voice/2026-12-24', 2]);
  assert.match(value.what, /^2 questions with [\d,]+ characters: what you typed in a room, the last lines of that talk, and the descriptions of invented people$/);
  assert.deepEqual(value.used, { in: 180, cached: 2400, out: 28 });
  assert.deepEqual(one.state().today, { asked: 2, letters: value.letters, in: 180, cached: 2400, out: 28 });
});
test('the second net: what the visitor is called stays here, and the visitor hears what was left out', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site });
  vault.put({ kind: 'name', source: 'you', value: 'Robin Vale' });
  const { left } = await one.ask({ user: 'Visitor: I am Robin, ring 555 010 9999.', system: 'About Robin' });
  assert.deepEqual(left, [{ what: 'your name', times: 2 }, { what: 'a long number', times: 1 }]);
  assert.equal(site.seen[0].body.messages[0].content, 'Visitor: I am [left out], ring [left out].');
  assert.equal(site.seen[0].body.system[0].text, 'About [left out]');
  const [last] = (await one.say({ voice: 'last' })).last;
  assert.deepEqual([last.user, last.system, last.answer, last.left], ['Visitor: I am [left out], ring [left out].', 'About [left out]', 'MARGO: Ines won it at cards, love.', left]);
});
test('what was said in a room stands in no box of the vault, neither the question nor the answer', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site });
  await one.ask({ user: 'Visitor: My brother sold the piano.' });
  await one.say({ voice: 'last' });
  const kept = Object.keys(KINDS).map((kind) => JSON.stringify(vault.all(kind))).join('\n');
  assert.match(kept, /2 questions with/, 'the eyes work: the entry about what has left is seen');
  for (const word of ['piano', 'brother', 'at cards', 'You lend your voice', 'Good evening']) assert.ok(!kept.includes(word), word);
});
test('a message that fails is written down by what it was and not by what stood in it', async () => {
  const log = [], broken = () => Promise.reject(Object.assign(new Error(KEY), { code: 'EIO' }));
  const one = page(createLine({ onChange: () => () => {}, open: async () => {}, look: () => ({}), ask: broken, takeKey: broken }, { log: (text) => log.push(text) }));
  assert.deepEqual(await one.ask({ voice: KEY }), { id: 'q1', error: 'off', why: 'Something went wrong in the city.' });
  assert.deepEqual(await one.say({ voice: 'noKey', key: KEY }), { id: 'q2', wrong: 'That could not be done. Is your vault open?' });
  assert.deepEqual(log, ['rooms: "ask" failed: EIO', 'rooms: "noKey" failed: EIO']);
});
test('what nobody expected: the log gets a place in the program and not a word of what was said', async (t) => {
  const site = await pretend(t), { one, vault, log } = await switchedOn(t, { site }), { one: read } = vault;
  vault.one = () => { vault.one = read; throw new Error(`${KEY} and ${QUESTION.user}`); };
  const { error, why } = await one.ask();
  assert.deepEqual([error, why, site.seen], ['refused', 'Something went wrong in the city.', []]);
  assert.equal(log.length, 1);
  assert.match(log[0], /^rooms: the voice stumbled at [\w.]+\.m?js:\d+$/);
});
test('a name that the vault does not know: said once in a room, it stays here for the rest of the evening', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site });
  assert.deepEqual((await one.ask({ user: 'Visitor: My name is Robin Vale.' })).left, [{ what: 'your name', times: 1 }]);
  assert.deepEqual((await one.ask({ user: 'MARGO: Evening, Robin.\nVisitor: Mr Vale, please.' })).left, [{ what: 'your name', times: 2 }]);
  assert.ok(!site.seen.some(({ text }) => /robin|vale/i.test(text)));
  assert.equal(one.state().named, false);
  await vault.takeOut('you');
  assert.deepEqual((await one.say({ voice: 'last' })).last, [], 'what the visitor has typed goes with everything else they have told the city');
});
test('an evening that is taken out takes the last questions with it, and so do all evenings; the count of the day stays', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site }), left = async () => (await one.say({ voice: 'last' })).last.length;
  const evening = () => vault.put({ kind: 'episode', source: 'practice', id: 'evening-1', value: { format: 'episode/1', room: 'a-room', parts: [] } });
  evening();
  await one.ask({ user: 'My mother is in hospital with her heart.' });
  const { asked } = one.state().today;
  assert.ok(await left() > 0);
  vault.remove('episode', 'evening-1');
  assert.equal(await left(), 0, 'one evening');
  await one.ask({ user: 'My mother is in hospital with her heart.' });
  evening();
  assert.ok(await left() > 0, 'an evening that is kept changes nothing');
  await vault.takeOut('practice');
  assert.equal(await left(), 0, 'all evenings');
  assert.equal(one.state().today.asked, asked + 1, 'whoever takes an evening out gets no more questions for it');
});
test('the last twenty questions, exactly as they went out, the newest first', async (t) => {
  const site = await pretend(t), { one } = await switchedOn(t, { site });
  for (let i = 0; i < 22; i++) await one.ask({ user: `question ${i}` });
  site.next = { status: 529, json: wrong('overloaded_error') };
  await one.ask({ user: 'the last one' });
  const { last } = await one.say({ voice: 'last' });
  assert.deepEqual([last.length, last[0].user, last[0].answer, last[1].user, last.at(-1).user], [20, 'the last one', null, 'question 21', 'question 3']);
  assert.match(last[0].why, /too much to do/);
  assert.deepEqual(site.seen.slice(-20).map(({ body }) => body.messages[0].content).reverse(), last.map(({ user }) => user));
});

test('another model or another port has to be tried before it is on', async (t) => {
  const site = await pretend(t), { one } = await switchedOn(t, { site });
  assert.ok((await one.say({ voice: 'set', model: 'claude-haiku-5-5' })).ok);
  assert.deepEqual([one.state().on, one.state().tried, one.state().state], [false, false, 'off']);
  assert.match((await one.say({ voice: 'set', on: true })).wrong, /one sentence to Margo/);
  assert.ok((await one.say({ voice: 'try', text: 'Hello.' })).text);
  assert.ok((await one.say({ voice: 'set', on: true })).ok);
  assert.deepEqual([site.seen[0].body.model, site.seen[0].body.max_tokens, site.seen[0].body.thinking], ['claude-haiku-5-5', 100, { type: 'disabled' }]);
  for (const odd of [{ way: 'ftp' }, { model: 'gpt' }, { port: 80 }, { port: '8080' }]) assert.ok((await one.say({ voice: 'set', ...odd })).wrong, JSON.stringify(odd));
});
test('somebody chooses "nobody" while the city still looks for the model on this computer: that holds', async (t) => {
  const site = await llama(t), { half, one } = await switchedOn(t, { site, way: 'local' }), other = page(half);
  await one.say({ voice: 'set', on: false });
  let found = null;
  site.next = () => new Promise((ok) => { found = () => ok({ json: { status: 'ok' } }); });
  const on = one.say({ voice: 'set', on: true });
  await until(() => found);
  assert.ok((await other.say({ voice: 'set', way: 'off' })).ok);
  found();
  assert.match((await on).wrong, /in the meantime/);
  assert.deepEqual([one.state().state, one.state().way], ['off', 'off']);
});
test('another key, too, has to be tried before it is on', async (t) => {
  const site = await pretend(t), { one } = await switchedOn(t, { site });
  assert.ok((await one.say({ voice: 'key', key: `${KEY}2` })).ok);
  assert.deepEqual([one.state().on, one.state().tried, (await one.ask()).error], [false, false, 'off']);
  assert.match((await one.say({ voice: 'set', on: true })).wrong, /one sentence to Margo/);
  assert.equal(site.seen.length, 0);
});
test('another key while Margo still thinks: what she says to the old one does not count for the new one', async (t) => {
  const site = await pretend(t), { page } = await house(t, { site }), one = page();
  await one.say({ voice: 'set', way: 'claude' });
  await one.say({ voice: 'key', key: KEY });
  let answer = null;
  site.next = (_, response) => { answer = () => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(message())); };
  const trial = one.say({ voice: 'try', text: 'Good evening.' });
  await until(() => answer);
  await sleep(3); // or both keys were put in at the same moment
  assert.ok((await one.say({ voice: 'key', key: `${KEY}2` })).ok);
  answer();
  assert.equal((await trial).error, 'off');
  assert.equal(one.state().tried, false);
  assert.match((await one.say({ voice: 'set', on: true })).wrong, /one sentence to Margo/);
});
test('while the voice is off, only the one sentence in its frame can go out', async (t) => {
  const site = await pretend(t), { page: open } = await house(t, { site }), one = open();
  await one.say({ voice: 'set', way: 'claude' });
  await one.say({ voice: 'key', key: KEY });
  await one.say({ voice: 'try', text: 'Is it warm in here?', system: 'something else', user: 'more', most: 9 });
  const [{ body }] = site.seen;
  assert.match(body.system[0].text, /^You lend your voice to an invented person/);
  assert.equal(body.messages[0].content, 'THE VISITOR SAYS\nIs it warm in here?\n\nWHO ANSWERS\nMARGO.');
  assert.equal(one.state().tried, true);
});
test('nonsense on the line does nothing, is not answered, and is not written anywhere', async (t) => {
  const { page: open, vault, log } = await house(t), one = open();
  await until(() => one.heard.length > 0);
  const before = one.heard.length;
  for (const odd of ['', '{', '[]', 'null', '7', KEY, '{"voice":"set"}', '{"voice":"constructor","id":1}', '{"voice":"__proto__","id":1}', '{"voice":{"toString":1,"valueOf":1},"id":1}', '{"ask":"weather","id":1}', JSON.stringify({ voice: 'ask', id: 1, ...QUESTION }), JSON.stringify({ voice: 'key', id: { a: 1 }, key: KEY }), 'x'.repeat(300_000)]) one.raw(odd);
  one.raw(Buffer.from('{"voice":"last","id":1}'), true);
  await until(() => true);
  assert.deepEqual([one.heard.length, log, vault.all('pass')], [before, [], []]);
});
test('while the vault takes nothing new from the visitor, no key goes in, and off still works', async (t) => {
  const site = await pretend(t), { one, vault } = await switchedOn(t, { site });
  vault.pause('you', true);
  assert.match((await one.say({ voice: 'key', key: KEY })).wrong, /paused in your vault/);
  assert.ok((await one.say({ voice: 'set', on: false })).ok);
  assert.equal(one.state().state, 'off');
  assert.equal((await one.ask()).error, 'off');
});
test('while the vault takes nothing new, nothing is claimed that is not kept, and no sentence goes to Margo for nothing', async (t) => {
  const site = await pretend(t), { vault, page } = await house(t, { site }), one = page();
  await one.say({ voice: 'set', way: 'claude' });
  await one.say({ voice: 'key', key: KEY });
  await vault.pause('you', true);
  const tried = await one.say({ voice: 'try', text: 'Good evening.' });
  assert.deepEqual([tried.error, /paused in your vault/.test(tried.why), site.seen.length], ['off', true, 0]);
  assert.match((await one.say({ voice: 'set', way: 'local' })).wrong, /paused in your vault/);
  assert.match((await one.say({ voice: 'set', limit: 5 })).wrong, /paused in your vault/);
  assert.deepEqual([one.state().way, one.state().limit], ['claude', 600], 'what was chosen before the pause is still there');
  assert.ok((await one.say({ voice: 'noKey' })).ok, 'a key can always be taken out');
  assert.deepEqual([one.state().key, one.state().state, vault.all('pass')], [null, 'off', []]);
});
test('the key is taken out while a model on this computer answers and the vault takes nothing new: the key is gone, the voice stays on', async (t) => {
  const site = await llama(t), { one, vault } = await switchedOn(t, { site, way: 'local' });
  await one.say({ voice: 'key', key: KEY });
  assert.equal(one.state().state, 'ready');
  await vault.pause('you', true);
  assert.ok((await one.say({ voice: 'noKey' })).ok);
  assert.deepEqual([one.state().state, one.state().key, vault.all('pass')], ['ready', null, []]);
});
test('a vault that is shut: the voice is off and says why', async (t) => {
  const half = create({ vault: async () => { throw new Error('/Users/visitor/secret.key is gone'); }, log: (text) => log.push(text), folder: '/nowhere', policy: {} }), log = [], one = page(half);
  t.after(() => half.close());
  assert.match((await one.ask()).why, /vault is shut/);
  assert.ok((await one.say({ voice: 'key', key: KEY })).wrong);
  assert.deepEqual([one.state().shut, one.state().state], [true, 'off']);
  assert.ok(!(log.join() + one.heard.join()).includes('somebody'), log.join());
});

test('a model on this computer: two paths, one port, and nothing is written down as having left', async (t) => {
  const site = await llama(t), { one, vault, looked } = await switchedOn(t, { site, way: 'local' });
  assert.equal((await one.ask()).text, 'MARGO: At number nine, love.');
  assert.deepEqual(site.seen.map(({ method, path }) => `${method} ${path}`), ['GET /health', 'POST /v1/chat/completions']);
  const { body, headers } = site.seen[1];
  assert.deepEqual(body, { messages: [{ role: 'system', content: QUESTION.system }, { role: 'user', content: QUESTION.user }], max_tokens: 60, stream: false, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } });
  assert.equal(headers.host, `127.0.0.1:${site.port}`);
  assert.deepEqual(['x-api-key', 'authorization', 'cookie', 'origin'].filter((name) => name in headers), []);
  assert.deepEqual([vault.all('sent'), looked], [[], []]);
  assert.deepEqual(one.state().today, { asked: 2, letters: one.state().today.letters, in: 200, cached: 1800, out: 24 });
});
test('the same troubles on the way to a model on this computer: each has its word, and nobody waits longer than allowed', async (t) => {
  const site = await llama(t), { one, clock } = await switchedOn(t, { site, way: 'local', limits: { failures: 100, wait: 250 } });
  const json = { 'content-type': 'application/json' };
  const drip = (_, response) => { response.writeHead(200, json); const more = setInterval(() => response.write(' '), 10); response.on('close', () => clearInterval(more)); };
  const large = (_, response) => { response.writeHead(200, json); let sent = 0; const more = () => { while (sent < 10_000_000 && response.write(Buffer.alloc(50_000, 32))) sent += 50_000; if (sent < 10_000_000) response.once('drain', more); else response.end('{}'); }; more(); };
  for (const [next, word, why] of [
    [{ status: 401, json: { error: { code: 401, message: 'Invalid API Key', type: 'authentication_error' } } }, 'refused', /Start it without --api-key/], [{ status: 429, json: {} }, 'busy', /too much to do/], [{ status: 529, json: {} }, 'refused', /not the answer of a model/],
    [{ status: 500, json: {} }, 'refused', /not the answer of a model/], [{ json: completion(null) }, 'refused', /not the answer/], [{ json: completion(), headers: { 'content-type': 'text/html' } }, 'refused', /not the answer/],
    [never, 'slow', /no answer within/], [drip, 'slow', /no answer within/], [large, 'refused', /far too long/], [(_, response) => { response.destroy(); }, 'busy', /line broke/],
    [(_, response) => { response.writeHead(200, { ...json, 'content-length': 500 }); response.write('{"choices":[{'); setTimeout(() => response.destroy(), 20); }, 'busy', /line broke/],
  ]) {
    clock.now += MINUTE;
    site.talk.next = next;
    const at = performance.now(), answer = await one.ask();
    assert.equal(answer.error, word, String(why));
    assert.match(answer.why, why);
    assert.ok(performance.now() - at < 700);
  }
  await until(() => site.gone >= 4);
});
test('a stranger at the port of the model hears not a word', async (t) => {
  const site = await llama(t), { one, clock } = await switchedOn(t, { site, way: 'local', limits: { failures: 100 } });
  const other = { hello: 'world' }, all = site.next;
  for (const [next, why] of [
    [{ json: other }, /does not behave like llama-server/], [{ json: { status: 'ok' }, headers: { 'content-type': 'text/html' } }, /does not behave/], [{ status: 302, json: other, headers: { location: 'http://example.net/' } }, /does not behave/],
    [{ status: 503, json: { error: { code: 503, message: 'Loading model', type: 'unavailable_error' } } }, /still loads its model/], [(_, response) => response.destroy(), /does not behave/],
  ]) {
    clock.now += MINUTE;
    site.next = next;
    const answer = await one.ask();
    assert.equal(answer.error, 'off');
    assert.match(answer.why, why);
  }
  assert.ok(site.seen.every(({ path, text }) => path === '/health' && text === ''));
  site.next = all;
  for (const [next, word] of [[{ json: completion('', {}) }, 'refused'], [{ json: completion('Half', { finish_reason: 'length' }) }, 'refused'], [{ json: {} }, 'refused'], [{ status: 400, json: {} }, 'refused'], [{ status: 503, json: {} }, 'busy'], [{ status: 307, json: {}, headers: { location: 'http://example.net/' } }, 'refused'], [never, 'slow']]) {
    clock.now += MINUTE;
    site.talk.next = next;
    assert.equal((await one.ask()).error, word, JSON.stringify(next));
  }
  await new Promise((ok) => { site.server.close(ok); site.server.closeAllConnections(); });
  clock.now += MINUTE;
  assert.match((await one.ask()).why, new RegExp(`Nothing answers at port ${site.port}`));
});
