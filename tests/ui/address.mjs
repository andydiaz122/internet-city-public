// The address line: suggestions, what Enter does, and what is pasted.
import test from 'node:test';
import assert from 'node:assert/strict';

export function addressTests(v, { readAddress }) {
  const ask = async ({ afresh = false } = {}) => { await (afresh ? v.at('walking') : v.turn('walking')); await v.press('/'); await v.wipe(); };
  const rows = () => v.words('.row > .link');
  const chosen = () => v.words('.row[aria-selected="true"] > .link');

  test('suggestions are there before the key press is over', async () => {
    await ask({ afresh: true });
    // The field's own listener runs first. If the list is right when the event reaches the document, it is painted in the same frame as the letter.
    await v.eval("window.heard = []; document.addEventListener('input', (e) => heard.push([e.target.value, document.querySelector('.row')?.innerText.split('\\n')[0]]))");
    await v.type('wiki');
    assert.deepEqual(await v.eval('heard'), [...['w', 'wi'].map((t) => [t, `Search the web for “${t}”`]), ['wik', 'Wikipedia'], ['wiki', 'Wikipedia']]);
    // Of each list the shortest of five times: a longer one tells what else this computer was doing.
    const slowest = await v.eval(`(() => { const input = document.querySelector('.asking input'), texts = ['w', 'wikpedia', 'the new york times', 'some-new-site.example/a/very/long/path', '@orla_finch', 'how do magnets work'], best = texts.map(() => Infinity);
      for (let round = 0; round < 5; round++) texts.forEach((text, i) => { input.value = text; const t0 = performance.now(); input.dispatchEvent(new Event('input', { bubbles: true })); document.body.offsetHeight; best[i] = Math.min(best[i], performance.now() - t0); });
      return Math.max(...best); })()`);
    assert.ok(slowest < 16, `the slowest list took ${slowest.toFixed(1)} ms with layout`);
  });
  test('the arrows choose, Enter goes, and the reader hears which row is meant', async () => {
    await ask();
    await v.type('chess');
    assert.deepEqual(await chosen(), ['Search the web for “chess”']);
    await v.press('ArrowDown');
    assert.deepEqual(await chosen(), ['Lichess']);
    assert.equal(await v.eval("document.getElementById(document.querySelector('.asking input').getAttribute('aria-activedescendant')).querySelector('.link').textContent"), 'Lichess');
    await v.press('Enter');
    assert.equal(await v.panel(), null);
    assert.deepEqual(await v.did(), [['go', readAddress('lichess'), { walk: false }]]);
  });
  test('up from the first row is the last one, and Shift means on foot', async () => {
    await ask();
    await v.type('lichess');
    await v.press('ArrowUp');
    assert.deepEqual(await chosen(), [(await rows()).at(-1)]);
    await v.press('ArrowDown');
    await v.press('Enter', { shift: true });
    assert.deepEqual(await v.did(), [['go', readAddress('lichess'), { walk: true }]]);
  });
  test('Enter does what the first row says: pasted posts, sites, people and plain words', async () => {
    for (const text of ['https://x.com/jack/status/20?s=46&t=abc', 'https://en.wikipedia.org/wiki/Pavement', 'some-new-site.example/a', '@orla_finch', '@bsky.app', '@Gargron@mastodon.social', 'how do magnets work', 'the timeline', 'bikearoundnyc.com']) {
      await ask();
      await v.paste(text);
      await v.press('Enter');
      assert.deepEqual(await v.did(), [['go', readAddress(text), { walk: false }]], text);
    }
  });
  test('a pasted text is read even where the longest address ends in the middle of a letter', async () => {
    for (const start of ['', 'a']) { // this letter counts as two, so one of the two texts is cut in its middle
      await ask({ afresh: true });
      await v.paste(start + '\u{20BB7}'.repeat(3000));
      assert.deepEqual((await rows()).map((r) => r.slice(0, 7)), ['Search ', 'Look up'], `after "${start}"`);
      await v.press('Enter');
      const [[what, intent]] = await v.did();
      assert.deepEqual([what, intent.kind, intent.query.isWellFormed()], ['go', 'search', true]);
    }
  });
  test('a click on a row goes there, Esc goes nowhere', async () => {
    await ask();
    await v.type('chess');
    await v.click('.row.site');
    assert.deepEqual(await v.did(), [['go', readAddress('lichess'), { walk: false }]]);
    await v.press('/');
    await v.wipe();
    await v.type('chess');
    await v.press('Escape');
    assert.deepEqual([await v.did(), await v.panel()], [[], null]);
  });
  test('the empty field offers the places of the city and the slips of paper', async () => {
    await ask();
    assert.deepEqual(await rows(), ['X Square', 'The Timeline', '.com Street', '.org Street', 'Localhost Lane', 'Your place']);
    assert.deepEqual(await v.words('.under .words .link'), ['Map', 'Wardrobe', 'Talk', 'Settings', 'Help']);
    await v.click('Wardrobe');
    assert.equal(await v.panel(), 'wardrobe');
    await v.press('Escape');
    await v.press('/');
    await v.click('X Square');
    assert.deepEqual((await v.did()).at(-1), ['go', { kind: 'place', id: 'square' }, { walk: false }]);
  });
  test('the address shown at the top can be typed again, also those of the slips', async () => {
    await ask();
    await v.type('internet://map');
    await v.press('Enter');
    assert.equal(await v.panel(), 'map');
    await v.press('Escape');
    await v.press('/');
    await v.wipe();
    await v.type('internet://timeline/2023');
    await v.press('Enter');
    assert.deepEqual(await v.did(), [['go', { kind: 'place', id: 'timeline', year: 2023 }, { walk: false }]]);
  });
  test('Enter on the address of an open page loads it again; on the street it does nothing', async () => {
    await v.at('open');
    await v.click('.page .where');
    assert.equal(await v.eval("document.querySelector('.asking input').value"), 'https://en.wikipedia.org/wiki/Pavement_(architecture)');
    await v.press('Enter');
    assert.deepEqual([await v.did(), await v.panel()], [[['reload']], null]);
    await v.at('walking');
    await v.press('/');
    await v.press('Enter');
    assert.deepEqual([await v.did(), await v.panel()], [[], null]);
  });
  test('the field has room for an address in every window, also one enlarged to 200 percent', async () => {
    for (const [w, h, touch, least] of [[1440, 900, false, 500], [1000, 560, false, 400], [720, 450, false, 300], [480, 300, false, 280], [844, 390, true, 300], [390, 844, true, 240]]) {
      await v.size(w, h, { touch });
      await v.at('walking');
      for (const [state, { box: { width, left, right }, out }] of await v.through(['asking', 'typing-inside', 'typing-filled'], "({ box: eyes.box(document.querySelector('.asking input')), out: eyes.seen(eyes.find('Step outside')) })")) {
        assert.ok(width >= least && left >= 0 && right <= w, `${state} at ${w}x${h}: ${width.toFixed(0)} pixels from ${left.toFixed(0)} to ${right.toFixed(0)}`);
        assert.ok(out || state === 'asking', `${state} at ${w}x${h}: the way out stays`);
      }
    }
    await v.size(1440, 900);
  });
  test('what is typed survives when a page opens or closes under it', async () => {
    await ask();
    await v.type('hello wor');
    await v.eval("demo.go('open')");
    await v.type('ld');
    assert.equal(await v.eval("document.querySelector('.page .asking input').value"), 'hello world');
    await v.eval('demo.ui.inside(null)');
    await v.type('!');
    assert.equal(await v.eval("document.querySelector('.here .asking input').value"), 'hello world!');
  });
  test('going somewhere that takes long, refuses or breaks ends in a sentence', async () => {
    const say = async (address) => { await ask({ afresh: true }); await v.type(address); await v.press('Enter'); };
    await say('refuses.example');
    await v.until("Boolean(document.querySelector('.note'))");
    assert.deepEqual(await v.words('.note'), ['refuses.example does not answer. Perhaps the address has a mistake in it.']);
    await say('throws.example');
    await v.until("Boolean(document.querySelector('.note'))");
    assert.deepEqual(await v.words('.note'), ['That did not work. Please try it once more.']);
    await say('slow.example');
    assert.deepEqual(await v.words('.note'), [], 'nobody needs a word about half a second');
    await v.until("Boolean(document.querySelector('.note'))");
    assert.deepEqual(await v.words('.note > span'), ['Looking up slow.example…']);
    await v.until("!document.querySelector('.note')");
  });
}
