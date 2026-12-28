// How does the private browser feel? Measures, in a real Chrome and through the whole way there and back, the time from a
// click or a key to the frame that shows the changed picture, and pictures per second while a page scrolls.
//   node src/web/demo/stream/measure.mjs [https://a.site/] [--gpu]
// Without an address: a test page on this computer. With --gpu it waits for a turn on the graphics chip, as in the city.
import os from 'node:os';
import { pretendInternet } from '../../../../tests/localBrowser/internet.mjs';
import { sleep } from '../../../../tools/browser.mjs';
import { visitDemo } from './visit.mjs';

/** Runs in the visitor's page before anything else: writes down when each picture was drawn, and the colour of one spot. */
function takeNotes() {
  const spot = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }), { transferFromImageBitmap } = ImageBitmapRenderingContext.prototype;
  const notes = { pictures: [], events: [], at: [450, 840] }; // a place in the picture, in real pixels
  window.notes = notes;
  ImageBitmapRenderingContext.prototype.transferFromImageBitmap = function draw(bitmap) {
    if (bitmap) spot.drawImage(bitmap, ...notes.at, 1, 1, 0, 0, 1, 1);
    transferFromImageBitmap.call(this, bitmap);
    const picture = { time: performance.now(), shown: Infinity, colour: [...spot.getImageData(0, 0, 1, 1).data] };
    notes.pictures.push(picture);
    requestAnimationFrame(() => { picture.shown = performance.now(); });
  };
  for (const type of ['mouseup', 'keydown']) addEventListener(type, (e) => notes.events.push({ type, time: e.timeStamp }), true);
}
const middle = (list, part = 0.5) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))];
const round = (n) => Math.round(n * 10) / 10;

const gpu = process.argv.includes('--gpu'), site = process.argv.slice(2).find((word) => word !== '--gpu'), net = site ? null : await pretendInternet();
const began = performance.now();
const { page, place, close } = await visitDemo({ url: site || 'http://a.example.net/workshop', policy: net?.policy, gpu, prepare: `(${takeNotes})()` });
try {
  if (await page.eval('demo.stream.info.state') !== 'ready') throw new Error(await page.eval('demo.stream.info.message'));
  console.log(`first picture after ${Math.round(performance.now() - began)} ms, with the start of both browsers`);
  await sleep(1500);

  if (!site) {
    /** Does something, waits for the spot to change its colour, says how long that took. */
    async function reaction(type, act) {
      const n = await page.eval('notes.events.length'), before = JSON.stringify(await page.eval('notes.pictures.at(-1).colour'));
      await act();
      // The same white is a little different in a rough and in a sharp picture, so only a clearly different colour counts.
      return page.eval(`new Promise((ok) => { const end = performance.now() + 4000; (function look() {
        const event = notes.events.slice(${n}).find((e) => e.type === '${type}'), picture = event && notes.pictures.find((p) => p.time > event.time && p.shown < Infinity && p.colour.some((c, i) => Math.abs(c - ${before}[i]) > 60));
        if (picture || performance.now() > end) ok(picture ? picture.shown - event.time : null); else setTimeout(look, 4); })(); })`);
    }
    const button = await place(100, 40);
    async function measure(name, times, type, act) {
      const took = [];
      for (let i = 0; i < times; i++) { took.push(await reaction(type, act)); await sleep(90 + Math.random() * 60); }
      const answered = took.filter((ms) => ms !== null), lost = took.length - answered.length;
      console.log(`${name} to changed picture: median ${round(middle(answered))} ms, 90 of 100 under ${round(middle(answered, 0.9))} ms, slowest ${round(Math.max(...answered))} ms${lost ? `, WITHOUT AN ANSWER: ${lost} of ${times}` : ''}`);
    }
    await measure('click', 40, 'mouseup', () => page.click(button.x, button.y));
    await measure('key', 40, 'keydown', () => page.key('Enter', 'Enter', 13)); // the button has the focus now
  }

  if (!site) { await page.eval('demo.stream.navigate("http://a.example.net/long")'); await page.until('demo.stream.info.title === "Long" && !demo.stream.info.loading'); await sleep(500); }
  const at = await place(640, 500), from = await page.eval('notes.pictures.length'), start = performance.now();
  // Like a trackpad: about 120 small steps a second, whether or not anybody keeps up.
  for (let i = 0; performance.now() - start < 4000; i++) { page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: at.x, y: at.y, deltaX: 0, deltaY: Math.floor(i / 120) % 2 ? -20 : 20 }).catch(() => {}); await sleep(8); }
  const seconds = (performance.now() - start) / 1000, times = (await page.eval(`notes.pictures.slice(${from}).map((p) => p.time)`));
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  console.log(`scrolling: ${round(times.length / seconds)} pictures per second, median gap ${round(middle(gaps))} ms, 95 of 100 under ${round(middle(gaps, 0.95))} ms, longest ${round(Math.max(...gaps))} ms`);
  console.log(`load of this computer: ${os.loadavg().map(round).join(' ')} on ${os.cpus().length} cores`);
} finally {
  await close();
  net?.close();
}
