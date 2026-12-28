// The front at /rooms: the pages of this part without the city around them, for a telephone, a train, a screen reader, or a computer that cannot draw a square with a tree.
// They are the same pages with the same vault. Everything that is not a page of this part is one link away, in the city.
import { giftsOf } from '../../src/app/features.js';
import { openMe } from '../../src/app/me.js';
import { socket } from '../../src/web/api.js';
import { create } from './page.js';

const HOME = 'internet://home/', FRONT = `${HOME}rooms`;
const LONGEST = 1; // seconds that may pass between two pictures: a page that lay in the background goes on where it was

/** As much of a city as pages need: they are shown one at a time, and the address behind the # says which. */
function createTravel(root) {
  const inner = [];
  const addressNow = () => { try { return decodeURIComponent(location.hash.slice(1)) || FRONT; } catch { return FRONT; } };
  async function open(address) {
    const [, place, page] = address.match(/^internet:\/\/([^/]+)\/(.+)$/) || [];
    for (const [of, answer] of inner) if (of === place) { const shown = await answer(page, { walk: false }); if (shown) return shown; }
    location.assign(`/#${encodeURIComponent(address)}`); // the city knows it
    return { ok: true };
  }
  addEventListener('hashchange', () => open(addressNow()));
  return {
    inside: null,
    inner: (place, answer) => { inner.push([place, answer]); },
    door: (name) => ({ of: name }),
    show(_, content) {
      root.replaceChildren(content.element());
      document.title = content.title;
      root.firstElementChild.scrollTop = 0;
      content.entered?.();
      return { ok: true };
    },
    follow(address) { if (address === addressNow()) return open(address); location.hash = address; return undefined; },
    back: () => history.back(),
    outside: (url) => { window.open(url, '_blank', 'noopener,noreferrer'); },
    begin: () => open(addressNow()),
  };
}

/** What lies on top of a page until it is put away, as the cards of the city do: the one for a key, for instance. */
function createSlip() {
  const slip = document.getElementById('slip'), title = slip.querySelector('h2'), body = slip.querySelector('div');
  let card = null;
  slip.addEventListener('close', () => { const was = card; card = null; body.replaceChildren(); was?.closed?.(); });
  slip.querySelector('button').addEventListener('click', () => slip.close());
  return (next) => {
    if (!next) { slip.close(); return; }
    card = next;
    title.textContent = next.title;
    body.replaceChildren(next.body());
    if (!slip.open) slip.showModal();
    next.laid?.();
  };
}

async function start() {
  const root = document.getElementById('page');
  const me = await openMe({ connect: (path) => socket(path) }), travel = createTravel(root);
  const city = { me, travel, ui: { pages() {}, card: createSlip(), panel: null, typing: false }, home() {}, alone: true, pages: {} };
  const part = await create(giftsOf(city)('rooms'));
  await part.loaded;
  travel.begin();
  let before = performance.now();
  const each = (now) => { const real = Math.min(LONGEST, (now - before) / 1000); before = now; part.update(real, now / 1000, real); requestAnimationFrame(each); };
  requestAnimationFrame(each);
  window.rooms = { part, me, travel, ready: true };
}
start().catch((error) => {
  console.error(error);
  document.getElementById('page').textContent = `These pages could not be opened: ${error.message}`;
});
