// Who is out today: invented people, none of them anybody. Everything comes from shuffled decks, so that the same coat
// does not turn up twice in a row, and hair goes with skin the way it does in a big city.
import { random } from '../../geometry/random.js';
import { CHOICES, SIZE } from '../outfit.js';

const COLOURS = {
  coat: ['#26272a', '#8a6d49', '#1c2637', '#5f605e', '#33312b', '#9c907d', '#442726', '#3b4149'],
  puffer: ['#17191c', '#2c3729', '#1f2c44', '#5e2a22', '#474d53', '#7d6430', '#20383a'],
  hoodie: ['#74777a', '#202327', '#2a374d', '#55624f', '#653631', '#a9a192', '#3a3d41'],
  sweater: ['#b9ae98', '#343b48', '#66523f', '#6e352b', '#414e3a', '#7f8183', '#2b2d31', '#5a4453'],
  jeans: ['#2f4466', '#1d2632', '#1e2127', '#3f5877', '#27364d', '#1a212c'],
  chinos: ['#7d6e55', '#2a2a2c', '#4c4c45', '#1e2430', '#5b4a39', '#38393b'],
  shoes: ['#d2cdc1', '#1d1b1a', '#c9c4b8', '#4a4f55', '#7a2c26', '#d2cdc1', '#33415a'],
  leather: ['#17120f', '#3a2417', '#14110f', '#55341f', '#241a14'],
  hat: ['#2f3338', '#6b3328', '#b0882e', '#2a4536', '#2d3e52', '#b9b09f', '#17181a'],
};
const BLACK = '#14100e', DARK = '#2b1d14', BROWN = '#4a3120', LIGHT = '#6d4a2c', SAND = '#8f7350', BLOND = '#b89c74', RED = '#7d4128', AUBURN = '#452a20', ASH = '#5d5044', HONEY = '#a57f4e', GREY = '#77736d', WHITE = '#cfcac0';
/** natural hair colours for the light, middle and dark thirds of the skin tones */
const HAIR = [[BROWN, DARK, HONEY, SAND, AUBURN, BLOND, BLACK, RED, GREY, ASH, LIGHT, WHITE], [BLACK, DARK, AUBURN, BLACK, BROWN, DARK, GREY], [BLACK, DARK, BLACK, BLACK, BROWN, BLACK, GREY]];
const STYLES = {
  a: [['crop', 'sweep', 'part', 'buzz', 'crop', 'curls', 'part', 'sweep', 'none', 'crop'], ['crop', 'part', 'sweep', 'buzz', 'curls', 'crop'], ['crop', 'buzz', 'curls', 'crop', 'none', 'curls']],
  b: [['long', 'bob', 'long', 'sweep', 'bob', 'curls', 'long', 'part'], ['long', 'bob', 'long', 'curls', 'bob', 'sweep'], ['curls', 'crop', 'long', 'curls', 'bob', 'curls']],
};
/** How much of its length a barber has left of a style, from the shortest to the longest. */
const CUT = { crop: [0.62, 1], sweep: [0.7, 1], part: [0.7, 1], curls: [0.5, 1], bob: [0.68, 1], long: [0.52, 1] };

/** Deals a list again and again, in another order each time and never the same card twice running. */
function deck(list, r) {
  let pile = [], last;
  return () => {
    if (!pile.length) { pile = [...list]; for (let i = pile.length - 1; i > 0; i--) { const j = r.int(0, i); [pile[i], pile[j]] = [pile[j], pile[i]]; } if (pile[pile.length - 1] === last && pile.length > 1) pile.unshift(pile.pop()); }
    return (last = pile.pop());
  };
}

/** @returns {{look:object, cut:number, dressy:boolean, bag:boolean, phones:boolean, sits:boolean, height:number, width:number, head:number, pace:number, swing:number, stoop:number, seed:string}[]}
 *  cut: share of the length of the hair that is left; height and width: factors on the modelled body; pace: factor on the usual walking speed; swing: how much the arms move; stoop: radians.
 *  A hand with a bag holds no phone, and coats and bags are not made for sitting. */
export function cast(count, seed = 'crowd') {
  const r = random(seed), scissors = random(`${seed} hair`), decks = new Map(), draw = (key, list) => { if (!decks.has(key)) decks.set(key, deck(list, r)); return decks.get(key)(); };
  return Array.from({ length: count }, (_, i) => {
    const body = draw('body', ['a', 'b', 'a', 'b']), tone = draw('skin', CHOICES.skin), third = Math.min(2, Math.floor(CHOICES.skin.indexOf(tone) / 4));
    const topStyle = draw(`top-${body}`, ['coat', 'puffer', 'hoodie', 'coat', 'sweater', 'coat', 'puffer', 'sweater', 'hoodie']), bottomStyle = draw('bottom', ['jeans', 'jeans', 'chinos']);
    const dressy = topStyle === 'coat' ? r.chance(0.8) : bottomStyle === 'chinos' && r.chance(0.5), hairColour = draw(`hair${third}`, HAIR[third]), old = hairColour === GREY || hairColour === WHITE;
    const hat = r.chance(0.15) ? 'beanie' : r.chance(0.09) && topStyle !== 'coat' ? 'cap' : 'none';
    const look = {
      body, skin: tone, hair: draw(`style-${body}${third}`, STYLES[body][third]), hairColour, eyes: third ? CHOICES.eyes[0] : draw('eyes', CHOICES.eyes),
      beard: body === 'a' ? draw('beard', ['none', 'stubble', 'none', 'short', 'none']) : 'none', glasses: r.chance(old ? 0.5 : 0.2) ? 'square' : 'none',
      hat, hatColour: draw('hat', COLOURS.hat), topStyle, top: draw(topStyle, COLOURS[topStyle]), bottomStyle, bottom: draw(bottomStyle, COLOURS[bottomStyle]), shoes: dressy ? draw('leather', COLOURS.leather) : draw('shoes', COLOURS.shoes),
    };
    const bag = r.chance(0.17), height = (body === 'a' ? r.range(0.945, 1.055) : r.range(0.935, 1.05)), stout = draw('build', [0.96, 1.0, 1.05, 0.98, 1.09, 1.02, 1.13]);
    return { look, cut: look.hair in CUT ? scissors.range(...CUT[look.hair]) : 1, dressy, bag, head: SIZE[body] * r.range(0.97, 1.03), phones: !bag, sits: !bag && topStyle !== 'coat', height, width: height * stout, pace: r.range(0.88, 1.12) * (old ? 0.84 : 1), swing: r.range(0.55, 1.05), stoop: r.range(-0.02, 0.05) + (old ? 0.07 : 0), seed: `${seed}-${i}` };
  });
}
