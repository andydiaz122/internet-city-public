// The page on which the voice is switched on, over the real server half and a pretend Anthropic: what it says before anything leaves, what it does,
// and that the key is nowhere on it. Nothing is drawn here; how it looks is seen in the real city.
import assert from 'node:assert/strict';
import test from 'node:test';
import { voiceOf, voicePage } from '../voice/page.js';
import { createVoice } from '../voice/talk.js';
import { MAKER } from '../voice/words.js';
import { KEY, MINUTE, QUESTION, house, llama, message, pretend, sleep, until, wrong } from './voicePretend.mjs';

// ---- a page without a browser ----
/** Both ends of a websocket. @param {(ws:object)=>void} attach the end in the server */
function lineTo(attach) {
  const ways = { open: new Set(), message: new Set(), close: new Set() }, heard = [], gone = [], tell = (way, event) => { for (const fn of [...ways[way]]) fn(event); };
  const page = {
    readyState: 0, said: [], heard: [],
    addEventListener: (way, fn) => ways[way].add(fn),
    send(text) { if (page.readyState !== 1) throw new Error('not open'); page.said.push(text); for (const fn of heard) fn(text, false); },
    close() { if (page.readyState === 3) return; page.readyState = 3; for (const fn of gone) fn(1000); tell('close', {}); },
  };
  const server = { get open() { return page.readyState === 1; }, onMessage: (fn) => heard.push(fn), onClose: (fn) => gone.push(fn), close: () => page.close(), send(text) { if (page.readyState === 1) { page.heard.push(text); setImmediate(() => tell('message', { data: text })); } } };
  setImmediate(() => { page.readyState = 1; tell('open', {}); attach(server); });
  return page;
}
const make = (tag) => (...parts) => ({ tag, parts });
const kit = {
  ...Object.fromEntries(['heading', 'p', 'large', 'small', 'quiet', 'strong', 'quote', 'box', 'list', 'steps', 'news', 'rule'].map((tag) => [tag, make(tag)])),
  table: (rows) => ({ tag: 'table', parts: rows.map((cells) => ({ tag: 'p', parts: cells.flatMap((cell) => [cell, ' ']) })) }),
  link: (text, to) => ({ tag: 'link', parts: [text], to }), field: (o) => ({ tag: 'field', parts: [o.label, ' ', o.hint, ' ', o.type === 'password' ? '' : o.value], ...o }),
  choice: (o) => ({ tag: 'choice', parts: [o.label, ' ', o.hint, ' ', o.options.map(({ id, name }) => `${id === o.value ? '(x)' : '( )'} ${name}\n`)], ...o }),
};
const LINES = new Set(['heading', 'p', 'large', 'small', 'quote', 'news', 'field', 'choice', 'table', 'steps']);
const there = (part) => part !== null && part !== undefined && part !== false;
const words = (part) => (!there(part) ? '' : Array.isArray(part) ? part.map(words).join('') : typeof part === 'object' ? `${words(part.parts)}${LINES.has(part.tag) ? '\n' : ''}` : String(part));
const all = (part, tag) => (!there(part) || typeof part !== 'object' ? [] : Array.isArray(part) ? part.flatMap((one) => all(one, tag)) : [...(part.tag === tag ? [part] : []), ...all(part.parts, tag)]);
const reader = (sheet) => ({
  text: () => words(sheet.draw(kit)), links: () => all(sheet.draw(kit), 'link').map((l) => words(l)),
  async press(name) { const found = all(sheet.draw(kit), 'link').find((l) => words(l) === name); if (!found) throw new Error(`There is no link "${name}" on this:\n${words(sheet.draw(kit))}`); return typeof found.to === 'string' ? found.to : found.to(); },
  field: (label) => { const found = all(sheet.draw(kit), 'field').find((f) => f.label === label); if (!found) throw new Error(`There is no field "${label}"`); return found; },
  async pick(name) { const choice = all(sheet.draw(kit), 'choice').find((c) => c.options.some((o) => o.name === name)); return choice.onPick(choice.options.find((o) => o.name === name).id); },
});

async function open(t, { site = null, ...more } = {}) {
  const at = await house(t, { site, ...more }), sheets = [], outside = [], lines = [], followed = [];
  let inner = null, slip = null, homeLine = null;
  const city = {
    talk: () => { const line = lineTo(at.half.attach); lines.push(line); return line; },
    sheet: (o) => { const sheet = { ...o, open: true, drawn: 0, redraw() { sheet.drawn++; } }; sheet.card = { sheet }; sheet.content = { sheet }; sheets.push(sheet); return sheet; },
    travel: { inner: (_, fn) => { inner = fn; }, show: (_, content) => content, door: () => ({}), follow: (address) => followed.push(address) },
    ui: { card(card) { const before = slip; slip = card?.sheet ?? null; before?.closed?.(); }, pages() {} }, home: (o) => { homeLine = o; },
  };
  const { voice } = voicePage(city, { outside: (url) => outside.push(url) });
  await until(() => voice.look);
  const shown = inner('voice', { walk: false });
  assert.equal(inner('vault', { walk: false }), null);
  t.after(() => lines.forEach((line) => line.close()));
  return { ...at, city, voice, page: reader(shown.sheet), sheets, outside, lines, followed, homeLine, slip: () => (slip ? reader(slip) : null) };
}
/** Goes the whole way as a visitor would, up to the sentence that worked. */
async function tried(t, site) {
  const at = await open(t, { site }), { page, voice, slip } = at;
  await page.pick('Claude, with a key of your own');
  await page.press('Put one in');
  slip().field('The key').onInput(` ${KEY}\n`);
  await slip().press('Put it into the vault');
  await slip().press('Close');
  await until(() => voice.look.key);
  await page.press('Say it');
  return at;
}

test('at first it is off, and the page says what would change, in plain words', async (t) => {
  const { page, homeLine, followed, voice } = await open(t), text = page.text();
  assert.match(text, /^Only the written lines answer\. Nothing you type in a room leaves this computer\./);
  assert.match(text, /What it changes\nWhen you say something to the invented people in a room, [^\n]+\nWith help, a language model, which is a program that can read and write, [^\n]+\n/, 'two sentences');
  assert.match(text, /The judges were two language models and not people\./);
  assert.match(text, /You say I think I.d miss it if it was mine\./);
  assert.match(text, /\(x\) Nobody, only the written lines\n\( \) A model on this computer\n\( \) Claude, with a key of your own/);
  assert.ok(!/undefined|NaN|null|\[object/.test(text), text);
  assert.ok(!/[!]/.test(text), 'a calm sign has no exclamation marks');
  assert.deepEqual([voice.state, voice.says], ['off', '']);
  homeLine.run();
  assert.deepEqual(followed, ['internet://home/voice']);
});
test('before a word leaves, the page says what leaves, to whom, and what it costs', async (t) => {
  const site = await pretend(t), { page, outside } = await open(t, { site });
  await page.pick('Claude, with a key of your own');
  const text = page.text();
  for (const needed of [/^Only the written lines answer/, /What leaves this computer\nWhat you type in a room, the last lines of that talk, and the descriptions of invented people\. Not your name, not your profile, not your card\./, /Not your name, not your profile, not your card\.\nIt goes over the internet to Anthropic, the company that makes Claude\. Your key goes along, so Anthropic knows whose account asks\./, /up to two years/, /could recognise you/, /It costs money/, /There is no key yet/]) assert.match(text, needed);
  assert.ok(!text.includes('Say it') && !text.includes('Switch it on'), 'without a key there is nothing to try');
  await page.press('What it costs');
  await page.press('To the page for keys');
  await page.press('What they say about that');
  assert.deepEqual(outside, [MAKER.prices, MAKER.keys, MAKER.keeps]);
  assert.deepEqual(site.seen, []);
});
test('the page promises to take a name out only when the city knows one', async (t) => {
  const { page, voice, vault } = await open(t);
  await page.pick('Claude, with a key of your own');
  assert.match(page.text(), /You have not told the city your name, so it takes that out only after "my name is"\./);
  vault.put({ kind: 'name', source: 'you', value: 'Robin Vale' });
  await until(() => voice.look.named);
  assert.match(page.text(), /a long number or the name you have told the city, the city takes it out first/);
  assert.ok(!page.text().includes('You have not told'));
  assert.ok(!JSON.stringify(voice.look).includes('Robin'), 'the page of the voice learns that there is a name, not which');
  assert.match(page.text(), /with the names of others in it/);
});
test('from the key over the sentence to Margo to "on": what the page showed beforehand is what leaves', async (t) => {
  const site = await pretend(t), at = await open(t, { site }), { page, voice, slip } = at;
  await page.pick('Claude, with a key of your own');
  await page.press('Put one in');
  slip().field('The key').onInput('two words');
  await slip().press('Put it into the vault');
  assert.match(slip().text(), /There is a space or a line break/);
  slip().field('The key').onInput(KEY);
  await slip().press('Put it into the vault');
  assert.match(slip().text(), /^The key is in your vault\. No page shows it/);
  await slip().press('Close');
  await until(() => voice.look.key);
  // The day is today's, whenever the test runs.
  assert.ok(page.text().includes(`There is one, put in on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`));
  assert.ok(!page.links().includes('Switch it on'));
  page.field('Say one sentence to Margo').onInput('Is it warm in here?');
  const before = page.text();
  assert.equal(site.seen.length, 0);
  await page.press('Say it');
  const [{ body }] = site.seen;
  assert.ok(before.includes(`This leaves, together with your key, and nothing else:\n${body.system[0].text}\n\n${body.messages[0].content}`), 'word for word');
  assert.match(page.text(), /This leaves, together with your key, after the same beginning as before:\nTHE VISITOR SAYS/, 'a part is never called the whole');
  await page.press('Show the beginning too');
  assert.match(page.text(), /This leaves, together with your key, and nothing else:\nYou lend your voice/);
  site.next = { json: message('MARGO: Warm enough, love.') };
  await page.press('Say it');
  assert.match(page.text(), /Margo: Warm enough, love\.\nThat took 0\.0 seconds\./);
  assert.equal(voice.state, 'off');
  await page.press('Switch it on');
  assert.equal(voice.state, 'ready');
  assert.match(page.text(), /^Claude helps with the answers\. What you type in a room leaves this computer and goes to Anthropic\./);
  assert.equal(await voice.ask(QUESTION), 'MARGO: Warm enough, love.');
  await page.press('Switch it off');
  await assert.rejects(voice.ask(QUESTION), { word: 'off' });
});
test('the last questions stand there word for word, once somebody asks for them', async (t) => {
  const site = await pretend(t), { page, voice, vault } = await tried(t, site);
  await page.press('Switch it on');
  vault.put({ kind: 'name', source: 'you', value: 'Robin Vale' });
  await voice.ask({ ...QUESTION, user: 'Visitor: Robin here, 555 010 9999.' });
  assert.match(page.text(), /The last 2 questions\nWord for word as sent/);
  assert.ok(!page.text().includes('Visitor:'));
  await page.press('Show them');
  assert.match(page.text(), /to Claude Sonnet 5\.6\nIt began with 39 other characters\. Show the beginning of question 2\nVisitor: \[left out\] here, \[left out\]\.\nLeft out before the language model read it: your name, a long number\.\nCame back: MARGO: Ines won it at cards, love\. 0\.0 seconds/);
  assert.ok(!page.text().includes(QUESTION.system));
  assert.ok(page.text().includes(`It began with ${QUESTION.system.length} other characters.`));
  assert.equal(voice.says, 'Left out before the language model read it: your name, a long number.', 'whoever sits in the room is told too');
  await page.press('Show the beginning of question 2');
  assert.ok(page.text().includes(`${QUESTION.system}\n\nVisitor:`));
  assert.match(page.text(), /Today\n2 questions with [\d,]+ characters\.\nRead: 2,580 tokens, of which 2,400 were remembered from the question before\. Written: 28\./);
});
test('a limit for the day, a port, and what does not make sense', async (t) => {
  const site = await pretend(t), { page, voice } = await tried(t, site);
  page.field('Questions a day, at most').onInput('9999');
  await page.press('Use this number');
  assert.match(page.text(), /Choose a number between 1 and 5000\./);
  page.field('Questions a day, at most').onInput('50');
  await page.press('Use this number');
  await until(() => voice.look.limit === 50);
  await page.pick('A model on this computer');
  await until(() => voice.look.way === 'local');
  assert.match(page.text(), /What leaves this computer\nNothing that the city sends\. .*What that program does with it the city cannot see/);
  assert.match(page.text(), /llama-server -m your-model\.gguf --port 8080 --cors-origins localhost/);
  for (const odd of ['80', 'abc', '']) { page.field('The port it listens at').onInput(odd); await page.press('Use this port'); assert.match(page.text(), /A port is a number between 1024 and 65535\./, odd); }
  page.field('The port it listens at').onInput('9090');
  await page.press('Use this port');
  await until(() => voice.look.port === 9090);
  assert.match(page.text(), /--port 9090/);
});
test('a model on this computer, from the port to "on"', async (t) => {
  const site = await llama(t), { page, voice } = await open(t);
  await page.pick('A model on this computer');
  page.field('The port it listens at').onInput(String(site.port));
  await page.press('Use this port');
  await page.press('Say it');
  assert.match(page.text(), /Margo: At number nine, love\./);
  await page.press('Switch it on');
  assert.equal(voice.state, 'ready');
  assert.match(page.text(), /^A model on this computer helps with the answers\. The city gives what you type in a room to that program and to nobody else\./);
  assert.ok(!page.links().includes('Everything that has left this computer'));
});
test('three failures: whoever holds a talk hears "quiet" and a sentence for the visitor', async (t) => {
  const site = await pretend(t), { page, voice, clock } = await tried(t, site), heard = [];
  await page.press('Switch it on');
  const stop = voice.on(() => heard.push(voice.state));
  site.next = { status: 529, json: wrong('overloaded_error') };
  for (let i = 0; i < 3; i++) await assert.rejects(voice.ask(QUESTION), { word: 'busy' });
  await until(() => voice.state === 'quiet');
  assert.match(voice.says, /^The language model has failed three times\. Until 12:10 only the written lines answer\.$/);
  assert.match(page.text(), /It has failed three times\. Until 12:10/);
  assert.equal(heard.at(-1), 'quiet');
  stop();
  clock.now += 11 * MINUTE;
  const before = heard.length;
  site.next = { json: message() };
  await voice.ask(QUESTION);
  await until(() => voice.state === 'ready');
  assert.deepEqual([heard.length, voice.says], [before, '']);
});
test('the key is on no page, in no slip once it is put in, and in nothing the page hears', async (t) => {
  const site = await pretend(t), { page, lines, sheets, voice } = await tried(t, site), core = KEY.slice(12, 40);
  await page.press('Switch it on');
  await page.press('Show it');
  assert.ok(lines[0].said.some((text) => text.includes(core)), 'the eyes work: the page has said it once');
  assert.equal(lines[0].said.filter((text) => text.includes(core)).length, 1);
  assert.ok(!lines[0].heard.join('').includes(core));
  for (const sheet of sheets) assert.ok(!JSON.stringify(sheet.draw(kit)).includes(core), sheet.title);
  assert.ok(!JSON.stringify([voice.look, voice.state, voice.says]).includes(core));
  await page.press('Put in another one');
  const slip = sheets.at(-1);
  reader(slip).field('The key').onInput(KEY);
  assert.ok(!JSON.stringify(slip.draw(kit)).includes(core), 'what is typed is not drawn');
  assert.match(reader(slip).text(), /If your browser offers to remember it, say no\./);
  await reader(slip).press('Leave it');
  await reader(slip).press('Put it into the vault');
  assert.match(reader(slip).text(), /There is nothing in the field/, 'what was typed is forgotten with the slip');
});
test('taking the key out', async (t) => {
  const site = await pretend(t), { page, voice, vault } = await tried(t, site);
  await page.press('Switch it on');
  await page.press('Take it out');
  assert.match(page.text(), /The key is gone from your vault\. It still works until you delete it at Anthropic as well\./);
  assert.deepEqual([voice.state, vault.all('pass')], ['off', []]);
});
test('a city that goes away in the middle of a question: nobody waits, and the line comes back by itself', async (t) => {
  const site = await pretend(t), { voice, lines, page } = await tried(t, site);
  await page.press('Switch it on');
  site.next = () => new Promise(() => {});
  const asked = voice.ask(QUESTION);
  await until(() => site.seen.length === 2);
  lines[0].close();
  await assert.rejects(asked, { word: 'off' });
  assert.equal(voice.state, 'off');
  assert.match(page.text(), /^The city does not answer at the moment/);
  await assert.rejects(voice.ask(QUESTION), { word: 'off' });
  await until(() => voice.state === 'ready');
  assert.equal(lines.length, 2);
});
test('one line for everybody in the page; and a city without a server half has a voice that is off', async (t) => {
  const { city, voice, lines, sheets } = await open(t);
  assert.equal(voiceOf(city), voice);
  assert.equal(voicePage(city), voicePage(city));
  assert.equal(sheets.length, 1, 'two parts of the city may lay out the page, and it is one page');
  assert.equal(lines.length, 1);
  const none = voiceOf({});
  assert.deepEqual([none.state, none.says, typeof none.on(() => {})], ['off', '', 'function']);
  await assert.rejects(none.ask(QUESTION), { name: 'NoAnswer', word: 'off' });
  const silent = createVoice({ talk: () => lineTo(() => {}) });
  await sleep(5);
  assert.equal(silent.state, 'off');
});
