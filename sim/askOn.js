// "Why?", "And then?", "What about you?" Such a question means nothing by itself: it asks on about what was just said.
// It is what good listeners do most, so everybody here has something behind their lines for whoever does it.
//
// A writer puts it under `asked` of a point: `more` are further layers of the story, one below the other; `why`, `how`,
// `who`, `when`, `where`, `mean` answer that question; `you` is what the asker says when their question is given back.

/** What somebody can write behind a line. */
export const BEHIND = Object.freeze(['more', 'why', 'how', 'who', 'when', 'where', 'mean', 'you']);

const IT = '(?:that|it|this|all (?:that|this))';
const ONE = '(?:you|he|she|they|it)';
const THEM = '(?:you|him|her|them|it)';
const ABOUT = '(?: (?:about|of|behind|to|with) (?:it|that|this|him|her|them|you|all (?:that|this)))?';

/** Whole remarks, in the order in which they are tried. Only closed words and the most common verbs: whatever has a subject of its own is no asking on. */
const FORMS = {
  you: ['(?:and )?(?:what|how) about (?:you|yourself|yours|you (?:all|two|lot|guys))', '(?:and )?(?:you|yourself|yours)', 'and you (?:all|two|lot|guys)'],
  view: [
    `what do you (?:(?:all|guys|two|lot) )?(?:think|say|reckon|make)${ABOUT}`, "what(?:'s| is) your (?:opinion|view|take)(?: (?:on|of) (?:it|that|this))?",
    'what would you (?:do|say|suggest)(?: (?:now|then|instead))?', `how do you (?:see|feel about|find) ${IT}`, `do you (?:agree|think so)(?: too)?(?: with ${THEM})?`, "you(?:'re| are) (?:very |so |rather )?quiet",
  ],
  why: [
    'why(?:,? though| exactly| not| so| then| now| him| her| them| me| you)?', `why(?:'s| is| was| would) ${IT}(?: so| be)?`,
    `why (?:do|did|does|would|should|must|didn't|wouldn't|couldn't) ${ONE} (?:do|say|think|ask|mean|want|believe|like|need|know)(?: ${IT}| so)?`,
    'how (?:come|so)', '(?:what for|for what(?: reason)?)', `what(?:'s| is| was) (?:the|your|his|her|their) reason(?: for ${IT})?`, `what (?:makes|made) ${THEM} (?:do|say|think|ask|want|feel)(?: ${IT}| so| that way)?`,
  ],
  mean: [
    `(?:what|how) (?:do|did|does) ${ONE} mean(?: (?:by|with) ${IT})?`, `what does ${IT} mean`, `what(?:'s| is) ${IT}(?: supposed to mean)?`, 'meaning(?: what)?', 'in what (?:way|sense)', 'like what', 'such as(?: what)?', 'for (?:example|instance)',
    `i (?:don't|do not|didn't|did not) (?:quite |really )?(?:understand|follow|get it|see what you mean)(?: (?:that|this|it|you))?`,
  ],
  who: ['who(?: exactly)?', `who(?:'s| is| was| are| were) (?:that|this|he|she|they|those|these|it)`, `who (?:did|said|told you|does|knows|wrote|made|started|won)(?: (?:that|this|it|so))?`, 'who (?:to|with|from|for|by)', '(?:with|to|from|by|for) whom', `whose(?: (?:is|was) ${IT})?`],
  when: [
    'when(?: exactly)?', `when(?:'s| is| was) ${IT}`, `when did ${IT} (?:happen|start|begin|end|stop|change)`, `when did ${ONE} (?:do|say) ${IT}`, `how long(?: (?:ago|now|for|exactly))?(?: (?:was|is) ${IT})?(?: (?:ago|now))?`,
    `how long ago did ${IT} happen`, 'since when', 'how old (?:were|was) (?:you|he|she|they)(?: (?:then|at the time))?', `what year(?: was ${IT})?`, `was ${IT} (?:a )?long (?:time )?ago`,
  ],
  where: ['where(?: exactly)?', `where(?:'s| is| was) (?:that|it|this|he|she)(?: (?:now|then))?`, 'where are they(?: now)?', `where did ${IT} (?:happen|come from)`, `where does ${IT} come from`, 'whereabouts', 'where (?:to|from)', '(?:from|to) where'],
  how: ['how(?: exactly)?', `how(?:'s| is) that`, `how did ${IT} (?:happen|come about|start|begin|work)`, `how (?:did|do|does|would|could|can) ${ONE} (?:do|manage|know|find out|get)(?: (?:that|it|this|there|about it|about that))?`, `how(?:'s| is| was) ${IT} (?:even )?possible`, `how (?:does|did|would) ${IT} work`],
  really: [
    'really|seriously|honestly|truly|for real|true story', `is ${IT} (?:true|so|right)`, `(?:are|were) you (?:serious|kidding|joking|sure|certain)(?: about ${IT}| me)?`, "you(?:'re| are) (?:kidding|joking|not serious)(?: me)?", 'no (?:way|kidding|joke)', "you don't say",
    `i (?:can't|cannot|don't|do not|can hardly) believe ${THEM}`, `i (?:can't|cannot|don't|do not|can hardly) believe ${IT}`, `(?:did|does|do|was|were|is|are|has|had|have) (?:you|he|she|they|it|that)`,
  ],
  more: [
    'and|so|then|and then|and after that|after that|(?:and |so )?(?:then|now) what|(?:and|so) what|what then|what else|anything else', `what (?:happened|happens|came|comes)(?: (?:then|next|afterwards|after(?: that)?|there|(?:to|with|of) ${THEM}))*`,
    // "What did you say?" alone did not hear.
    `what (?:did|would|will) (?:${ONE} (?:do|answer|think|want|feel|tell ${THEM})|(?:he|she|they|it) say|you say (?=then|to))(?: ?(?:then|next|when ${IT} happened|(?:about|to|with) (?:it|that|him|her|them)))*`, `what (?:does|do) (?:he|she|they|it) (?:say|do|think|want)(?: (?:now|(?:about|to) (?:it|that)))*`,
    `what(?:'s| is| was) (?:that|it|this|he|she) like`, `how(?:'s| is| was) (?:that|it|this|he|she)(?: for you)?`, `how (?:did|does|do) (?:that|this|${ONE}) (?:go|end|feel|turn out|look|sound|taste|take it|react)(?: (?:about|for|to) ${THEM})?`, `what became of ${THEM}`,
    '(?:please )?(?:do )?(?:go|carry) on(?: then)?', '(?:please )?keep (?:going|talking)', `(?:please )?(?:do )?tell(?: (?:me|us))?(?: (?:a (?:bit|little) )?more| the rest| everything)?${ABOUT}`, `(?:a (?:bit|little) )?more(?: please)?${ABOUT}`,
    `i(?:'d| would) (?:like|love) to (?:hear|know)(?: (?:more|it|that|the rest|the (?:whole )?story|everything))?${ABOUT}`, `i want to (?:hear|know)(?: (?:more|it|that|the rest|the (?:whole )?story|everything))?${ABOUT}`, "don't stop(?: now)?", `is there more${ABOUT}`, `what(?:'s| is) the story${ABOUT}`,
  ],
  // Struck by it, without asking: whoever has more to say goes on, and otherwise the talk does.
  wow: [
    'wow|gosh|blimey|goodness(?: me)?|huh|incredible|unbelievable|amazing|crazy|interesting|fascinating', 'oh(?: (?:no|dear|god|wow|man|boy|my(?: (?:god|goodness|word))?))', 'my (?:god|goodness|word)', 'good (?:lord|god|grief|heavens)',
    `(?:${IT}(?:'s| is| was)|how|what an?) (?:really |very |so |quite )?(?:crazy|incredible|unbelievable|amazing|awful|terrible|mad|insane|something|wild|strange|odd|weird|interesting|fascinating|remarkable)(?: story)?`,
  ],
};
/** All kinds, the most telling first: "Oh no. Why?" is a why. */
export const ASKS_ON = Object.freeze(Object.keys(FORMS));
const WHOLE = ASKS_ON.map((kind) => [kind, new RegExp(`^(?:${FORMS[kind].map((form) => `(?:${form})`).join('|')})$`, 'i')]);
const LEAD = /^(?:(?:and|but|so|oh|ah|aha|well|ok|okay|hm+|um|wow|no|yes|yeah|right|wait|sorry|please|now)[,.! ]+)+(?=\S)/i;
/** "He did?" asks, "He did." does not. */
const ECHO = /^(?:you|he|she|they|it|that) (?:did|does|do|was|were|is|are|has|had|have)$/i;
const TAIL = /(?:[,;] *(?:and |but )?|\s(?:and )?)(?:what about|how about|(?<=\band )) ?(?:you|yourself|yours)$/i;

const plain = (sentence) => sentence.replace(/[’‘]/g, "'").replace(/[\s.!?…]+$/, '').replace(/\s+/g, ' ').trim();

function kindOf(sentence) {
  const words = plain(sentence);
  if (!words) return null;
  const asks = /\?\s*$/.test(sentence);
  for (const text of [words, words.replace(LEAD, '')]) {
    const found = WHOLE.find(([, form]) => form.test(text))?.[0] ?? (asks && ECHO.test(text) ? 'really' : null);
    if (found) return found;
  }
  return null;
}

/** "Not really, what about you?": where the question given back begins, or -1. */
function givenBack(sentence) {
  const words = plain(sentence);
  const at = words.search(TAIL);
  return at > 0 && (/[,;]/.test(words[at]) || /\?\s*$/.test(sentence)) ? at : -1;
}

/**
 * Takes the asking on out of a remark. `bare` prepares a sentence first, for instance by leaving out a name.
 * @returns {{kind: string, rest: string}|null} the kind, and what else was said: "A little. And you?" says "A little."
 */
export function askingOnIn(text, bare = (sentence) => sentence) {
  const kinds = new Set();
  const rest = [];
  for (const sentence of text.split(/(?<=[.!?…])\s+/)) {
    const words = bare(sentence);
    const kind = kindOf(words);
    const at = kind ? -1 : givenBack(words);
    if (kind) kinds.add(kind);
    else if (at > 0) { kinds.add('you'); rest.push(`${words.slice(0, at)}.`); } else rest.push(sentence);
  }
  const kind = ASKS_ON.find((one) => kinds.has(one));
  return kind ? { kind, rest: rest.join(' ').trim() } : null;
}

export const asksOn = (text) => askingOnIn(text)?.kind ?? null;

const WANTS_VIEW = /\b(?:what|how) (?:do|would) you (?:all |guys )?(?:think|say|make|see|feel|do)\b|\byour (?:opinion|view|take)\b|\b(?:do|would) you (?:agree|mind)\b/i;
const WORDS = [['why', /^(?:why|how come|what (?:made|makes)|for what)\b/i], ['who', /^(?:who|whose|whom)\b/i], ['when', /^(?:when|how long|since when|what year|how old)\b/i], ['where', /^where\b/i], ['how', /^how\b/i]];
/** For a question that nobody foresaw: what kind of asking on it would be, by the word it begins with. "What do you think of it?" wants a view even when it ties on to nothing. */
export function kindByWord(text) {
  const words = plain(text).replace(LEAD, '');
  return WANTS_VIEW.test(words) ? 'view' : WORDS.find(([, form]) => form.test(words))?.[0] ?? 'more';
}

const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const asPoint = (value) => (typeof value === 'string' || Array.isArray(value) ? { says: value } : value);

/**
 * What stands under `asked` of a point, or of something a person knows, as points of their own: "tape.why",
 * "tape.more1", "tape.more2", and below them "tape.more2.why". A layer comes after the one above it.
 */
export function layersOf({ id, who, to, asks, asked = {} }) {
  const question = asks && to === 'you';
  return Object.entries(asked).flatMap(([kind, value]) => (kind === 'more' ? list(value) : [value]).flatMap((one, i) => {
    const name = kind === 'more' ? `${id}.more${i + 1}` : `${id}.${kind}`;
    const layer = {
      act: 'answer', to: 'you', answers: true, ...asPoint(one), id: name, who, re: [`@${kind}:${id}`],
      ...(kind === 'more' && i ? { after: [`${id}.more${i}`] } : {}),
      // "Why do you ask?" is answered, and the question is still there.
      ...(question && kind !== 'you' ? { renews: true } : {}),
    };
    return [layer, ...layersOf(layer)];
  }));
}

/** A line and what it stands behind: "tape.more2.why", "tape.more2", "tape", and what "tape" itself went on from. */
export function upFrom(id, points, seen = new Set()) {
  if (seen.has(id)) return [];
  seen.add(id);
  const above = id.includes('.') ? [id.slice(0, id.lastIndexOf('.'))] : points.get(id)?.own?.filter((tie) => points.has(tie)) ?? [];
  return [id, ...above.flatMap((one) => upFrom(one, points, seen))];
}

const GOES_DEEPER = new Set(['more', 'really', 'mean', 'how', 'wow']);
/**
 * The names under which asking on is answered: first what was written behind this very line, then what everybody can say.
 * `about` is the line that is meant: `{ point, up, asks, on, held }`; `on` the subject of the visitor's own words, if they have one.
 */
export function namesOfAsking(kind, about, on) {
  if (!about) return { exact: [], general: ['view', 'you'].includes(kind) ? ['@view', '@no-view'] : ['@asked-on'] };
  const own = kind === 'wow' || kind === 'more' ? [] : [`@${kind}:${about.point}`];
  const deeper = GOES_DEEPER.has(kind) ? about.up.map((id) => `@more:${id}`) : [];
  // Whoever got a short answer and asks on hears the long one.
  const held = about.held && !['you', 'view'].includes(kind) ? [about.held] : [];
  const subjects = kind === 'you' ? [...new Set([on, about.on])].filter(Boolean).map((id) => `@you-on:${id}`) : [];
  const general = {
    view: ['@view', '@no-view'], you: about.asks ? ['@you'] : ['@view', '@no-view'], wow: [], why: about.asks ? ['@why-ask'] : ['@asked-on'],
    really: ['@really'], mean: ['@mean'],
  }[kind] ?? ['@asked-on'];
  return { exact: [...own, ...held, ...deeper, ...subjects], general: about.asks && !about.notTheirs && !['why', 'you', 'view', 'wow'].includes(kind) ? ['you:common/pardon'] : general };
}
