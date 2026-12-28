// Posts and profiles as things made of paper that hang in the street: an element for whoever stands in front of one, a canvas for
// whoever sees it from further away. Both draw the same layout, so the change from one to the other does not show.
import { imageUrl as ourOwn } from './api.js';
import { postFrom, profileFrom } from './cards/given.js';
import { sheetElement } from './cards/page.js';
import { paintCanvas } from './cards/paint.js';
import { loadPictures } from './cards/pictures.js';
import { POST_ASPECT, postLayout } from './cards/postLayout.js';
import { PROFILE_ASPECT, profileLayout } from './cards/profileLayout.js';
import { createMeasure } from './cards/type.js';
import { sourceName } from './cards/words.js';

let measure;
/** What a layout needs to know about this browser and about the pictures that have arrived so far. */
function toolsFor(loaded) {
  measure ??= createMeasure();
  return {
    measure,
    missing: (url) => loaded.get(url) === null,
    /** The picture itself knows its shape best; until it is here, what the network said counts. */
    sizeOf({ url, width, height }) {
      const image = loaded.get(url);
      if (image) return { width: image.naturalWidth, height: image.naturalHeight, known: true };
      return width > 0 && height > 0 ? { width, height } : { width: 3, height: 2 };
    },
  };
}
const picturesOf = (post) => [post.author.avatar, ...post.images.map((i) => i.url), post.card?.image, ...(post.quote?.images ?? []).map((i) => i.url)].filter(Boolean);
const picturesOfProfile = (profile) => [profile.avatar, ...profile.posts.flatMap((p) => picturesOf(p).filter((url) => url !== p.author.avatar))].filter(Boolean);

async function draw(layoutOf, urls, { width, height, scale = 1, imageUrl = ourOwn, lang } = {}) {
  if (!(width * scale >= 1 && height * scale >= 1)) throw new RangeError('A canvas needs a width and a height of at least one pixel.');
  const pictures = await loadPictures(urls, imageUrl), layout = layoutOf({ aspect: width / height, ...toolsFor(pictures) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  if (lang) canvas.lang = lang;
  paintCanvas(canvas.getContext('2d'), layout, { pictures, scale: canvas.width / layout.width });
  return canvas;
}

/** A post to stand in front of. Fills its parent and scrolls when it is longer.
 *  @param {{onLink:(url:string)=>void, imageUrl?:(url:string)=>string}} o  imageUrl: where pictures are loaded from, usually through /api/image */
export function cardElement(given, { onLink, imageUrl = ourOwn } = {}) {
  const post = postFrom(given), label = `${post.author.name || post.author.handle || 'Somebody'} on ${sourceName(post.source)}`;
  return sheetElement(({ aspect, loaded }) => postLayout(post, { aspect, ...toolsFor(loaded) }), { label, lang: post.lang, aspect: POST_ASPECT, urls: picturesOf(post), onLink, imageUrl });
}
/** The same post as a picture. @returns {Promise<HTMLCanvasElement>} width * scale by height * scale pixels */
export function drawCard(given, options) {
  const post = postFrom(given);
  return draw((tools) => postLayout(post, tools), picturesOf(post), { ...options, lang: post.lang });
}

/** A person's sheet, as if pinned to the door of a house. */
export function profileElement(given, { onLink, imageUrl = ourOwn } = {}) {
  const profile = profileFrom(given), label = `${profile.name || profile.handle || 'Somebody'} on ${sourceName(profile.source)}`;
  return sheetElement(({ aspect, loaded }) => profileLayout(profile, { aspect, ...toolsFor(loaded) }), { label, aspect: PROFILE_ASPECT, urls: picturesOfProfile(profile), onLink, imageUrl });
}
export function drawProfile(given, options) {
  const profile = profileFrom(given);
  return draw((tools) => profileLayout(profile, tools), picturesOfProfile(profile), options);
}
