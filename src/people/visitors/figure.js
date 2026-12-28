// The body of one other person: a hero that arrives a little later than the news about them, changes clothes one after the
// other, and is kept for the next person when somebody leaves.
import { uniform } from 'three/tsl';
import { present } from '../crowd/aside.js';
import { CHOICES, createHero } from '../hero.js';

const KEEP = 6; // bodies waiting for the next visitor
const AGAIN = 10_000; // ms until a body that could not be made is tried once more
const REST = 5; // seconds: longer than any gesture

/** Looks come over the network. The wardrobe replaces what it does not have (outfit.js), and gets only parts that it knows. */
const partsOf = (look) => Object.fromEntries(Object.entries(look || {}).filter(([part]) => Object.hasOwn(CHOICES, part)));

/** @param {{group:Group, materials?:object, make?:typeof createHero, compiling?:{busy:boolean}}} o group: where the bodies stand;
 *  compiling: tells whether the graphics chip is still getting ready for something that hangs in that group (compile.js) */
export function createFigures({ group, materials, make = createHero, compiling = { busy: false } }) {
  const spare = [], veils = new WeakMap(); // veils: hero -> how much of them is gone from the picture, and which of their materials ask for it
  /** Everything somebody wears gives way together, so that no glasses stay behind. */
  function veil(hero) {
    if (!veils.has(hero)) { const gone = uniform(0); veils.set(hero, { gone, there: present(gone), on: new WeakSet() }); }
    return veils.get(hero);
  }
  let keep = KEEP, turn = null; // turn: the last picture that got a new piece of somebody

  /** @param {string} seed what makes this body blink and shift its weight differently from others
   *  @returns {{hero:object|null, unpack(t:number):boolean, dress(look):void, play(name):void, fade(gone:number):void, leave():void}} hero is null until the body is there; fade: 0 all of it shows, 1 nothing */
  function figure(look, seed) {
    let wanted = look, worn = null, busy = false, gone = false, waiting = null, timer = null;
    const shown = new Set(); // the pieces (skin, coat, shoes) that are on the body now
    let coming = [], fresh = [], going = []; // not drawn yet; drawn for the first time, with whether they may be left out behind the camera; to be taken off
    const self = {
      hero: null,
      /** Whatever is drawn for the first time keeps the picture waiting, a whole body for 80 ms. So every picture gets one new piece,
       *  whoever it belongs to; also behind the camera, or the pause would come when somebody turns round.
       *  @param {number} t the time of this picture  @returns {boolean} whether the body is complete */
      unpack(t) {
        if (coming.length) {
          if (t === turn) return false;
          turn = t;
          const piece = coming.pop();
          fresh.push([piece, piece.frustumCulled]);
          shown.add(piece);
          piece.visible = true;
          piece.frustumCulled = false;
          return false;
        }
        if (fresh.length && compiling.busy) return false;
        settle();
        return true;
      },
      dress(next) { wanted = next; work(); },
      play(name) { if (self.hero) self.hero.play(name); else waiting = name; },
      fade(gone) { if (self.hero) veil(self.hero).gone.value = gone; },
      leave() {
        gone = true;
        clearTimeout(timer);
        settle();
        self.hero?.group.removeFromParent();
        if (!busy) giveBack();
      },
    };

    /** After the hero has changed: what is new comes piece by piece, and what is old stays until all of it is there. */
    function change() {
      const now = self.hero.group.children.filter((piece) => piece.visible), { there, on } = veil(self.hero);
      for (const { material: m } of now) if (m && !on.has(m)) { on.add(m); m.maskNode = m.maskNode ? m.maskNode.and(there) : there; }
      coming = now.filter((piece) => !shown.has(piece));
      going = [...shown].filter((piece) => !now.includes(piece));
      for (const piece of coming) piece.visible = false;
      for (const piece of going) piece.visible = true;
    }
    function settle() {
      for (const [piece, culled] of fresh) piece.frustumCulled = culled;
      for (const piece of going) { piece.visible = false; shown.delete(piece); }
      fresh = []; going = [];
    }

    async function work(tries = 0) {
      if (busy || gone) return;
      busy = true;
      try {
        while (!gone && (!self.hero || wanted !== worn)) {
          const next = wanted, dressed = partsOf(next);
          if (self.hero) await self.hero.setLook(dressed);
          else {
            const old = spare.pop();
            if (old) await old.setLook(dressed); // it still wears somebody else's clothes
            self.hero = old || await make({ look: dressed, materials, seed });
            if (gone) break;
            self.hero.group.visible = false; // until it stands in the right place
            group.add(self.hero.group);
            if (waiting) self.hero.play(waiting);
            waiting = null;
          }
          worn = next;
          change();
        }
      } catch (error) {
        console.warn(`The figure of another visitor could not be ${self.hero ? 'dressed' : 'made'}: ${error.message}`);
        worn = wanted;
        if (!self.hero && !tries) timer = setTimeout(() => work(1), AGAIN);
      } finally {
        busy = false;
        if (gone) giveBack(); // only now, or the next visitor would meet these clothes still changing
      }
    }
    function giveBack() {
      const { hero } = self;
      self.hero = null;
      if (!hero || spare.length >= keep) { hero?.dispose?.(); return; }
      // It finishes what it is doing, or the next visitor would go on talking with the hands of this one.
      hero.move({ speed: 0, turn: 0 });
      for (let left = REST; left > 0; left -= 0.1) hero.update(0.1);
      spare.push(hero);
    }
    work();
    return self;
  }
  return { figure, close() { keep = 0; for (const hero of spare.splice(0)) hero.dispose?.(); } };
}
