// Renderer, camera, frame loop and the layer of live web pages behind the canvas.
import { PCFShadowMap, PerspectiveCamera, Scene, Timer, WebGPURenderer } from 'three/webgpu';
import { Cutout } from './cutout.js';
import { createPipeline } from './pipeline.js';
import { createPress } from './press.js';
import { createReplay } from './replay.js';
import { createSky } from './sky.js';

const LAYER = 'position:fixed;inset:0;width:100%;height:100%;overflow:hidden';

/** @param {{parent?:HTMLElement, scale?:number, maxPixelRatio?:number, cutoutCount?:number}} o */
export async function createEngine({ parent = document.body, scale = 1, maxPixelRatio = 2, cutoutCount = 2 } = {}) {
  const pages = document.createElement('div');
  pages.id = 'pages';
  pages.style.cssText = LAYER;
  parent.append(pages);

  const renderer = new WebGPURenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  await renderer.init();
  const press = createPress(renderer);
  const canvas = renderer.domElement;
  canvas.id = 'world';
  canvas.style.cssText = `${LAYER};touch-action:none;outline:none`;
  parent.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.08, 900);
  camera.position.set(0, 1.7, 8);
  scene.add(camera);
  const cutouts = Array.from({ length: cutoutCount }, () => new Cutout(pages));
  const sky = await createSky({ renderer, scene, press });
  const pipeline = createPipeline({ renderer, scene, camera, cutouts, press, scale });

  const size = { width: 1, height: 1 };
  let awakeUntil = 0;
  function resize() {
    size.width = Math.max(1, window.innerWidth);
    size.height = Math.max(1, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    renderer.setSize(size.width, size.height, false);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    awakeUntil = performance.now() + 900;
  }
  window.addEventListener('resize', resize);
  resize();

  const updates = new Set();
  const timer = new Timer();
  let odd = false;
  const engine = {
    renderer, scene, camera, canvas, pages, cutouts, sky, pipeline, press, size,
    replay: createReplay({ renderer, scene, camera }),
    frame: 0,
    /** When the browser last asked for a picture. Long pauses between them mean that the chip has too much to do, whoever is to blame. */
    frameTimes: [],
    /** true: every second picture is enough, because somebody reads a page and the street is only seen beside it. */
    calm: false,
    /** true: the last picture stays up and the graphics chip is free for the page somebody is using. The world itself goes on. */
    resting: false,
    wake(ms = 700) { awakeUntil = performance.now() + ms; },
    /** Register fn(dt, elapsed, real); returns a function that removes it. `dt` is never more than a tenth of a second, so that nobody
     *  walks through a wall on a slow computer; `real` is the time that truly went by, for things that must end on time. */
    onUpdate(fn) { updates.add(fn); return () => updates.delete(fn); },
    renderFrame(now) {
      engine.frameTimes.push(now);
      if (engine.frameTimes.length > 121) engine.frameTimes.shift();
      const awake = now <= awakeUntil;
      odd = !odd;
      if (engine.calm && odd && !awake) return;
      timer.update(now);
      const real = Math.min(timer.getDelta(), 1), dt = Math.min(real, 0.1);
      const elapsed = timer.getElapsed();
      for (const fn of updates) fn(dt, elapsed, real);
      sky.update(dt, elapsed);
      camera.updateMatrixWorld();
      for (const cutout of cutouts) cutout.update(camera, size.width, size.height);
      if (engine.resting && !awake) { engine.frameTimes.length = 0; return; }
      pipeline.render();
      engine.frame++;
    },
    start() { renderer.setAnimationLoop((now) => engine.renderFrame(now)); },
    stop() { renderer.setAnimationLoop(null); },
    stats() {
      const t = engine.frameTimes;
      const gaps = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b);
      const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
      return {
        fps: Math.round(1000 / mean), msMean: +mean.toFixed(1), ms95: +(gaps[Math.floor(gaps.length * 0.95)] || 0).toFixed(1),
        draws: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles,
      };
    },
  };
  return engine;
}
