// When is a page finished? Nobody tells us, so we look at it the way a person would: everything in view is there, nothing
// grows or slides in any more, and the network has gone quiet.
import { finished } from './inside.mjs';

const LOOK_EVERY = 120; // ms
const TALKATIVE = 2000; // ms: advertising and chats never stop loading; a page that stands still this long is finished all the same
const RESTLESS = 1200; // ms: the same for things that move all the time
const CURTAIN = 16_000; // ms more for a world that is still being put up behind the word "loading"
const RISEN = 900; // ms after the curtain has gone

export const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Resolves when the page looks finished, or at the time `end`, a while later if it is behind a curtain. @returns {Promise<boolean>} true: it is finished */
export async function settle(page, end, { curtain = CURTAIN } = {}) {
  let shape = '', since = 0, behind = 0; // behind: when the curtain was last seen
  while (Date.now() < (behind ? end + curtain : end) && !page.closed) {
    const now = await page.ask(finished, 0).catch(() => null); // between two documents there is nobody to ask
    if (now?.curtain) behind = Date.now();
    const still = Boolean(now?.ready && now.fonts && !now.waiting && now.shape === shape && Date.now() - behind > RISEN);
    since = still ? since || Date.now() : 0;
    shape = now?.shape || '';
    const calm = Date.now() - since;
    if (still && (page.passed.has('networkAlmostIdle') || calm > TALKATIVE) && (!now.moving || calm > RESTLESS)) return true;
    await sleep(LOOK_EVERY);
  }
  return false;
}
