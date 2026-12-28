// What the words and the two keys on the page of the other chair do.
import { chairOf } from './others.js';
import * as page from './chairPage.js';
import { further, goesBy, kept, marked, ownLines, sitDown } from './chairing.js';
import { whenInWords } from './evenings.js';
import { replayed } from './keeping.js';

const HOME = 'internet://home/';
const KEYS = { m: 'more', s: 'stopped' };
const LONGEST = 0.25; // seconds: after a picture that took longer nobody talks faster to catch up

export function createChair(shared) {
  const { go, library, evenings, today } = shared, s = { id: null, draft: '', sitting: null };
  const entry = () => evenings().find(({ id }) => id === s.id);
  let heard = { of: null, lines: null };
  /** The visitor's own lines, from the evening played again; null when the room is not what it was. */
  function lines() {
    const value = entry()?.value;
    if (!value) return null;
    if (heard.of !== value.at) {
      const run = replayed(value, library());
      heard = { of: value.at, lines: run ? ownLines(chairOf(run.events, run.talk), run.events) : null };
    }
    return heard.lines;
  }
  function to(sitting) {
    const over = sitting.over && !s.sitting?.over;
    s.sitting = sitting;
    if (over && s.id) shared.write(s.id, { chair: kept(sitting) }); // the visitor's own words and marks; they go with the evening
    shared.redraw();
  }
  const act = {
    expects(text) { s.draft = text; }, listen() { to(sitDown(lines(), s.draft.trim())); }, further: () => to(further(s.sitting)), mark: (kind) => to(marked(s.sitting, kind)),
    again() { s.sitting = null; shared.redraw(); }, notToday() { s.sitting = null; go(`${HOME}evenings`); },
  };
  function draw(k) {
    const it = entry()?.value;
    const gone = !it ? 'This evening is not here any more.' : !lines() ? 'The room has been rewritten since. The sheet can still be read, but the evening cannot be heard again.' : !lines().some(({ silent }) => !silent) ? 'You said nothing on that evening, so there is nothing to hear.' : null;
    const drawn = page.drawChair(k, { ...s, gone, title: it?.title, when: it && whenInWords(it.day, today()) }, act);
    return drawn;
  }
  /** One key for each mark, wherever on this page the keyboard is, but not while somebody writes. */
  function onKey(event) {
    const kind = KEYS[event.key?.toLowerCase()];
    if (!kind || !s.sitting || s.sitting.over || event.metaKey || event.ctrlKey || event.altKey || /^(INPUT|TEXTAREA)$/.test(event.target?.nodeName ?? '')) return;
    event.stopPropagation();
    act.mark(kind);
  }
  return {
    address: page.ADDRESS, title: 'The other chair', draw: (k) => { const all = [draw(k)].flat(9).filter(Boolean), box = k.box(...all); if (box.style) { box.style.display = 'contents'; box.onkeydown = onKey; } return [box]; }, act, state: s,
    opened(id) { if (id !== s.id) { s.id = id ?? null; s.sitting = null; s.draft = ''; } },
    update(real) { if (s.sitting && !s.sitting.over) { const now = goesBy(s.sitting, Math.min(real, LONGEST)); if (now.at !== s.sitting.at || now.over || (now.speaking > 0) !== (s.sitting.speaking > 0)) to(now); else s.sitting = now; } },
  };
}
