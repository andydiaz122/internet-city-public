// The Picture House: films from YouTube, always shown by YouTube's own player in its frame. Between films a programme hangs in the window.
import { imageUrl } from './api.js';
import { h, link } from './papers.js';

/** [year, number, title, what it is]. Each was checked with YouTube's own oEmbed interface on 2026-12-23. */
export const FILMS = [
  [1968, 'yJDv-zdhzMY', 'The Mother of All Demos', 'Douglas Engelbart shows the mouse, the window and the link'],
  [2005, 'jNQXAC9IVRw', 'Me at the zoo', 'The first film on YouTube'],
  [2006, 'dMH0bHeiRNg', 'Evolution of Dance', 'Judson Laipply'],
  [2007, 'EwTZ2xpQwpA', 'Chocolate Rain', 'Tay Zonday'],
  [2007, '_OBlgSz8sSM', 'Charlie bit my finger', 'Ouch, Charlie'],
  [2007, 'J---aiyznGQ', 'Keyboard Cat', 'The original'],
  [2007, 'MnrJzXM7a6o', 'Introducing the iPhone', 'Steve Jobs on stage'],
  [2009, 'dQw4w9WgXcQ', 'Never Gonna Give You Up', 'You know the rules'],
  [2010, 'OQSNhk5ICTI', 'Double Rainbow', 'All the way'],
  [2012, '9bZkp7q19f0', 'Gangnam Style', 'PSY'],
  [2017, 'aircAruvnKk', 'But what is a neural network?', '3Blue1Brown'],
];

/** The film an address leads to, as { id, from } with the second it starts at, or null. */
export function filmOf(address) {
  let url;
  try { url = new URL(address); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music)\./, ''), [first, second] = url.pathname.split('/').filter(Boolean);
  const tube = host === 'youtube.com' || host === 'youtube-nocookie.com';
  const id = host === 'youtu.be' ? first : tube && first === 'watch' ? url.searchParams.get('v') : tube && ['shorts', 'live', 'embed'].includes(first) ? second : null;
  return /^[\w-]{11}$/.test(id || '') ? { id, from: secondsOf(url.searchParams.get('t') || url.searchParams.get('start')) } : null;
}
/** "90", "90s", "1m30s" or "1h2m3s" */
function secondsOf(text) {
  const [, hours, minutes, seconds] = String(text || '').match(/^(?:(\d{1,2})h)?(?:(\d{1,3})m)?(?:(\d{1,6})s?)?$/) || [];
  return (hours || 0) * 3600 + (minutes || 0) * 60 + Number(seconds || 0);
}

const poster = (id, size = 'mqdefault') => imageUrl(`https://i.ytimg.com/vi/${id}/${size}.jpg`);
async function pictureFrom(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** What hangs in the window while a film plays. YouTube's player only works when it may know which page it plays on. */
export function filmContent({ id, from = 0 }, { anySite = false } = {}) {
  const known = FILMS.find((f) => f[1] === id), address = `https://www.youtube.com/watch?v=${id}${from ? `&t=${from}s` : ''}`;
  return {
    url: anySite ? address : `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1${from ? `&start=${from}` : ''}`,
    address,
    title: known?.[2] || 'A film', via: 'live', years: false, referrer: 'strict-origin', sound: true, waits: true,
    async picture(width, height) {
      const [canvas, pen] = blank(width, height, '#000'), image = await pictureFrom(poster(id, 'hqdefault'));
      const k = Math.max(width / image.width, height / (image.height * 0.75)); // the bars above and below stay outside
      pen.drawImage(image, (width - image.width * k) / 2, (height - image.height * k) / 2, image.width * k, image.height * k);
      return canvas;
    },
  };
}

// ---- the programme ----

/** Twelve fields: the first says where you are, the others are films. One set of numbers for the page and for its picture. */
function plan(width, height) {
  const edge = width * 0.045, gap = width * 0.022, columns = 4, rows = 3;
  const w = (width - 2 * edge - (columns - 1) * gap) / columns, tall = (height - 2 * edge - (rows - 1) * gap) / rows;
  const words = Math.max(34, Math.min(64, tall * 0.26)), size = words * 0.36;
  return { size, words, cells: Array.from({ length: columns * rows }, (_, i) => ({ x: edge + (i % columns) * (w + gap), y: edge + Math.floor(i / columns) * (tall + gap), w, h: tall, picture: tall - words })) };
}
const LETTERS = '"Times New Roman",Times,serif';
const ABOUT = 'Films from YouTube, shown by YouTube’s own player.';

function blank(width, height, colour) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d');
  pen.fillStyle = colour;
  pen.fillRect(0, 0, width, height);
  return [canvas, pen];
}

/** @param {{show:(text:string)=>Promise<{ok:boolean, message?:string}>}} o  show: plays an address, or looks for words */
export const programme = ({ show }) => ({
  title: 'The Picture House', url: 'https://www.youtube.com/', via: 'live', years: false,
  element() {
    const root = h('div', `position:absolute;inset:0;background:#fff;color:#000;font-family:${LETTERS};overflow:hidden;`);
    const lay = () => {
      const width = root.clientWidth || 1280, height = root.clientHeight || 800, { size, words, cells } = plan(width, height);
      root.replaceChildren(...cells.map((c, i) => {
        const at = `position:absolute;left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;`;
        return i ? film(FILMS[i - 1], c, at, size, words) : door(at, size);
      }));
    };
    const door = (at, size) => {
      const field = h('input', `width:100%;box-sizing:border-box;font:${size * 0.92}px Courier,monospace;padding:.4em .45em;border:1px solid #000;border-radius:0;background:#fff;color:#000;`);
      field.placeholder = 'Address or a word';
      field.setAttribute('aria-label', 'A YouTube address, or a word to look for');
      const say = h('p', `margin:.35em 0 0;font-size:${size * 0.85}px;color:#555;min-height:1.2em;`);
      field.addEventListener('keydown', async (e) => {
        if (e.key !== 'Enter' || !field.value.trim()) return;
        say.textContent = 'One moment.';
        const answer = await show(field.value.trim());
        say.textContent = answer?.ok === false ? answer.message || 'That did not work.' : '';
      });
      return h('div', at, h('h1', `font-size:${size * 1.9}px;line-height:1;letter-spacing:-.018em;margin:0 0 .3em;font-weight:bold;`, 'The Picture House'), h('p', `font-size:${size}px;line-height:1.3;margin:0 0 .7em;`, ABOUT), field, say);
    };
    const film = ([year, id, title, line], c, at, size, words) => {
      const play = () => show(`https://www.youtube.com/watch?v=${id}`), image = h('img', `display:block;width:100%;height:${c.picture}px;object-fit:cover;background:#ddd;cursor:pointer;`);
      image.src = poster(id);
      image.alt = '';
      image.addEventListener('click', play);
      const name = link(title, play);
      name.style.cssText += `display:block;font-size:${size}px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;margin-top:${words * 0.12}px;`;
      return h('div', at, image, name, h('div', `font-size:${size * 0.82}px;color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`, `${year}, ${line}`));
    };
    let wide = 0;
    new ResizeObserver(() => { if (Math.abs(root.clientWidth - wide) > 1) { wide = root.clientWidth; lay(); } }).observe(root);
    return root;
  },
  async picture(width, height) {
    const [canvas, pen] = blank(width, height, '#fff'), { size, words, cells } = plan(width, height);
    const images = await Promise.all(FILMS.map(([, id]) => pictureFrom(poster(id)).catch(() => null)));
    pen.textBaseline = 'alphabetic';
    cells.forEach((c, i) => {
      pen.fillStyle = '#000';
      if (!i) {
        pen.font = `bold ${size * 1.9}px ${LETTERS}`;
        pen.fillText('The Picture', c.x, c.y + size * 1.6);
        pen.fillText('House', c.x, c.y + size * 3.5);
        pen.font = `${size}px ${LETTERS}`;
        pen.fillText('Films from YouTube, shown by', c.x, c.y + size * 5.2, c.w);
        pen.fillText('YouTube’s own player.', c.x, c.y + size * 6.5, c.w);
        return;
      }
      const [year, , title, line] = FILMS[i - 1], image = images[i - 1];
      pen.fillStyle = '#ddd';
      pen.fillRect(c.x, c.y, c.w, c.picture);
      if (image) {
        const k = Math.max(c.w / image.width, c.picture / image.height), w = c.w / k, tall = c.picture / k;
        pen.drawImage(image, (image.width - w) / 2, (image.height - tall) / 2, w, tall, c.x, c.y, c.w, c.picture);
      }
      pen.fillStyle = '#00e';
      pen.font = `${size}px ${LETTERS}`;
      const base = c.y + c.picture + words * 0.12 + size, text = shorten(pen, title, c.w);
      pen.fillText(text, c.x, base);
      pen.fillRect(c.x, base + size * 0.12, pen.measureText(text).width, Math.max(1, size * 0.05));
      pen.fillStyle = '#555';
      pen.font = `${size * 0.82}px ${LETTERS}`;
      pen.fillText(shorten(pen, `${year}, ${line}`, c.w), c.x, base + size * 1.08);
    });
    return canvas;
  },
});
function shorten(pen, text, room) {
  if (pen.measureText(text).width <= room) return text;
  let end = text.length;
  while (end && pen.measureText(`${text.slice(0, end)}…`).width > room) end--;
  return `${text.slice(0, end)}…`;
}
