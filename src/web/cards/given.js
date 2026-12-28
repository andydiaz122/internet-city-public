// What arrives may be incomplete. A sheet is made from whatever is there, and nothing that is missing stops it.
import { isWebAddress } from './words.js';

const text = (value) => (typeof value === 'string' ? value : '');
const address = (value) => (isWebAddress(value) ? value : null);
const objects = (value) => (Array.isArray(value) ? value.filter((v) => v && typeof v === 'object') : []);
/** Links in the order in which they stand in the words. One that is not where it says is looked for, or stands below them. */
function linksOf(value, said) {
  const placed = objects(value).filter((l) => isWebAddress(l.url)).map((l) => {
    const words = text(l.text), there = Number.isInteger(l.at) && words ? (said.startsWith(words, l.at) ? l.at : said.indexOf(words)) : -1;
    return { url: l.url, text: words, ...(there >= 0 && { at: there }) };
  });
  return placed.sort((a, b) => (a.at ?? 1e9) - (b.at ?? 1e9));
}
const cardOf = (card) => (card && isWebAddress(card.url) ? { url: card.url, title: text(card.title), description: text(card.description), image: address(card.image) } : null);

/** @returns {object} a post every part of which has the shape docs/WEB.md promises; what was said is not changed */
export function postFrom(given, { inside = false } = {}) {
  const post = given && typeof given === 'object' ? given : {}, author = post.author ?? {};
  return {
    ...post, source: text(post.source), url: address(post.url), text: text(post.text), title: text(post.title), time: text(post.time) || null, note: text(post.note), lang: text(post.lang) || undefined,
    author: { name: text(author.name), handle: text(author.handle), url: address(author.url), avatar: address(author.avatar) },
    links: linksOf(post.links, text(post.text)), images: objects(post.images).filter((i) => isWebAddress(i.url)), card: cardOf(post.card), quote: post.quote && !inside ? postFrom(post.quote, { inside: true }) : null,
  };
}

export function profileFrom(given) {
  const profile = given && typeof given === 'object' ? given : {};
  return {
    ...profile, source: text(profile.source), name: text(profile.name), handle: text(profile.handle), url: address(profile.url), avatar: address(profile.avatar), bio: text(profile.bio), note: text(profile.note),
    links: linksOf(profile.links, text(profile.bio)), posts: objects(profile.posts).map((p) => postFrom(p)),
  };
}
