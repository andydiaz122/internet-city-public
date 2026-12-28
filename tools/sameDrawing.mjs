// Is the recorded drawing (src/engine/replay.js) the same picture as the ordinary one? Holds the world still in several places
// and situations, draws it both ways and compares.   node tools/sameDrawing.mjs [--out DIR]
import fs from 'node:fs';
import { openCity, sleep } from './play.mjs';

const MOST = 1; // per cent of the pixels that may differ clearly: the softened edges are never quite alike
const at = process.argv.indexOf('--out'), out = at > 0 ? process.argv[at + 1] : null;
if (out) fs.mkdirSync(out, { recursive: true });

const city = await openCity({ size: [1200, 760], uncapped: true });
const { ev, page } = city;
let failed = 0;

await ev(`(() => {
  const { engine } = city, usual = engine.renderFrame;
  let still = false, copy = null;
  engine.renderFrame = (now) => {
    if (!still) { usual.call(engine, now); return; }
    engine.pipeline.render();
    engine.frame++;
    if (copy) { const { width, height } = engine.canvas, c = new OffscreenCanvas(width, height).getContext('2d'); c.drawImage(engine.canvas, 0, 0); copy(c.getImageData(0, 0, width, height).data); copy = null; }
  };
  const drawn = async (pictures) => { const end = engine.frame + pictures; while (engine.frame < end) await new Promise((ok) => setTimeout(ok, 5)); return new Promise((ok) => { copy = ok; }); };
  window.__compare = async () => {
    still = true;
    const played = await drawn(70);
    engine.replay.stop();
    const direct = await drawn(70);
    engine.replay.start();
    await drawn(20);
    still = false;
    let clearly = 0;
    for (let i = 0; i < played.length; i += 4) if (Math.max(Math.abs(played[i] - direct[i]), Math.abs(played[i + 1] - direct[i + 1]), Math.abs(played[i + 2] - direct[i + 2])) > 32) clearly++;
    return +((clearly / (played.length / 4)) * 100).toFixed(2);
  };
})(), 1`);

async function compare(what) {
  const share = await ev('__compare()'), good = share <= MOST;
  if (!good) failed++;
  if (out) await page.shot(`${out}/${what.replaceAll(' ', '-')}.jpg`);
  console.log(`${good ? 'same     ' : 'DIFFERENT'} ${what.padEnd(28)} ${share} % of the pixels`);
}
const look = (view) => ev(`city.look(${JSON.stringify(view)}), 1`);
const size = async (width, height) => { await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(700); };

try {
  await sleep(1500);
  await compare('the square');
  // A long way in one step: everything that hangs on the camera has to follow, the shadow maps above all.
  await look([[7.6, 1.8, -120], [6, 2.2, -60], 55]); await sleep(900);
  await compare('far down The Timeline');
  await look([[34, 1.8, 7.8], [90, 2.2, 6], 55]); await sleep(900);
  await compare('.com Street');
  await size(1000, 700);
  await compare('in a smaller window');
  await ev('city.engine.pipeline.setScale(0.6), 1'); await sleep(400);
  await compare('with fewer pixels');
  await look(null);
  await ev("window.__trip = city.travel.raise({ key: 'new.example.com', kind: 'site', url: 'https://new.example.com/', name: 'A New House', via: 'outside', reason: 'only here to rise' }), 1");
  await page.until('city.additions.rising', 5000);
  await sleep(1300);
  await compare('while a house rises');
  await ev('__trip.then(() => 1)'); await sleep(1500);
  await compare('when it stands');
  await ev('city.additions.remove([...city.additions.standing.values()][0]), 1'); await sleep(2500);
  await compare('when it is gone');
  const complaints = city.problems().filter((t) => /WebGPU|GPUValidation|exception/i.test(t));
  if (complaints.length) { failed++; console.log(complaints.join('\n')); }
} finally { await city.close(); }
process.exitCode = failed ? 1 : 0;
