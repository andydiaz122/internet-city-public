// Where you have been: the poster cases of Localhost Lane show the doors the visitor used last, the latest nearest to the square. Nothing
// is kept for it. It reads what the city remembers anyway (memory.js), so whoever forgets everything has emptied the cases as well.
import { dateOf } from '../web/cards/words.js';
import { createSheet } from '../web/sheet.js';
import { LOTS } from '../world/plan.js';
import { hostOf } from './contents.js';
import { drawFront } from './history/front.js';

const NOTHING = 'You have not been anywhere yet. ', PROMISE = 'Every door you use leaves its picture here.';
const LATELY = 10, MINUTE = 60_000;

/** "Just now", "Today", or the day. */
export function whenOf(time, now = Date.now()) {
  const then = new Date(time);
  if (now - then < LATELY * MINUTE) return 'Just now';
  return then.toDateString() === new Date(now).toDateString() ? 'Today' : dateOf(time, { clock: false });
}

/** @param {{panes:object[], pages:object, things:object, me:object, visited:()=>{url,name,lot,at}[], go:(url:string)=>void}} o
 *  panes: windows whose place has a number, `history`: 0 shows the latest door */
export function createHistory({ panes, pages, things, me, visited, go }) {
  const cases = [...panes].sort((a, b) => a.place.history - b.place.history).map((pane) => {
    let door = null, first = true, shown = '';
    const picture = (k) => {
      const spec = LOTS.find((l) => l.id === door.lot)?.spec; // a house that was built for somebody may be gone
      if (!spec) return null;
      const { wide, high, shapes } = drawFront(spec);
      return k.svg('svg', { viewBox: `-60 0 ${wide} ${high}`, style: 'display:block;width:100%;height:640px;margin:1.1em 0 0;', role: 'img', 'aria-label': `The house of ${door.name}` }, shapes.map(([tag, attributes, text]) => k.svg(tag, attributes, text)));
    };
    const sheet = createSheet({
      title: () => (door ? door.name : 'Where you have been'), address: 'internet://localhost/history', follow: go,
      draw: (k) => (door ? [k.large(k.link(hostOf(door.url), () => go(door.url), { visited: true })), k.p(whenOf(door.at)), picture(k)] : k.large(first && NOTHING, PROMISE)),
    });
    pages.setContent(pane, sheet.content);
    things.add({
      kind: 'desk', pane, use: () => door && go(door.url),
      about: () => door && { verb: 'Go back to', title: door.name, line: whenOf(door.at), address: door.url },
    });
    return (next, nowhere) => {
      const words = JSON.stringify([next, next ? whenOf(next.at) : nowhere]);
      if (words === shown) return;
      [door, first, shown] = [next, nowhere, words];
      sheet.redraw();
    };
  });
  function hang() { const doors = visited(); cases.forEach((show, i) => show(doors[i] || null, !doors.length)); }
  hang();
  me.on('door', hang);
  setInterval(hang, MINUTE); // "just now" does not last
}
