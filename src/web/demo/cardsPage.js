// The page of the demo: every sheet twice, on the left as an element, on the right as a canvas, and small as from 6 metres away.
import { cardElement, drawCard, drawProfile, profileElement } from '../cards.js';
import { PEOPLE, PICTURES, SAMPLES } from './samples.js';

const query = new URLSearchParams(location.search), asked = (path) => fetch(path).then((r) => r.json());
const pretend = (url) => { const file = url.match(/^https:\/\/pictures\.example\/(.+)$/)?.[1]; return file ? `data:image/svg+xml,${encodeURIComponent(PICTURES[file] ?? '')}` : `/api/image?${new URLSearchParams({ url })}`; };
const followed = document.querySelector('#followed');
const onLink = (url) => { followed.textContent = `onLink("${url}")`; };

/** ?of=samples or ?of=people or ?feed=bluesky&limit=9 or ?post=<address>|<address> or ?profile=github:torvalds */
async function wanted() {
  if (query.get('of') === 'people') return { profiles: PEOPLE };
  if (query.has('profile')) return { profiles: await Promise.all(query.get('profile').split('|').map((of) => asked(`/api/profile?${new URLSearchParams({ of })}`))) };
  if (query.has('post')) return { posts: await Promise.all(query.get('post').split('|').map((url) => asked(`/api/post?${new URLSearchParams({ url })}`))) };
  if (query.has('feed')) return asked(`/api/feed/${query.get('feed')}?${new URLSearchParams({ limit: query.get('limit') ?? 9, ...(query.has('person') && { of: query.get('person') }) })}`);
  return { posts: SAMPLES };
}

async function show(thing, element, draw, [width, height], far) {
  const row = document.createElement('section'), box = document.createElement('div');
  box.className = 'box';
  box.style.cssText = `width:${width}px;height:${height}px`;
  if (thing.error) { row.textContent = thing.error.message; document.querySelector('main').append(row); return; }
  box.append(element(thing, { onLink, imageUrl: pretend }));
  row.append(box);
  document.querySelector('main').append(row);
  const canvas = await draw(thing, { width, height, scale: devicePixelRatio, imageUrl: pretend });
  canvas.style.cssText = `width:${width}px;height:${height}px`;
  const small = await createImageBitmap(canvas, { resizeWidth: Math.round(far * devicePixelRatio), resizeQuality: 'high' }), distant = document.createElement('canvas');
  [distant.width, distant.height] = [small.width, small.height];
  distant.getContext('2d').drawImage(small, 0, 0);
  distant.style.width = `${far}px`;
  row.append(canvas, distant);
}

const { posts, profiles, error } = await wanted(), from = Number(query.get('from') ?? 0), chosen = (posts ?? []).slice(from, from + Number(query.get('many') ?? 99));
if (error) document.querySelector('main').textContent = error.message;
const size = (query.get('size') ?? '').split('x').map(Number);
await Promise.all([
  ...chosen.map((post) => show(post, cardElement, drawCard, size.length === 2 ? size : [560, 997], 190)),
  ...(profiles ?? []).slice(from, from + Number(query.get('many') ?? 99)).map((profile) => show(profile, profileElement, drawProfile, size.length === 2 ? size : [1280, 800], 400)),
]);
document.body.dataset.ready = 'yes';
