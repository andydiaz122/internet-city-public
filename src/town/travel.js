// Going somewhere in the town: to a thing that has a page, such as the sheet on a desk, or to one of the pages that the parts in features/ have.
// Every other address lies in the big city, and the way there leads through the reading room or, for a link, straight out of the page.
import { frontOf } from '../player/camera.js';
import { readAddress } from '../web/address.js';

const ROOM = 1.6; // metres a camera may step back from a page

/** @param {{engine, pages, rig, walker, ui, sound, things, outside:(address:string)=>void}} o  outside: leaves the town for an address in the big city */
export function createTravel({ engine, pages, rig, walker, ui, sound, things, outside }) {
  const inner = []; // [place, (page, { walk }) => answer]: who knows the pages behind addresses such as internet://home/questions
  let inside = null, turn = 0; // turn: counts pages that were opened or left, so that a slow one never shows up in the wrong place

  function report() {
    if (!inside) { ui.inside(null); return; }
    const { content } = inside.pane, { run } = inside;
    ui.inside({ address: content.address || content.url, title: content.title || '', via: content.via, state: run ? 'ready' : 'loading', message: '', canGoBack: inside.trail.length > 0, year: null, years: null, filled: pages.filled });
  }
  async function enter(thing, trail = []) {
    const { pane } = thing;
    if (!pane?.content) return { ok: false, message: 'Nothing lies there yet.' };
    if (inside && inside.thing !== thing) leave({ quick: true });
    const mine = ++turn, before = inside?.before ?? rig.yaw;
    if (!rig.seat && Math.hypot(walker.position.x - thing.stand.x, walker.position.z - thing.stand.z) > 0.6) await walker.goTo(thing.stand, { face: thing.middle });
    if (mine !== turn) return { ok: false };
    inside = { thing, pane, trail, before, run: null };
    sound.play('paper', { position: thing.middle });
    report();
    const coming = pages.enter(pane, { filled: engine.size.width < 700 || engine.size.height < 480 });
    await rig.show(() => frontOf(pane, engine.camera.aspect, { fill: 0.85, room: thing.room ?? ROOM, shift: 0.022 }), 0.95);
    if (mine !== turn) return { ok: false };
    pages.activate();
    inside.run = await coming;
    if (mine !== turn) return { ok: false };
    report();
    return { ok: !inside.run?.failed };
  }
  function leave({ quick = false } = {}) {
    if (!inside) return;
    turn++;
    engine.calm = engine.resting = false;
    const { pane, before } = inside;
    inside = null;
    pages.leave();
    pages.hang(pane, null);
    ui.inside(null);
    if (quick) return;
    sound.play('outside');
    rig.yaw = before;
    rig.release(0.85);
  }
  /** Lays another sheet where this thing has its page, and goes there. */
  async function show(thing, content) {
    const trail = inside?.thing === thing ? [...inside.trail, inside.pane.content] : [];
    if (inside?.thing === thing) { turn++; pages.leave(); }
    pages.hang(thing.pane, content);
    return enter(thing, trail);
  }
  async function go(intent, { address = '' } = {}) {
    if (!intent) return { ok: false, message: 'Type an address, a name or a word.' };
    if (intent.kind === 'place' && intent.page) for (const [place, open] of inner) if (place === intent.id) { const answer = await open(intent.page, { walk: true }); if (answer) return answer; }
    outside(address || intent.url || intent.query || (intent.id ? `internet://${[intent.id, intent.page].filter(Boolean).join('/')}` : ''));
    return { ok: true };
  }
  return {
    get inside() { return inside; },
    enter, leave, show, go,
    use: (thing) => (thing?.use ? thing.use() : thing?.pane ? enter(thing) : undefined),
    follow: (address) => go(readAddress(address), { address }),
    /** A part says that it knows the pages of a place. `open` gives null for one that it does not have. */
    inner: (place, open) => { inner.push([place, open]); },
    /** The thing by its name: 'home' is the desk in the visitor's own house. */
    door: (name) => [...things.all].find((thing) => thing.of === name) || null,
    back() { const last = inside?.trail.at(-1); if (last) { const { thing, trail } = inside; turn++; pages.leave(); pages.hang(thing.pane, last); enter(thing, trail.slice(0, -1)); } },
    fill(on) { pages.fill(on); report(); }, reload() {}, year: async () => ({ ok: false }), outside,
  };
}
