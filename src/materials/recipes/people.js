// Things people carry, for whoever wants to lay one down somewhere: on a bench, on a table, in a window.
// The shapes that belong to them are phoneShape() and bagShape() in src/people/crowd/things.js.
import { vec3 } from 'three/tsl';
import { paper, phoneMaterial } from '../../people/crowd/things.js';

export default {
  people_phone: () => phoneMaterial(),
  people_bag: ({ noise }) => paper(vec3(0.40, 0.26, 0.11), { noise }),
};
