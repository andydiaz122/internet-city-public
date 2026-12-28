// The line that belongs to an open page.
import test from 'node:test';
import assert from 'node:assert/strict';

const WIKI = 'https://en.wikipedia.org/wiki/Pavement_(architecture)';

export function pageTests(v) {
  test('every word of the page line does what it says', async () => {
    await v.at('open');
    for (const [word, call] of [['Back', ['back']], ['Open in your browser', ['outside', WIKI]], ['Fill the window', ['fill', true]], ['Show the street', ['fill', false]], ['Step outside', ['leave']]]) {
      await v.click(word);
      assert.deepEqual(await v.did(), [call], word);
    }
    assert.ok(!(await v.seen('.page')), 'outside, the line belongs to the street again');
    assert.ok(await v.seen('.here'));
  });
  test('the years: open them, go to one, walk through them with the arrows, come back to today', async () => {
    await v.at('open');
    await v.click('Earlier years');
    assert.equal((await v.words('.years .link')).length, 31);
    await v.click('2000');
    assert.deepEqual(await v.did(), [['year', 2000]]);
    assert.deepEqual(await v.words('.years [aria-current]'), ['2000']);
    assert.ok(await v.seen('In 2000'));
    await v.eval("document.querySelector('.years [aria-current]').focus()");
    await v.press('ArrowRight');
    await v.press('ArrowDown');
    await v.press('Enter');
    assert.deepEqual(await v.did(), [['year', 2011]]);
    await v.click('today');
    assert.deepEqual(await v.did(), [['year', null]]);
    assert.ok(await v.seen('Earlier years'));
  });
  test('a page that did not open says why and what can be done', async () => {
    await v.at('failed');
    assert.deepEqual(await v.words('.why > span'), ['refuses.example does not let other pages show it.']);
    await v.click('Try again');
    await v.click('Open in your browser');
    assert.deepEqual(await v.did(), [['reload'], ['outside', 'https://refuses.example/']]);
  });
  test('an address and the reason below it stand on one axis, the middle of the window', async () => {
    for (const [w, h, touch] of [[1440, 900, false], [1000, 560, false], [844, 390, true], [768, 1024, true], [390, 844, true]]) {
      await v.size(w, h, { touch });
      await v.at('failed');
      const off = await v.eval("['.ui .strip .where .address', '.ui .why'].map((css) => { const words = document.createRange(); words.selectNodeContents(document.querySelector(css)); const b = words.getBoundingClientRect(); return Math.abs((b.left + b.right) / 2 - innerWidth / 2); })");
      assert.ok(Math.max(...off) < 3, `${w}x${h}: ${off.map((n) => n.toFixed(1))} px beside it`);
    }
    await v.size(1440, 900);
  });
  test('an old copy says its year in every window, also when it fills it', async () => {
    for (const [w, h, touch] of [[1440, 900, false], [720, 450, false], [390, 844, true], [844, 390, true], [768, 1024, true]]) {
      await v.size(w, h, { touch });
      await v.at('walking');
      const seen = await v.through(['old', 'filled-old', 'open', 'filled'], "eyes.words(document.querySelector('.when')) + (eyes.spot('.when')?.free ? '' : ' (hidden)')");
      assert.deepEqual(seen.slice(0, 2).map(([, words]) => words), ['In 2003', 'In 1999'], `${w}x${h}`);
      assert.ok(seen.slice(2).every(([, words]) => /^Earlier years/.test(words)), `${w}x${h}: ${JSON.stringify(seen)}`);
    }
    await v.size(390, 844, { touch: true });
    await v.at('filled-old');
    await v.click('[data-year="2007"]');
    assert.deepEqual(await v.did(), [['year', 2007]], 'and a finger goes to another year without leaving the full window');
    await v.click('In 2007');
    assert.ok(!(await v.seen('.years')));
    await v.size(1440, 900);
  });
  test('"Step outside" can be reached by mouse and finger in every state of a page', async () => {
    const states = ['loading', 'open', 'failed', 'old', 'filled', 'filled-old', 'long-address', 'arabic', 'lookalike', 'lookalike-filled', 'typing-inside'];
    for (const [w, h, touch] of [[1440, 900, false], [1000, 560, false], [390, 844, true], [844, 390, true], [768, 1024, true]]) {
      await v.size(w, h, { touch });
      await v.at('walking');
      for (const [state, { spot, box, page }] of await v.through(states, "({ spot: eyes.spot('Step outside'), box: eyes.box(eyes.find('Step outside')), page: eyes.box(document.getElementById('page')) })")) {
        const where = `${state} at ${w}x${h}`;
        assert.ok(spot?.free, `${where}: ${spot?.covering}`);
        assert.ok(box.bottom <= page.top + 0.5 || box.right <= page.left || box.left >= page.right, `${where}: outside the rectangle of the page`);
        assert.ok(box.height >= (touch && !/filled/.test(state) ? 44 : 34) && box.width >= 80, `${where}: ${box.width} x ${box.height}`);
        assert.ok(box.left <= 0 && box.top <= 0, `${where}: it reaches into the corner of the window`);
      }
      for (const state of w === 1440 ? states : ['filled']) { await v.turn(state); await v.click('Step outside'); assert.deepEqual((await v.did()).at(-1), ['leave'], `${state} at ${w}x${h}`); }
    }
    await v.size(1440, 900);
  });
  test('a page that fills the window starts where the strip ends', async () => {
    for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
      await v.size(w, h, { touch });
      for (const state of ['filled', 'lookalike-filled']) {
        await v.at(state);
        const { strip, top } = await v.eval("({ strip: eyes.box(document.querySelector('.page')).bottom, top: demo.ui.room.top })");
        assert.deepEqual([strip, top], [34, 34], `${state} at ${w}x${h}: src/web/pages.js leaves 34 pixels free`);
      }
    }
    await v.size(1440, 900);
  });
  test('the way out is there at once and no slip begins invisible: the next picture of the city can take seconds', async () => {
    await v.motion(true);
    await v.at('walking');
    const first = await v.eval(`['open', 'map', 'wardrobe', 'help', 'notes'].map((state) => { demo.ui.close(); demo.ui.inside(null); demo.go(state); const n = document.querySelector({ open: '.page', notes: '.note' }[state] || '.' + state); return [state, Number(getComputedStyle(n).opacity)]; })`);
    await v.motion(false);
    for (const [state, opacity] of first) assert.ok(opacity >= (state === 'open' ? 1 : 0.6), `${state} begins with opacity ${opacity}`);
  });
  // A page gets the keyboard by a click into it, or from the city as soon as one stands before it (src/web/pages.js). Chrome tells the two in a different order.
  const intoThePage = {
    'by a click': async () => { const page = await v.eval("eyes.box(document.getElementById('page'))"); await v.clickAt((page.left + page.right) / 2, (page.top + page.bottom) / 2); },
    'from the city': () => v.eval("document.getElementById('page').focus({ preventScroll: true })"),
  };
  const pageHasIt = "document.activeElement.id === 'page' && !eyes.seen(document.querySelector('.esc'))";
  for (const [way, give] of Object.entries(intoThePage)) test(`a page that got the keyboard ${way}: "Esc" is not promised any more, but the address and the slips behind it open`, async () => {
    await v.at('open');
    assert.ok(await v.seen('.esc'));
    await v.reach();
    await give();
    await v.until(pageHasIt);
    await v.click('.page .where');
    await v.wait(50); // whatever closes it again does so a little later
    assert.deepEqual([await v.panel(), await v.focusIn('.asking')], ['address', true]);
    await v.press('Escape');
    assert.equal(await v.focus(), 'page', 'after the address the keyboard goes back into the page');
    for (const [word, id] of [['Map', 'map'], ['Talk', 'talk'], ['Settings', 'settings']]) {
      await v.until(pageHasIt);
      await v.click('.page .where');
      await v.click(word);
      await v.wait(50);
      assert.deepEqual([await v.panel(), await v.focusIn('.ui')], [id, true]);
      await v.press('Escape');
      assert.equal(await v.focus(), 'page', `after ${id}`);
    }
  });
  test('while a page is open, clothes, doors and walking wait outside; the address and the map do come', async () => {
    await v.at('open');
    for (const key of ['c', 'e', 'w', '1']) await v.press(key);
    assert.deepEqual([await v.panel(), await v.did(), await v.walked()], [null, [], []]);
    for (const [key, id] of [['/', 'address'], ['m', 'map']]) {
      await v.press(key);
      assert.equal(await v.panel(), id);
      await v.eval('demo.ui.close()');
    }
  });
}
