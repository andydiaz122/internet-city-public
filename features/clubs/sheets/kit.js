// What the pages of the clubs share: what somebody is typing, the last answer they got, and how a day is said.
const DAY = 86_400_000;
export const GAP = '\u00a0\u00a0 \u00a0'; // between two links that stand in one line

/** What stands in the fields of one page. It outlives a new drawing, a broken line and a walk round the block. */
export function draft(desk, name, first = () => ({})) {
  if (!desk.drafts.has(name)) desk.drafts.set(name, { news: '', ...first() });
  return desk.drafts.get(name);
}
/** Has something done and keeps the answer for the page. @param {string|((answer:any)=>string|void)} done  what is said when it went well */
export async function run(desk, form, act, given, done = '') {
  Object.assign(form, { news: '', act });
  let answer = null;
  try { answer = await desk.line.act(act, given); form.news = (typeof done === 'function' ? done(answer) : done) ?? ''; } catch (error) { form.news = error.message; }
  desk.redraw();
  return answer;
}
/** The last answer, in the place where it was asked for. */
export const said = (k, form, ...acts) => (form.news && acts.includes(form.act) ? k.news(form.news) : null);
const MAY_BE_LISTS = ['p', 'small', 'quiet', 'large', 'strong', 'box'];
/** The city's kit, whose pieces may also be lists, or nothing at all. */
export function loose(k) {
  const own = Object.create(k);
  for (const name of MAY_BE_LISTS) own[name] = (...parts) => k[name](...parts.flat(9).filter((part) => part || part === 0));
  return own;
}
export const dayWords = (at, now = Date.now()) => (now - at < DAY && new Date(at).getDate() === new Date(now).getDate() ? 'today' : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', ...(Math.abs(now - at) > 300 * DAY && { year: 'numeric' }) }).format(at));
export const wordCount = (text) => String(text).trim().split(/\s+/).filter(Boolean).length;
/** Copies a text. Where the browser does not allow it the field is there to copy from. */
export async function copy(text) { try { await navigator.clipboard.writeText(text); return 'Copied.'; } catch { return 'Your browser does not let the city copy. Mark the text and copy it yourself.'; } }
export const unexamined = 'What is said here is closed before it leaves this computer. Nobody from outside has examined this lock yet, so trust it with nothing that could harm somebody.';
export const NEVER = 'No rule can ask for origin, skin, sex, gender, sexuality, religion, politics, health, disability, or for more of an age than being of age. The list has no such condition, and the first person you invite reads the words you have typed yourself.';
