// What one drinks from, and bottles. Their foot stands at y = 0. Needs `drink_glass`, `drink`, `bottle`, `bottle_label` and `china` (src/town/rooms/bar/materials.js).
import { linear, scaleTint } from '../../geometry/colour.js';
import { Mesher, tube, turned } from '../../geometry/shapes.js';
import { curve } from './shapes.js';

const CLEAR = linear('#dfe8e4'), BEER = [0.86, 0.36, 0.045], FOAM = linear('#fff3dc'), RED = linear('#5a0d16'), WHISKY = linear('#c46a14'), WHITE = linear('#efe8da'), TEA = linear('#6a3312');
/** The glass itself, outside and inside in one line: only what faces the eye is drawn, which is the near outside and the far inside. */
const g = (at, points, sides = 24) => at.add('drink_glass', turned(points, sides), { tint: CLEAR, grime: 0.05 });
/** What is in it. cloudy: 0 light goes through, 1 foam */
const drink = (at, points, tint, cloudy, sides = 24) => at.add('drink', turned(points, sides), { tint, grime: cloudy });

export const GLASSES = {
  pint(at, { left = 0.7, sides = 24 } = {}) {
    if (left) {
      const top = 0.012 + 0.122 * left, r = 0.0302 + (top / 0.15) * 0.0083;
      drink(at, [[0.0001, 0.0125], [0.0285, 0.0125], [r, top]], BEER, 0.12, sides);
      drink(at, [[r, top], [r + 0.0003, top + 0.011], [r - 0.004, top + 0.0135], [r * 0.5, top + 0.0125], [0.0001, top + 0.0132]], FOAM, 1, sides);
    }
    g(at, [[0.0001, 0], [0.0305, 0], [0.032, 0.004], [0.035, 0.05], [0.0405, 0.1], [0.0405, 0.112], [0.0412, 0.149], [0.0402, 0.151], [0.0392, 0.149], [0.0388, 0.112], [0.0385, 0.1], [0.033, 0.05], [0.0295, 0.0115], [0.0001, 0.0115]], sides);
  },
  wine(at) {
    drink(at, [[0.0001, 0.0915], [0.0125, 0.0985], [0.0243, 0.1095], [0.0335, 0.1275], [0.0001, 0.1275]], RED, 0.1);
    g(at, [[0.0001, 0.0005], [0.034, 0.0005], [0.035, 0.003], [0.012, 0.007], [0.0042, 0.02], [0.0036, 0.075], [0.007, 0.088], [0.026, 0.108], [0.0385, 0.135], [0.0395, 0.155], [0.0345, 0.198], [0.0337, 0.1985], [0.0333, 0.198], [0.0386, 0.155], [0.0376, 0.135], [0.0252, 0.109], [0.0001, 0.091]]);
  },
  tumbler(at, { left = 0.3 } = {}) {
    drink(at, [[0.0001, 0.0125], [0.0355, 0.0145], [0.0362, 0.0145 + 0.05 * left], [0.0001, 0.0142 + 0.05 * left]], WHISKY, 0.02, 22);
    g(at, [[0.0001, 0], [0.036, 0], [0.0385, 0.004], [0.041, 0.086], [0.04, 0.0875], [0.0385, 0.086], [0.0365, 0.014], [0.0001, 0.012]], 22);
  },
  tea(at) {
    at.add('china', turned([[0.0001, 0.009], [0.021, 0.0085], [0.023, 0.014], [0.034, 0.032], [0.0395, 0.058], [0.0415, 0.0665], [0.04, 0.067], [0.0375, 0.058], [0.032, 0.033], [0.0001, 0.02]], 28), { tint: WHITE, grime: 0.15 });
    at.add('china', turned([[0.0375, 0.055], [0.0001, 0.0552]], 24), { tint: TEA, grime: 0.6 });
    at.add('china', tube(curve([[0.037, 0.056, 0], [0.052, 0.058, 0], [0.057, 0.044, 0], [0.047, 0.028, 0], [0.033, 0.029, 0]], 4), 0.0032, { sides: 6 }), { tint: WHITE, grime: 0.15 });
  },
};

/** What a cup of tea stands on. It stays on the table when somebody drinks. */
export function saucer(at) {
  at.add('china', turned([[0.0001, 0.004], [0.042, 0.003], [0.052, 0.008], [0.072, 0.0145], [0.0725, 0.0165], [0.05, 0.0115], [0.028, 0.0085], [0.0001, 0.0085]], 30), { tint: WHITE, grime: 0.15 });
  at.add('china', turned([[0.0001, 0], [0.026, 0.0005], [0.0275, 0.0045]], 20), { tint: scaleTint(WHITE, 0.9), grime: 0.2 });
}

const SHAPES = { // radius and height of a bottle's shoulder, neck and lip
  wine: [0.0375, 0.185, 0.0145, 0.245, 0.3], claret: [0.036, 0.2, 0.0145, 0.235, 0.305], stout: [0.042, 0.15, 0.015, 0.205, 0.25], square: [0.043, 0.175, 0.016, 0.2, 0.235], tall: [0.031, 0.23, 0.013, 0.275, 0.335], flask: [0.052, 0.115, 0.0155, 0.17, 0.225],
};
export const BOTTLES = Object.keys(SHAPES);
export const LABELS = 16; // on the sheet of `bottle_label`, four by four

/** Paper round the front of a bottle. */
function paper(r, y0, y1, which, reach = 1.4, steps = 9) {
  const m = new Mesher(), u = (which % 4) / 4, v = Math.floor(which / 4) / 4, on = (t) => (0.01 + 0.98 * t) / 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps - 0.5) * 2 * reach, n = [Math.sin(a), 0, Math.cos(a)];
    m.vertex([n[0] * r, y0, n[2] * r], n, [u + on(i / steps), v + on(1)]); m.vertex([n[0] * r, y1, n[2] * r], n, [u + on(i / steps), v + on(0)]);
    if (i) { const o = i * 2 - 2; m.index.push(o, o + 2, o + 3, o, o + 3, o + 1); }
  }
  return m.build();
}

/** kind: one of BOTTLES; tint: what is left of white light behind it; behind: how much light there is, 0..1; label: 0 to 15 or null; left: how full it is */
export function bottle(at, kind, { tint, behind = 0.3, label = null, cap = linear('#6b2320'), left = 0.9, sides = 16 } = {}) {
  const [r, shoulder, neck, bend, top] = SHAPES[kind];
  const glass = turned([[0.0001, 0.001], [r * 0.93, 0.001], [r, 0.006], [r, shoulder], [r * 0.93, shoulder + (bend - shoulder) * 0.35], [r * 0.55, shoulder + (bend - shoulder) * 0.75], [neck, bend], [neck * 0.94, top - 0.02], [neck * 1.12, top - 0.017], [neck * 1.1, top]], sides), { uv, position } = glass.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i) / (shoulder * left));
  at.add('bottle', glass, { tint, grime: behind });
  at.add('china', turned([[neck * 1.16, top - 0.034], [neck * 1.18, top + 0.003], [neck, top + 0.0065], [0.0001, top + 0.0065]], 10), { tint: cap, grime: 0.4 });
  if (label !== null) at.add('bottle_label', paper(r + 0.0007, shoulder * 0.2, shoulder * 0.2 + Math.min(shoulder * 0.62, r * 2.5), label), { tint: [0.8, 0.8, 0.78] });
}
