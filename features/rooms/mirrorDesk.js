// What the words on the page of the mirror do. A question goes onto the table with the odds the visitor gave it, and those are never changed afterwards.
import * as page from './mirrorPage.js';
import { isCare } from './evenings.js';
import { mirrorPage, putOnTable, sentenceTried } from './mirroring.js';

const HOME = 'internet://home/';

export function createMirror(shared) {
  const { me, go, library, evenings, today, now } = shared, s = { trigger: '', control: '', end: '', passed: [], closing: false, shows: null, tries: false, further: false };
  const again = (change) => { Object.assign(s, change); shared.redraw(); };
  const worked = () => mirrorPage({ evenings: evenings().filter((one) => !isCare(one)), blocks: me.all('question'), library: library(), passed: s.passed });
  const close = () => { const { entry } = worked(); if (entry) me.put('question', { ...entry.value, until: now() }, { source: 'practice', id: entry.id, at: entry.at }); };
  const act = {
    trigger(text) { s.trigger = text; }, control(text) { s.control = text; }, ends(text) { s.end = text; },
    tryIt() {
      const { entry, step } = worked(), value = entry && step.state === 'offer' && sentenceTried(entry, step.begins, s.end, now());
      if (value) { me.put('question', value, { source: 'practice', id: entry.id, at: entry.at }); again({ end: '', tries: true }); }
    },
    put() {
      const { next, block } = worked();
      if (!next) return;
      if (block) close(); // it has been decided, else there would be no next one
      const value = putOnTable({ next, trigger: s.trigger, control: s.control, at: now() });
      me.put('question', value, { source: 'practice', id: `block-${value.number}-${value.since.toString(36)}`, at: value.since });
      again({ trigger: '', control: '', passed: [], further: false });
    },
    further: () => again({ further: true }),
    other() { const { next } = worked(); if (next) again({ passed: [...s.passed, next.question], trigger: '', control: '' }); },
    shows: (number) => again({ shows: s.shows === number ? null : number }), closes: () => again({ closing: true }), keep: () => again({ closing: false }), close() { close(); again({ closing: false }); },
    desk: () => go(`${HOME}rooms`), evenings: () => go(`${HOME}evenings`),
  };
  return { address: page.ADDRESS, title: 'The mirror', draw: (k) => page.drawMirror(k, { ...s, page: worked(), today: today() }, act), act, state: s, opened() { Object.assign(s, { closing: false, passed: [], shows: null, end: '', tries: false, further: false }); } };
}
