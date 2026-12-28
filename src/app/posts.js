// Fills the poster cases of The Timeline and the big screen with real posts. Real posts come only through each network's
// own public interface; a post from X is always X's own official frame.
import { meaning } from '../web/address.js';
import * as api from '../web/api.js';
import { cardElement, drawCard } from '../web/cards.js';
import { dateOf, sourceName } from '../web/cards/words.js';
import { TIMELINE } from '../web/timeline.js';
import { yearAt } from '../world/plan.js';

const TODAY = 4; // cases next to the square that show what is being said today

export function createPosts({ pages, things, crowd, follow }) {
  const shown = [];

  /** What a window needs to show a post. X's own frame leaves most of a sheet blank, so the year stands below it. */
  function contentOf(post) {
    if (post.embed) return { url: post.embed.url, title: `${post.author.name} on X`, via: 'live', post, pageWidth: post.embed.width, widest: post.embed.width, yearBelow: post.time && new Date(post.time).getUTCFullYear() };
    return {
      url: post.url, title: `${post.author.name} on ${sourceName(post.source)}`, via: 'live', post,
      element: () => { const e = cardElement(post, { onLink: (link) => follow(link, meaning(link, post)) }); e.style.position = 'absolute'; e.style.inset = '0'; return e; },
      picture: (width, height) => drawCard(post, { width, height }),
    };
  }

  /** Puts a post into a window and tells the world what it links to. */
  function show(pane, post) {
    pages.setContent(pane, contentOf(post));
    pane.post = post;
  }

  /** An X post we only know the address of: its frame appears at once, words and links follow when somebody comes near. */
  function showX(pane, entry) {
    const id = entry.url.match(/status\/(\d+)/)[1];
    const post = { id, source: 'x', url: entry.url, author: { name: entry.author, handle: entry.url.split('/')[3], url: `https://x.com/${entry.url.split('/')[3]}`, avatar: null }, text: '', time: entry.date, counts: {}, links: [], images: [], embed: { url: `https://platform.twitter.com/embed/Tweet.html?id=${id}&theme=light&dnt=true&hideThread=true`, width: 550 } };
    show(pane, post);
    pane.more = () => { pane.more = null; api.post(entry.url).then((full) => { Object.assign(post, full, { embed: post.embed }); }).catch((e) => { pane.moreError = e.message; }); };
  }

  /** @param panels windows of the poster cases, each with the place it stands (arm, s, side) */
  async function fillTimeline(panels) {
    const byDistance = panels.filter((p) => p.place.arm === 'timeline').sort((a, b) => a.place.s - b.place.s || a.place.side - b.place.side);
    const past = byDistance.slice(TODAY);
    const history = [...TIMELINE].sort((a, b) => b.date.localeCompare(a.date));
    // Every case takes the post whose date fits its place on the street best, in order and without repeats.
    const chosen = pickInOrder(past.map((p) => yearAt(p.place.s)), history.map((h) => yearOf(h.date)));
    past.forEach((pane, i) => { if (chosen[i] !== null) showX(pane, history[chosen[i]]); });
    past.forEach((pane) => { if (pane.post) shown.push(pane); });
    await fillToday(byDistance.slice(0, TODAY));
  }

  /** Whoever answers first hangs first; what a silent network leaves empty is filled by the others. */
  async function fillToday(panels) {
    const free = [...panels], spare = [];
    const hang = (posts) => { for (const post of posts) { const pane = free.shift(); if (pane) hangToday(pane, post); } };
    const answers = await Promise.allSettled([['bluesky', 2], ['hackernews', 1], ['mastodon', 1]].map(async ([source, count]) => {
      const posts = (await api.feed(source)).posts.filter((p) => p.text && p.text.length > 12);
      hang(posts.slice(0, count));
      spare.push(...posts.slice(count, count + panels.length));
    }));
    hang(spare);
    const failed = answers.filter((a) => a.status === 'rejected');
    if (failed.length) console.warn(`Some networks said nothing today: ${failed.map((f) => f.reason.message).join(' ')}`);
  }
  function hangToday(pane, post) {
    show(pane, post);
    shown.push(pane);
    // People gather where a post is liked, but only where the network tells us how much.
    const liked = post.counts.likes ?? post.counts.points ?? 0;
    const people = Math.min(6, Math.round(Math.log10(liked + 1) * 1.4));
    if (people) crowd.gather(pane.matrix, people);
  }

  /** Words for the line at the bottom of the screen. */
  function describe(post) {
    return { title: post.author.name, line: [sourceName(post.source), dateOf(post.time)].filter(Boolean).join(', '), address: post.url };
  }
  return { show, showX, fillTimeline, describe, shown };
}

const yearOf = (date) => { const d = new Date(date); return d.getUTCFullYear() + d.getUTCMonth() / 12; };

/** For each wanted year (falling) an index into `years` (falling), rising, each used once, as close as possible. */
export function pickInOrder(wanted, years) {
  const n = wanted.length, m = years.length;
  if (!m) return wanted.map(() => null);
  if (m <= n) { // fewer posts than cases: spread them, leave the rest empty
    const out = wanted.map(() => null);
    let from = 0;
    years.forEach((y, j) => {
      let best = -1;
      for (let i = from; i <= n - (m - j); i++) if (best < 0 || Math.abs(wanted[i] - y) < Math.abs(wanted[best] - y)) best = i;
      out[best] = j; from = best + 1;
    });
    return out;
  }
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
  cost[0].fill(0);
  for (let i = 1; i <= n; i++) for (let j = i; j <= m; j++) cost[i][j] = Math.min(cost[i][j - 1], cost[i - 1][j - 1] + Math.abs(wanted[i - 1] - years[j - 1]));
  const out = Array(n);
  for (let i = n, j = m; i > 0; j--) if (cost[i][j] < cost[i][j - 1]) { out[i - 1] = j - 1; i--; }
  return out;
}
