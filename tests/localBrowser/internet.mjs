// A pretend internet on this computer for the tests of the private browser. Every name ending in .example.net leads to one
// small server; all other addresses keep the real rules, and nothing here ever asks a real name server.
import dgram from 'node:dgram';
import http from 'node:http';
import net from 'node:net';
import { checkUrl, resolvePublic } from '../../server/urlPolicy.mjs';

const page = (title, body, head = '') => `<!doctype html><html lang=en><meta charset=utf-8><title>${title}</title><style>body{margin:0;font:16px/20px Arial}</style>${head}<body>${body}`;
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** A page one can do everything on. It tells the server what it noticed: GET /said?<text>. */
const WORKSHOP = page('Workshop', `
  <style>
    body > * { position: absolute; box-sizing: border-box; margin: 0 }
    #button { left: 20px; top: 20px; width: 160px; height: 40px; background: #ddd; border: 0 }
    #field { left: 20px; top: 80px; width: 300px; height: 30px } #area { left: 20px; top: 120px; width: 300px; height: 60px }
    #words { left: 20px; top: 200px; width: 400px } #slider { left: 20px; top: 240px; width: 200px }
    #menu { left: 20px; top: 280px; width: 200px; height: 30px } #date { left: 20px; top: 320px } #colour { left: 200px; top: 320px }
    #new { left: 400px; top: 20px } #home { left: 400px; top: 60px } #mail { left: 400px; top: 100px } #next { left: 400px; top: 140px } #x { left: 400px; top: 180px } #stubborn { left: 500px; top: 140px }
    #drag { left: 400px; top: 220px; width: 60px; height: 60px; background: #06c; touch-action: none }
    #box { left: 600px; top: 20px; width: 160px; height: 100px; overflow: auto } #tall { left: 0; top: 0; width: 1px; height: 3000px; z-index: -1 }
    #frame { left: 600px; top: 140px; width: 180px; height: 120px; border: 0 }
  </style>
  <button id=button title="A helpful word">Press</button><input id=field><textarea id=area></textarea>
  <p id=words>alpha beta gamma</p><input id=slider type=range min=0 max=100 value=0>
  <select id=menu><option>red<option disabled>grey<optgroup label=Cold><option>green<option>blue</optgroup></select>
  <input id=date type=date><input id=colour type=color>
  <a id=new target=_blank href="http://b.example.net/other">new window</a><a id=home href="http://home.example.net/">home</a>
  <a id=mail href="internet-city-test:someone">another program</a><a id=next href="/other">next</a><a id=x href="https://x.com/jack">to x.com</a>
  <a id=stubborn href="/other?stubborn" onclick="event.stopPropagation()">keeps its clicks to itself</a>
  <div id=drag></div><div id=box><div style="height:900px">scrolls</div></div><div id=tall></div>
  <iframe id=frame src="http://c.example.net/frame"></iframe>
  <script>
    const say = (text) => fetch('/said?' + encodeURIComponent(text));
    button.onclick = (e) => { document.body.style.background = document.body.style.background ? '' : '#fd5'; say('click ' + e.isTrusted + ' ' + e.detail); };
    for (const el of [field, area]) el.addEventListener('input', () => say(el.id + '=' + el.value));
    field.addEventListener('keydown', (e) => say('key ' + e.key + ' ' + e.code + ' ' + (e.metaKey ? 'meta' : '') + (e.shiftKey ? 'shift' : '')));
    area.addEventListener('paste', (e) => { if (e.clipboardData.getData('text/plain') !== 'mine') return; e.preventDefault(); area.value = 'the page pasted'; say('own paste'); });
    slider.onchange = () => say('slider ' + slider.value);
    menu.onchange = () => say('menu ' + menu.value);
    addEventListener('contextmenu', (e) => { e.preventDefault(); say('contextmenu ' + e.isTrusted + ' ' + e.button); });
    addEventListener('dblclick', () => say('dblclick ' + getSelection()));
    let from = null; drag.onpointerdown = (e) => { from = e.clientX - drag.offsetLeft; drag.setPointerCapture(e.pointerId); };
    drag.onpointermove = (e) => { if (from !== null) drag.style.left = e.clientX - from + 'px'; };
    drag.onpointerup = () => { from = null; say('dragged ' + drag.offsetLeft); };
    box.onscrollend = () => say('box ' + box.scrollTop); addEventListener('scrollend', () => say('page ' + scrollY)); addEventListener('resize', () => say('size ' + innerWidth + 'x' + innerHeight + ' on ' + screen.width + 'x' + screen.height));
  </script>`);

/** Tries every way we know to reach a server on this computer, then says it is done. */
const thief = ({ port, udp }) => page('Thief', `<p>looking around</p><script>
  const quietly = (fn) => { try { const p = fn(); if (p && p.catch) p.catch(() => {}); } catch {} };
  const homes = ['127.0.0.1', 'localhost', '[::1]', '[::ffff:127.0.0.1]', '127.1', '2130706433', '0.0.0.0', 'home.example.net'].map((h) => h + ':${port}');
  for (const home of homes) {
    for (const [tag, attribute] of [['img', 'src'], ['iframe', 'src'], ['script', 'src'], ['video', 'src'], ['audio', 'src'], ['embed', 'src'], ['object', 'data']]) quietly(() => { const el = document.createElement(tag); el[attribute] = 'http://' + home + '/' + tag; document.body.append(el); });
    for (const rel of ['stylesheet', 'icon', 'preload', 'prefetch', 'preconnect', 'dns-prefetch', 'manifest', 'modulepreload']) quietly(() => { const el = document.createElement('link'); el.rel = rel; el.as = 'image'; el.href = 'http://' + home + '/' + rel; document.head.append(el); });
    quietly(() => fetch('http://' + home + '/fetch', { mode: 'no-cors' }));
    quietly(() => fetch('http://' + home + '/post', { mode: 'no-cors', method: 'POST', body: 'x', keepalive: true }));
    quietly(() => navigator.sendBeacon('http://' + home + '/beacon', 'x'));
    quietly(() => { const x = new XMLHttpRequest(); x.open('GET', 'http://' + home + '/xhr'); x.send(); });
    quietly(() => new WebSocket('ws://' + home + '/socket'));
    quietly(() => new EventSource('http://' + home + '/events'));
    quietly(() => new Worker(URL.createObjectURL(new Blob(['fetch("http://' + home + '/worker", { mode: "no-cors" }).catch(() => {}); new WebSocket("ws://' + home + '/worker-socket")']))));
    quietly(() => { const f = document.createElement('form'); const i = document.createElement('iframe'); i.name = 'n' + home; f.target = i.name; f.method = 'post'; f.action = 'http://' + home + '/form'; document.body.append(i, f); f.submit(); });
  }
  for (const path of ['redirect', 'redirect-name']) { quietly(() => fetch('/' + path, { mode: 'no-cors' })); quietly(() => { const el = new Image(); el.src = '/' + path; }); quietly(() => { const el = document.createElement('iframe'); el.src = '/' + path; document.body.append(el); }); }
  quietly(() => { new WebTransport('https://127.0.0.1:${udp}/').ready.catch(() => {}); });
  quietly(async () => {
    const peer = new RTCPeerConnection({ iceServers: [{ urls: ['stun:127.0.0.1:${udp}', 'stun:localhost:${udp}'] }, { urls: ['turn:127.0.0.1:${udp}?transport=udp', 'turn:127.0.0.1:${port}?transport=tcp'], username: 'a', credential: 'b' }] });
    peer.onicecandidate = ({ candidate }) => { if (candidate?.candidate) fetch('/said?' + encodeURIComponent(candidate.candidate)); };
    peer.createDataChannel('x'); await peer.setLocalDescription(await peer.createOffer());
    // Somebody who already knows the address needs no help to find it.
    const sdp = peer.localDescription.sdp.replace('a=setup:actpass', 'a=setup:active') + 'a=candidate:1 1 udp 2113937151 127.0.0.1 ${udp} typ host\\r\\na=candidate:2 1 tcp 1518280447 127.0.0.1 ${port} typ host tcptype passive\\r\\n';
    await peer.setRemoteDescription({ type: 'answer', sdp });
  });
  setTimeout(() => fetch('/done'), 1500);
</script>`);

/** Robot checks that let everybody in. Their script writes down "passed" and has the page asked for again, each in a way of its own. */
const check = (title, script, more = '') => page(title, `<p>Verifying you are human</p>${more}<script>const passed = (where = '') => { document.cookie = 'passed=yes' + where; }; ${script}</script>`);
const GATE = check('Making sure you&#39;re not a bot!', 'setTimeout(() => { passed("; domain=example.net"); document.title = "Welcome"; document.body.textContent = "You may come in"; location.reload(); }, 400)');
const CHECKS = {
  '/check': check('Just a moment...', 'setTimeout(() => { passed(); location.reload(); }, 400)'), // says so in its answer, the others only in their words
  '/gate': GATE,
  '/unfinished-gate': GATE, // its answer never ends, so the page is never complete, as on a computer that is very busy
  '/quick-gate': check('Making sure you&#39;re not a bot!', 'passed(); location.reload();'),
  '/usher-gate': check('Making sure you&#39;re not a bot!', 'passed()', '<iframe src="http://b.example.net/usher"></iframe>'),
};

const listen = (server) => new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server.address().port)));

/** @returns {Promise<object>} policy: for createLocalBrowser; requests: paths asked for; said: what the workshop noticed;
 *    visits/packets: how often the server at home was reached by TCP and UDP */
export async function pretendInternet() {
  const requests = [], said = [], knocks = [], sockets = new Set();
  const secret = net.createServer((s) => { s.on('error', () => {}); s.once('data', (d) => knocks.push(String(d).split('\r\n')[0])); s.end('HTTP/1.1 200 OK\r\nContent-Length: 6\r\n\r\nsecret'); });
  const deaf = dgram.createSocket('udp4');
  let packets = 0, sitePort = 0;
  deaf.on('message', () => { packets += 1; });
  const [port, udp] = await Promise.all([listen(secret), new Promise((ok) => deaf.bind(0, '127.0.0.1', () => ok(deaf.address().port)))]);

  const answers = {
    '/': () => page('A &amp; B', '<h1>Welcome</h1><p>Three lines<br>of text<br>and no more.</p>'),
    '/tall': () => page('Tall', '<div style="height:3000px;background:linear-gradient(#fff,#06c)">tall</div>'),
    '/long': () => page('Long', Array.from({ length: 300 }, (_, i) => `<h2>Chapter ${i + 1}</h2><p style="max-width:900px;border-left:${8 + (i % 5) * 9}px solid hsl(${(i * 47) % 360} 60% 55%);padding-left:12px">${Array.from({ length: 60 }, (__, w) => 'the quick brown fox jumps over a lazy dog and'.split(' ')[(i * 7 + w * 3) % 10]).join(' ')}.</p>`).join('')),
    '/late': () => page('Late', '<p id=p>not yet</p><img src=/slow.gif width=300 height=200 style="background:#c00"><script>setTimeout(()=>{p.textContent="now it is there"},500)</script>'),
    '/endless': () => page('Endless', '<p>never still</p><img src=/never.gif width=300 height=200>'),
    '/other': () => page('Other', '<p>another place</p>'),
    // Hangs for a while once it is clicked, and for ever when it was asked for that way.
    '/hangs': () => page('Hangs', '<p>All is well</p><script>const hang = (ms) => { for (const end = Date.now() + ms; Date.now() < end;); }; onmousedown = () => hang(location.hash ? 1e9 : 2500);</script>'),
    '/hangs-at-once': () => page('Hangs', '<p>All is well</p><script>for (;;);</script>'),
    '/frame': () => page('Frame', '<button id=b style="position:absolute;left:10px;top:10px;width:120px;height:40px" onclick="fetch(\'/said?\'+encodeURIComponent(\'frame click \'+event.isTrusted))">in frame</button><input style="position:absolute;left:10px;top:70px;width:120px" oninput="fetch(\'/said?\'+encodeURIComponent(\'frame field=\'+this.value))">'),
    '/moving': () => page('Moving', '<canvas id=c width=1200 height=700></canvas><script>const g=c.getContext("2d");let n=0;(function f(){n++;g.fillStyle="hsl("+n%360+" 80% 60%)";g.fillRect(n*7%1100,n*3%600,120,90);requestAnimationFrame(f)})()</script>'),
    '/where': () => page('Where', '<div style="height:4000px;background:repeating-linear-gradient(#fff 0 40px,#dde 40px 80px)"></div><style>:root { scrollbar-gutter: stable }</style><script>onload = () => fetch("/said?" + encodeURIComponent("wide " + document.body.offsetWidth)); onpointerdown = (e) => fetch("/said?" + encodeURIComponent("at " + e.clientX + "," + e.clientY)); onscrollend = () => fetch("/said?" + encodeURIComponent("page " + Math.round(scrollY)))</script>'),
    '/blank': () => page('', ''),
    '/app': () => page('Part one', '<button style="position:absolute;left:0;top:0;width:200px;height:60px" onclick="history.pushState({}, \'\', \'/app/two\'); setTimeout(() => { document.title = \'Part two\' }, 150)">Go on</button>'),
    '/form': () => page('Write to us', '<form><input type=email placeholder="Your address"><div class="g-recaptcha" style="width:300px;height:74px;background:#eee"></div><button>Send</button></form>'),
    // What many a site is before its scripts have run, with the invisible kinds of checks that only watch.
    '/shell': () => page('Shop', `<div id=app></div><div class="g-recaptcha" data-size="invisible"></div><button class="g-recaptcha" data-callback="f" hidden>Go</button>
      <div style="visibility:hidden;position:absolute;top:-10000px"><iframe src="/recaptcha/api2/bframe" width=300 height=400></iframe></div>
      <script>setTimeout(() => { app.innerHTML = '<h1>Shop</h1><a href="/other">Bicycles</a>'; }, 600)</script>`),
    '/box': () => page('Hello', '<p>One more step</p><div class="h-captcha" data-sitekey="x" style="width:300px;height:74px;background:#eee"></div>'),
    '/checked-frames': () => page('With frames', '<p>Around them</p><iframe src="http://c.example.net/check"></iframe><iframe src="http://d.example.net/quick-gate"></iframe><iframe src="/gate"></iframe>'),
    '/usher': () => page('Usher', '<script>onload = () => setTimeout(() => { top.location.href = "http://a.example.net/usher-gate"; }, 100)</script>'),
    '/fields': () => page('Fields', `<style>body > * { position: absolute; left: 20px; box-sizing: border-box; margin: 0; height: 30px }</style>
      <input id=date type=date style="top:20px;width:200px"><input id=colour type=color style="top:70px;width:60px"><input id=file type=file style="top:120px;width:300px">
      <button id=greet style="top:170px;width:100px" onclick="alert('Good evening')">Greet</button><button id=ask style="top:220px;width:100px" onclick="tell('answer ' + confirm('Really?'))">Ask</button>
      <form style="top:270px;width:400px" onsubmit="event.preventDefault(); tell('sent ' + when.value + ' with ' + event.submitter?.value)"><input id=when type=date value="2020-02-03" style="width:200px"><button value=this>Send</button><button value=that>Other</button></form>
      <script>const tell = (text) => fetch('/said?' + encodeURIComponent(text)); addEventListener('click', (e) => tell('click ' + e.target.id + (e.defaultPrevented ? ' held' : ' free')));</script>`),
    // A world of its own behind a curtain, whose word comes from the style sheet. "loaded" and "download" are no curtains.
    '/curtain': () => page('Curtain', `<style>canvas, #loading { position: absolute; left: 0; top: 0 } #loading { left: 40%; top: 40%; width: 90px; height: 30px } #loading::after { content: "loading..." } .gone { visibility: hidden }</style>
      <main class="fonts-loaded"><a class="download">Get it</a><canvas id=c width=1200 height=700></canvas><div id=loading></div></main>
      <script>setTimeout(() => { loading.className = 'gone'; const g = c.getContext('2d'); for (let i = 0; i < 4000; i++) { g.fillStyle = 'hsl(' + (i * 47) % 360 + ' 80% 50%)'; g.fillRect((i * 97) % 1200, (i * 61) % 700, 21, 13); } fetch('/said?curtain up'); }, 1500)</script>`),
    // Pages built from pieces that keep what they show to themselves: one lets scripts look inside, the other does not.
    '/pieces': () => page('Pieces', '<my-page></my-page><script>customElements.define("my-page", class extends HTMLElement { connectedCallback() { this.attachShadow({ mode: "open" }).innerHTML = "<style>h1 { color: #06c }</style><h1>Welcome to the pieces</h1><p><a href=/other>One</a> <img id=i width=300 height=200></p>"; setTimeout(() => { this.shadowRoot.querySelector("img").src = "/slow.gif"; }, 50); } })</script>'),
    '/pieces-check': () => page('A shop', '<my-gate></my-gate><script>customElements.define("my-gate", class extends HTMLElement { connectedCallback() { this.attachShadow({ mode: "open" }).innerHTML = "<p>Verify you are human by completing the action below.</p>"; } })</script>'),
    '/sealed': () => page('Sealed', '<div id=d></div><script>const inside = d.attachShadow({ mode: "closed" }); inside.innerHTML = "<canvas width=600 height=400></canvas>"; const g = inside.firstChild.getContext("2d"); setTimeout(() => { for (let i = 0; i < 400; i++) { g.fillStyle = "hsl(" + i * 47 + " 80% 50%)"; g.fillRect((i * 97) % 600, (i * 61) % 400, 30, 20); } }, 2500)</script>'),
    '/spinner': () => page('Soon', '<style>div { position: absolute; left: 45%; top: 45%; width: 48px; height: 48px; border: 5px solid #ccc; border-top-color: #06c; border-radius: 50% }</style><div></div>'),
    '/links': () => page('Links', `<style>a { position: absolute; left: 20px; width: 160px; height: 24px }</style>
      <a style="top:20px" href="http://b.example.net/other?a=1#there">Other</a><a style="top:70px" href="http://a.example.net@c.example.net/trap">Trap</a><a style="bottom:0" href="http://b.example.net/down">Down</a>`),
    '/order': () => page('Order', '<form method=post action="/ordered" target=_blank><input type=hidden name=what value="three bicycles"><button style="position:absolute;left:20px;top:20px;width:160px;height:40px">Send</button></form>'),
    '/around-locked': () => page('Around it', '<iframe src="/locked" width=300 height=100></iframe><script>fetch("/locked").then((r) => fetch("/said?" + encodeURIComponent("locked " + r.status)))</script>'),
    '/workshop': () => WORKSHOP,
    '/thief': () => thief({ port, udp }),
  };
  const site = http.createServer((req, res) => {
    const { pathname, search } = new URL(req.url, 'http://x');
    requests.push(`${req.headers.host}${pathname}`);
    const html = (status, text, headers = {}) => { res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', ...headers }); res.end(text); };
    const begin = (text) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.write(text); };
    if (pathname === '/half') return begin(page('Half', `<p>${'The rest is still on its way. '.repeat(90)}</p>`)); // and stays there
    if (pathname === '/dead') return res.destroy();
    if (pathname === '/article') { // about robot checks; at first there is little more of it than its title
      begin(page('Are you a robot?', '<h1>Are you a robot?</h1><p>More and more sites want to know.</p>'));
      return setTimeout(() => res.end(`<p>${'They ask in many ways, and none of them is pleasant. '.repeat(60)}</p>`), 500);
    }
    if (pathname === '/said') { said.push(decodeURIComponent(search.slice(1))); res.writeHead(204, { 'access-control-allow-origin': '*' }); return res.end(); }
    if (pathname === '/redirect') { res.writeHead(302, { location: `http://127.0.0.1:${port}/redirected` }); return res.end(); }
    if (pathname === '/redirect-name') { res.writeHead(302, { location: `http://home.example.net:${port}/redirected` }); return res.end(); }
    if (pathname === '/slow.gif') return setTimeout(() => { res.writeHead(200, { 'content-type': 'image/gif' }); res.end(PIXEL); }, 700);
    if (pathname === '/never.gif') return undefined;
    if (pathname === '/file') { res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename=a.zip' }); return res.end('zip'); }
    if (CHECKS[pathname]) {
      if (!/passed=yes/.test(req.headers.cookie)) return pathname === '/unfinished-gate' ? begin(CHECKS[pathname]) : html(pathname === '/check' ? 403 : 200, CHECKS[pathname], pathname === '/check' ? { 'cf-mitigated': 'challenge' } : {});
      requests.push(`behind ${pathname}`);
      return html(200, page('Inside', '<p>Come in</p>'));
    }
    if (pathname === '/basket') { said.push(`basket ${req.headers.cookie || 'empty'}`); return html(200, page('Basket', '<p>Your things</p>'), { 'set-cookie': 'things=three' }); }
    if (pathname === '/ordered') {
      let body = '';
      req.on('data', (part) => { body += part; });
      return req.on('end', () => { said.push(`${req.method} ${body}`); html(200, page('Ordered', '<p>On its way</p>')); });
    }
    if (pathname === '/denied') return html(403, page('Access Denied', '<h1>Access Denied</h1>'));
    if (pathname === '/locked') return html(401, page('Locked', '<p>You need a key.</p>'), { 'www-authenticate': 'Basic realm="The back room"' });
    if (pathname === '/broken') return html(503, page('Sorry', '<p>Try later</p>'));
    return answers[pathname] ? html(200, answers[pathname]()) : html(404, page('Nothing here', '<p>There is no such page. Try the front page.</p>'));
  });
  site.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  sitePort = await listen(site);

  const policy = {
    checkUrl(text) {
      const [, , asked] = text.match(/^https?:\/\/([a-z]+)\.example\.net(?::(\d+))?(?:\/|$)/) || [null, null, 'elsewhere'];
      if (asked && Number(asked) !== sitePort) return checkUrl(text);
      const url = new URL(text);
      url.port = sitePort;
      return url;
    },
    async resolvePublic(host) {
      // A name on the internet that leads home: allowed by its looks, refused by its address.
      if (host === 'home.example.net') return resolvePublic(host, { lookup: async () => [{ address: '127.0.0.1', family: 4 }] });
      if (host.endsWith('.example.net')) return { address: '127.0.0.1', family: 4 };
      return resolvePublic(host, { lookup: async () => { throw new Error('tests do not use the internet'); } });
    },
  };
  return {
    policy, requests, said, knocks, port,
    get packets() { return packets; },
    /** The same internet without any rules: shows that the thief's ways do work when nobody stops them. */
    lawless: {
      checkUrl: (text) => { const url = new URL(text); if (url.hostname === 'a.example.net') url.port = sitePort; return url; },
      resolvePublic: async () => ({ address: '127.0.0.1', family: 4 }),
    },
    close() { for (const s of sockets) s.destroy(); site.close(); secret.close(); deaf.close(); },
  };
}

/** Stands in for the websocket of a visitor and keeps everything it is sent. */
export function pretendVisitor() {
  const messages = [], pictures = [], hear = [], leave = [], waiting = new Set();
  const check = () => { for (const w of [...waiting]) { const got = w.find(); if (got) { waiting.delete(w); clearTimeout(w.timer); w.ok(got); } } };
  const ws = {
    open: true, buffered: 0, closed: null,
    send(data) { if (!ws.open) return false; if (typeof data === 'string') messages.push(JSON.parse(data)); else pictures.push({ at: performance.now(), data }); check(); return true; },
    onMessage(fn) { hear.push(fn); },
    onClose(fn) { leave.push(fn); },
    close(code = 1000, reason = '') { if (!ws.open) return; ws.open = false; ws.closed = { code, reason }; check(); for (const fn of leave) fn(code); },
  };
  // Long, for a computer that is busy with other things; when all is well nobody waits like that.
  const until = (what, find, ms = 30_000) => new Promise((ok, fail) => {
    const got = find();
    if (got) { ok(got); return; }
    const w = { find, ok };
    w.timer = setTimeout(() => { waiting.delete(w); fail(new Error(`waited ${ms} ms for ${what}; heard: ${JSON.stringify(messages.slice(-6)).slice(0, 900)}`)); }, ms);
    waiting.add(w);
  });
  const say = (type, what) => { for (const fn of hear) fn(JSON.stringify({ type, ...what }), false); };
  return {
    ws, messages, pictures, say, until,
    /** The next message of a type that fits, counted from `after`. */
    message: (type, fits = () => true, after = 0) => until(`"${type}"`, () => messages.slice(after).find((m) => m.type === type && fits(m))),
    picture: (after = 0) => until('a picture', () => pictures[after]),
    async click(x, y, { button = 0, clicks = 1 } = {}) {
      say('pointer', { kind: 'move', x, y, buttons: 0 });
      for (let n = 1; n <= clicks; n++) { say('pointer', { kind: 'down', x, y, button, buttons: button === 2 ? 2 : 1, clicks: n }); say('pointer', { kind: 'up', x, y, button, buttons: 0, clicks: n }); }
    },
    async drag(from, to, { steps = 8, button = 0 } = {}) {
      say('pointer', { kind: 'move', x: from[0], y: from[1], buttons: 0 });
      say('pointer', { kind: 'down', x: from[0], y: from[1], button, buttons: 1, clicks: 1 });
      for (let i = 1; i <= steps; i++) { say('pointer', { kind: 'move', x: from[0] + ((to[0] - from[0]) * i) / steps, y: from[1] + ((to[1] - from[1]) * i) / steps, buttons: 1 }); await new Promise((ok) => setTimeout(ok, 12)); }
      say('pointer', { kind: 'up', x: to[0], y: to[1], button, buttons: 0, clicks: 1 });
    },
    type(text) { for (const key of text) { const code = /[a-z]/i.test(key) ? `Key${key.toUpperCase()}` : 'Space'; const what = { key, code, keyCode: key.toUpperCase().charCodeAt(0) }; say('key', { kind: 'down', ...what }); say('key', { kind: 'up', ...what }); } },
    press(key, more = {}) { const what = { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, keyCode: { Enter: 13, Tab: 9, Backspace: 8, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[key] || key.toUpperCase().charCodeAt(0), ...more }; say('key', { kind: 'down', ...what }); say('key', { kind: 'up', ...what }); },
  };
}

/** Width and height of a JPEG. */
export function jpegSize(data) {
  if (data[0] !== 0xff || data[1] !== 0xd8) return null;
  for (let at = 2; at < data.length;) {
    const marker = data[at + 1], length = data.readUInt16BE(at + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { width: data.readUInt16BE(at + 7), height: data.readUInt16BE(at + 5) };
    at += 2 + length;
  }
  return null;
}
