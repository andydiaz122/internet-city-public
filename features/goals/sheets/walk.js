// The slip beside the hundred: while they walk only what they are, at the end the sentence, and what one can do next.
import { fateOf, gain, noun, offer, outcome } from '../words.js';

/** @param {{state:string|null, near:boolean, brief:boolean, walk:(id:string)=>void, look:()=>void, end:()=>void, page:()=>void}} go  near: the camera stands before the finish
 *  brief: only the sentence and the ways on, for a small window */
export function drawWalk(k, desk, id, go) {
  if (desk.state !== 'there' || !id) return [];
  const { walk, told, figures, piles, offers, of, wrong } = desk.view(id);
  if (wrong || !walk.chain.length) return [k.p('There is nothing to walk any more.'), k.p(k.link('Back to the page', go.page))];
  if (go.state === 'walking') return [k.p(`${of.toLocaleString('en-US')} ${noun(walk.per)} start ${told ? 'with your answers' : 'where you start'}. Each gate is one step. The figures are shares of those who were counted, not drawn by lot.`), k.p(k.link('Show the end', go.end), !go.brief && '\u2003Any key ends the walk.')]; // a telephone has no keys
  const said = outcome(walk, told), changed = figures.filter((f) => f.changed).length, ways = k.p(k.link('Again', () => go.walk(id)), '\u2003', piles[0].fate === 'through' && [k.link(go.near ? 'See the whole way' : 'Look at the finish', go.look), '\u2003'], k.link('Back to the page', go.page));
  if (go.brief) return [k.p(said.main), ways]; // in a small window the slip would lie on the picture it speaks of
  return [
    k.large(said.main), said.range && k.range(said.range), said.more.map((w) => k.p(w)), k.table(piles.map((p) => [String(p.many), fateOf(p, walk)]), { right: [0] }),
    changed > 0 && k.p(`In yellow: ${changed} whose way changes with what you mean to do.`),
    ways,
    offers.some((o) => o.on || o.more > 0) && [k.heading('What if'), k.list(offers.filter((o) => o.on || o.more > 0).map((o) => [k.link(o.on ? `Without: ${offer(o).text}` : offer(o).text, () => desk.lever(id, o.id, !o.on)), k.quiet(o.on ? '' : ` ${gain(o.more, of, walk)}`)]))],
  ];
}
