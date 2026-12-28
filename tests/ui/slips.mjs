// Wardrobe, settings, talk, notes, the first words: the smaller slips.
import test from 'node:test';
import assert from 'node:assert/strict';

export function slipTests(v) {
  test('clothes change at once, the name when you stop typing', async () => {
    await v.at('walking');
    await v.press('c');
    await v.click('Body B');
    await v.click('[aria-label="rust"], [aria-label="red"], [aria-label="dark red"]');
    let did = await v.did();
    assert.deepEqual(did.map(([what]) => what), ['wardrobe', 'look', 'look']);
    assert.equal(did[1][1].body, 'b');
    assert.equal(did[1][1].hair, 'crop', 'the whole look, not only the change');
    await v.eval("document.querySelector('.wardrobe [role=radiogroup] [aria-checked=true]').focus()");
    await v.press('ArrowLeft');
    assert.equal((await v.did())[0][1].body, 'a');
    await v.click('#ui-name');
    await v.wipe();
    await v.type('Ada');
    await v.until("demo.calls.some((c) => c[0] === 'name')");
    assert.deepEqual(await v.did(), [['name', 'Ada']]);
    await v.type('m');
    await v.press('Escape');
    did = await v.did();
    assert.deepEqual(did, [['name', 'Adam'], ['wardrobe', false]], 'a name typed in a hurry is not lost');
    assert.equal(await v.eval("document.querySelectorAll('.wardrobe tr').length"), 12, 'a group without choices has no row');
  });
  test('a face from photos: what can be done with it, and what is wrong with the photos', async () => {
    const words = () => v.eval("[...document.querySelectorAll('.face .link')].filter(eyes.seen).map((b) => b.textContent)");
    await v.at('wardrobe');
    assert.deepEqual(await words(), ['From photos of you']);
    await v.at('face-reading');
    assert.deepEqual([await words(), await v.eval("document.querySelector('.face [role=status]').textContent")], [[], 'Reading photo 2 of 3…']);
    await v.at('face');
    assert.deepEqual(await words(), ['Correct it', 'Other photos', 'Take it off']);
    assert.deepEqual(await v.eval("[...document.querySelectorAll('.face p + div p, .face .second p')].map((p) => p.textContent.slice(0, 20))"), ['Photo 2: One eye is ', 'Others see the hair,']);
    await v.click('Take it off');
    assert.deepEqual([await words(), await v.did()], [['From photos of you'], [['face', 'off']]]);
  });
  test('a photo dropped on the row is read, and nothing else happens to it', async () => {
    await v.at('wardrobe');
    const went = await v.eval(`(() => { const data = new DataTransfer(); data.items.add(new File(['x'], 'me.jpg', { type: 'image/jpeg' })); const row = document.querySelector('tr.face');
      const over = new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }), drop = new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }); row.dispatchEvent(over); row.dispatchEvent(drop); return [over.defaultPrevented, drop.defaultPrevented]; })()`);
    const [[name, what]] = await v.did();
    assert.deepEqual([went, name, what], [[true, true], 'face', 'read']);
  });
  test('while a face is corrected its photo hangs beside the figure, eyes and mouth where the figure has them', async () => {
    const hangs = () => v.eval(`(() => { const p = document.querySelector('.print'); if (!eyes.seen(p)) return false; const i = p.querySelector('img').getBoundingClientRect(), k = i.width / 400; return { eyes: [i.left + 200 * k, i.top + 230 * k].map(Math.round), mouth: Math.round(i.top + 340 * k) }; })()`);
    const lines = () => v.eval("[...document.querySelectorAll('.sliders label')].map((l) => [l.textContent, l.querySelector('input').value])");
    await v.at('face');
    assert.equal(await hangs(), false);
    await v.click('Correct it');
    assert.deepEqual(await v.did(), [['face', 'head', { turned: 4, photo: true }], ['face', 'correct', true]]);
    assert.deepEqual(await hangs(), { eyes: [162, 248], mouth: 358 }); // see PRINT in src/ui/demo/pretendWorld.js
    assert.equal(await v.eval("eyes.seen(document.querySelector('.wardrobe table'))"), false, 'the sliders take the place of the clothes');
    assert.deepEqual(await lines(), [['Length', '1.5'], ['Width', '0'], ['Tip up or down', '0']]);
    await v.click('Half from the side');
    assert.equal(await hangs(), false, 'no photo shows this side');
    await v.click('As in photo 2');
    assert.deepEqual(await v.did(), [['face', 'head', { turned: 40, photo: false }], ['face', 'head', { turned: -32, photo: true }]]);
    assert.ok(await hangs());
    await v.eval("document.querySelectorAll('.sliders input')[1].focus()");
    await v.press('ArrowRight');
    assert.deepEqual(await v.did(), [['face', 'slide', { id: 'nose-wide', value: 0.1 }]]);
    assert.equal(await v.eval("document.activeElement === document.querySelectorAll('.sliders input')[1]"), true, 'nobody loses the slider in their hand');
    await v.click('Undo all corrections');
    assert.deepEqual([await v.did(), await lines()], [[['face', 'undo']], [['Length', '1.5'], ['Width', '0'], ['Tip up or down', '0']]]);
    await v.click('Colours');
    assert.deepEqual(await lines(), [['Skin, dark or light', '0']]);
    await v.press('Escape');
    assert.deepEqual([await v.panel(), await hangs(), await v.did()], ['wardrobe', false, [['face', 'head', null], ['face', 'correct', false]]], 'one step back: to the clothes');
    await v.press('Escape');
    assert.deepEqual([await v.panel(), await v.did()], [null, [['wardrobe', false]]]);
  });
  test('a face that goes while it is corrected takes the sliders and the photo with it', async () => {
    await v.at('face-correcting');
    await v.eval("demo.ui.face({ busy: '', worn: false, lines: [], photos: [], groups: null, changed: false })");
    assert.deepEqual(await v.eval("['.print', '.sliders', '.wardrobe table'].map((css) => eyes.seen(document.querySelector(css)))"), [false, false, true]);
  });
  test('the colours of something you do not wear are left out', async () => {
    await v.at('wardrobe');
    const colours = () => v.eval("['hat colour', 'hair colour'].map((n) => eyes.seen(document.querySelector(`[role=radiogroup][aria-label=\"${n}\" i]`)))");
    assert.deepEqual(await colours(), [false, true]);
    await v.click('Beanie');
    await v.click('Bald');
    assert.deepEqual(await colours(), [true, true], 'hair has the colour of beard and eyebrows, so it stays');
    await v.eval("demo.ui.look({ hat: 'none' })");
    assert.deepEqual(await colours(), [false, true]);
  });
  test('high contrast changes the paper, but not the colours of clothes and not the map', async () => {
    await v.contrast(true);
    await v.at('wardrobe');
    const colours = await v.eval("(() => { const of = (n, k) => getComputedStyle(n)[k]; return { paper: of(document.querySelector('.wardrobe'), 'backgroundColor'), skin: [...new Set([...document.querySelectorAll('[aria-label=\"Skin\" i] .swatch')].map((n) => of(n, 'backgroundColor')))].length }; })()");
    await v.turn('map');
    const map = await v.eval("(() => { const of = (css, k) => getComputedStyle(document.querySelector(css))[k]; return [of('.map', 'backgroundColor'), of('.sheet .name:not(.visited)', 'fill'), of('.scale text', 'color')]; })()");
    await v.contrast(false);
    assert.deepEqual(colours, { paper: 'rgb(0, 0, 0)', skin: 12 });
    assert.deepEqual(map, ['rgb(255, 255, 255)', 'rgb(0, 0, 238)', 'rgb(0, 0, 0)']);
  });
  test('settings are set with a click or the arrows, and forgetting asks first', async () => {
    await v.at('settings');
    await v.click('Off');
    await v.click('Good');
    await v.press('Tab'); await v.press('Tab'); await v.press('Tab'); await v.press('Tab');
    await v.press('ArrowRight');
    assert.deepEqual(await v.did(), [['setting', 'sound', false], ['setting', 'quality', 'medium'], ['setting', 'calm', true]]);
    await v.click('Forget everything');
    assert.deepEqual(await v.did(), []);
    assert.equal(await v.focus(), 'Forget it all');
    await v.click('Keep everything');
    assert.deepEqual(await v.did(), []);
    await v.click('Forget everything');
    await v.click('Forget it all');
    assert.deepEqual(await v.did(), [['forget']]);
    assert.deepEqual(await v.words('.note'), ['Everything is forgotten.']);
  });
  test('what you say is said once, and an empty line is not', async () => {
    await v.at('walking');
    await v.press('t');
    await v.type('Hello, city');
    await v.press('Enter');
    assert.deepEqual([await v.did(), await v.panel()], [[['say', 'Hello, city']], null]);
    await v.press('t');
    await v.press('Enter');
    assert.deepEqual([await v.did(), await v.panel()], [[], null]);
    await v.press('t');
    await v.click('Wave');
    assert.deepEqual([await v.did(), await v.panel()], [[['wave']], null]);
  });
  test('what people say stands above the line, the newest lowest, at most four at a time', async () => {
    await v.at('walking');
    await v.eval("for (let i = 1; i <= 12; i++) demo.ui.heard({ name: 'Orla', text: 'Sentence ' + i, mine: false })");
    assert.deepEqual(await v.words('.said p'), [9, 10, 11, 12].map((i) => `Orla Sentence ${i}`));
    await v.press('t');
    assert.equal((await v.words('.said p')).length, 8, 'whoever wants to answer can read back');
  });
  test('two notes at a time; one with an action does it once; one that stays can be closed', async () => {
    await v.at('walking');
    await v.eval("window.ran = 0; demo.ui.tell('One'); demo.ui.tell('Two'); demo.ui.tell('Two'); demo.ui.tell('Three', { action: { label: 'Do it', run: () => { ran++; } } })");
    assert.deepEqual(await v.words('.note > span'), ['Two', 'Three']);
    await v.click('Do it');
    assert.equal(await v.eval('ran'), 1);
    assert.deepEqual(await v.words('.note > span'), ['Two']);
    await v.eval("demo.ui.tell('This one stays', { stay: true })");
    await v.click('Close');
    assert.deepEqual(await v.words('.note > span'), ['Two']);
    await v.eval("window.takeBack = demo.ui.tell('Only for a moment'); takeBack()");
    assert.deepEqual(await v.words('.note > span'), ['Two']);
  });
  test('the first visit has one line of keys, and each goes when it was used', async () => {
    await v.at('first');
    assert.deepEqual(await v.words('.first span'), ['W A S D walk', 'E step inside', '/ go anywhere', 'M map', 'H help']);
    await v.eval('demo.ui.you({ x: 0.4, z: 10, heading: 0 })');
    assert.deepEqual((await v.words('.first span'))[0], 'E step inside');
    await v.press('m');
    assert.ok(!(await v.seen('.first')), 'under a slip there are no words about keys: its edge would cut through them');
    await v.press('m');
    assert.ok(await v.seen('.first'));
    await v.press('/'); await v.press('Escape');
    assert.deepEqual(await v.words('.first span'), ['E step inside', 'H help']);
    await v.eval("demo.ui.facing({ kind: 'door', verb: 'Step inside', title: 'A door', line: '', address: 'https://a.example/', via: 'live', links: [] })");
    await v.press('e');
    assert.ok(!(await v.seen('.first')), 'whoever walks, types addresses and opens doors needs no more words');
    await v.at('walking');
    assert.ok(!(await v.seen('.first')), 'and not again on the next visit');
  });
  test('a card is for reading beside the street: it takes no keys, and goes when a page opens', async () => {
    await v.at('person');
    await v.eval("demo.card({ title: 'Orla', draw: (k) => [k.p('A neighbour.'), k.link('Her page', 'https://orla.example/'), k.link('Mute', () => demo.calls.push(['muted']))] })");
    assert.deepEqual([await v.panel(), await v.typing(), await v.words('.card h2')], ['card', false, ['Orla']]);
    await v.press('w'); await v.press('e');
    assert.deepEqual([await v.walked(), await v.did()], [['KeyW'], [['use']]], 'the city goes on under it');
    await v.click('Her page'); await v.click('Mute');
    assert.deepEqual(await v.did(), [['follow', 'https://orla.example/'], ['muted']]);
    await v.press('Escape');
    assert.deepEqual([await v.panel(), await v.seen('.card'), await v.did()], [null, false, [['closed', 'Orla']]]);
    await v.eval("demo.card({ title: 'Orla', draw: (k) => [k.p('A neighbour.')] })");
    await v.eval("demo.ui.inside({ address: 'https://a.example/', title: 'A', via: 'live', state: 'ready', message: '', canGoBack: false, year: null, years: null, filled: false })");
    assert.deepEqual([await v.panel(), await v.did()], [null, [['closed', 'Orla']]]);
  });
  test('a card with a line to write on has the keyboard, and gives it back', async () => {
    await v.at('walking');
    await v.eval("window.told = ''; window.sheet = demo.card({ title: 'The Slow Reading Society', draw: (k) => [k.p(told), k.field({ label: 'Your words', focus: true, onInput: (text) => { told = text; sheet.redraw(); }, onEnter: (text) => demo.calls.push(['sent', text]) })] })");
    assert.equal(await v.typing(), true);
    await v.type('me too?');
    assert.deepEqual([await v.panel(), await v.eval("document.querySelector('.card input').value"), await v.eval("document.querySelector('.card p').textContent"), await v.walked()], ['card', 'me too?', 'me too?', []], 'm, t and ? are letters here');
    await v.press('Enter');
    assert.deepEqual(await v.did(), [['sent', 'me too?']]);
    await v.eval("document.activeElement.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', code: 'KeyM', bubbles: true, cancelable: true }))"); // in one go: a moment later the line has the keyboard back
    await v.press('w');
    assert.deepEqual([await v.typing(), await v.panel(), await v.walked()], [true, 'card', []], 'beside the line the letters are still not the ones of the city');
    await v.press('Escape');
    await v.press('w');
    assert.deepEqual([await v.typing(), await v.did(), await v.walked()], [false, [['closed', 'The Slow Reading Society']], ['KeyW']]);
  });
  test('one card takes the place of another, another slip takes the place of both, and the world can put it away', async () => {
    await v.at('walking');
    await v.eval("demo.card({ title: 'One', draw: (k) => [k.p('1')] }); demo.card({ title: 'Two', draw: (k) => [k.p('2')] })");
    assert.deepEqual([await v.words('.card h2'), await v.did()], [['Two'], [['closed', 'One']]]);
    await v.press('m');
    assert.deepEqual([await v.panel(), await v.seen('.card'), await v.did()], ['map', false, [['closed', 'Two']]]);
    await v.eval('demo.ui.card(null)');
    assert.equal(await v.panel(), 'map', 'only its own slip');
    await v.press('m');
    await v.eval("demo.card({ title: 'Three', draw: (k) => [k.p('3')] }); demo.ui.card(null)");
    assert.deepEqual([await v.panel(), await v.did()], [null, [['closed', 'Three']]]);
  });
  test('what else can be done with something before you has digits, like the links of a post', async () => {
    await v.at('desk');
    assert.deepEqual(await v.words('.facing li button'), ['Why this?', 'Less of this']);
    await v.press('2');
    await v.click('Why this?');
    await v.press('3');
    assert.deepEqual(await v.did(), [['act', 'less'], ['act', 'why']]);
  });
  test('the pages of the parts are found by their names in the address line', async () => {
    await v.at('walking');
    await v.eval("demo.ui.pages('you', [{ name: 'What this city knows about you', line: 'and how to take it back', address: 'internet://home/known' }]); demo.ui.pages('clubs', [{ name: 'The counter', address: 'internet://registry/proofs' }])");
    await v.press('/');
    await v.type('what this');
    await v.press('Enter');
    assert.deepEqual(await v.did(), [['go', { kind: 'place', id: 'home', page: 'known' }, { walk: false }]]);
    await v.eval("demo.ui.pages('you', [])");
    await v.press('/');
    await v.type('what this');
    await v.press('Enter');
    assert.equal((await v.did())[0][1].kind, 'search', 'a part that has gone takes its pages with it');
  });
  test('hidden means hidden: no slip, no key, until it is shown again', async () => {
    await v.at('map');
    await v.eval('demo.ui.show(false)');
    assert.deepEqual([await v.panel(), await v.seen('.ui')], [null, false]);
    await v.press('m');
    await v.press('k', { meta: true });
    assert.equal(await v.panel(), null);
    await v.eval('demo.ui.show(true)');
    assert.ok(await v.seen('.here'));
  });
}
