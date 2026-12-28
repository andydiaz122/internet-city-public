// What the sound costs while it runs for real, in percent of one core: processor time of the page and of Chrome's audio process, with the
// sound and without it. Chrome's other processes do nothing for it.
//   node src/audio/lab/load.mjs [--seconds 20] [--soak MINUTES]
import { openLab } from './render.mjs';

const opt = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : Number(process.argv[i + 1]); };
const seconds = opt('seconds', 20), soak = opt('soak', 0), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const lab = await openLab();
const { page, browser } = lab;

async function measure(label, setup, long = seconds) {
  if (setup) await page.eval(setup);
  await wait(3500); // the sounds that are made at the beginning are not part of the steady state
  const cpu = async () => (await browser.send('SystemInfo.getProcessInfo')).processInfo;
  const from = await cpu(), t0 = performance.now();
  await wait(long * 1000);
  const to = await cpu(), span = (performance.now() - t0) / 1000, each = {};
  for (const p of to) { const before = from.find((q) => q.id === p.id); each[p.type] = (each[p.type] || 0) + ((p.cpuTime - (before?.cpuTime || 0)) / span) * 100; }
  const all = (each.renderer || 0) + (each['audio.mojom.AudioService'] || 0), state = await page.eval('sound ? { state: sound.state, voices: sound.engine?.space.count ?? 0, time: sound.engine?.context.currentTime ?? 0 } : null');
  console.log(label.padEnd(34), `${all.toFixed(2)} %`.padStart(8), `page ${(each.renderer || 0).toFixed(2)}, audio ${(each['audio.mojom.AudioService'] || 0).toFixed(2)}`, JSON.stringify(state));
  return all;
}
try {
  // The page does what the city does: update() eight times a second, a step now and then.
  await page.eval(`window.sound = null; window.pace = 0; window.where = { x: 60, z: 7, place: 'com' }; window.last = 0; window.stepped = 0;
    window.loop = (t) => { requestAnimationFrame(loop); if (!sound) return; if (pace && t - stepped > pace) { stepped = t; sound.step('stone', pace < 350 ? 6.2 : 2.5); }
      if (t - last > 120) { last = t; sound.update({ position: { x: where.x + Math.sin(t / 9000) * 20, y: 0.15, z: where.z }, heading: t / 7000, place: where.place, speed: pace ? 2.5 : 0, inside: false }); } }; requestAnimationFrame(loop); true`);
  const base = await measure('page without sound', null);
  await page.eval('(async () => { window.sound = lab.createSound({ seed: "load" }); return sound.start(); })()');
  const standing = await measure('standing in .com Street', '1');
  const line = await measure('standing on The Timeline', 'where = { x: 3, z: -60, place: "timeline" }; 1');
  const walking = await measure('walking there', 'pace = 420; 1');
  const running = await measure('running there', 'pace = 320; 1');
  const off = await measure('sound off', 'sound.set({ on: false }); 1');
  const again = await measure('on again, running', 'sound.set({ on: true }); 1');
  console.log(`\nthe sound itself: standing ${(standing - base).toFixed(2)} %, on The Timeline ${(line - base).toFixed(2)} %, walking ${(walking - base).toFixed(2)} %, running ${(running - base).toFixed(2)} %, off ${(off - base).toFixed(2)} %, on again ${(again - base).toFixed(2)} %`);
  if (soak) {
    await wait(soak * 60000);
    const late = await measure(`running, ${soak} minutes later`, '1');
    console.log(`after ${soak} minutes: ${(late - base).toFixed(2)} %`, await page.eval('({ heap: performance.memory?.usedJSHeapSize / 1e6 })'));
  }
  const errors = page.errors();
  if (errors.length) console.error('errors', errors);
} finally { await lab.close(); }
