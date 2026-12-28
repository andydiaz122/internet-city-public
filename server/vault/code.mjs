// The codes the city makes itself: six groups of five characters, for the file somebody takes along and for the paper in a drawer.
//   K7MPD 3XWYA 9CF4T HJ2RN 6EVX8 PT5KM
// None of the 25 characters looks like another one, also when it is written by hand. The fifth of every group is worked out from the four
// before it and from the place of the group, so one wrong character, two that changed places, or two groups that did are noticed, and it can
// be said where. 24 characters are left to chance: 111 bits, more than anybody can ever try.
// No imports, because this runs in the page and in the server.
const LETTERS = '23456789ACDEFHJKMNPRTVWXY', GROUPS = 6, FREE = 4;
const MEANT = { 0: 'D', O: 'D', Q: 'D', Z: '2', S: '5', G: '6', B: '8', U: 'V' }; // not among them, so these can only have been misread
export const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

/** The weights 1, 2, 3, 4, 1 and their differences have no factor with 25 in common: no single slip adds up to nothing. */
const checkOf = (numbers, place) => (((-numbers.reduce((sum, n, i) => sum + n * (i + 1), place * 7)) % 25) + 25) % 25;

export function makeCode(random = (bytes) => globalThis.crypto.getRandomValues(bytes)) {
  const numbers = [];
  while (numbers.length < GROUPS * FREE) for (const byte of random(new Uint8Array(64))) if (byte < 250 && numbers.length < GROUPS * FREE) numbers.push(byte % 25); // above 250 some would come more often than others
  return Array.from({ length: GROUPS }, (_, place) => { const free = numbers.slice(place * FREE, (place + 1) * FREE); return [...free, checkOf(free, place)].map((n) => LETTERS[n]).join(''); }).join(' ');
}

/** What somebody has typed, with small letters, other signs between the groups or none at all.
 *  @returns {{code:string}|{wrong:string, group?:number}} code: as makeCode() wrote it; wrong: what is the matter, in words; group: from 1 */
export function readCode(text) {
  const typed = String(text ?? '').normalize('NFKC').toUpperCase(), whole = [...typed.replace(/[^\p{L}\p{N}]+/gu, '')].map((c) => MEANT[c] ?? c).join('');
  if (!whole) return { wrong: 'Type the code.' };
  const apart = typed.split(/[^\p{L}\p{N}]+/u).filter(Boolean), short = apart.length === GROUPS ? apart.findIndex((part) => [...part].length !== FREE + 1) : -1;
  if (short >= 0) return { wrong: `The ${ORDER[short]} group has ${[...apart[short]].length} characters. Every group has five.`, group: short + 1 };
  if ([...whole].length !== GROUPS * (FREE + 1)) return { wrong: `The code has six groups of five characters, 30 in all. These are ${[...whole].length}.` };
  const groups = whole.match(/.{5}/gu);
  for (const [place, group] of groups.entries()) {
    const numbers = [...group].map((c) => LETTERS.indexOf(c)), odd = numbers.indexOf(-1);
    if (odd >= 0) return { wrong: `“${group[odd]}” in the ${ORDER[place]} group never stands in a code.`, group: place + 1 };
    if (checkOf(numbers.slice(0, FREE), place) !== numbers[FREE]) return { wrong: `The ${ORDER[place]} group is not as it was written down. Look at it again.`, group: place + 1 };
  }
  return { code: groups.join(' ') };
}
