// Short messages from the city, at most two at a time. They stay as long as it takes to read them.
import { action, afterSeen, el } from './dom.js';
import { plain } from './words.js';

const MOST = 2, LONGEST = 240;
const readingTime = (text) => Math.min(14000, 4000 + text.length * 55);

export function createNotes() {
  const root = el('div', { class: 'notes', role: 'status', 'aria-live': 'polite' });
  let standing = []; // the oldest first

  function tell(text, { action: offer = null, stay = false } = {}) {
    const words = plain(text, LONGEST);
    if (!words) return () => {};
    const twin = standing.find((n) => n.words === words);
    if (twin) { twin.wait(); return twin.remove; }
    while (standing.length >= MOST) (standing.find((n) => !n.stay) || standing[0]).remove();

    let callOff = () => {};
    const node = el('p', { class: 'paper note' },
      el('span', { text: words }),
      offer && action(plain(offer.label, 40), async () => {
        note.remove();
        try { await offer.run?.(); } catch (error) { console.warn(`A note's action failed: ${error?.message || error}`); tell('That did not work. Please try it once more.'); }
      }),
      stay && action('Close', () => note.remove()));
    const note = {
      words, stay, node,
      wait() { callOff(); if (!stay) callOff = afterSeen(node, readingTime(words), note.remove); },
      remove() {
        callOff();
        if (!standing.includes(note)) return;
        standing = standing.filter((n) => n !== note);
        node.remove();
      },
    };
    // Nobody likes a message that leaves while being read or just before it is clicked.
    for (const type of ['pointerenter', 'focusin']) node.addEventListener(type, () => callOff());
    for (const type of ['pointerleave', 'focusout']) node.addEventListener(type, () => note.wait());
    standing = [...standing, note];
    root.append(node);
    note.wait();
    return note.remove;
  }
  return { root, tell, clear() { for (const n of [...standing]) n.remove(); }, get count() { return standing.length; } };
}
