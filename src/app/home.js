// The visitor's own page, in the window of their own house: what the parts of the city have to say there, the doors they have used,
// the houses they had built. It is a sheet like the others, so whoever reads it notices nothing when it is drawn again.
import { createSheet } from '../web/sheet.js';

const LOOK = 2; // seconds between two looks at whether the page still says what is so
const SHOWN = 14; // doors and houses, the latest first

/** @param {{name:()=>string, visited:()=>object[], built:()=>object[], follow:(address:string)=>void, go:(url:string)=>void, wardrobe:()=>void, forget:()=>void}} o */
export function createHome({ name, visited, built, follow, go, wardrobe, forget }) {
  const lines = [], broken = new Set();
  let drawn = '', since = 0;

  /** What the lines say now. One that breaks is missing, as the whole part would be (features.js). */
  const now = () => lines.flatMap((line) => {
    try { return [{ text: line.text, note: line.note || '', run: line.run }]; } catch (error) {
      if (!broken.has(line)) console.warn(`A line of the page at home is missing: ${error.message}`);
      broken.add(line);
      return [];
    }
  });
  const doors = () => visited().slice(0, SHOWN), houses = () => built().slice(0, SHOWN);
  const words = () => JSON.stringify([name(), now(), doors(), houses()]);
  const list = (k, places, more, none) => (places.length ? k.list(places.map((p) => k.link(p.name, () => go(p.url), more))) : k.small(none));

  const sheet = createSheet({
    title: () => name() || '127.0.0.1', address: 'http://127.0.0.1/', follow,
    draw: (k) => [
      k.p('There is no place like 127.0.0.1. ', k.link('Change clothes', wardrobe), '.'),
      lines.length > 0 && k.list(now().map((line) => [k.link(line.text, line.run), line.note && k.quiet(`\u00a0 ${line.note}`)])),
      k.columns(
        [k.heading('Doors you have used'), list(k, doors(), { visited: true }, 'None yet. Go out and try one.')],
        [k.heading('Houses you had built'), list(k, houses(), {}, 'Type an address nobody has built here yet, and it gets a house.')],
      ),
      k.rule(),
      k.small('Kept only on this computer. ', k.link('Forget everything', forget)),
    ],
  });
  function redraw() { drawn = words(); sheet.redraw(); }
  return {
    content: { ...sheet.content, title: 'Your place' },
    redraw,
    /** @param {{text:string, note?:string, run:()=>void, order?:number}} line  text and note may be getters. A small `order` stands above a large one */
    add(line) { lines.push(line); lines.sort((a, b) => (a.order ?? 50) - (b.order ?? 50)); redraw(); },
    /** For every picture: draws the page again when it would say something else than before. */
    update(dt) { if ((since += dt) < LOOK) return; since = 0; if (words() !== drawn) redraw(); },
  };
}
