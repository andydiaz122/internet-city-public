// The bodies of the figures, drawn together like those of the passers-by. Whoever carries boards is an invented person out of the same deck. Whoever stands for a
// person is grey from head to foot and the same for everybody: any other coat, hair or skin would be a guess.
import { dressCrowd } from '../../src/people/crowd/bodies.js';
import { cast } from '../../src/people/crowd/cast.js';
import { EACH } from './choose.js';

export const POOL = { board: EACH, plain: EACH };
const GREY = { skin: '#8a8a86', cloth: '#5f605e', legs: '#4e4f4d', shoes: '#3d3e3d' };
const PLAIN = { body: 'a', skin: GREY.skin, hair: 'none', hairColour: GREY.skin, eyes: GREY.cloth, beard: 'none', glasses: 'none', hat: 'none', hatColour: GREY.cloth, topStyle: 'sweater', top: GREY.cloth, bottomStyle: 'chinos', bottom: GREY.legs, shoes: GREY.shoes };

/** Coats and hoods lift boards off the shoulders, and long hair would lie through them. The same cut for all: every other one would be drawn on its own. */
const bearers = () => cast(80, 'sandwich boards').filter((p) => ['sweater', 'hoodie'].includes(p.look.topStyle) && !['long'].includes(p.look.hair)).slice(0, POOL.board).map((p) => ({ ...p, look: { ...p.look, topStyle: 'sweater', bottomStyle: 'chinos', glasses: 'none' }, bag: false, swing: 0.34, stoop: Math.max(0.03, p.stoop) }));
const plain = () => Array.from({ length: POOL.plain }, (_, i) => ({ look: { ...PLAIN }, dressy: true, bag: false, phones: false, sits: false, height: 1, width: 1, head: 1, pace: 1, swing: 0.8, stoop: 0, seed: `plain-${i}` }));

/** @returns {Promise<{group, slot(kind):number|null, free(i), height(i):number, gait(i), show(i, p, dt, look), hide(i), done()}>} */
export async function createBodies() {
  const persons = [...bearers(), ...plain()], drawn = dressCrowd(persons), { bodies, group, hide } = drawn;
  const used = new Set(), first = { board: 0, plain: persons.length - POOL.plain };
  const want = { yaw: 0 };
  group.name = 'people';
  return {
    group, hide,
    slot(kind) { const n = kind === 'board' ? first.plain : persons.length; for (let i = first[kind]; i < n; i++) if (!used.has(i)) { used.add(i); return i; } return null; },
    free(i) { used.delete(i); hide(i); },
    height: (i) => persons[i].height,
    gait: (i) => bodies[i],
    /** @param gone how much of them has left the picture, see src/people/crowd/aside.js */
    show(i, p, dt, yaw = 0, gone = 0) {
      want.yaw = yaw;
      drawn.show(i, p, dt, want, gone);
      p.jumped = false;
    },
    done: drawn.done,
  };
}
