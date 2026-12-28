// What a page may do in a window that nobody has entered. In a real Chrome, with a page from elsewhere that wants to be noticed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { launch, sleep } from '../tools/browser.mjs';
import { bundleSource } from '../tools/bundle.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-test-'));
/** Opens boxes, plays a tone, and takes the keyboard again and again. Then it tells the server how far it got. */
const LOUD = `<!doctype html><title>Loud</title><input id=field><script>
  const tone = () => { const n = 8000, b = new DataView(new ArrayBuffer(44 + n)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); b.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); t(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128 + 20 * Math.sin(i / 3)); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); };
  addEventListener('load', async () => {
    let keys = 0;
    addEventListener('keydown', () => { keys += 1; });
    const grab = setInterval(() => { window.focus(); field.focus(); }, 20), answers = [alert('Look at me'), confirm('Really?'), prompt('Your name?')];
    print();
    const sound = await new Audio(tone()).play().then(() => 'plays', (e) => e.name);
    await fetch('/ready');
    await fetch('/keys-pressed'); // answered when the test has pressed some
    clearInterval(grab);
    fetch('/told', { method: 'POST', body: JSON.stringify({ answers, sound, keys }) });
  });
</script>`;

/** Says how tall it is each time its width changes, the way X's own frame does. */
const POST = `<!doctype html><title>Post</title><script>
  const say = (height) => parent.postMessage({ 'twttr.embed': { method: 'twttr.private.resize', params: [{ width: innerWidth, height }] } }, '*');
  addEventListener('resize', () => say(innerWidth < 500 ? 753 : 320));
  say(320);
</script>`;

let server, chrome, here, there, told, ready, pressed;
before(async () => {
  await bundleSource("import { createFrame } from './src/web/frame.js'; window.createFrame = createFrame; addEventListener('keydown', () => { window.keys = (window.keys || 0) + 1; });", path.join(folder, 'street.js'));
  server = http.createServer(async (request, response) => {
    if (request.url === '/street.js') return response.writeHead(200, { 'content-type': 'text/javascript' }).end(fs.readFileSync(path.join(folder, 'street.js')));
    if (request.url === '/ready') { ready(); return response.end(); }
    if (request.url === '/keys-pressed') { await pressed; return response.end(); }
    if (request.url === '/told') { let text = ''; for await (const part of request) text += part; told(JSON.parse(text)); return response.end(); }
    return response.writeHead(200, { 'content-type': 'text/html' }).end({ '/loud': LOUD, '/post': POST }[request.url] || '<!doctype html><title>Street</title><script type=module src=/street.js></script>');
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  [here, there] = [`http://127.0.0.1:${port}/`, `http://loud.example.net:${port}/loud`]; // another site, as in the city
  // Chrome's own rule for sounds, which the test tool switches off. The last word counts.
  chrome = await launch({ gpu: false, width: 900, height: 700, args: ['--autoplay-policy=document-user-activation-required', '--host-resolver-rules=MAP loud.example.net 127.0.0.1'] });
});
after(async () => {
  await chrome?.close();
  server?.closeAllConnections();
  server?.close();
  fs.rmSync(folder, { recursive: true, force: true });
});

/** The loud page in a window of the street, whose visitor has clicked somewhere else and presses keys to walk. */
async function walkPast(more) {
  const page = await chrome.open(here), boxes = [], heard = new Promise((ok) => { told = ok; }), loaded = new Promise((ok) => { ready = ok; });
  let go;
  pressed = new Promise((ok) => { go = ok; });
  page.on((method, { type, message }) => { if (method === 'Page.javascriptDialogOpening') { boxes.push(`${type}: ${message}`); page.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); } });
  await page.until('window.createFrame');
  await page.click(450, 600);
  await page.eval(`(() => { const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;width:800px;height:400px'; document.body.append(box); window.view = createFrame({ url: ${JSON.stringify(there)}, ...${JSON.stringify(more)} }); box.append(view.element); })()`);
  await loaded;
  for (let i = 0; i < 5; i++) { await page.key('KeyW', 'w', 87); await sleep(30); }
  const steps = await page.eval('window.keys || 0');
  go();
  const loud = await heard;
  await page.close();
  return { boxes, steps, ...loud };
}

test('a page nobody has entered lays no box over the city, makes no sound and hears no key', { timeout: 60_000 }, async () => {
  assert.deepEqual(await walkPast({}), { boxes: [], steps: 5, answers: [null, false, null], sound: 'NotAllowedError', keys: 0 });
});
test('whoever has stepped inside still has the keyboard, until they use the page', { timeout: 60_000 }, async () => {
  const page = await chrome.open(here);
  await page.until('window.createFrame');
  await page.click(450, 600);
  await page.eval(`(() => { const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;width:800px;height:400px'; document.body.append(box); window.view = createFrame({ url: ${JSON.stringify(there.replace(/loud$/, 'quiet'))} }); box.append(view.element); })()`);
  await page.eval('view.ready');
  const pressed = async () => { await page.key('Escape', 'Escape', 27); await sleep(60); return page.eval("[window.keys || 0, document.activeElement.tagName]"); };
  await page.eval('view.setActive(true)');
  assert.deepEqual(await pressed(), [1, 'BODY'], 'Escape still reaches the city');
  await page.eval('view.takeKeys()');
  assert.deepEqual(await pressed(), [1, 'IFRAME'], 'now it is the key of the page');
  await page.eval('view.setActive(false)');
  assert.deepEqual(await pressed(), [2, 'BODY'], 'and outside it is ours again');
  await page.close();
});
test('a post tells how tall it is at every width, and nobody else can say it for the post', { timeout: 60_000 }, async () => {
  const page = await chrome.open(here), heard = (list, count) => page.until(`${list}.length >= ${count}`);
  await page.until('window.createFrame');
  await page.eval(`(() => {
    const make = (list) => { const box = document.createElement('div'), view = createFrame({ url: ${JSON.stringify(there.replace(/loud$/, 'post'))} }); box.style.cssText = 'position:relative;width:560px;height:400px'; box.append(view.element); document.body.append(box); view.onInfo((info) => { if (info.tall && info.tall !== list.at(-1)) list.push(info.tall); }); return { box, view }; };
    window.first = []; window.second = [];
    Object.assign(window, { one: make(first), two: make(second) });
  })()`);
  await heard('first', 1);
  await heard('second', 1);
  await page.eval("one.box.style.width = '430px'");
  await heard('first', 2);
  await page.eval("window.postMessage({ 'twttr.embed': { method: 'twttr.private.resize', params: [{ height: 9 }] } }, '*')"); // the city itself, or a script in it
  await sleep(80);
  assert.deepEqual(await page.eval('[first, second]'), [[320, 753], [320]], 'each hears its own post, and only that');
  await page.eval("(() => { two.view.close(); one.box.style.width = '600px'; two.box.style.width = '430px'; })()");
  await heard('first', 3);
  assert.deepEqual(await page.eval('[first, second, one.view.info.tall]'), [[320, 753, 320], [320], null], 'it is news, not a property that is told again with everything else');
  await page.close();
});
test('a film may start by itself, and gets nothing else by that', { timeout: 60_000 }, async () => {
  assert.deepEqual(await walkPast({ sound: true }), { boxes: [], steps: 5, answers: [null, false, null], sound: 'plays', keys: 0 });
});
