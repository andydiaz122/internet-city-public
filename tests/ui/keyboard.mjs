// Who has the keyboard: the street, a slip of paper, or the page behind it. Real pages take it by themselves, so here they do as well.
import test from 'node:test';
import assert from 'node:assert/strict';

const HOLDER = `(() => { const at = document.activeElement;
  return at === document.body ? 'the street' : at.id === 'page' || at.id === 'streamed' ? 'the page' : at.closest('.asking') ? 'address' : at.closest('form.talk') ? 'talk' : at.closest('.slip')?.classList[2] || at.id || at.tagName; })()`;
// A framed page is an <iframe>. A streamed one is a picture, and an unseen field in our own document takes what is typed into it (src/web/stream/hands.js).
const STREAMED = `(() => {
  const frame = document.getElementById('page'), picture = Object.assign(document.createElement('div'), { id: 'page' }), field = Object.assign(document.createElement('textarea'), { id: 'streamed' });
  picture.style.cssText = frame.style.cssText;
  picture.addEventListener('mousedown', (e) => { e.preventDefault(); field.focus({ preventScroll: true }); });
  frame.replaceWith(picture, field);
})()`;

export function keyboardTests(v) {
  const holder = () => v.eval(HOLDER), now = async () => { await v.wait(40); return [await v.panel(), await holder()]; };
  /** A page is open and does not have the keyboard yet. When it is left it goes on living behind its window, as in the city. */
  async function open(kind) {
    await v.at('open');
    if (kind === 'streamed') await v.eval(STREAMED); else await v.reach();
    await v.eval("document.getElementById('page').remove = () => {}, true");
  }
  /** The page has come and takes the keyboard, as src/web/pages.js lets it. */
  const arrive = (kind) => v.eval(`document.getElementById('${kind === 'framed' ? 'page' : 'streamed'}').focus({ preventScroll: true }), true`);
  const clickIntoThePage = async () => { const page = await v.eval("eyes.box(document.getElementById('page'))"); await v.clickAt(page.left + 20, (page.top + page.bottom) / 2); };
  const lay = async (slip) => { await v.click('.page .where'); if (slip !== 'address') await v.click(slip[0].toUpperCase() + slip.slice(1)); };
  const SLIPS = ['address', 'map', 'talk', 'settings', 'help'];

  for (const kind of ['framed', 'streamed']) {
    test(`a ${kind} page that arrives under a slip leaves the keyboard where it is`, async () => {
      await open(kind);
      for (const slip of SLIPS) {
        await lay(slip);
        await arrive(kind);
        assert.deepEqual(await now(), [slip, slip]);
        await v.press('Escape');
      }
    });
    test(`a ${kind} page that arrives while somebody thinks about a word does not move the pen`, async () => {
      await open(kind);
      for (const [slip, begun, back, rest, whole] of [['address', 'how do nets work', 9, 'mag', 'how do magnets work'], ['talk', 'hello here', 4, 't', 'hello there']]) {
        await lay(slip);
        if (slip === 'address') await v.wipe();
        await v.type(begun);
        for (let i = 0; i < back; i++) await v.press('ArrowLeft');
        if (kind === 'framed') await v.wait(700); // longer than anybody needs from one letter to the next
        await arrive(kind);
        await v.wait(40);
        await v.type(rest);
        assert.equal(await v.eval('document.activeElement.value'), whole);
        await v.press('Escape');
      }
    });
    test(`a click into a ${kind} page puts away what lies on it, and only that; the next one is for the page`, async () => {
      await open(kind);
      for (const slip of SLIPS) {
        await lay(slip);
        if (slip === 'talk') await v.type('hel');
        await clickIntoThePage();
        assert.deepEqual(await now(), [null, 'the street'], slip);
        await clickIntoThePage();
        assert.deepEqual(await now(), [null, 'the page'], slip);
        await lay(slip);
        if (slip === 'talk') assert.equal(await v.eval('document.activeElement.value'), 'hel', 'a sentence that was not finished is kept');
        await clickIntoThePage();
        assert.deepEqual(await now(), [null, 'the page'], `${slip}: the page had the keyboard and gets it back`);
        await v.eval('document.activeElement.blur()');
      }
    });
    test(`a ${kind} page that was left never gets the keyboard back`, async () => {
      for (const slip of ['talk', 'map']) {
        await open(kind);
        await arrive(kind);
        assert.equal(await holder(), 'the page');
        await lay(slip);
        await v.click('Step outside');
        assert.deepEqual(await now(), [slip, slip], 'the slip that is still there has the keyboard');
        await v.eval("window.gone = 0; document.addEventListener('focusin', (e) => { if (!e.target.closest('.ui')) gone++; }), true");
        await v.press('Escape');
        assert.deepEqual([...await now(), await v.eval('gone')], [null, 'the street', 0], 'not even for a moment');
        await v.walked();
        await v.press('w');
        assert.deepEqual(await v.walked(), ['KeyW'], 'one can walk on at once');
      }
    });
  }
  test('Tab goes round through the words that are there and past the street, never into a page that lives behind its window', async () => {
    await open('framed');
    await v.turn('door');
    assert.ok(await v.eval("document.getElementById('page').isConnected"), 'the page still lives');
    await v.eval("window.strayed = 0; document.addEventListener('focusin', (e) => { if (e.target.id === 'page') strayed++; }), true");
    const tour = async (key, options) => { const stops = []; for (let i = 0; i < 7; i++) { await v.press(key, options); await v.wait(20); stops.push(await v.focus()); } return stops; };
    const on = await tour('Tab'), words = on.slice(0, on.indexOf('nowhere'));
    assert.ok(words.length > 1 && words.includes('Step inside'), on.join(' > '));
    const round = [...words, 'nowhere', ...words, 'nowhere', ...words];
    assert.deepEqual(on, round.slice(0, 7));
    await v.eval('document.activeElement.blur()');
    assert.deepEqual(await tour('Tab', { shift: true }), round.slice(0, words.length).reverse().concat('nowhere', words.toReversed(), 'nowhere', words.toReversed()).slice(0, 7), 'and the other way round');
    assert.equal(await v.eval('strayed'), 0);
  });
  test('with a slip on an open page Tab stays with the words, without one it finds the page', async () => {
    await open('framed');
    await lay('settings');
    const stops = [];
    for (let i = 0; i < 24 && !(i > 1 && stops.at(-1) === stops[0]); i++) { await v.press('Tab'); await v.wait(20); stops.push(await v.focus()); }
    assert.ok(stops.length > 6 && stops.at(-1) === stops[0] && new Set(stops).size === stops.length - 1, stops.join(' > '));
    assert.ok(!stops.includes('page') && !stops.includes('nowhere'), stops.join(' > '));
    await v.press('Escape');
    await v.eval('document.activeElement.blur()');
    await v.press('Tab');
    assert.equal(await v.focus(), 'Step outside');
    await v.press('Tab', { shift: true });
    await v.until("document.activeElement.id === 'page'");
    // Esc belongs to the page now. The way out without a mouse: behind its last word comes "Step outside".
    for (let i = 0; i < 4 && (await v.focus()) === 'page'; i++) { await v.press('Tab'); await v.wait(80); }
    assert.equal(await v.focus(), 'Step outside');
    await v.did();
    await v.press('Enter');
    assert.deepEqual(await v.did(), [['leave']]);
    assert.deepEqual(await now(), [null, 'the street']);
  });
  /** An open page whose script wants the keyboard. Chrome allows that once somebody has clicked into the page. */
  async function openGreedy(how) {
    await open('framed');
    await v.eval(`document.getElementById('page').src += '?${how}'; window.taken = 0; addEventListener('blur', () => taken++); true`);
    await v.reach(`?${how}`);
    await clickIntoThePage();
    await v.until(`eyes.told.includes('click?${how}')`);
    assert.deepEqual(await now(), [null, 'the page']);
  }
  test('a page that takes the keyboard again and again has it only while it is open and nothing lies on it', async () => {
    /** Such a page takes it every 150 ms and has it for a moment each time. */
    async function mostly(who) {
      const seen = await v.eval(`new Promise((ok) => { taken = 0; const seen = []; const timer = setInterval(() => { seen.push(${HOLDER}); if (seen.length === 15) { clearInterval(timer); ok(seen); } }, 21); })`), taken = await v.eval('taken');
      assert.ok(seen.filter((one) => one === who).length > 11 && taken > 0, `${who} should have the keyboard. The page took it ${taken} times; seen: ${seen.join(', ')}`);
    }
    await openGreedy('eager');
    for (const slip of ['address', 'map', 'talk']) {
      if (await v.panel()) await clickIntoThePage();
      await lay(slip);
      await mostly(slip);
    }
    await v.click('Step outside');
    await mostly('talk');
    await v.press('Escape');
    await v.until('!demo.ui.panel');
    await mostly('the street');
    await v.walked();
    for (let i = 0; i < 6; i++) await v.press('w');
    assert.ok((await v.walked()).length > 3, 'a page in its window does not stop the one who walks by');
  });
  test('with a page that takes the keyboard back at once nobody quarrels for long: it may keep it, and a note says so', async () => {
    await openGreedy('stubborn');
    await lay('address');
    await v.until('!demo.ui.panel');
    assert.deepEqual(await now(), [null, 'the page']);
    const taken = await v.eval('taken');
    await v.wait(100);
    assert.equal(await v.eval('taken'), taken, 'and then there is peace');
    assert.deepEqual(await v.words('.note'), ['This page keeps the keyboard for itself. Step outside first.']);
  });
  test('a slip that needs the keyboard cannot lose it to nowhere', async () => {
    for (const [key, slip] of [['/', 'address'], ['m', 'map'], ['t', 'talk']]) {
      await v.at('walking');
      await v.press(key);
      await v.eval('document.activeElement.blur()');
      assert.deepEqual(await now(), [slip, slip]);
    }
  });
  test('a finger that puts the keyboard of a telephone away means it, but a page may not do that', async () => {
    await v.size(390, 844, { touch: true });
    await open('framed');
    await lay('address');
    await v.eval('document.activeElement.blur()');
    assert.deepEqual(await now(), ['address', 'the street']);
    await v.click('.asking input');
    assert.deepEqual(await now(), ['address', 'address']);
    await arrive('framed');
    assert.deepEqual(await now(), ['address', 'address']);
    await clickIntoThePage();
    assert.deepEqual(await now(), [null, 'the street'], 'the finger on the page puts the slip away, and only that');
    await clickIntoThePage();
    assert.deepEqual(await now(), [null, 'the page']);
  });
}
