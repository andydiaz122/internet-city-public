// What the city makes no note of, even when the visitor speaks of it: health, faith, politics, whom somebody loves, where somebody comes from, how old somebody is,
// and sums of money. The words stay in the answer, which only the visitor reads; no fact is made from the sentence they stand in. A list of words is blunt: it lets
// some things through and stops some harmless ones. That is why every note is shown before it is kept.
const TOUCHY = [
  ['your health', /\b(ill|illness|sick\w*|disease|doctors?|dr\.|hospital\w*|clinic\w*|therap\w+|diagnos\w+|depress\w+|anxiety|panic|burn-?out|adhd|autis\w+|medicat\w+|medicine|pills?|surgery|operated|cancer|diabet\w+|pregnan\w+|miscarriage|disab\w+|wheelchair|psychiatr\w+|psycholog\w+|rehab|addict\w+|alcoholi\w+|sober|allerg\w+|asthma|migraine\w*|injur\w+|overdose|dentist|vaccin\w+|period pains?|insomnia)\b/i],
  ['faith', /\b(god|allah|church\w*|mosque\w*|synagogue\w*|temple|pray\w*|prayer\w*|bible|quran|koran|torah|mass|sermon|priest\w*|pastor\w*|imam\w*|rabbi\w*|christian\w*|catholic\w*|protestant\w*|muslim\w*|islam\w*|jew|jews|jewish|hindu\w*|buddhis\w+|atheis\w+|baptis\w+|ramadan|lent|shabbat|sabbath|religio\w+|faith)\b/i],
  ['politics', /\b(politic\w*|part(?:y|ies) (?:member|meeting|congress)|elections?|elected|vot(?:e|ed|es|ing)|ballot\w*|democrats?|republicans?|socialis\w+|communis\w+|liberals?|conservatives?|fascis\w+|parliament|senator\w*|union (?:member|meeting|dues)|trade unions?|labou?r unions?|protests?|demonstrations?|rally|campaigned)\b/i],
  ['whom you love', /\b(gay|lesbian|bisexual\w*|homosexual\w*|heterosexual\w*|straight guy|queer|trans(?:gender)?|transition(?:ed|ing) to|coming out|came out|sex|sexual\w*|dating|tinder|grindr|my (?:ex|lover|crush))\b/i],
  ['where you come from', /\b(immigra\w+|emigra\w+|refugee\w*|asylum|nationality|citizenship|passport|visa|ethnic\w*|race|racial|skin colou?r|native country|mother tongue|born in)\b/i],
  ['your age', /\b(\d{1,2}(?:-| )years?(?:-| )old|aged \d+|my age|birthday|born (?:in|on)|turn(?:ed|ing)? \d{2})\b/i],
  ['money', /(?:[$€£¥]\s?\d|\b\d[\d.,]*\s?(?:k|thousand|million)?\s?(?:dollars?|euros?|pounds?|francs?|usd|eur|gbp|chf)\b|\b(?:salary|debts?|mortgage|loan|savings|wages?)\b)/i],
];
/** @returns {string|null} what the sentence is about, if no note may be made from it */
export const touchy = (text) => TOUCHY.find(([, words]) => words.test(text))?.[0] ?? null;
