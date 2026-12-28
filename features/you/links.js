// The five pages of this part, how they lead to each other, and the keyboard for a page that is answered with single keys.
export const PAGES = Object.freeze([
  { name: 'Questions', line: 'One question at a time', address: 'internet://home/questions' },
  { name: 'Interview', line: 'Eight questions in your own words, about seven minutes', address: 'internet://home/questions/interview' },
  { name: 'Does it know me yet?', line: 'The city’s guesses beside those of a stranger', address: 'internet://home/guesses' },
  { name: 'Bring a file', line: 'Calendar, curriculum vitae, books, films. Read in the page, sent nowhere', address: 'internet://home/files' },
  { name: 'What this city knows about you', line: 'All of it, in plain words, each with “remove”', address: 'internet://home/you' },
]);
/** The way on at the foot of each page. */
export const nav = (k, here) => [k.rule(), k.p(PAGES.filter(({ address }) => address !== here).flatMap(({ name, address }, i) => [i ? '  ·  ' : '', k.link(name, address)]))];
/** Between two links on one line. */
export const GAP = '\u2003';
/** A block of a page, whatever lies nested in the lists that make it. */
export const box = (k, ...parts) => k.box(...parts.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== ''));
/** After a click with the mouse the link stays in use, and Enter would press it again under the next question. Whoever walks with Tab keeps the place. */
export const letGo = () => { if (globalThis.event?.detail > 0) globalThis.document?.activeElement?.blur?.(); };
/** What is wrong with the vault, or that it takes nothing because the visitor has switched the source off. @param {boolean} [refused] whether it is the source of this page */
export const worry = (k, book, refused = false) => [
  book.trouble ? k.p(book.trouble) : null,
  refused ? k.p('Nothing new is kept from here: you have switched this source off in your vault. ', k.link('Go to your vault', 'internet://home/vault')) : null,
];

/** Hands single keys to the page at `address`, but only while it lies open before the visitor and nobody is writing.
 *  @param {(key:string)=>boolean} take  true when the key meant something  @returns what stops it */
export function hearKeys({ city, address, take, target = window }) {
  const hear = (e) => {
    if (e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (city.travel.inside?.pane.content?.address !== address || !city.pages.used?.arrived || city.ui.panel || city.ui.typing) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable]') || !take(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  target.addEventListener('keydown', hear, { capture: true });
  return () => target.removeEventListener('keydown', hear, { capture: true });
}
