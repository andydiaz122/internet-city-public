// Where the time of a frame goes. Run it alone: other programs that draw make every number worse.
//   npm run speed                         frame times on every street, and what the scene is made of
//   npm run speed -- --size 2560x1440     --dpr 2   --what   (also: how much each kind of thing costs, by leaving it out)
import { openCity, sleep } from './play.mjs';

const argv = process.argv.slice(2);
const opt = (name, usual) => { const i = argv.indexOf(`--${name}`); return i < 0 ? usual : argv[i + 1]; };
const size = opt('size', '2560x1440').split('x').map(Number), dpr = Number(opt('dpr', 1));
const PLACES = {
  square: [[0.4, 1.9, 17], [0, 2.4, -20], 55], timeline: [[-7.6, 1.8, -34], [-6, 2.2, -90], 55], 'timeline, far end': [[7.6, 1.8, -120], [6, 2.2, -60], 55],
  '.com': [[34, 1.8, 7.8], [90, 2.2, 6], 55], '.org': [[-34, 1.8, 7.8], [-90, 2.2, 6], 55], localhost: [[7.6, 1.8, 34], [6, 2.2, 90], 55],
};

/** What kind of thing a mesh is, by the names its builders gave it. */
const KINDS = `((mesh) => { for (let o = mesh, names = []; o; o = o.parent) { names.push(o.name); if (!o.parent || o.parent.type === 'Scene') return names.reverse().filter(Boolean).slice(0, 2).join('/').replace(/[-:][a-z]*-?\\d.*$/i, '') || o.type; } })`;

const city = await openCity({ size, dpr, uncapped: true });
try {
  await sleep(2500);
  const made = await city.ev(`(() => { const kind = ${KINDS}, all = {}; city.engine.scene.traverse((m) => { if (!m.isMesh || !m.geometry) return; const g = m.geometry, n = (g.index ? g.index.count : g.attributes.position?.count || 0) / 3 * (m.isInstancedMesh ? m.count : 1); const k = kind(m), a = all[k] ||= { meshes: 0, triangles: 0, casting: 0 }; a.meshes++; a.triangles += n; if (m.castShadow) a.casting += n; }); return Object.entries(all).sort((a, b) => b[1].triangles - a[1].triangles).map(([k, a]) => [k, a.meshes, Math.round(a.triangles), Math.round(a.casting)]); })()`);
  console.log('what the scene is made of            meshes   triangles   casting shadows');
  for (const [k, n, t, c] of made.slice(0, 24)) console.log(`  ${k.slice(0, 32).padEnd(34)}${String(n).padStart(6)}${t.toLocaleString('en').padStart(13)}${c.toLocaleString('en').padStart(13)}`);

  const measure = async (ms = 1500) => { await city.ev('city.engine.frameTimes.length = 0, 1'); await sleep(ms); return city.ev('city.engine.stats()'); };
  const line = (name, s) => console.log(`  ${name.padEnd(34)}${String(s.msMean).padStart(6)} ms   95%: ${String(s.ms95).padStart(5)} ms   ${s.draws} draws   ${(s.triangles / 1e6).toFixed(1)} M triangles`);
  console.log(`\nframe times at ${size.join(' x ')}, ${dpr} pixel(s) per point`);
  for (const [name, view] of Object.entries(PLACES)) { await city.ev(`city.look(${JSON.stringify(view)}), 1`); await sleep(700); line(name, await measure()); }

  if (argv.includes('--what')) {
    await city.ev(`city.look(${JSON.stringify(PLACES[opt('at', 'timeline')])}), 1`);
    console.log(`\nwithout one kind of thing (${opt('at', 'timeline')})`);
    line('everything', await measure());
    for (const [k] of made.slice(0, 14)) {
      await city.ev(`(() => { const kind = ${KINDS}; window.__off = []; city.engine.scene.traverse((m) => { if (m.isMesh && m.visible && kind(m) === ${JSON.stringify(k)}) { m.visible = false; __off.push(m); } }); })()`);
      line(`no ${k}`, await measure(1100));
      await city.ev('__off.forEach((m) => { m.visible = true; }), 1');
    }
    for (const [name, off, on] of [['no shadows', "city.engine.scene.traverse((o) => { if (o.isLight && o.castShadow) { o.castShadow = false; (window.__lights ||= []).push(o); } })", "__lights.forEach((o) => { o.castShadow = true; })"]]) { await city.ev(`${off}, 1`); await sleep(500); line(name, await measure(1100)); await city.ev(`${on}, 1`); }
  }
} finally { await city.close(); }
