// The arithmetic of the mirror: how much a count weighs against plain luck, and how large a difference is likely to be.
// Nothing here knows what anybody said. It gets counts and gives numbers.
//
// Every number called E is a bet against luck. If nothing is there, the chance that E ever reaches 20, however often one
// looks, is at most 1 in 20. So the mirror may be looked at after every play. The formulas and their sources stand in
// docs/research/20_deep_simulation/insight-and-proof-for-one-person.md, part 6; what they give with invented visitors,
// `node tools/mirror.mjs --prove` counts. Everything is added up in logarithms.

const freeze = Object.freeze;
const within = (x, low, high) => Math.min(high, Math.max(low, x));

/** What has to be reached before something is said. [J] marks judgement; the other figures follow from the arithmetic. */
export const GATE = freeze({
  sentence: 20, // times the questions of the block: at most 5 of 100 blocks with nothing in them ever get there
  trace: 5, // times the questions of the block [J]
  gone: 1 / 3, // needs more than thirty differing pairs, evenly split [J]
  plays: 10, // [J]
  differing: 9, // nine to nothing gives 23.3 and is the first count that can reach 20
  rooms: 3, sameWay: 2 / 3, // [J]
  // What the other rooms have to show when the one that speaks loudest is left out. Without this, somebody whose habit
  // lives in their favourite room alone heard a sentence about themselves in 30 to 49 of 100 blocks; with it, in 3 or 4.
  elsewhere: 4,
  points: 0.1, // of the shrunk difference [J]
  // Of the evenings of a question no more than this may have been thrown away. Somebody without any habit who throws away
  // what did not go well would else hear a false sentence in 1 to 14 of 100 blocks, the more evenings go the more; with it,
  // in 0.5 at most. Whoever throws away 20 of 100 for no reason is silenced by it in 5 of 100 blocks after twenty evenings.
  thrown: 1 / 3,
  // What the first moments alone have to show [J]. This is the dearest limit: after twenty evenings a habit of 60 against 30 is
  // found for 43 of 100 people and without it for 61. But somebody in whom the doubt works only later, and the other way
  // round, would then hear a false sentence in 27 of 100 blocks; with it, in 3, and in 6 or 7 when that effect is as strong as can be.
  firsts: 3,
  seconds: 20, nothing: 1 / 3, // what makes it a late effect: the second moments show this much, the first no more than that [J]
  ownOff: 0.15, // so far may one's own guess of the difference be from the count [J]
  ownLoses: 20, // and so clearly has it to lose before "you did not know" is said
});

/**
 * ln E for `s` pairs one way and `f` the other: E = 2^(s+f) · B(s+2, f+2) / B(2, 2). Every pair multiplies E by twice the
 * chance that the pairs before it gave to what came. So small counts are exact, and the order does not matter.
 */
export function lnE(s, f) {
  let sum = 0;
  for (let i = 0; i < s; i++) sum += Math.log((2 * (i + 2)) / (i + 4));
  for (let i = 0; i < f; i++) sum += Math.log((2 * (i + 2)) / (s + i + 4));
  return sum;
}
export const evidence = (s, f) => Math.exp(lnE(s, f));

/** Whether so many evenings were thrown away that those that are left are no fair choice any more. */
export const tooManyThrown = (thrown, kept) => thrown > GATE.thrown * (thrown + kept) + 1e-9;

/** Said odds stay between 5 and 95 of 100: whoever says "never" would otherwise be proved wrong by one single time. */
export const held = (chance) => within(chance, 0.05, 0.95);

/**
 * What came against what somebody had said would come: a list of `{ did, said }`, `said` a chance from 0 to 1.
 * E = [B(s+2, f+2) / B(2, 2)] / Π p^y (1−p)^(1−y). With odds of one half it is the formula for the pairs.
 */
export function lnEAgainstOdds(list) {
  const s = list.filter(({ did }) => did).length;
  const byThem = list.reduce((sum, { did, said }) => sum + Math.log(2 * (did ? held(said) : 1 - held(said))), 0);
  return lnE(s, list.length - s) - byThem;
}

/** The chance of at most `k` heads in `m` throws. It is exact, because the numbers of the incomplete beta function are whole here. */
function atMost(k, m) {
  let term = 2 ** -m;
  let sum = 0;
  for (let j = 0; j <= Math.min(k, m); j++) { sum += term; term *= (m - j) / (j + 1); }
  return Math.min(1, sum);
}
/** E for the one direction that was wanted: `s` came as hoped and `f` did not. Whatever goes the other way can only count against it. */
export const evidenceOneWay = (s, f) => 2 * evidence(s, f) * atMost(s + 1, s + f + 3);
/**
 * A plain number somebody expected of every evening (openings, minutes), with a margin that was fixed beforehand: `less` of
 * the plays lay below the guess by more than the margin, `more` above it, and every other play counts against both.
 * E = 12 · 2^n · B(s+2, n−s+2) · (1 − I½(s+2, n−s+2)), averaged over "less than I said" and "more than I said".
 */
export const evidenceOfNumber = ({ less, more, plays }) => (evidenceOneWay(less, plays - less) + evidenceOneWay(more, plays - more)) / 2;

/** How far most differences between two such moments lie from none: most patterns are small [J]. */
const USUAL = 0.15 ** 2;
/**
 * The difference in chance as it is likely to be, from −1 to 1. At the moment when a count first passes, the raw one is up
 * to twice the truth; so the mirror measures its ten points on this one and shows the raw counts beside it.
 */
export function shrunk(s, f, pairs) {
  if (!pairs) return 0;
  const raw = (s - f) / pairs;
  const noise = Math.max((s + f) / pairs - raw ** 2, 0.05) / pairs;
  return (raw * USUAL) / (USUAL + noise);
}

/**
 * One half of the pairs alone, the first moments or the second ones. Where the visitor did it, `a` counts those that speak
 * for the pattern and `b` those against; where they did not, `c` and `d`. An effect that comes late shows only in second
 * moments, and there it can turn the count round; so a sentence needs the first moments as well. Which side came first
 * was a coin, whatever became of the second.
 */
export const lnEOfHalf = ({ a, b, c, d }) => lnE(a, b) + lnE(c, d);
const wayOf = ({ a, b, c, d }) => Math.sign(a + c - b - d);
/** Whether the first moments bear out what all pairs say; `way` is 1 for the direction that was written down and -1 for the other. */
export const showsAtOnce = (firsts, way) => lnEOfHalf(firsts) >= Math.log(GATE.firsts) && wayOf(firsts) === way;
/** Whether it comes only later: the second moments show it plainly, and the first ones, though there are as many, lean to nothing. */
export const showsLater = (firsts, seconds) => lnEOfHalf(seconds) >= Math.log(GATE.seconds) && lnEOfHalf(firsts) <= Math.log(GATE.nothing);

/** Of two moments that differ, how often it is the first kind, by the chances somebody gave to both. */
export function shareOfPairs(trigger, control) {
  const [t, c] = [held(trigger), held(control)];
  return (t * (1 - c)) / (t * (1 - c) + c * (1 - t));
}
