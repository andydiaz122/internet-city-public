// What the interface owes the world and the visitor: calm, honesty, names for everything, room for fingers.
import test from 'node:test';
import assert from 'node:assert/strict';

export function worldTests(v) {
  for (const state of ['post', 'map']) test(`being told the same thing a thousand times changes nothing in the page: ${state}`, async () => {
    await v.at(state);
    const changes = await v.eval(`(async () => {
      const { ui } = demo, seen = [], watch = new MutationObserver((list) => seen.push(...list));
      const facing = () => ({ kind: 'door', verb: 'Step inside', title: 'A', line: 'B', address: 'https://a.example/', via: 'live', links: [{ url: 'https://b.example/', text: 'b', visited: false }] });
      const inside = () => ({ address: 'https://a.example/', title: 'A', via: 'live', state: 'ready', message: '', canGoBack: true, year: null, years: [1996, 2026], filled: false });
      const town = () => ({ visited: ['corner-n-e'], built: [{ lot: 'com-right-06', url: 'https://a.example/', title: 'A' }], line: [{ x: 0, z: 0 }, { x: 1, z: 1 }] });
      const tell = () => { ui.here({ address: 'internet://square', place: 'X Square' }); ui.facing(facing()); ui.inside(inside()); ui.you({ x: 1, z: 2, heading: 0 }); ui.people([{ id: 'p1', name: 'Orla', x: 60, z: 7 }, { id: 'p2', name: 'Teo Brandt', x: 1, z: 1 }]); ui.town(town()); };
      tell();
      const names = document.querySelectorAll('.others text:not(.away)').length;
      watch.observe(document.querySelector('.ui'), { subtree: true, childList: true, attributes: true, characterData: true });
      let ms = Infinity; // the shortest of three: a longer one tells what else this computer was doing
      for (let round = 0; round < 3; round++) { const t0 = performance.now(); for (let i = 0; i < 1000; i++) tell(); ms = Math.min(ms, performance.now() - t0); }
      await 0; seen.push(...watch.takeRecords()); watch.disconnect();
      return { count: seen.length, ms, names };
    })()`);
    assert.equal(changes.count, 0);
    assert.equal(changes.names, state === 'map' ? 1 : 0, 'on the map one name is written, the other has no room beside you');
    assert.ok(changes.ms < 200, `1000 times all six took ${changes.ms.toFixed(0)} ms`);
  });
  test('text from outside is text: no tag in it becomes part of the page', async () => {
    await v.at('walking');
    const bad = '<img src=x onerror="window.broken=1"><script>window.broken=1</script><b>bold</b>';
    await v.eval(`(() => {
      const { ui } = demo, bad = ${JSON.stringify(bad)};
      ui.here({ address: 'https://a.example/' + bad, place: bad });
      ui.facing({ kind: 'post', verb: bad, title: bad, line: bad, address: bad, via: '', links: [{ url: 'https://a.example/?' + bad, text: bad, visited: false }, { url: bad, text: bad, visited: true }] });
      ui.heard({ name: bad, text: bad, mine: false });
      ui.tell(bad, { action: { label: bad, run() {} } });
      ui.name(bad); ui.people([{ id: 'x', name: bad, x: 1, z: 1 }]);
      ui.town({ visited: [], built: [{ lot: 'com-right-06', url: 'https://a.example/', title: bad }], line: null });
      ui.open('map'); document.querySelector('.doors [data-lot="com-right-06"]').click(); ui.open('address', { text: bad });
      ui.inside({ address: 'https://a.example/' + bad, title: bad, via: 'live', state: 'failed', message: bad, canGoBack: true, year: null, years: null, filled: false });
    })()`);
    await v.wait(50);
    assert.equal(await v.eval("document.querySelectorAll('.ui img, .ui script, .ui b').length"), 0);
    assert.equal(await v.eval('window.broken'), undefined);
    assert.ok((await v.words('.why > span'))[0].startsWith('<img src=x'), 'it is shown as it was written');
  });
  test('the host can be read whole, or its end; a name in another script also in the form machines use', async () => {
    for (const [w, h, touch] of [[1440, 900, false], [1000, 560, false], [390, 844, true], [844, 390, true]]) {
      await v.size(w, h, { touch });
      await v.at('walking');
      const look = "eyes.all('.where').map((line) => { const frame = eyes.box(line); return [...line.querySelectorAll('.host, .code')].filter(eyes.seen).map((n) => { const b = eyes.box(n); return { kind: n.className, text: n.textContent, end: b.right <= frame.right + 1, start: b.left >= frame.left - 1 }; }); })";
      for (const [state, lines] of await v.through(['long-title', 'long-address', 'arabic', 'lookalike', 'lookalike-filled', 'filled'], look)) {
        const where = `${state} at ${w}x${h}`;
        assert.equal(lines.length, 1, where);
        assert.ok(lines[0].length, `${where}: a host is there`);
        for (const part of lines[0]) assert.ok(part.end, `${where}: the end of "${part.text}" can be seen`);
        if (/arabic|lookalike/.test(state)) assert.ok(lines[0].some((p) => p.kind === 'code' && p.text.includes('xn--')), `${where}: the xn-- form`);
      }
    }
    await v.size(1440, 900);
  });
  test('the parts of an Arabic address keep their order', async () => {
    await v.at('arabic');
    const parts = await v.eval("[...document.querySelectorAll('.page .host bdi')].map((n) => ({ text: n.textContent, left: eyes.box(n).left }))");
    assert.deepEqual(parts.map((p) => p.text), ['موقع', 'وزارة-الاتصالات', 'مصر']);
    assert.ok(parts[0].left < parts[1].left && parts[1].left < parts[2].left, 'the country is at the end, where one looks for it');
  });
  test('everything that can be used has a name and a role a screen reader knows', async () => {
    const roles = { map: ['dialog', 'Map'], wardrobe: ['dialog', 'Wardrobe'], settings: ['dialog', 'Settings'], help: ['dialog', 'Help'], talking: ['dialog', 'Talk'] };
    await v.at('walking');
    for (const state of ['door', 'post', 'open', 'filled-old', 'failed', 'typing', 'map-door', 'notes', ...Object.keys(roles)]) {
      await v.turn(state);
      const { nodes } = await v.page.send('Accessibility.getFullAXTree');
      const seen = nodes.filter((n) => !n.ignored), value = (n) => [n.role?.value, n.name?.value || ''];
      const nameless = seen.map(value).filter(([role, name]) => ['button', 'link', 'textbox', 'combobox', 'radio', 'radiogroup', 'dialog', 'option', 'listbox'].includes(role) && !name.trim());
      assert.deepEqual(nameless, [], state);
      if (roles[state]) assert.ok(seen.map(value).some(([role, name]) => role === roles[state][0] && name === roles[state][1]), `${state}: ${roles[state].join(' ')}`);
      if (state === 'typing') { const box = seen.find((n) => n.role?.value === 'combobox'); assert.ok(box.properties.some((p) => p.name === 'activedescendant'), 'the chosen row is announced'); }
    }
  });
  test('on a telephone every word has room for a finger, and nothing asks for a key', async () => {
    const look = `(() => {
        const out = [], buttons = eyes.all('.ui button, .ui [role=option], .ui input').filter((b) => !b.closest('.doors'));
        for (const b of buttons) {
          b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const r = eyes.box(b), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, narrow = !b.closest('.years') ? 21 : innerWidth > 365 ? 17 : 13; // ten years share the width
          if (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1) { out.push(eyes.words(b) + ' leaves the window'); continue; }
          for (const [dx, dy] of [[-narrow, 0], [narrow, 0], [0, -21], [0, 21]]) {
            const px = Math.min(innerWidth - 1, Math.max(0, x + dx)), py = Math.min(innerHeight - 1, Math.max(0, y + dy)), other = document.elementFromPoint(px, py)?.closest('button, [role=option], input');
            if (other && other !== b) out.push(eyes.words(b) + ' is too close to ' + eyes.words(other));
          }
          if (r.height < 34) out.push(eyes.words(b) + ' is only ' + r.height + ' px high');
        }
        return { tight: out, keys: eyes.all('.ui kbd').map(eyes.words), wide: document.documentElement.scrollWidth };
      })()`;
    for (const [w, h] of [[390, 844], [320, 568]]) {
      await v.size(w, h, { touch: true });
      await v.at('walking');
      for (const [state, { tight, keys, wide }] of await v.through(await v.eval('demo.states'), look)) {
        assert.deepEqual(keys, [], `${state} at ${w}: keys`);
        assert.deepEqual(tight, [], `${state} at ${w}`);
        assert.ok(wide <= w, `${state} at ${w}: nothing is wider than the window`);
      }
    }
    await v.size(1440, 900);
  });
  test('a finger taps the way through: address, suggestion, map, wardrobe, page', async () => {
    await v.size(390, 844, { touch: true });
    await v.at('walking');
    await v.click('.where');
    assert.equal(await v.panel(), 'address');
    await v.paste('xkcd');
    await v.click('xkcd');
    assert.equal((await v.did())[0][1].id, 'xkcd');
    for (const [word, id] of [['Map', 'map'], ['Wardrobe', 'wardrobe'], ['Talk', 'talk'], ['Help', 'help']]) {
      await v.click(word);
      assert.equal(await v.panel(), id);
      await v.eval('demo.ui.close()');
    }
    await v.at('door');
    await v.click('Step inside');
    assert.deepEqual(await v.did(), [['use']]);
    await v.at('open');
    for (const [word, call] of [['Fill the window', ['fill', true]], ['Smaller', ['fill', false]], ['In your browser', ['outside', 'https://en.wikipedia.org/wiki/Pavement_(architecture)']], ['Step outside', ['leave']]]) { await v.click(word); assert.deepEqual(await v.did(), [call], word); }
    await v.size(1440, 900);
  });
}
