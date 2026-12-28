// A hundred people in the same grey: the bodies of the passers-by, dressed alike, so that nobody stands out and nobody is meant.
// Where each of them is says plan.js. This only draws them.
import { dressCrowd } from '../../../src/people/crowd/bodies.js';
import { cast } from '../../../src/people/crowd/cast.js';

const PLAIN = { topStyle: 'sweater', bottomStyle: 'chinos', bottom: '#33363a', shoes: '#cfc9bc', hat: 'none', glasses: 'none' };

export async function createPeople({ count = 100 } = {}) {
  const persons = cast(count, 'the hundred').map((p) => ({ ...p, bag: false, look: { ...p.look, ...PLAIN } }));
  const drawn = dressCrowd(persons), { group } = drawn;
  group.name = 'the hundred';
  const at = {};
  return {
    group, count,
    /** A sped-up walk has the same number of steps between the gates. */
    show(list, dt, haste = 1) {
      list.forEach((p, i) => {
        Object.assign(at, p, { speed: p.speed / haste, jumped: p.jumped });
        drawn.show(i, at, dt * haste, undefined, 0, p.colour);
      });
      drawn.done();
    },
  };
}
