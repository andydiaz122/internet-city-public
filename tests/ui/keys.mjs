// Slips, keys and focus: everything the keyboard does.
import test from 'node:test';
import assert from 'node:assert/strict';

const SLIPS = { map: '.map', wardrobe: '.wardrobe', talk: '.talk', help: '.help', settings: '.settings', address: '.asking' };

export function keyTests(v, { readAddress }) {
  test('each slip comes with its key, takes the keyboard, and Esc gives it back to where it was', async () => {
    await v.at('walking');
    await v.eval("document.getElementById('city').tabIndex = -1"); // a street that can have the keyboard is easier to recognise
    for (const [key, id] of [['m', 'map'], ['c', 'wardrobe'], ['t', 'talk'], ['h', 'help'], ['?', 'help'], ['/', 'address']]) {
      await v.eval("document.getElementById('city').focus()");
      await v.press(key);
      assert.equal(await v.panel(), id, key);
      assert.ok(await v.seen(SLIPS[id]), `${id} is to be seen`);
      assert.ok(await v.focusIn(SLIPS[id]), `the keyboard is in the ${id}`);
      await v.press('Escape');
      assert.equal(await v.panel(), null, `${id} after Esc`);
      assert.ok(!(await v.seen(SLIPS[id])), `${id} is gone`);
      assert.equal(await v.focus(), 'city', `the keyboard after ${id}`);
    }
  });
  test('Cmd+K and Ctrl+K open the address from anywhere, even out of a field', async () => {
    await v.at('walking');
    for (const how of [{ meta: true }, { ctrl: true }]) {
      await v.press('k', how);
      assert.equal(await v.panel(), 'address');
      await v.press('Escape');
      await v.press('t');
      await v.press('k', how);
      assert.equal(await v.panel(), 'address', 'out of the talk line');
      await v.press('Escape');
    }
  });
  test('the same key, "Close" and a click beside it put a slip away; the click does nothing else', async () => {
    await v.at('walking');
    for (const [key, id, word] of [['m', 'map', 'Close'], ['c', 'wardrobe', 'Done'], ['h', 'help', 'Close']]) {
      await v.press(key);
      await v.press(key);
      assert.equal(await v.panel(), null, `${id}: the key again`);
      await v.press(key);
      await v.click(word);
      assert.equal(await v.panel(), null, `${id}: ${word}`);
    }
    await v.press('h');
    await v.click('Settings');
    assert.equal(await v.panel(), 'settings');
    assert.ok(!(await v.seen('.help')), 'one slip at a time');
    await v.click('Close');
    await v.walked();
    for (const id of ['map', 'address', 'settings']) {
      await v.eval(`demo.ui.open('${id}')`);
      await v.clickAt(40, 700);
      assert.equal(await v.panel(), null, `${id}: a click on the street`);
      assert.deepEqual(await v.walked(), [], `${id}: and nobody walks`);
    }
    await v.clickAt(40, 700);
    assert.deepEqual(await v.walked(), ['click'], 'the next click is for the street again');
    for (const id of ['help', 'wardrobe', 'talk']) {
      await v.eval(`demo.ui.open('${id}')`);
      if (id === 'talk') await v.type('hel');
      await v.clickAt(40, 700);
      assert.deepEqual([await v.panel(), await v.walked()], [id, ['click']], `${id}: one can walk on beside it`);
    }
  });
  test('the wardrobe always tells the world that it was closed, whichever way that happened', async () => {
    await v.at('walking');
    const ways = {
      'C again': () => v.press('c'), Esc: () => v.press('Escape'), Done: () => v.click('Done'), 'another slip': () => v.press('m'), 'ui.close': () => v.eval('demo.ui.close()'),
      'ui.show(false)': async () => { await v.eval('demo.ui.show(false)'); await v.eval('demo.ui.show(true)'); }, 'an address': () => v.press('k', { meta: true }),
    };
    for (const [name, leave] of Object.entries(ways)) {
      await v.press('c');
      await leave();
      assert.deepEqual((await v.did()).filter(([what]) => what === 'wardrobe'), [['wardrobe', true], ['wardrobe', false]], name);
      await v.eval('demo.ui.close()');
    }
  });
  test('letters typed into a field are letters', async () => {
    await v.at('door');
    const text = 'wasd me?/gcht 12';
    for (const [open, field] of [["demo.ui.open('address', { text: '' })", '.asking input'], ["demo.ui.open('talk')", '.talk input'], ["demo.ui.open('wardrobe'); document.getElementById('ui-name').select()", '#ui-name']]) {
      await v.eval(open);
      await v.click(field);
      await v.wipe();
      const panel = await v.panel();
      await v.type(text);
      assert.equal(await v.eval(`document.querySelector('${field}').value`), text, field);
      assert.equal(await v.panel(), panel, field);
      assert.equal(await v.typing(), true, field);
      assert.deepEqual(await v.walked(), [], field);
      assert.deepEqual((await v.did()).filter(([what]) => !['wardrobe', 'name'].includes(what)), [], field);
      await v.press('Escape');
      assert.equal(await v.panel(), null, field);
    }
  });
  test('the street gets its keys, but not while a slip needs them', async () => {
    await v.at('door');
    await v.press('w');
    await v.press('e');
    assert.deepEqual([await v.walked(), await v.did()], [['KeyW'], [['use']]], 'E is one step inside, not two');
    await v.press('g');
    assert.deepEqual(await v.did(), [['world waved']]);
    const walks = { map: false, wardrobe: false, settings: false, help: true };
    for (const [id, does] of Object.entries(walks)) {
      await v.eval(`demo.ui.open('${id}')`);
      assert.equal(await v.typing(), !does, `typing while the ${id} lies there`);
      await v.did();
      await v.press('w');
      await v.press('e');
      assert.deepEqual([await v.walked(), await v.did()], does ? [['KeyW'], [['use']]] : [[], []], id);
      await v.eval('demo.ui.close()');
    }
    await v.press('e', { repeat: true });
    assert.deepEqual(await v.did(), [], 'a key that is held down does not open ten doors');
  });
  test('the digits follow the links of a post', async () => {
    await v.at('post');
    await v.press('2');
    await v.press('3');
    await v.press('1');
    assert.deepEqual(await v.did(), ['https://museum-of-doorknobs.example/opening-hours', 'https://bikearoundnyc.com/'].map((url) => ['go', readAddress(url), { walk: false }]));
  });
  test('the letters work on keyboards that write other scripts', async () => {
    await v.at('walking');
    await v.press('ь', { code: 'KeyM' });
    assert.equal(await v.panel(), 'map');
    await v.press('ь', { code: 'KeyM' });
    assert.equal(await v.panel(), null);
    await v.press('ا', { code: 'KeyH' });
    assert.equal(await v.panel(), 'help');
  });
  test('Enter that ends a word in Japanese does not go anywhere', async () => {
    await v.at('walking');
    await v.eval("demo.ui.open('address', { text: '' })");
    await v.page.send('Input.imeSetComposition', { text: 'とうきょう', selectionStart: 5, selectionEnd: 5 });
    // This is what the system sends while a word is being written: the key is there, but it belongs to the input method (229).
    await v.page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 229 });
    await v.page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    assert.deepEqual(await v.did(), []);
    assert.equal(await v.panel(), 'address');
    await v.page.send('Input.insertText', { text: '東京' });
    await v.press('Enter');
    assert.deepEqual(await v.did(), [['go', { kind: 'search', query: '東京' }, { walk: false }]]);
  });
  test('Tab goes through a slip in the order one reads it, and every stop can be seen', async () => {
    await v.at('settings');
    const stops = [];
    for (let i = 0; i < 5; i++) { await v.press('Tab'); stops.push(await v.focus()); }
    assert.deepEqual(stops, ['Close', 'On', 'Finest', 'Usual', 'Forget everything']);
    const ring = await v.eval("(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth; })()");
    assert.equal(ring, 'solid 2px');
  });
}
