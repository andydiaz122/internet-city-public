// What hangs in a street is seen by everybody who comes by, and nobody asked for it. So words of pornography, coarse words, and words that are
// made to hurt people for what they are keep a poster off the street. A list of words knows no meaning, and it takes some titles that would have
// done no harm. That costs little here, where fifteen places are filled from thousands of things. What must never be on it: words for who people
// are and whom they love, for illness and for help. A list with those keeps whole groups of people off the street.
const ENDS = '(?:s|es|ed|er|ers|ing|in|y)?';
const WORDS = [
  // pornography, and the trade in it
  'porn\\p{L}*', 'xxx', 'nsfw', 'hentai', 'onlyfans', 'milfs?', 'camgirls?', 'blow\\s?jobs?', 'hand\\s?jobs?', 'dildos?', 'butt\\s?plugs?', 'sex\\s(?:toys?|dolls?|tapes?|cams?|robots?)', 'sexting', 'strippers?', 'nudes', 'dick\\s?pics?',
  'orgasm\\p{L}*', 'masturbat\\p{L}*', 'jerk(?:ing)?\\soff', 'jack(?:ing)?\\soff', 'cum', 'cumshots?', 'creampies?', 'gangbangs?', 'threesomes?', 'org(?:y|ies)', 'fellatio', 'cunnilingus', 'erotic\\p{L}*', 'fetish\\p{L}*', 'bdsm', 'kink(?:y|s)?', 'horny', 'boobs?', 'boobies', 'titties', 'tits', 'upskirts?', 'incest',
  // coarse
  `(?:mother|cluster|un|brain|mind)?\\s?fuck${ENDS}`, 'f[*#@]+c?k\\p{L}*', `(?:bull|horse|dog|ape|dip|bat)?\\s?shit${ENDS}`, 'sh[*#@]+t\\p{L}*', 'cunts?', 'puss(?:y(?!\\s(?:riot|willow))|ies)', 'cocks?ucker\\p{L}*', 'dickheads?', 'ass\\s?holes?', 'arse\\s?holes?', 'bitch(?:es|ing|y)?', 'whores?', 'slut(?:s|ty)?', 'wank(?:s|er|ers|ing)?', 'twats?',
  // made to hurt
  'n[i1!]gg(?:er|a|ah|az)s?', 'f[a4@]gg?[o0]ts?', 'fags?', 'k[i1]kes?', 'sp[i1]cs?', 'ch[i1]nks?', 'wetbacks?', 'g[o0]{2}ks?', 'tr[a4]nn(?:y|ies)', 'shemales?', 'retard(?:s|ed)?', 'subhumans?',
];
const ANY = new RegExp(`(?<![\\p{L}\\p{N}])(?:${WORDS.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
const HOSTS = /(?:^|\.)(?:pornhub|xvideos|xnxx|xhamster|redtube|youporn|onlyfans|fansly|chaturbate|stripchat|rule34|e621|nhentai)\.\p{L}{2,}$/iu;
/** Marks above the letters, letters from another drawer of the same alphabet and invisible signs between them hide nothing. */
const plain = (text) => String(text).normalize('NFKD').replace(/[\p{M}\u200b-\u200f\u2060\u00ad]/gu, '').replace(/[-_]+/g, ' ');

/** @param {string} host where it leads @param {...string} texts all that can be read of it  @returns {boolean} whether it may hang where everybody sees it */
export const proper = (host, ...texts) => !HOSTS.test(host) && !texts.some((text) => text && ANY.test(plain(text)));
