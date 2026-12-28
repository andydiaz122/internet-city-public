// The type of the city's posters: one family, black on white, links blue and underlined (docs/INTERFACE.md). All lengths are in
// units of the sheet; a painter turns them into pixels.
import { lettersOf } from './breaking.js';

export const PAPER = '#fff', INK = '#000', SECOND = '#555', LINK = '#0000EE', HAIR = '#bbb';
export const UNDER = { offset: 0.12, thick: 0.055 }; // of a link, in em

/** The sizes in the type case, large to small. A fixed set, like a printer's, so that neighbouring sheets go together. */
export const SIZES = [190, 176, 163, 151, 140, 130, 120, 111, 103, 95, 88, 82, 76, 70, 65, 60, 56, 52, 48, 45, 42, 39, 36, 34, 32, 30, 28, 26.5, 25, 23.5, 22, 21, 20, 19, 18, 17, 16];

// Letters Times does not have come from other fonts. Left alone, a browser may choose different ones for a canvas than for an
// element, so the ones that go with Times are named.
const EAST = { ja: '"Hiragino Mincho ProN", "Yu Mincho", "MS PMincho"', zh: '"Songti SC", SimSun, "Noto Serif CJK SC"', ko: 'AppleMyungjo, Batang, "Noto Serif CJK KR"' };
export function familyFor(lang = '') {
  const first = lang.slice(0, 2).toLowerCase(), order = [first, 'ja', 'zh', 'ko'].filter((l, i, all) => EAST[l] && all.indexOf(l) === i);
  return `"Times New Roman", Times, ${order.map((l) => EAST[l]).join(', ')}, serif`;
}
export const fontOf = ({ bold, family }, size) => `${bold ? 'bold ' : ''}${size}px ${family}`;

const between = (steps, size) => {
  const i = steps.findIndex(([s]) => size <= s);
  if (i <= 0) return steps.at(i < 0 ? -1 : 0)[1];
  const [[a, from], [b, to]] = [steps[i - 1], steps[i]];
  return from + ((to - from) * (size - a)) / (b - a);
};
// Large type wants its lines closer together and its letters a little tighter than small type.
const LEADING = [[16, 1.34], [22, 1.27], [32, 1.17], [45, 1.08], [72, 0.99], [116, 0.93], [190, 0.88]];
const TRACKING = [[36, 0], [64, -0.012], [116, -0.022]];

const TALL = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}]/u;
const PICTORIAL = /\p{Extended_Pictographic}/u;
const SEPARATE = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]*$/u; // letters that may move closer

/** How a text wants to be set, whatever its size. */
export function mannerOf(text) {
  const tall = TALL.test(text), pictorial = PICTORIAL.test(text);
  return {
    leading: (size) => Math.max(between(LEADING, size), tall ? 1.22 : pictorial ? 1.1 : 0),
    tracking: SEPARATE.test(text) ? (size) => between(TRACKING, size) : () => 0,
    rise: tall ? 0.86 : 0.67, // from the top of a line's letters to its baseline, in em
    fall: 0.22,
  };
}

// Apple's emoji are drawn larger in small type: 20 pixels wide in type of 16, and only from 24 on as wide as the type is high. A
// layout knows no pixels and plans with one width. So that nothing is pushed out of its column, a painter sets them from smaller type.
const PICTURE_LETTER = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u, swelling = new Map();
const ALMOST = 0.02; // of a pixel: 28.99 are 29, whoever rounded on the way
let scales;
function swells(letter, style) {
  const key = `${style.family} ${letter}`;
  if (!swelling.has(key)) {
    scales ??= document.createElement('canvas').getContext('2d');
    const [small, large] = [16, 100].map((size) => { scales.font = fontOf(style, size); return scales.measureText(letter).width / size; });
    swelling.set(key, small > large * 1.1);
  }
  return swelling.get(key);
}
/** Cuts words before and behind emoji that need type of their own. @returns {{text:string, emoji:boolean}[]} */
export function partsOf(text, style) {
  if (!PICTURE_LETTER.test(text)) return [{ text, emoji: false }];
  return lettersOf(text).reduce((parts, letter) => {
    const emoji = PICTURE_LETTER.test(letter) && swells(letter, style), last = parts.at(-1);
    return last?.emoji === emoji ? [...parts.slice(0, -1), { text: last.text + letter, emoji }] : [...parts, { text: letter, emoji }];
  }, []);
}
/** The type in which emoji are as wide as `size` pixels of the screen, and how much room is left beside each, as emoji keep to whole
 *  pixels. In lines from right to left it is not used: browsers do not space letters in Arabic. */
export function emojiType(size) {
  const whole = Math.floor(size + ALMOST);
  return { size: Math.max(whole * 0.8, Math.min(whole, whole * 2 - 24)), beside: size - whole };
}
/** The same for an element that may grow: `size` is a length, `density` the pixels of the screen for one of the page. */
export function emojiStyle(size, density) {
  const whole = `round(down,${size} + ${ALMOST / density}px,${1 / density}px)`;
  return { size: `max(.8*${whole},min(${whole},2*${whole} - ${24 / density}px))`, beside: `${size} - ${whole}` };
}

/** Measures words on a canvas nobody sees. @returns {(text:string, style:{bold?:boolean, family:string}) => number} width in em */
export function createMeasure() {
  const context = document.createElement('canvas').getContext('2d'), kept = new Map();
  context.textRendering = 'geometricPrecision';
  return (text, style) => {
    const font = fontOf(style, 100), key = `${font} ${text}`;
    let width = kept.get(key);
    if (width === undefined) {
      if (kept.size > 20_000) kept.clear();
      context.font = font;
      width = context.measureText(text).width / 100;
      kept.set(key, width);
    }
    return width;
  };
}
