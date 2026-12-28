// What people say, and one field to answer in.
import { action, afterSeen, el, setAttr, setHidden } from './dom.js';
import { plain } from './words.js';

const KEPT = 8, LONGEST = 200, BRIEF = 6000;
const readingTime = (text) => 5000 + text.length * 70;

/** @param {{say:(text:string)=>void, wave:()=>void, close:()=>void, stand?:()=>void, writes?:(on:boolean)=>void, touch?:boolean, brief?:boolean}} o  stand: gets up from among the listeners; writes: hears, as long as there are listeners, that a sentence was
 *  begun and that nothing stands there any more; brief: only the last sentence lies there, and not for long: where the picture is a table with people, paper is in the way */
export function createTalk({ say, wave, close, stand = () => {}, writes = () => {}, touch = false, brief = false }) {
  const lines = el('div', { class: 'said', role: 'log', 'aria-live': 'polite', 'aria-label': 'What people say' });
  const input = el('input', { type: 'text', maxlength: LONGEST, placeholder: 'Say something', 'aria-label': 'Say something to the people around you', autocomplete: 'off', enterkeyhint: 'send', oninput: () => { tell(Boolean(input.value.trim())); draw(); } });
  const key = el('kbd', { 'aria-hidden': 'true' }, 'T'), sends = action('Say it', send), waves = action('Wave', () => { close(); wave(); }), stands = action('Stand up', () => { close(); stand(); });
  const form = el('form', { class: 'paper talk', role: 'dialog', 'aria-label': 'Talk', hidden: true, onsubmit: (e) => { e.preventDefault(); send(); } }, key, input, sends, waves, stands);
  let open = false, listeners = null, writing = false; // listeners: null, or who sits there and hears what is said

  /** Only whoever listens hears that a sentence is being written. In the street that is nobody's business. */
  function tell(on) { if (listeners && on !== writing) writes(writing = on); }
  function draw() {
    setHidden(form, !open && !listeners);
    setHidden(key, open || touch);
    setHidden(sends, !open);
    setHidden(waves, !open || Boolean(listeners));
    setHidden(stands, !open || !listeners || Boolean(input.value.trim())); // the way out is in sight as long as nothing is being written
    form.classList.toggle('waits', !open);
    setAttr(input, 'placeholder', listeners?.to ? `Answer ${plain(listeners.to, 32)}` : 'Say something');
  }
  draw();
  /** Among people who listen one goes on writing after a sentence. Everywhere else the slip has done its work. */
  function send() {
    const text = plain(input.value, LONGEST);
    input.value = '';
    writing = false; // what is said is no longer being written: whoever hears it knows that by themselves
    if (!listeners || !text) close(); else draw();
    if (text) say(text);
  }
  return {
    lines, form, input,
    /** People who listen, `{ to }` with the name of whoever waits for an answer, or null. As long as there are some, the field lies there without being asked for. */
    listeners(next) { listeners = next; if (next) tell(open && Boolean(input.value.trim())); else { writing = false; if (brief) lines.replaceChildren(); } draw(); },
    /** A sentence that was begun and not said is still there the next time. */
    show({ text } = {}) { open = true; if (text !== undefined) input.value = plain(text, LONGEST); draw(); lines.classList.add('open'); tell(Boolean(input.value.trim())); },
    hide() { open = false; draw(); lines.classList.remove('open'); input.blur(); tell(false); },
    focus() { input.focus({ preventScroll: true }); },
    get empty() { return !input.value.trim(); },
    enter: send,
    heard({ name, text, mine }) {
      const words = plain(text, LONGEST);
      if (!words) return;
      const line = el('p', { class: mine ? 'paper mine' : 'paper' }, el('i', {}, plain(name, 32) || 'Somebody'), ' ', el('bdi', {}, words));
      lines.append(line);
      while (lines.childElementCount > (brief ? 1 : KEPT)) lines.firstElementChild.remove();
      afterSeen(line, brief ? BRIEF : readingTime(words), () => { if (brief) line.remove(); else line.classList.add('past'); });
    },
  };
}
