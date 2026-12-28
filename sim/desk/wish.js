// What somebody says at the desk, as a note: wish/1. It never leaves the computer. The note holds what was said, chosen and
// put on the card; whatever is read out of the words is worked out anew each time (`readingOf`), so it goes when they go.
//
// The reading claims only what stands there, and shows the words it was taken from: on the card a guess has another colour
// than what somebody has said. What it is not sure of is null, and the desk may ask.
import { PURPOSES, SLOT_NAMES } from '../room.js';
import { OCCASIONS, ROLES, WANTS, occasionOf } from './occasions.js';
import { asSentence, isOrdinary, numbersIn, plain, sentencesOf } from './words.js';

const freeze = Object.freeze;
/** So many characters the vault takes for one wish (kind `wish`), and so many of each thing in it. */
export const MOST = 8000;
const LONG = freeze({ said: 2400, fears: 300, answer: 200, quote: 200, short: 60, sentence: 140, quotes: 6, asked: 8 });
const SENTENCES = new Set(['dread', 'need1', 'need2', 'need3', 'note']);

const cardOf = (card) => freeze(Object.fromEntries([...SLOT_NAMES, 'name'].filter((name) => plain(card?.[name])).map((name) => [name, plain(card[name], SENTENCES.has(name) ? LONG.sentence : LONG.short)])));
const answerOf = (answer) => (Array.isArray(answer) ? freeze(answer.slice(0, 5).map((one) => plain(one, LONG.short))) : plain(answer, LONG.answer));
const askedOf = (asked) => freeze((Array.isArray(asked) ? asked : []).filter((one) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(one?.id ?? '')).slice(-LONG.asked).map(({ id, answer }) => freeze({ id, answer: answer === null ? null : answerOf(answer) })));

/** A wish with nothing in it but what belongs there, short enough to be kept. */
export function makeWish({ room = null, said = '', wants = null, asked = [], quotes = [], fears = '', card = {} } = {}) {
  const wish = {
    format: 'wish/1', room: typeof room === 'string' && room.length <= 80 ? room : null, said: plain(said, LONG.said), wants: PURPOSES.includes(wants) ? wants : null,
    asked: askedOf(asked), quotes: freeze((Array.isArray(quotes) ? quotes : []).map((quote) => plain(quote, LONG.quote)).filter(Boolean).slice(0, LONG.quotes)), fears: plain(fears, LONG.fears), card: cardOf(card),
  };
  const over = JSON.stringify(wish).length - MOST;
  return over <= 0 ? freeze(wish) : makeWish({ ...wish, said: wish.said.slice(0, Math.max(0, wish.said.length - over)) });
}
export const isWish = (value) => value?.format === 'wish/1' && typeof value.said === 'string' && JSON.stringify(value).length <= MOST;

/** The next step of a wish: `change(wish, { wants: 'refuse' })`. */
export const change = (wish, fields) => makeWish({ ...wish, ...fields, card: { ...wish.card, ...fields.card } });
/** An answer to a question of the desk. Whoever leaves it out has answered as well: null, and it is not asked again. */
export const answered = (wish, id, answer = null) => makeWish({ ...wish, wants: id === 'wants' && answer ? answer : wish.wants, asked: [...wish.asked.filter((one) => one.id !== id), { id, answer }] });
export const answerTo = (wish, id) => wish.asked?.find((one) => one.id === id)?.answer ?? null;

const found = (value, quote, sure = true) => freeze({ value, quote: plain(quote), sure });
const matches = (text, words) => [...text.matchAll(words)].map(([whole]) => whole);

const AFRAID = /\b(?:(?:i(?:'m| am)|i(?:'ve| have) been) (?:so |very |a bit |really |also )?(?:afraid|scared|worried|nervous|terrified|anxious)|i (?:fear|dread|worry)|my (?:biggest |greatest |worst )?(?:fear|worry) is|what if)\b[\s,:]*(?:that |of |about |because |is )?/i;
/** What they are afraid of, in their own words, from there to the end of the sentence. */
function fearIn(sentences) {
  for (const sentence of sentences) {
    const at = sentence.match(AFRAID);
    const rest = at && sentence.slice(at.index + at[0].length).replace(/[.!?]+$/, '').trim();
    if (rest && rest.split(' ').length > 1) return found(rest, sentence);
  }
  return null;
}

const FAMILY = freeze(['parents', 'father', 'mother', 'sister', 'brother', 'grandparent', 'grown-child']);
const sitsThere = (kind, who) => (kind.id.startsWith('family-') ? FAMILY.includes(who) : kind.opposite === who);
/** What it adds that the right person sits there. "A talk in the family" is behind many occasions and never beats one that was named. */
const BESIDE = freeze({ own: 0.75, general: 0.5 });
/** The kind of occasion. Who is spoken to decides between two that fit equally well; what is still undecided then is a guess and says so. */
function kindIn(text, who) {
  const scores = OCCASIONS.map((one) => ({ one, hits: matches(text, one.words) })).filter(({ hits }) => hits.length)
    .map(({ one, hits }) => ({ one, hits, score: new Set(hits.map((hit) => hit.toLowerCase())).size * (one.weight ?? 1) + (who[0]?.sure && sitsThere(one, who[0].value) ? BESIDE[(one.weight ?? 1) < 1 ? 'general' : 'own'] : 0) })).sort((a, b) => b.score - a.score || (b.one.weight ?? 1) - (a.one.weight ?? 1));
  if (!scores.length) return null;
  const [best, second] = scores;
  // "Something at work" is behind many occasions: what is named beside it wins.
  const ahead = best.score > (second?.score ?? 0) || (best.one.weight ?? 1) > (second.one.weight ?? 1);
  // One word is not enough when somebody else sits there than on such an occasion: "I report to my boss about the party."
  const alone = best.score <= 1 && who[0]?.sure && !sitsThere(best.one, who[0].value);
  return found(best.one.id, best.hits[0], best.score >= 1 && ahead && !alone);
}

const GOAL = /\b(?:i(?:'d| would) like to|i (?:want|need|have|am going|plan|wish|hope) to|i(?:'m| am) going to|i(?:'ve| have) (?:got )?to|i (?:must|will)|i'll|how (?:do|can|should) i|how to|practi[sc]e|learn to|be able to)\b/i;
const LEFT_THERE = freeze(['break-up', 'giving-notice']);
/** What they want to be able to do: first where they say that they want to, then anywhere, then what one mostly wants on such an occasion. */
function wantIn(sentences, kind) {
  const goals = sentences.map((sentence) => { const at = sentence.match(GOAL); return at && sentence.slice(at.index); }).filter(Boolean);
  for (const [texts, sure] of [[goals, true], [sentences.filter((one) => !AFRAID.test(one)), false]]) for (const text of texts) {
    const hits = WANTS.map(([id, words]) => [id, text.match(words)]).filter(([, at]) => at).sort((a, b) => a[1].index - b[1].index);
    // "Tell him that I won't pay" is a no, and "tell her that I am leaving" a goodbye: telling is only the way there. But
    // "tell my parents that I quit" is news, for it is not the parents who are left.
    const isMeant = ([id]) => id === 'refuse' || id === 'report' || (id === 'leave' && LEFT_THERE.includes(kind?.value));
    const hit = (hits[0]?.[0] === 'tell' && hits.find(isMeant)) || hits[0];
    if (hit) return found(hit[0], hit[1][0], sure);
  }
  return kind && found(occasionOf(kind.value).wants, kind.quote, false);
}

const TOWARDS = /\b(?:to|with|tell(?:ing)?|ask(?:ing)?|meet(?:ing)?|from|report to|see(?:ing)?)\s+(?:my |the |a |an |our |his |her |their |new |both |old |best |good |two )*$/i;
/** Who is there. Whoever is spoken to comes first: "tell my father that my brother…" */
function whoIn(text) {
  const all = ROLES.flatMap((one) => [...text.matchAll(one.words)].map((at) => ({ one, at: at.index, word: at[0], to: TOWARDS.test(text.slice(0, at.index)) })));
  const order = [...all].sort((a, b) => Number(b.to) - Number(a.to) || a.at - b.at);
  return freeze(order.filter((hit, i) => order.findIndex(({ one }) => one === hit.one) === i).slice(0, 4).map(({ one, word, to }) => found(one.id, word, to)));
}

const PEOPLE = /\b(?:people|persons|managers|bosses|colleagues|friends|interviewers|examiners|strangers|others|of them|of us|directors|partners|guests|neighbou?rs)\b/i;
/** How many sit opposite: a number of people, "both", or "several" where nobody counted. */
function manyIn(text, who, kind) {
  const count = numbersIn(text).find(({ value, to }) => value > 0 && value < 13 && Number.isInteger(value) && new RegExp(`^\\W*(?:\\w+ )?${PEOPLE.source}`, 'i').test(text.slice(to)));
  if (count) return found(count.value, text.slice(count.from).split(' ').slice(0, 2).join(' '));
  const panel = numbersIn(text).find(({ from, value }) => value < 13 && /\b(?:panel|group|board|committee) of $/i.test(text.slice(0, from)));
  if (panel) return found(panel.value, text.slice(0, panel.to).split(' ').slice(-3).join(' '));
  const some = text.match(/\b(?:friends|colleagues|a group|the (?:whole )?team|party|everybody|everyone|strangers|a panel|panel)\b/i);
  if (some) return found('several', some[0], false);
  if (who[0]) return found(ROLES.find(({ id }) => id === who[0].value).many ?? 1, who[0].quote, who[0].sure);
  return occasionOf(kind?.value)?.many ? found('several', kind.quote, false) : null;
}

const WHEN = /\b(?:(?:on |this |next |by )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?: (?:morning|afternoon|evening|night|at \d{1,2}(?:[.:]\d\d)?(?: ?[ap]m)?))?|today|tonight|tomorrow(?: (?:morning|afternoon|evening|night))?|(?:in|within) (?:\w+ )(?:days?|weeks?|months?)|next (?:week|month|year)|this (?:week|weekend|evening|afternoon)|(?:on )?(?:the )?\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:january|february|march|april|may|june|july|august|september|october|november|december))\b/i;
const whenIn = (text) => { const at = text.match(WHEN); return at && found(at[0].replace(/^on /i, ''), at[0]); };

/** Words for the card that somebody has said themselves: what the job is called, and where it is. */
function cardIn(text) {
  const job = text.match(/\b(?:job|work|position|post|working|interview|place|start(?:ing)?) as (?:an? )?((?:\p{Ll}[\p{L}-]+ ?){1,3}?)(?=\s*(?:[.,;!?]|$|at\b|in\b|for\b|with\b|on\b|and\b|next\b|tomorrow\b|this\b))/u);
  const company = text.match(/\b(?:interview|job|talk|meeting|work(?:ing|ed)?|position|post|start(?:ing)?)(?: \w+){0,3}? (?:at|with|for) ((?:\p{Lu}[\p{L}&'.-]*)(?: \p{Lu}[\p{L}&'.-]*){0,3})/u);
  const town = text.match(/\b(?:in|to|from|near) ((?:\p{Lu}[\p{L}'-]+)(?: \p{Lu}[\p{L}'-]+){0,2})(?=[\s.,;!?]|$)/u);
  const is = (at) => at && !WHEN.test(at[1]) && !at[1].split(' ').every(isOrdinary) && plain(at[1].replace(/[.,]+$/, ''));
  return freeze(Object.fromEntries([['job', job && plain(job[1])], ['company', is(company)], ['town', is(town)]].filter(([, value]) => value)));
}

/**
 * What can be read out of the words: `{ kind, wants, who, many, when, fears, card }`, each `{ value, quote, sure }` or null.
 * `quote` are the words it was taken from. `sure: false` is a guess and stands on the card as one.
 */
export function readingOf(wish) {
  const text = plain(typeof wish === 'string' ? wish : wish.said, LONG.said);
  const sentences = sentencesOf(text);
  const who = whoIn(text);
  // What somebody has picked from the list counts, and has no words it was taken from.
  const picked = typeof wish === 'object' ? occasionOf(answerTo(wish, 'occasion')) : null;
  const kind = picked ? found(picked.id, '') : kindIn(text, who);
  const chosen = typeof wish === 'object' && wish.wants ? found(wish.wants, '') : null;
  return freeze({ kind, wants: chosen ?? wantIn(sentences, kind), who, many: manyIn(text, who, kind), when: whenIn(text), fears: fearIn(sentences), card: cardIn(text) });
}

/** The sentence somebody is afraid to hear, only where they have written it down as it would be said: He'll say "you were never one of us". */
const dreadIn = (fears) => fears?.quote.match(/"([^"]{4,})"/)?.[1] ?? null;

/** "I have a second interview on Monday…" as a wish: what was read out of it stands in it as a proposal, and the visitor changes it. */
export function wishOf(said) {
  const { wants, fears, card } = readingOf(said);
  const dread = dreadIn(fears);
  return makeWish({ said, wants: wants?.value, fears: fears?.value, card: { ...card, ...(dread ? { dread: asSentence(dread) } : {}) } });
}
