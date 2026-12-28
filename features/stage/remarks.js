// Which of the two things a beat listens for (`listensFor` in scenes.json) was not heard when a branch was taken. Read by hand from the lines.
// A branch that is not named here heard what it wanted. The number is the place in `listensFor`.
const MISSING = {
  'interview-new-field': { why: { away: 0, gap: 0, general: 1 }, case: { we: 0, general: 0 }, wrong: { others: 0, nothing: 0 } },
  'ask-for-pay': { open: { around: 0 }, open2: { around: 0 }, result: { compare: 1, effort: 0 }, figure: { range: 0, discount: 1, none: 0 }, date: { accept: 0 } },
  'family-expects-otherwise': { say: { wrapped: 0, around: 0 }, say2: { around: 0 }, why: { blame: 0, other: 1 }, shop: { sorry: 0, other: 0 } },
  'two-years-at-home': { news: { signed: 0, other: 0 }, sum: { soft: 0, other: 0 }, me: { nothing: 0 } },
  'pitch-to-lender': { what: { vision: 0, other: 0 }, paid: { interest: 0 }, loss: { sure: 0, other: 0 } },
  'oral-exam': { begin: { none: 0 }, why: { again: 0 }, edge: { bluff: 0 } },
  'first-day': { before: { other: 0 }, three: { nods: 0 }, four: { other: 0 }, error: { excuse: 1, other: 0 } },
  'hard-criticism': { hit: { defends: 0, hurt: 0, other: 0 }, place: { all: 0, other: 0 }, next: { big: 0, other: 0 } },
  'first-evening-at-a-club': { why: { small: 0, other: 0 }, bram: { lecture: 0, other: 0 }, leave: { thanks: 0 } },
  'client-wants-more': { more: { yes: 0, other: 0 }, part: { sorry: 0, other: 0 }, cost: { figure: 0, later: 0, other: 0 } },
  'hostile-question': { talk: { long: 1, other: 0 }, done: { thanks: 0, attack: 1, other: 0 }, pays: { other: 0 } },
  'no-thanks': { first: { reason: 1, yes: 0, other: 0 }, second: { reason: 0, other: 0 }, third: { other: 0 } },
};
const lookedFor = (scene, { beat, branch }) => { const place = MISSING[scene.id]?.[beat]?.[branch]; return place === undefined ? null : scene.beats.find((b) => b.id === beat)?.listensFor[place] ?? null; };
/** @returns {string|null} in the words of the scene file */
export const missing = (scene, heard) => lookedFor(scene, heard)?.criterion ?? null;
/** Why the other one wants to hear it, as a sentence, or ''. */
export function why(scene, heard) { const reason = lookedFor(scene, heard)?.why; return reason ? `${reason[0].toUpperCase()}${reason.slice(1)}.` : ''; }
