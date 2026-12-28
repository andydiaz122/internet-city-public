// Asks X's oEmbed interface about every post of The Timeline: is it there, whole, by this account and of this day?
//   node src/web/demo/checkTimeline.mjs      ends with 1 when something does not agree
import { createLookups } from '../../../server/lookups.mjs';
import { createFeeds } from '../../../server/feeds/index.mjs';
import { TIMELINE } from '../timeline.js';

const feeds = createFeeds({ ...createLookups({ most: 3 }), env: {} }); // no cache: this is about today
const plain = (text) => text.replaceAll('\u2019', "'").toLowerCase();
let wrong = 0;
for (const entry of TIMELINE) {
  const problems = [];
  try {
    const post = await feeds.post(entry.url);
    if (post.url !== entry.url) problems.push(`it is by ${post.author.handle}`);
    if (!plain(post.author.name).includes(plain(entry.author))) problems.push(`the author is called ${post.author.name}`);
    if (!post.time.startsWith(entry.date)) problems.push(`it is of ${post.time}`);
    if (post.cut) problems.push('X gives only its beginning');
    if (entry.year !== Number(entry.date.slice(0, 4))) problems.push('year and date differ');
  } catch (error) { problems.push(error.message); }
  if (problems.length) wrong++;
  console.log(`${problems.length ? 'NO ' : 'yes'}  ${entry.date}  ${entry.author}: ${entry.subject}${problems.length ? `  (${problems.join('; ')})` : ''}`);
}
const years = new Set(TIMELINE.map((e) => e.year)), missing = Array.from({ length: 21 }, (_, i) => 2006 + i).filter((y) => !years.has(y));
console.log(`${TIMELINE.length} posts, ${wrong} wrong, years without a post: ${missing.join(', ') || 'none'}`);
process.exitCode = wrong ? 1 : 0;
