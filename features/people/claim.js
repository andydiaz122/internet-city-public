// How somebody makes a figure their own without telling this city anything: they put one line into their own public profile.
//   city: 7F3K-92QD              it is me
//   city: 7F3K-92QD links only   and nobody here repeats my words
//   city: no                     I do not want to be here
// The code is made from the address of the profile, so every city works out the same one and no server keeps a list. It is no secret and need
// not be one: what counts is that only the person can write into their own profile.
const LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ'; // none that look alike: no 0 and O, no 1, I and L; no U, so that no words come out
const CODE = new RegExp(`(?<![${LETTERS}])([${LETTERS}]{4})[ -]?([${LETTERS}]{4})(?![${LETTERS}])`, 'i');

/** Two halves of 32 bits from a text, always the same ones. */
function halves(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return [a >>> 0, b >>> 0];
}
/** @param {string} page the address of the profile, as pageOf() writes it @returns {string} such as 7F3K-92QD */
export function codeOf(page) {
  const four = (n) => Array.from({ length: 4 }, (_, i) => LETTERS[Math.floor(n / LETTERS.length ** i) % LETTERS.length]).join('');
  return halves(`internet city ${String(page).toLowerCase()}`).map(four).join('-');
}

/** @param {string[]} texts what the profile says about itself, and its fields as "name: value"
 *  @returns {{claimed:boolean, no:boolean, quotes:boolean, linksOnly:boolean}} What somebody asks for is done even if the code is wrong or missing:
 *    it stands in their own profile, and too much silence harms nobody. */
export function readClaim(texts, page) {
  const lines = texts.flatMap((text) => String(text ?? '').normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-').split(/[\r\n|]+/)), said = lines.flatMap((line) => [...line.matchAll(/(?:^|[^\p{L}\p{N}])city\s*[:=]\s*(.*)$/giu)].map((m) => m[1].trim()));
  const code = codeOf(page).replace('-', ''), has = (pattern) => said.some((words) => pattern.test(words));
  const linksOnly = has(/\blinks? only\b/i);
  return { claimed: said.some((words) => { const m = CODE.exec(words); return Boolean(m) && `${m[1]}${m[2]}`.toUpperCase() === code; }), no: has(/^(?:[\w-]{8,9}[\s,;]+)?no(?![\p{L}\p{N}])(?!\s+(quotes?|words)\b)/iu), quotes: !linksOnly && !has(/\bquotes? off\b|\bno (quotes?|words)\b/i), linksOnly };
}
