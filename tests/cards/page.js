// Runs in the browser during tests/cards.test.mjs: hangs sheets up as elements and as canvases, and compares the two.
import { cardElement, drawCard, drawProfile, profileElement } from '../../src/web/cards.js';
import { PEOPLE, PICTURES, SAMPLES } from '../../src/web/demo/samples.js';

const imageUrl = (url) => { const file = url.match(/^https:\/\/pictures\.example\/(.+)$/)?.[1]; return `data:image/svg+xml,${encodeURIComponent(PICTURES[file] ?? '')}`; };
const known = (id) => SAMPLES.find((p) => p.id === `sample-${id}`), hung = [];
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
window.followed = [];

/** Hangs up a post by the name of a sample, or one that is given, or a person by number. `from`: how wide it is at first. */
window.hang = async (what, width, height, { compare = true, from = width } = {}) => {
  const person = typeof what === 'number', thing = person ? PEOPLE[what] : typeof what === 'string' ? known(what) : what;
  const box = document.createElement('div'), element = (person ? profileElement : cardElement)(thing, { onLink: (url) => window.followed.push(url), imageUrl }), sheet = { box, element };
  const resize = (w) => Object.assign(box.style, { width: `${w}px`, height: `${(height * w) / width}px` });
  box.style.cssText = 'position:relative;flex:none;contain:strict';
  resize(from);
  box.append(element);
  document.body.append(box);
  hung.push(sheet); // at once: sheets that are hung up at the same time keep their order
  if (from !== width) { await pause(120); resize(width); }
  if (compare) sheet.canvas = await (person ? drawProfile : drawCard)(thing, { width, height, scale: devicePixelRatio, imageUrl });
  await pause(120); // the pictures of the element, and one more look at its size
  return { text: element.textContent, wide: sheet.canvas?.width, high: sheet.canvas?.height };
};
window.clear = () => { hung.splice(0); document.body.replaceChildren(); window.followed.length = 0; };

/** Where things stand on the first sheet, and whether they are still the ones of the first look. Lines are measured in widths of the
 *  sheet. Boxes are its thin lines and pictures; the loose ones stand between two pixels or are thinner than one. */
window.look = () => {
  const { element } = hung[0], images = [...element.querySelectorAll('img')], home = element.getBoundingClientRect(), between = (v) => Math.abs(v - Math.round(v)) > 0.05;
  const { sheet, pictures } = (hung[0].before ??= { sheet: element.firstChild, pictures: images });
  const lines = [...element.querySelectorAll('span')].map((s) => s.getBoundingClientRect()), boxes = [...element.querySelectorAll('div > div, img')].map((b) => b.getBoundingClientRect());
  const loose = boxes.filter((b) => b.width < 0.95 || b.height < 0.95 || [b.x - home.x, b.right - home.x, b.y - home.y, b.bottom - home.y].some(between));
  return {
    left: lines.map((b) => b.x / home.width), wide: lines.map((b) => b.width / home.width), boxes: boxes.length, loose: loose.length,
    pictures: images.length, sameSheet: element.firstChild === sheet, samePictures: images.length === pictures.length && images.every((i) => pictures.includes(i)),
  };
};

/** How much elements and canvases differ in a picture of this page. mean: of all pixels, in per cent of the way from white to black;
 *  much: the share of pixels that are clearly different, in per cent; blue: how many have the full colour of a link, on the canvas
 *  and in the element. A line under a link that stands between two pixels is pale and has none. */
window.differ = async (screenshot) => {
  const shot = await createImageBitmap(await (await fetch(`data:image/png;base64,${screenshot}`)).blob()), k = devicePixelRatio;
  return hung.map(({ box, canvas }) => {
    const { x, y } = box.getBoundingClientRect(), { width: w, height: h } = canvas, other = new OffscreenCanvas(w, h).getContext('2d');
    other.drawImage(shot, x * k, y * k, w, h, 0, 0, w, h);
    const a = canvas.getContext('2d').getImageData(0, 0, w, h).data, b = other.getImageData(0, 0, w, h).data;
    const isBlue = (d, i) => d[i] < 6 && d[i + 1] < 6 && d[i + 2] > 232, blue = [0, 0];
    let sum = 0, much = 0, ink = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
      sum += d; much += d > 96; ink += a[i + 1] < 128; blue[0] += isBlue(a, i); blue[1] += isBlue(b, i);
    }
    return { mean: (sum / (w * h) / 255) * 100, much: (much / (w * h)) * 100, ink: (ink / (w * h)) * 100, blue };
  });
};
window.ready = true;
