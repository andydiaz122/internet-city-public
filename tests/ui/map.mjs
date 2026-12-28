// The map, by hand and by keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';

export function mapTests(v, { readAddress }) {
  const door = (id) => v.eval(`(() => { const b = document.querySelector('.sheet .door[data-lot="${id}"] .house').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  const about = () => v.words('.about p:not(.answers)');

  test('a click on a building tells what it is, and from there one walks or goes at once', async () => {
    await v.at('map');
    await v.clickAt(...await door('com-right-03'));
    assert.deepEqual(await about(), ['xkcd — xkcd.com', 'Comics']);
    await v.click('Walk there');
    assert.deepEqual([await v.did(), await v.panel()], [[['go', readAddress('xkcd'), { walk: true }]], null]);
    await v.press('m');
    await v.clickAt(...await door('com-right-06')); // a house somebody has built
    assert.deepEqual(await about(), ['Slow Tomatoes — slow-tomatoes.example']);
    await v.click('Go there now');
    assert.deepEqual(await v.did(), [['go', readAddress('https://slow-tomatoes.example/'), { walk: false }]]);
  });
  test('a click beside the buildings puts the small slip away, Esc first that one and then the map', async () => {
    await v.at('map-door');
    assert.ok(await v.seen('.about'));
    const [x, y] = await v.eval("(() => { const s = eyes.box(document.querySelector('.sheet')); return [s.left + 40, s.top + s.height * 0.25]; })()");
    await v.clickAt(x, y);
    assert.ok(!(await v.seen('.about')));
    assert.equal(await v.panel(), 'map');
    await v.clickAt(...await door('com-right-03'));
    await v.press('Escape');
    assert.deepEqual([await v.seen('.about'), await v.panel()], [false, 'map']);
    await v.press('Escape');
    assert.equal(await v.panel(), null);
  });
  test('the keyboard walks from door to door the way they lie, and opens one', async () => {
    await v.at('walking');
    await v.press('m');
    for (let i = 0; i < 4; i++) { await v.press('Tab'); if (await v.focusIn('.doors')) break; }
    assert.ok(await v.focusIn('.doors'), 'the doors are the fourth stop');
    const places = [];
    const at = () => v.eval("(() => { const id = document.activeElement.dataset.lot, b = document.querySelector(`.sheet .door[data-lot=\"${id}\"]`).getBoundingClientRect(); return { id, x: b.left + b.width / 2, y: b.top + b.height / 2 }; })()");
    places.push(await at());
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await v.press(key); places.push(await at()); }
    const [start, right, down, left, up] = places;
    assert.ok(right.x > start.x + 3, 'right is to the right');
    assert.ok(down.y > right.y + 3, 'down is lower');
    assert.ok(left.x < down.x - 3, 'left is to the left');
    assert.ok(up.y < left.y - 3, 'up is higher');
    assert.equal(await v.eval("document.querySelectorAll('.sheet .pointed').length"), 2, 'the building and its name are marked');
    await v.press('Enter');
    assert.equal(await v.focus(), 'Walk there');
    await v.press('Escape');
    assert.equal(await v.eval('document.activeElement.dataset.lot'), up.id, 'back on the same door');
    await v.press('Enter');
    await v.press('Enter');
    assert.equal((await v.did())[0][2].walk, true);
  });
  test('the map can be enlarged and moved, and cannot be lost', async () => {
    await v.at('map');
    const wide = async () => (await v.eval("eyes.box(document.querySelector('.sheet .door[data-lot=\"com-right-03\"] .house'))")).width;
    const { x, y } = await v.eval("eyes.spot('.sheet')"), before = await wide();
    await v.wheel(x, y, -400);
    await v.until(`eyes.box(document.querySelector('.sheet .door[data-lot="com-right-03"] .house')).width > ${before} * 1.5`);
    await v.page.drag(x, y, x + 2400, y + 1800, 6);
    const some = await v.eval("(() => { const s = eyes.box(document.querySelector('.sheet')); return [...document.querySelectorAll('.sheet .house')].some((h) => { const b = eyes.box(h); return b.right > s.left && b.left < s.right && b.bottom > s.top && b.top < s.bottom; }); })()");
    assert.ok(some, 'some of the city stays on the sheet');
    assert.ok(!(await v.seen('.about')), 'a drag is not a click');
    for (let i = 0; i < 12; i++) await v.click('Smaller');
    assert.ok(Math.abs(await wide() - before) < 0.5, 'and back to the whole city');
    assert.equal(await v.eval("eyes.find('Smaller').getAttribute('aria-disabled')"), 'true');
  });
  test('two fingers bring the map closer, what lies between them stays there, and lifting them is no tap', async () => {
    await v.size(390, 844, { touch: true });
    await v.at('map');
    const house = async () => { const b = await v.eval("eyes.box(document.querySelector('.sheet .door[data-lot=\"corner-n-e\"] .house'))"); return { x: b.left + b.width / 2, y: b.top + b.height / 2, wide: b.width }; };
    const touch = (type, ...points) => v.page.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const { x, y, wide } = await house();
    await touch('touchStart', [x - 30, y], [x + 30, y]);
    for (let i = 1; i <= 10; i++) await touch('touchMove', [x - 30 - i * 3, y], [x + 30 + i * 3, y]);
    await touch('touchEnd');
    await v.wait(40);
    const after = await house();
    assert.ok(Math.abs(after.wide / wide - 2) < 0.02, `twice as far apart, ${(after.wide / wide).toFixed(2)} times as large`);
    assert.ok(Math.hypot(after.x - x, after.y - y) < 8, `the house stayed between the fingers: ${JSON.stringify(after)}`);
    assert.ok(!(await v.seen('.about')));
    assert.equal(await v.eval('visualViewport.scale'), 1, 'the map grows, not the whole window');
    await v.size(1440, 900);
  });
  test('names on the map do not lie on each other, at any scale and size', async () => {
    for (const [w, h, touch] of [[1440, 900, false], [2560, 1440, false], [390, 844, true]]) {
      await v.size(w, h, { touch });
      await v.at('map');
      for (let i = 0; i < 5; i++) {
        // Two names at 45 degrees overlap when their centre lines are closer than a letter is high and their lengths meet.
        const hits = await v.eval(`(() => {
          const names = [...document.querySelectorAll('.sheet .names text:not(.away):not(.street):not(.year)')].map((t) => { const m = t.getCTM(), b = t.getBBox(), at = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; const y = b.y + b.height / 2; return { name: t.textContent, a: at(b.x, y), b: at(b.x + b.width, y), tall: b.height }; });
          const near = (p, q) => { let least = Infinity; for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) { const s = i / 24, t = j / 24; least = Math.min(least, Math.hypot(p.a[0] + (p.b[0] - p.a[0]) * s - q.a[0] - (q.b[0] - q.a[0]) * t, p.a[1] + (p.b[1] - p.a[1]) * s - q.a[1] - (q.b[1] - q.a[1]) * t)); } return least; };
          const out = []; names.forEach((p, i) => names.slice(i + 1).forEach((q) => { const d = near(p, q); if (d < 11) out.push(p.name + ' / ' + q.name + ' ' + d.toFixed(1)); })); return out; })()`);
        assert.deepEqual(hits, [], `${w}x${h}, step ${i}`);
        await v.click('Larger').catch(() => {});
      }
    }
    await v.size(1440, 900);
  });
  test('the whole city lies on the sheet with all its names, clear of the heading, and the scale beside the houses', async () => {
    for (const [w, h] of [[1280, 720], [1440, 900], [1728, 1080], [2560, 1440]]) {
      await v.size(w, h);
      await v.at('map');
      const { names, out, under } = await v.eval(`(() => {
        const sheet = eyes.box(document.querySelector('.sheet')), low = eyes.box(document.querySelector('.map header')).bottom;
        const ends = (t) => { const m = t.getScreenCTM(), b = t.getBBox(), y = b.y + b.height / 2; return [b.x, b.x + b.width].map((x) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]); };
        const shown = [...document.querySelectorAll('.sheet .names text:not(.away)')], line = eyes.box(document.querySelector('.scale path'));
        const houses = [...document.querySelectorAll('.sheet .house')].map((n) => eyes.box(n));
        return { names: shown.length, out: shown.filter((t) => ends(t).some(([x, y]) => x < sheet.left + 8 || x > sheet.right - 8 || y < low - 1 || y > sheet.bottom - 8)).map((t) => t.textContent),
          under: houses.filter((b) => b.right > line.left && b.left < line.right && b.bottom > line.top && b.top < line.bottom).length };
      })()`);
      assert.ok(names > 30, `${w}x${h}: ${names} names`);
      assert.deepEqual([out, under], [[], 0], `${w}x${h}`);
    }
    await v.size(1440, 900);
  });
  test('the sign for a house without a door is hatched as densely as the houses, at every size of the plan', async () => {
    await v.at('map');
    // One line of the hatching to the next, in pixels: the pattern's own size, times its scale, times the scale of what it fills.
    const step = (css) => v.eval(`(() => {
      const n = document.querySelector('${css}'), p = document.querySelector(getComputedStyle(n).fill.match(/#[\\w-]+/)[0]), drawn = p.href.baseVal ? document.querySelector(p.href.baseVal) : p;
      return Math.round(100 * drawn.width.baseVal.value * (p.patternTransform.baseVal.consolidate()?.matrix.a ?? 1) * n.getScreenCTM().a) / 100;
    })()`);
    for (const larger of [0, 3]) {
      for (let i = 0; i < larger; i++) await v.click('Larger');
      assert.deepEqual([await step('.sheet .quiet'), await step('.sign.quiet rect')], [4, 4], `${larger} times larger`);
    }
  });
  test('whichever door is chosen, its slip hides neither the door nor half a corner of the map', async () => {
    const corners = () => v.eval("Object.entries({ compass: '.map .compass', legend: '.map .inset:first-child', scale: '.map .inset:last-child' }).filter(([, css]) => eyes.seen(document.querySelector(css))).map(([name]) => name)");
    // What can be seen at first, and what has to step aside for one door or another. (On a small or low window the legend would cover the plan and is left out.)
    for (const [w, h, touch, first, stepAside] of [[1440, 900, false, 'compass legend scale', 'compass legend'], [1280, 720, false, 'compass legend scale', 'compass legend scale'], [900, 520, false, 'compass legend scale', 'compass legend scale'], [844, 390, true, 'compass scale', 'compass scale'], [390, 844, true, 'compass scale', '']]) {
      await v.size(w, h, { touch });
      await v.at('map');
      assert.deepEqual(await corners(), first.split(' '), `${w}x${h}`);
      const seen = await v.eval(`(() => {
        const about = document.querySelector('.about'), meet = (a, b) => a.left + 1 < b.right && b.left + 1 < a.right && a.top + 1 < b.bottom && b.top + 1 < a.bottom, wrong = [], aside = new Set();
        const doors = [...document.querySelectorAll('.map button[data-lot]')], choose = (door) => { door.focus(); door.click(); };
        let pushy = null;
        for (const door of doors) {
          choose(door);
          const slip = eyes.box(about), say = (what) => wrong.push(door.getAttribute('aria-label') + ' ' + what);
          if (!eyes.seen(about)) say('has no slip');
          if (meet(slip, eyes.box(document.querySelector('.sheet .door.chosen .house')))) say('is covered by its own slip');
          for (const name of ${JSON.stringify(first.split(' '))}) {
            const corner = document.querySelector({ compass: '.map .compass', legend: '.map .inset:first-child', scale: '.map .inset:last-child' }[name]);
            if (!eyes.seen(corner)) { aside.add(name); pushy = door; } else if (meet(slip, eyes.box(corner))) say('covers half of the ' + name);
          }
        }
        if (pushy) choose(pushy); // the last one has something to give back
        return { doors: doors.length, wrong, aside: [...aside].sort().join(' ') };
      })()`);
      assert.ok(seen.doors > 30);
      assert.deepEqual([seen.wrong, seen.aside], [[], stepAside], `${w}x${h}`);
      await v.press('Escape');
      assert.deepEqual([await corners(), await v.panel()], [first.split(' '), 'map'], `${w}x${h}: back again`);
    }
    await v.size(1440, 900);
  });
  test('in a crowd every person is a dot, and a name stands where nothing else does', async () => {
    const crowd = `demo.ui.people(Array.from({ length: 40 }, (_, i) => ({ id: 'p' + i, name: ['Orla', 'Teo Brandt', 'Maximiliane von Habsburg', 'Jo', ''][i % 5], x: i < 25 ? Math.sin(i * 2.4) * (3 + i / 2) : (i - 32) * 13, z: i < 25 ? Math.cos(i * 2.4) * (3 + i / 2) : i % 2 ? 7.5 : -7.5 })))`;
    for (const [w, h, touch] of [[1440, 900, false], [390, 844, true]]) {
      await v.size(w, h, { touch });
      await v.at('map');
      await v.eval(crowd);
      const names = [];
      for (let step = 0; step < 4; step++) {
        const seen = await v.eval(`(() => {
          const sheet = eyes.box(document.querySelector('.sheet')), box = (n) => { const b = eyes.box(n); return { name: n.textContent, left: b.left, right: b.right, top: b.top + b.height * .25, bottom: b.bottom - b.height * .25 }; };
          const names = eyes.all('.others text').map(box), dots = [...document.querySelectorAll('.others circle')].map(box), streets = eyes.all('.sheet .street').map(box);
          const meet = (a, b) => a !== b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          return { names: names.length, dots: dots.length, hits: names.flatMap((n) => [...names, ...dots, ...streets].filter((o) => meet(n, o)).map((o) => n.name + ' / ' + (o.name || 'a dot'))), out: names.filter((n) => n.left < sheet.left || n.right > sheet.right).map((n) => n.name) };
        })()`);
        assert.deepEqual([seen.hits, seen.out, seen.dots], [[], [], 40], `${w}x${h}, step ${step}`);
        names.push(seen.names);
        if (step < 3) await v.click('Larger');
      }
      if (!touch) assert.ok(names[0] >= 8 && names[2] > names[0], `a larger map has room for more names: ${names}`);
    }
    await v.size(1440, 900);
    await v.at('map');
    await v.eval("demo.ui.people([{ id: 'far', name: 'Maximiliane von Habsburg', x: 130, z: 7 }])");
    assert.ok(await v.eval("eyes.seen(document.querySelector('.others text')) && eyes.box(document.querySelector('.others text')).right < eyes.box(document.querySelector('.others circle')).left"), 'at the edge of the sheet the name stands on the other side of the dot');
    await v.eval(crowd);
    assert.match(await v.eval("document.querySelector('.map .unseen').textContent"), /^40 other people are in the city: Orla, Teo Brandt, .* and more\.$/);
  });
  test('people, the way you go and new houses appear while the map lies there', async () => {
    await v.at('map');
    assert.deepEqual(await v.eval("[...document.querySelectorAll('.others text')].map((t) => t.textContent)"), ['Orla', 'Teo Brandt', 'Somebody', 'Maud Ito']);
    await v.eval("demo.ui.people([{ id: 'p9', name: 'Ada', x: 3, z: 3 }])");
    assert.deepEqual(await v.eval("[...document.querySelectorAll('.others text')].map((t) => t.textContent)"), ['Ada']);
    await v.eval("demo.ui.town({ line: null })");
    assert.equal(await v.eval("document.querySelector('.route').getAttribute('d')"), '');
    const doors = await v.eval("document.querySelectorAll('.doors button').length");
    await v.eval("demo.ui.town({ built: [], visited: [], line: null })");
    assert.equal(await v.eval("document.querySelectorAll('.doors button').length"), doors - 4);
    assert.equal(await v.eval("document.querySelectorAll('.sheet .visited').length"), 0);
  });
  test('the lines that lie on the pavement are on the map as well, purple to where one has been', async () => {
    await v.at('map');
    const drawn = () => v.eval("Object.fromEntries([...document.querySelectorAll('.sheet .thread')].map((t) => [t.classList.contains('visited') ? 'visited' : 'new', t.getAttribute('d')]))");
    assert.deepEqual(await drawn(), {});
    const web = [{ lot: 'corner-n-e', points: [{ x: 3, z: -9 }, { x: 12, z: -20 }] }, { lot: 'com-left-01', points: [{ x: 10, z: 0.5 }, { x: 30, z: 0.5 }, { x: 30, z: -8 }] }];
    await v.eval(`demo.ui.town({ visited: ['corner-n-e'], web: ${JSON.stringify(web)} })`);
    assert.deepEqual(await drawn(), { visited: 'M3 -9L12 -20', new: 'M10 0.5L30 0.5L30 -8' });
    await v.eval("demo.ui.town({ visited: [] })");
    assert.deepEqual(await drawn(), { new: 'M3 -9L12 -20M10 0.5L30 0.5L30 -8' });
  });
}
