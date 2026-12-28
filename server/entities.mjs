// Turns &eacute; &#8217; and &#x1F600; into the characters they stand for. HTML knows 2231 names; here are the 400 or so that people write.

/** What the bytes 0x80 to 0x9F mean in windows-1252. Pages also use these numbers in &#146; where they never belonged. */
const WINDOWS_1252 = '\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178';
export const fromWindows1252 = (text) => text.replace(/[\u0080-\u009f]/g, (c) => WINDOWS_1252[c.charCodeAt(0) - 0x80]);

// These may come without their semicolon: the letters and signs from 160 to 255 in order, and the four that HTML itself needs.
const OLD = ('nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest '
  + 'Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig '
  + 'agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml').split(' ');
const old = new Map(OLD.map((name, i) => [name, String.fromCharCode(160 + i)]));
for (const [name, sign] of Object.entries({ amp: '&', lt: '<', gt: '>', quot: '"', AMP: '&', LT: '<', GT: '>', QUOT: '"', COPY: '\u00a9', REG: '\u00ae' })) old.set(name, sign);
const LONGEST_OLD = Math.max(...[...old.keys()].map((name) => name.length));

const runs = {
  913: 'Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho', 931: 'Sigma Tau Upsilon Phi Chi Psi Omega',
  945: 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigmaf sigma tau upsilon phi chi psi omega',
  256: 'Amacr amacr Abreve abreve Aogon aogon Cacute cacute Ccirc ccirc Cdot cdot Ccaron ccaron Dcaron dcaron Dstrok dstrok Emacr emacr', 278: 'Edot edot Eogon eogon Ecaron ecaron Gcirc gcirc Gbreve gbreve Gdot gdot Gcedil',
  292: 'Hcirc hcirc Hstrok hstrok Itilde itilde Imacr imacr', 302: 'Iogon iogon Idot imath IJlig ijlig Jcirc jcirc Kcedil kcedil', 313: 'Lacute lacute Lcedil lcedil Lcaron lcaron', 321: 'Lstrok lstrok Nacute nacute Ncedil ncedil Ncaron ncaron',
  332: 'Omacr omacr', 336: 'Odblac odblac OElig oelig Racute racute Rcedil rcedil Rcaron rcaron Sacute sacute Scirc scirc Scedil scedil Scaron scaron Tcedil tcedil Tcaron tcaron', 360: 'Utilde utilde Umacr umacr Ubreve ubreve Uring uring Udblac udblac Uogon uogon Wcirc wcirc Ycirc ycirc Yuml Zacute zacute Zdot zdot Zcaron zcaron',
  8592: 'larr uarr rarr darr harr', 8656: 'lArr uArr rArr dArr hArr', 8968: 'lceil rceil lfloor rfloor',
};
const single = {
  apos: 39, Tab: 9, NewLine: 10, excl: 33, num: 35, dollar: 36, percnt: 37, lpar: 40, rpar: 41, ast: 42, plus: 43, comma: 44, period: 46, sol: 47, colon: 58, semi: 59, equals: 61, quest: 63, commat: 64,
  lsqb: 91, lbrack: 91, bsol: 92, rsqb: 93, rbrack: 93, Hat: 94, lowbar: 95, grave: 96, lcub: 123, lbrace: 123, verbar: 124, vert: 124, rcub: 125, rbrace: 125,
  fnof: 402, circ: 710, caron: 711, tilde: 732, thetasym: 977, upsih: 978, piv: 982, ensp: 8194, emsp: 8195, numsp: 8199, puncsp: 8200, thinsp: 8201, hairsp: 8202, zwnj: 8204, zwj: 8205, lrm: 8206, rlm: 8207,
  hyphen: 8208, dash: 8208, ndash: 8211, mdash: 8212, horbar: 8213, lsquo: 8216, rsquo: 8217, sbquo: 8218, ldquo: 8220, rdquo: 8221, bdquo: 8222, dagger: 8224, Dagger: 8225, bull: 8226, bullet: 8226, hellip: 8230, mldr: 8230,
  permil: 8240, prime: 8242, Prime: 8243, lsaquo: 8249, rsaquo: 8250, oline: 8254, frasl: 8260, euro: 8364, numero: 8470, copysr: 8471, weierp: 8472, image: 8465, real: 8476, trade: 8482, alefsym: 8501, frac13: 8531, frac23: 8532, frac18: 8539,
  crarr: 8629, forall: 8704, part: 8706, exist: 8707, empty: 8709, nabla: 8711, isin: 8712, notin: 8713, ni: 8715, prod: 8719, sum: 8721, minus: 8722, lowast: 8727, radic: 8730, prop: 8733, infin: 8734, ang: 8736, and: 8743, or: 8744,
  cap: 8745, cup: 8746, int: 8747, there4: 8756, sim: 8764, cong: 8773, asymp: 8776, ne: 8800, equiv: 8801, le: 8804, ge: 8805, sub: 8834, sup: 8835, nsub: 8836, sube: 8838, supe: 8839, oplus: 8853, otimes: 8855, perp: 8869, sdot: 8901,
  lang: 10216, rang: 10217, loz: 9674, starf: 9733, star: 9734, phone: 9742, female: 9792, male: 9794, spades: 9824, clubs: 9827, hearts: 9829, diams: 9830, sung: 9834, flat: 9837, natural: 9838, sharp: 9839, check: 10003, cross: 10007,
};
const names = new Map(Object.entries(single).map(([name, code]) => [name, String.fromCharCode(code)]));
for (const [from, list] of Object.entries(runs)) list.split(' ').forEach((name, i) => names.set(name, String.fromCharCode(Number(from) + i)));

function fromNumber(code) {
  if (code >= 0x80 && code <= 0x9f) return WINDOWS_1252[code - 0x80];
  return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? '\ufffd' : String.fromCodePoint(code);
}

/** Names nobody knows stay as they are written, as in a browser. In running text "&copy2024" still means a sign and a year;
 *  in an attribute it does not, because addresses are full of "&copy=2". */
export function decodeEntities(text, { attribute = false } = {}) {
  if (!text.includes('&')) return text;
  return text.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z][a-z\d]*));?/gi, (whole, decimal, hex, name, at) => {
    if (decimal || hex) return fromNumber(decimal ? parseInt(decimal, 10) : parseInt(hex, 16));
    const closed = whole.endsWith(';'), sign = (closed && names.get(name)) || old.get(name);
    if (sign && (closed || !attribute || text[at + whole.length] !== '=')) return sign;
    if (attribute) return whole;
    for (let n = Math.min(name.length - 1, LONGEST_OLD); n > 1; n--) if (old.has(name.slice(0, n))) return old.get(name.slice(0, n)) + whole.slice(n + 1);
    return whole;
  });
}
