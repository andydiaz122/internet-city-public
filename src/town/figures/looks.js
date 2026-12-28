// Everybody whom one can talk to in this town. All of them are invented; nobody here is meant to look like anybody.
// The four residents share the same wardrobe settings as visitors. Others come for a conversation.
// The manner settings describe posture and gestures.
//   lean -1 back..1 forward; slump 0 upright..1; wide 0..1 how far elbows and knees go out; hands: left, right; habits: where they lie at other times;
//   mood: what is left of a smile when nothing happens; lively: how often they move, nod and drink
const look = (body, height, build, skin, hair, hairColour, topStyle, top, bottomStyle, bottom, more = {}) => ({ body, height, build, skin, hair, hairColour, topStyle, top, bottomStyle, bottom, shoes: '#1d1b1a', ...more });

export const OTHERS = {
  // ---- the table for two ----
  // 38, helps people to keep their voice
  liv: look('b', '1.75', 'slim', '#d2b2a0', 'bob', '#8b775d', 'sweater', '#33424a', 'chinos', '#4b4a48', {
    eyes: '#75858c', name: 'Liv', head: 'liv',
    manner: { lean: -0.15, slump: 0.10, wide: 0.15, hands: ['table', 'glass'], habits: [['table', 'glass'], ['folded', 'folded'], ['lap', 'table'], ['table', 'table']], mood: 0.08, lively: 0.3 },
  }),
  // 41, teaches frightened adults to swim
  ruben: look('a', '1.90', 'sturdy', '#b88f74', 'crop', '#2f2621', 'sweater', '#3f5a63', 'jeans', '#2d3644', {
    eyes: '#5b4028', beard: 'stubble', name: 'Ruben', head: 'ruben',
    manner: { lean: 0.40, slump: 0.55, wide: 0.75, hands: ['table', 'table'], habits: [['table', 'glass'], ['table', 'table'], ['knee', 'table'], ['folded', 'folded']], mood: 0.24, lively: 0.7 },
  }),
  // ---- the office ----
  // 34, holds the first call
  femke: look('b', '1.70', 'usual', '#d8b09c', 'bob', '#93603c', 'sweater', '#54705f', 'jeans', '#39455a', {
    eyes: '#66806a', name: 'Femke', head: 'femke', wears: ['collar'],
    manner: { lean: 0.45, slump: 0.10, wide: 0.40, hands: ['table', 'table'], habits: [['table', 'table'], ['folded', 'folded'], ['table', 'lap'], ['table', 'table']], mood: 0.24, lively: 0.85 },
  }),
  // 52, the head of the house
  vera: look('b', '1.70', 'slim', '#c5a088', 'bob', '#3a322d', 'sweater', '#33363e', 'chinos', '#26272b', {
    eyes: '#4d3a2a', name: 'Vera', head: 'vera', wears: ['jacket', 'collar'],
    manner: { lean: -0.25, slump: 0, wide: 0.20, hands: ['folded', 'folded'], habits: [['folded', 'folded'], ['table', 'folded'], ['table', 'table'], ['lap', 'lap']], mood: 0.02, lively: 0.15 },
  }),
  // 45, has done the work of two
  owen: look('a', '1.85', 'heavy', '#74523f', 'buzz', '#1f1a18', 'sweater', '#3c4654', 'chinos', '#2e3038', {
    eyes: '#4a3423', name: 'Owen', head: 'owen', wears: ['jacket', 'collar'],
    manner: { lean: 0.30, slump: 0.65, wide: 0.70, hands: ['table', 'table'], habits: [['table', 'table'], ['folded', 'folded'], ['table', 'knee'], ['table', 'table']], mood: 0.08, lively: 0.45 },
  }),
  // 29, wants to change everything
  ilse: look('b', '1.65', 'slim', '#cda991', 'crop', '#2c2523', 'sweater', '#a4533a', 'jeans', '#23262d', {
    eyes: '#5f6b50', name: 'Ilse', head: 'ilse',
    manner: { lean: 0.65, slump: 0.20, wide: 0.45, hands: ['table', 'table'], habits: [['table', 'table'], ['table', 'knee'], ['folded', 'folded'], ['table', 'table']], mood: 0.14, lively: 0.95 },
  }),
  // 58, does the pay
  henrik: look('a', '1.75', 'usual', '#d0a895', 'crop', '#9b9288', 'sweater', '#57605c', 'chinos', '#4a4640', {
    eyes: '#6f828c', glasses: 'round', name: 'Henrik', head: 'henrik', wears: ['cardigan', 'collar'],
    manner: { lean: 0, slump: 0.35, wide: 0.10, hands: ['folded', 'folded'], habits: [['folded', 'folded'], ['table', 'table'], ['lap', 'lap'], ['folded', 'folded']], mood: 0.16, lively: 0.35 },
  }),
  // ---- something to be told ----
  // 68, a baker, and the visitor is his child
  anselm: look('a', '1.75', 'heavy', '#c49a86', 'crop', '#a39d95', 'sweater', '#8d8577', 'chinos', '#55524c', {
    eyes: '#61747e', name: 'Anselm', head: 'anselm', wears: ['apron'],
    manner: { lean: 0.15, slump: 0.60, wide: 0.70, hands: ['table', 'table'], habits: [['table', 'table'], ['folded', 'folded'], ['table', 'table'], ['knee', 'table']], mood: 0, lively: 0.12 },
  }),
  // ---- the kitchen table: whoever the visitor sees in them ----
  'somebody-35': look('a', '1.80', 'usual', '#c79f87', 'part', '#5a4838', 'sweater', '#6b7480', 'jeans', '#38404c', {
    eyes: '#6a5a3e', name: 'Somebody', head: 'somebody-35',
    manner: { lean: 0.20, slump: 0.40, wide: 0.45, hands: ['table', 'table'], habits: [['table', 'table'], ['folded', 'folded'], ['table', 'glass'], ['lap', 'table']], mood: 0.14, lively: 0.45 },
  }),
  'somebody-65': look('b', '1.65', 'usual', '#cda48f', 'crop', '#8f877d', 'sweater', '#7a6a72', 'chinos', '#5c5852', {
    eyes: '#6b5c44', name: 'Somebody', head: 'somebody-65',
    manner: { lean: 0.10, slump: 0.35, wide: 0.30, hands: ['folded', 'folded'], habits: [['folded', 'folded'], ['table', 'table'], ['table', 'glass'], ['lap', 'lap']], mood: 0.16, lively: 0.35 },
  }),
};

export const LOOKS = Object.assign(Object.create(OTHERS), {
  // 59, owns the bar and has run it standing up for thirty years.
  ines: look('b', '1.70', 'heavy', '#c0957c', 'bob', '#756c63', 'sweater', '#55211e', 'jeans', '#2a2a2c', {
    eyes: '#6e4c2d', name: 'Ines', head: 'ines',
    manner: { lean: 0.35, slump: 0.25, wide: 0.9, hands: ['table', 'table'], habits: [['table', 'table'], ['folded', 'folded'], ['table', 'glass'], ['knee', 'table']], mood: 0.20, lively: 0.6 },
  }),
  // 43, plays the piano and teaches children.
  tobin: look('a', '1.95', 'slim', '#c7a08b', 'crop', '#4d4239', 'sweater', '#454a3c', 'chinos', '#5a5a52', {
    beard: 'stubble', eyes: '#4f6f86', shoes: '#7a4a2a', name: 'Tobin', head: 'tobin',
    manner: { lean: 0.12, slump: 0.85, wide: 0.35, hands: ['table', 'glass'], habits: [['table', 'glass'], ['table', 'table'], ['folded', 'folded'], ['knee', 'table']], mood: 0.16, lively: 0.45 },
  }),
  // 74, widow, carried the post for forty-one years in all weathers.
  margo: look('b', '1.55', 'slim', '#ceae9c', 'curls', '#c9c4ba', 'sweater', '#8a6a3c', 'chinos', '#8a7a5f', {
    glasses: 'square', eyes: '#6f8a99', name: 'Margo', head: 'margo', wears: ['cardigan'],
    manner: { lean: 0.02, slump: 0.3, wide: 0.05, hands: ['folded', 'folded'], habits: [['folded', 'folded'], ['lap', 'lap'], ['table', 'glass'], ['folded', 'folded']], mood: 0.24, lively: 0.3 },
  }),
  // 51, repairs boats; tired and cheerful.
  sunil: look('a', '1.75', 'heavy', '#875f49', 'curls', '#36312e', 'hoodie', '#2c4257', 'jeans', '#263650', {
    beard: 'short', eyes: '#5c3d22', shoes: '#7a4a2a', name: 'Sunil', head: 'sunil',
    manner: { lean: 0.55, slump: 0.7, wide: 1, hands: ['table', 'table'], habits: [['table', 'glass'], ['table', 'table'], ['knee', 'table'], ['folded', 'folded']], mood: 0.28, lively: 0.9 },
  }),
});
