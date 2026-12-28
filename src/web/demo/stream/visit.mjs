// A visitor in front of the demo's shop window, for the tests and for measuring: a Chrome of its own opens the demo and
// finds places of the page on the screen, through the perspective.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from '../../../../tools/browser.mjs';
import { serveDemo } from './serve.mjs';

// Things the visitor's Chrome does beside showing the page. Its updater, a program of its own, starts after 20 s, keeps
// our error output open, and a test would then hang for minutes after it has ended.
const NOT_NOW = ['--disable-updater-scheduler', '--disable-platform-accessibility-integration', '--disable-features=MacAppCodeSignClone'];
const ENDED = ['SIGINT', 'SIGTERM', 'SIGHUP'];

/** @param {{url:string, policy?:object, gpu?:boolean, prepare?:string, steady?:number}} o  prepare: runs in the visitor's page before anything else; steady: see demo.js
 *  @returns {Promise<object>} page: from tools/browser.mjs; place(x, y): where a spot of the shown page is on the screen; close() */
export async function visitDemo({ url, policy, gpu = false, prepare = '', steady = '' }) {
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'internet-city-demo-cache-'));
  let city = null, chrome = null, closing = null;
  async function shut() {
    for (const signal of ENDED) process.off(signal, leave);
    await chrome?.then((started) => started.close(), () => {});
    await city?.close();
    fs.rmSync(cacheDir, { recursive: true, force: true, maxRetries: 5 });
  }
  const close = () => (closing ??= shut());
  // When this program is ended from outside, its Chrome would otherwise go on for ever.
  const leave = () => close().finally(() => process.exit(1));
  for (const signal of ENDED) process.once(signal, leave);
  try {
    city = await serveDemo({ policy, cacheDir });
    chrome = launch({ gpu, width: 1400, height: 940, args: NOT_NOW });
    const page = await (await chrome).open('about:blank');
    if (prepare) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: prepare });
    await page.send('Page.navigate', { url: `${city.entry}&url=${encodeURIComponent(url)}&steady=${steady}` });
    await page.until('window.demo?.stream && demo.stream.info.state !== "loading"', 65_000);
    const place = (x, y) => page.eval(`(() => {
      const spot = document.createElement('i');
      spot.style.cssText = 'position:absolute;width:0;height:0;left:${x}px;top:${y}px';
      demo.stream.element.append(spot);
      const { x: left, y: top } = spot.getBoundingClientRect();
      spot.remove();
      return { x: left, y: top };
    })()`);
    return { page, place, close };
  } catch (error) {
    await close();
    throw error;
  }
}
