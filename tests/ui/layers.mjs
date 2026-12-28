// What lies on what. Slips of paper may lie on each other, but none cuts through the words of another, nothing covers a word
// that can be used, and wherever a host is printed its end can be read, because the end says whom it belongs to.
import test from 'node:test';
import assert from 'node:assert/strict';

const LAYERS = `(() => {
  // What people say lets clicks through. Here it has to be found like everything else.
  document.head.append(Object.assign(document.createElement('style'), { textContent: '.ui .paper, .ui .paper * { pointer-events: auto !important; }' }));
  const paperAt = (x, y) => document.elementsFromPoint(x, y).map((n) => n.closest('.paper')).find((p) => p && eyes.seen(p));
  const name = (paper) => (paper.closest('.said') ? 'what somebody says' : '.' + paper.className.replace(/ /g, '.'));
  const news = (paper) => paper.matches('.note, .said *');
  /** Which other slip lies on this point of a slip? News may lie on the map: it goes again by itself. */
  const over = (own, x, y) => { const top = paperAt(x, y); return top && top !== own && !own.contains(top) && !top.contains(own) && !(own.matches('.map') && news(top)) ? top : null; };
  /** The part of the window in which an element can be seen at all; a pixel on its edge belongs to nobody. */
  const frame = (n) => {
    const f = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    for (let p = n; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') { const b = eyes.box(p); f.left = Math.max(f.left, b.left); f.top = Math.max(f.top, b.top); f.right = Math.min(f.right, b.right); f.bottom = Math.min(f.bottom, b.bottom); }
    return (x, y) => x > f.left + 1 && x < f.right - 1 && y > f.top + 1 && y < f.bottom - 1;
  };
  window.layers = {
    /** Lines of text of which one part can be seen and the other cannot. */
    cut() {
      const found = new Set(), texts = document.createTreeWalker(document.querySelector('.ui'), NodeFilter.SHOW_TEXT);
      for (let t; (t = texts.nextNode());) {
        const n = t.parentElement, own = n.closest('.paper');
        if (!t.data.trim() || !own || !eyes.seen(n) || n.closest('.unseen, .doors')) continue;
        const inFrame = frame(n), line = document.createRange();
        line.selectNodeContents(t);
        for (const b of line.getClientRects()) {
          const points = [0.02, 0.35, 0.65, 0.98].flatMap((x) => [0.25, 0.72].map((y) => [b.left + b.width * x, b.top + b.height * y])).filter(([x, y]) => inFrame(x, y));
          const lies = points.map(([x, y]) => over(own, x, y)), by = lies.find(Boolean);
          if (by && lies.includes(null)) found.add('"' + t.data.trim().slice(0, 40) + '" is cut by ' + name(by));
        }
      }
      return [...found];
    },
    /** Words that can be used, but not reached. A slip that was opened later may lie on them. */
    covered: () => eyes.all('.ui :is(button, input, [role="option"])').filter((b) => !b.closest('.doors')).flatMap((b) => {
      const own = b.closest('.paper'), r = eyes.box(b), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, by = frame(b)(x, y) && over(own, x, y);
      return by && !(by.matches('.slip') && !own.matches('.slip')) ? ['[' + eyes.words(b).slice(0, 30) + '] lies under ' + name(by)] : [];
    }),
    /** Hosts that lose their end. "..." takes its place from what stands before it. */
    endless: () => eyes.all('.ui :is(.host, .code)').filter((n) => getComputedStyle(n).display !== 'block').flatMap((n) => {
      const line = n.closest('.fits');
      if (!line) return ['nobody measures ' + n.textContent];
      const s = getComputedStyle(line), end = eyes.box(line).right - parseFloat(s.paddingRight), all = document.createRange();
      all.selectNodeContents(line);
      const dots = s.direction === 'ltr' && all.getBoundingClientRect().right > end + 0.5 ? parseFloat(s.fontSize) : 0;
      return n.getBoundingClientRect().right > end - dots + 0.6 ? [line.className + ': ' + n.textContent] : [];
    }),
  };
})()`;
const NEWS = `(() => {
  (window.gone || []).forEach((take) => take());
  window.gone = [demo.ui.tell('Orla is in the city.'), demo.ui.tell('refuses.example does not let other pages show it.', { action: { label: 'Open it in your browser', run() {} }, stay: true })];
  for (let i = 0; i < 3; i++) {
    demo.ui.heard({ name: 'Orla', text: 'Does anybody know where the library is?', mine: false });
    demo.ui.heard({ name: 'Teo Brandt', text: 'Across the square, the one with the columns. It never closes.', mine: false });
  }
})()`;
// A host whose beginning deceives, in every place that prints one.
const PLACES = `{
  door: (a) => demo.ui.facing({ kind: 'door', near: true, verb: 'Step inside', title: 'A shop', line: '', address: a, via: 'live', links: [] }),
  post: (a) => demo.ui.facing({ kind: 'post', near: true, verb: 'Read', title: 'Orla', line: 'X, 21 December 2026', address: 'https://x.com/a/status/20', via: '', links: [{ url: a, text: 'a link', visited: false }, { url: a + 'b', text: 'another', visited: true }] }),
  typed: (a) => demo.ui.open('address', { text: a }),
  here: (a) => demo.ui.here({ address: a, place: '.com Street' }),
  page: (a) => demo.ui.inside({ address: a, title: 'A shop', via: 'live', state: 'ready', message: '', canGoBack: true, year: null, years: [1996, 2026], filled: false }),
  loading: (a) => demo.ui.inside({ address: a, title: 'A shop', via: 'live', state: 'loading', message: '', canGoBack: false, year: null, years: [1996, 2026], filled: true }),
}`;

export function layerTests(v) {
  test('no slip cuts through the words of another, and no news lies on a word that can be used', async () => {
    for (const [w, h, touch] of [[1440, 900, false], [700, 535, false], [768, 1024, true], [390, 844, true], [375, 667, true], [667, 375, true], [320, 568, true]]) {
      await v.size(w, h, { touch });
      await v.at('first');
      await v.eval(`demo.ui.settings({ calm: true, sound: true, quality: 'high' }); ${LAYERS}`); // calm: nothing is on its way in or out while it is looked at
      const seen = await v.eval(`(() => {
        const out = [], look = (what) => out.push([what, [...layers.cut(), ...layers.covered()]]);
        const go = (state) => { demo.ui.close(); demo.ui.inside(null); demo.go(state); ${NEWS}; };
        for (const state of demo.states) { go(state); look(state); }
        for (const state of ['post', 'open', 'failed', 'filled-old']) for (const slip of ['map', 'wardrobe', 'help', 'settings', 'talk', 'address']) { go(state); demo.ui.open(slip); look(state + ' and then ' + slip); }
        return out;
      })()`);
      assert.ok(seen.length > 50);
      for (const [what, faults] of seen) assert.deepEqual(faults, [], `${what} at ${w}x${h}`);
    }
    await v.size(1440, 900);
  });
  test('wherever a host is printed, it is there whole or loses its beginning, never its end', async () => {
    const hosts = [...Array.from({ length: 20 }, (_, i) => `www.${'paypal.com.sign-in-'.repeat(3).slice(0, 4 + 2 * i)}a.example`), 'www.paypal.com.signin-secure-account-verification-center.example', 'en.wikiped\u0456a.org'];
    for (const [w, h, touch] of [[1440, 900, false], [844, 390, true], [667, 375, true], [390, 844, true], [320, 568, true]]) {
      await v.size(w, h, { touch });
      await v.at('walking');
      await v.eval(LAYERS);
      const faults = await v.eval(`(() => {
        const out = [], url = (host) => 'https://' + host + '/one/long/path/that/does/not/fit/into/any/line/of/this/city/however/large/the/window/may/be';
        const look = (place) => { for (const fault of layers.endless()) out.push(place + ': ' + fault); }, hosts = ${JSON.stringify(hosts)};
        for (const [place, show] of Object.entries(${PLACES})) {
          demo.ui.close(); demo.ui.inside(null); demo.go('walking');
          for (const host of hosts) { show(url(host)); look(place); }
        }
        // On the map several of them stand at the same time.
        demo.ui.close(); demo.ui.inside(null); demo.ui.open('map');
        const lots = ['com-right-06', 'org-left-07', 'localhost-right-03', 'localhost-left-04'];
        for (let i = 0; i < hosts.length; i += lots.length) {
          demo.ui.town({ built: lots.map((lot, n) => ({ lot, url: url(hosts[(i + n) % hosts.length]), title: 'A shop' })) });
          for (const lot of lots) { document.querySelector('.doors [data-lot="' + lot + '"]').click(); look('map'); }
        }
        return out;
      })()`);
      assert.deepEqual(faults, [], `at ${w}x${h}`);
    }
    // And after the telephone was turned.
    await v.eval(`demo.ui.close(); demo.ui.inside(null); (${PLACES}).door('https://www.paypal.com.signin-secure-account.example/'); (${PLACES}).here('https://www.paypal.com.signin-secure-account.example/')`);
    for (const [w, h, short] of [[844, 390, 0], [320, 568, 2], [844, 390, 0]]) {
      await v.size(w, h, { touch: true });
      await v.wait(60);
      assert.deepEqual([await v.eval('layers.endless()'), (await v.eval("eyes.all('.ui .fits.squeezed').length"))], [[], short], `turned to ${w}x${h}`);
    }
    await v.size(1440, 900);
  });
  test('a post with many links: nine of them, one below the other, and all can be reached on a low window', async () => {
    const show = (o) => v.eval(`demo.ui.facing({ kind: 'post', near: true, verb: 'Read', title: 'orla_finch', line: 'Hacker News, 22 December 2026', address: 'https://a.example/', via: '', links: Array.from({ length: 11 }, (_, i) => ({ url: 'https://' + 'abcdefghijk'[i] + '.example/a/rather/long/way/to/get/there/and/back/again', text: 'a link', visited: false })), ...${JSON.stringify(o || {})} })`);
    for (const [w, h, touch] of [[1440, 900, false], [390, 844, true], [667, 375, true]]) {
      await v.size(w, h, { touch });
      await v.at('walking');
      await show();
      const { top, lefts, nine, gap } = await v.eval("(() => { const b = eyes.box(document.querySelector('.facing')), links = eyes.all('.facing li .link').map(eyes.box); return { top: b.top, lefts: new Set(links.map((l) => Math.round(l.left))).size, nine: links.length, gap: b.right - Math.max(...links.map((l) => l.right)) }; })()");
      assert.deepEqual([nine, lefts], [9, 1], `${w}x${h}: one below the other`);
      assert.ok(top > await v.eval("eyes.box(document.querySelector('.here')).bottom") + 40, `${w}x${h}: the city can still be seen`);
      if (!touch) assert.ok(gap < 24, `the paper is as wide as its words, not ${gap} px wider`);
      const { hidden, rows } = await v.eval("(() => { const list = document.querySelector('.facing ol'); return { hidden: list.scrollHeight - list.clientHeight, rows: list.clientHeight / eyes.box(list.querySelector('li')).height }; })()");
      assert.equal(hidden > 0, h < 400, `${w}x${h}: all nine are there at once where there is room`);
      if (hidden > 0) assert.ok(Math.abs(rows % 1 - 0.5) < 0.1, `a list that goes on ends in the middle of a link, not after ${rows.toFixed(2)}`);
      await v.click('i.example/a/rather/long/way/to/get/there/and/back/again');
      assert.equal((await v.did())[0][1].url, 'https://i.example/a/rather/long/way/to/get/there/and/back/again');
      assert.equal((await v.words('.facing .title'))[0], 'orla_finch', 'a name is written as its owner writes it');
      await show({ title: 'iii', links: [] });
      assert.ok(await v.eval("eyes.all('.facing :is(.title, .to .fits)').every((n) => n.scrollWidth <= n.clientWidth)"), `${w}x${h}: nothing is cut while there is room`);
    }
    await v.size(1440, 900);
  });
  test('a slip that has the keyboard takes away the line that promises something for E', async () => {
    await v.at('door');
    for (const [slip, promised] of [['map', false], ['address', false], ['settings', false], ['help', true]]) {
      await v.eval(`demo.ui.open('${slip}')`);
      assert.equal(await v.seen('.facing'), promised, slip);
      await v.press('e');
      assert.equal((await v.did()).some(([what]) => what === 'use'), promised, `${slip}: E does what the line says`);
      await v.eval('demo.ui.close()');
      assert.ok(await v.seen('.facing'), `${slip} is gone`);
    }
  });
  test('where there is little room news waits, and nothing of it is lost', async () => {
    await v.size(390, 844, { touch: true });
    await v.at('wardrobe');
    await v.eval("demo.ui.heard({ name: 'Orla', text: 'Nice hat', mine: false })");
    assert.ok(!(await v.seen('.said p')), 'half of a telephone is the wardrobe: what people say waits');
    await v.click('Done');
    assert.deepEqual(await v.words('.said p'), ['Orla Nice hat']);
    await v.eval("document.querySelector('.said p').classList.add('past')"); // its time is over
    await v.until("!eyes.seen(document.querySelector('.said p'))");
    await v.click('Talk');
    await v.until("eyes.seen(document.querySelector('.said p'))");
    assert.deepEqual(await v.words('.said p'), ['Orla Nice hat'], 'and it can be read again when one wants to answer');
    await v.at('walking');
    await v.eval("window.slowly = setInterval; window.setInterval = (f, ms) => slowly(f, ms / 50); demo.ui.open('address'); demo.ui.tell('Orla is in the city.'); demo.ui.heard({ name: 'Orla', text: 'Hello', mine: false })");
    await v.wait(400); // twenty seconds
    assert.deepEqual([await v.words('.note'), await v.words('.said p')], [[], []], 'whoever types on a telephone needs all of it');
    await v.eval('demo.ui.close()');
    assert.deepEqual([await v.words('.note'), await v.words('.said p')], [['Orla is in the city.'], ['Orla Hello']], 'its time begins when it can be read');
    await v.until("!eyes.all('.note, .said p').length");
    await v.size(667, 375, { touch: true });
    await v.at('walking');
    await v.eval("demo.ui.tell('The first.', { stay: true }); demo.ui.tell('The second.', { stay: true })");
    assert.deepEqual(await v.words('.note > span'), ['The second.'], 'a low window has room for one note');
    await v.click('Close');
    assert.deepEqual(await v.words('.note > span'), ['The first.'], 'then comes the other');
    await v.size(844, 390, { touch: true });
    await v.at('walking');
    await v.eval("demo.ui.tell('refuses.example does not let other pages show it.', { action: { label: 'Open it in your browser', run() {} }, stay: true })");
    assert.ok(await v.eval("eyes.box(document.querySelector('.note')).height") < 50, 'a telephone on its side: the words and what can be done stand in one row');
    await v.size(1440, 900);
  });
}
