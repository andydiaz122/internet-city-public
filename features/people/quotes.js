// Which of its own posts a figure shows, or none. The city knows nothing about a text except these rough signs, so every doubt means silence:
// a passer-by loses nothing by a silent figure, but a post torn out of its thread, or somebody's illness on a street, does harm.

/** Filters for selecting public posts. A person should review suggestions in context.
 *    most    letters of the text without its links
 *    link    'none', 'end' (only after the last word) or 'any'
 *    calls   true: also leave out what asks for something (buy, join, watch, thanks)
 *    order   'timeless' or 'newest' among the posts that are fit */
export const QUOTING = Object.freeze({ most: 500, link: 'end', calls: true, order: 'timeless' });

const LINK = /https?:\/\/\S+|\b(?:[a-z\d-]+\.)+[a-z]{2,}\/\S*|\b(?:[a-z\d-]+\.)+(?:com|org|net|io|dev|gov|edu|uk|eu|app|int|art)\b/gi;
const any = (...parts) => new RegExp(`\\b(?:${parts.join('|')})`, 'i');

// The rule for what is sensitive. English only, so a text in another language is never shown. It is stricter than the rule of the street
// (features/street/choose.js): there a maker's shelf is laid out, here a body stands beside the words and seems to say them.
const SENSITIVE = [
  any('cancer', 'tumou?r', 'illness', 'disease', 'sick(ness)?\\b', 'depress', 'anxiety', 'suicid', 'mental health', 'hospital', 'patients?\\b', 'diagnos', 'covid', 'vaccin', 'virus', 'pandemic', 'surgery', 'disab(ility|led)', 'autis', 'hiv\\b', 'abortion', 'pregnan', 'miscarr', 'breast', 'therap(y|ies)\\b', 'addict', 'drugs?\\b', 'alcohol', 'overdose', 'medical', 'newborn', 'dementia', 'obes'),
  any('dead\\b', 'deaths?\\b', 'died\\b', 'dies\\b', 'dying\\b', 'killed', 'killing', 'murder', 'funeral', 'grief', 'griev', 'mourn', 'obituary', 'rest in peace', 'passed away', 'end-of-life', 'victims?\\b', 'fatal', 'memorial', 'corpse', 'extermina'),
  any('wars?\\b', 'wartime', 'weapon', 'guns?\\b', 'shooting', 'attack', 'bomb', 'missile', 'military', 'troops', 'army', 'soldier', 'invasion', 'genocide', 'terror', 'hostage', 'violen', 'abus', 'assault', 'rape', 'harass', 'tortur', 'slave', 'nazi', 'holocaust', 'massacre', 'hate\\b'),
  any('sex\\b', 'sexual', 'sexis', 'porn', 'nude', 'nudity', 'lgbt', 'trans\\b', 'transgender', 'gay\\b', 'lesbian', 'queer', 'erotic'),
  any('god\\b', 'gods\\b', 'jesus', 'christ\\b', 'church', 'mosque', 'synagogue', 'muslim', 'islam', 'jews?\\b', 'jewish', 'christian', 'hindu', 'buddhis', 'bible', 'quran', 'pope\\b', 'pray', 'commandment', 'religio', 'atheis', 'antisemit', 'saints?\\b'),
  any('president\\b', 'congress\\b', 'senat', 'parliament', 'ministers?\\b', 'government', 'gov.t\\b', 'elections?\\b', 'electoral', 'vot(e|es|ed|ers?|ing)\\b', 'ballot', 'democrat', 'republican', 'labour party', 'tory', 'tories', 'conservatives', 'far.right', 'far.left', 'left.wing', 'right.wing', 'legislat', 'bill c', 'supreme court', 'protest', 'petition', 'politic', 'white house', 'brexit', 'israel', 'gaza', 'palestin', 'ukrain', 'russia', 'iran\\b', 'syria', 'dictator', 'regime', 'censor', 'surveillance', 'repress', 'democra', 'open letter', 'regulat', 'european commission', 'lawmaker', 'policies\\b', 'policy\\b'),
  any('immigra', 'migrants?\\b', 'migration\\b', 'refugee', 'asylum', 'deport', 'racis', 'racial', 'ethnic', 'indigenous', 'coloni(al|es|sed|zed)', 'enslav', 'minorit', 'apartheid', 'segregat'),
  any('crim(e|es|inal)', 'prison', 'jail', 'police', 'cops?\\b', 'arrest', 'fraud', 'scam', 'theft', 'stolen', 'hacked', 'hackers?\\b', 'spyware', 'exploit', 'lawsuit', 'sued\\b', 'convict', 'traffick', 'phishing', 'vulnerabilit', 'compromised'),
  any('earthquake', 'floods?\\b', 'flooding', 'hurricane', 'wildfire', 'storms?\\b', 'tornado', 'tsunami', 'disaster', 'crash', 'explosion', 'outage', 'famine', 'starv', 'emergency', 'rescue', 'evacuat', 'devastat', 'extinct'),
  any('sons?\\b', 'daughters?\\b', 'kids?\\b', 'child(ren)?\\b', 'childhood', 'toddler', 'bab(y|ies)\\b', 'infants?\\b', 'grand(son|daughter|child|kid)', 'nephews?\\b', 'nieces?\\b', 'schoolchild', 'teen(s|agers?|aged?)?\\b', 'my (boy|girl|little one)s?\\b', 'minors\\b'),
  // What was missing when these lists met 535 real posts of 27 organisations in December 2026.
  any('health', 'medic(ine|aid|are|ation)s?\\b', 'clinical', 'disabilit', 'flu\\b', 'influenza', 'infect', 'symptom', 'insomnia', 'hallucinat', 'paranoi', 'syndrome', 'doulas?\\b', 'midwi', 'doses?\\b', 'affordable care'),
  any('bipartisan', 'lawmaker', 'governor', 'mayor', 'midterms?\\b', 'policymak', 'geopolit', 'amendment', 'civil (society|rights)', 'human rights', 'academic freedom', 'advocacy', 'surveill', 'censor', 'smuggl', 'sanctions?\\b', 'tariffs?\\b', 'beijing', 'h-1b', 'visas?\\b', 'regulators?\\b', 'felon', 'charged with', 'malware', 'epstein', 'act of (19|20)\\d\\d'),
  any('bitcoin', 'crypto(currenc|\\b)', 'stocks?\\b', 'invest(ing|ment|ors?|ed)?\\b', 'mortgage', 'loans?\\b', 'lottery', 'gambl', 'casino', 'bett?ing', 'layoffs?', 'laid off'),
];
// Something the ear cannot follow: a hand that points, the next part of a thread, the thing in the picture.
const POINTS = /^(the|this|these) (result|finding|discovery|study|paper)s?, (which|who)\b|\bsatellite (picture|image)|\b(avoid|read|try) these\b|[\u{1F447}\u{1F446}\u{1F449}\u{1F448}\u2B07\u2B06\u27A1\u2935\u2934\u{1F9F5}\u{1F53D}\u{1F517}\u{1F4F7}\u{1F4F8}\u{1F3A5}]|(^|\s)\d{1,2}\/(\d{1,2})?(\s|$)|\b(thread|below|above|pictured|shown here|seen here|(in|on) (this|the|our) (photo|picture|image|chart|graph|map|video|clip|film|episode|issue|edition|thread|poster|post|article|essay|guide|blog)|this (photo|picture|image|chart|graph|map|video|clip|film|poster|scene|portrait|painting|girl|boy|man|woman|one)|these (photos|pictures|images|girls|boys|people|are)|hubble image|photo(graph)?s? (by|of|credit)|credit:|via @|images via|(left|right|centre|center)\)|here ?.?(is|are|s)\b|docs here|you can see|circled|in each (image|picture|photo)|(shares|explains|shows|tells) (us )?(how|why|what)|takes? us|day in the life|looking at|look at|take a (look|peek)|the following|re:)/iu;
// Somebody wants something: to sell, to be visited, answered, followed, paid or elected.
const CALLS = /\b(join (us|the|our|in)|register|registration|sign up|signup|rsvp|apply|applications?|nominat\w+|submit|submission|call for|cfp|tickets?|book (now|your)|buy|shop|sale|order|pre-?orders?|gift|discount|offer|donat\w+|fundrais\w+|support (us|our|the|kde|gnome|your)|your support|supporters?|patrons?|sponsors?|sponsored|pledge|fund\b|contribute|help us|we need|subscribe|follow (us|along|@)|download|get (it|yours|your|the)|try (it|out|them)|test (it|the)|check (out|it|your|the)|don.?t miss|watch|listen|tune in|read (more|all|the|our|about|her|his|it|on)|learn (more|all|how|about)|find out|discover|see (more|you|the)|explore (more|the)|visit|come (and|along|join|sea)|welcome (to|everyone)|hiring|job|vacanc\w+|deadline|last (call|chance)|take (the|our) (survey|quiz|poll)|survey|feedback|let us know|tell us|share (your|it|this|with)|reply|vote|cast your|please|thank(s| you)|congratulations|congrats|happy \w*\s?(birthday|holidays|new year)|only \w+ of our|dive into|catch up|bookmark|update (now|your|as soon)|highly recommended|meet (our|the)|spotlight|watchlist|coming soon)\b/i;
// True only on the day it was written.
const DAYS = /\b(day \d+|\d+days|countdown|overnight|forecast|christmas (eve|day|week)|today|tonight|tomorrow|yesterday|now\b(?= (open|live|on))|this (morning|afternoon|evening|week|weekend|month|saturday|sunday|monday|tuesday|wednesday|thursday|friday|season|holiday)|last (night|week|weekend|month)|next (week|month|year|days?)|on this day|onthisday|years? ago today|earlier (today|this)|(mon|tues|wednes|thurs|fri|satur|sun)day|(\d{1,2}(st|nd|rd|th)? (january|february|march|april|may|june|july|august|september|october|november|december))|((january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.? \d{1,2}\b)|\d{1,2}[:.]\d\d ?(am|pm|utc|gmt)?|\d ?(am|pm)\b|day \d|live\b|breaking|birthday|anniversary|rescheduled|just (now|in)|currently|at present|is on\b|is back)\b/i;
const NEWS = /\b(new|newest|latest|just|now|released?|releases|releasing|launch(ed|es|ing)?|announc\w+|introduc\w+|available|version|update[sd]?|upcoming|recent(ly)?|this year|20(2[4-9]|3\d)|has (published|joined|opened|arrived|entered|added)|v?\d+\.\d+(\.\d+)?|is (out|here)|are here|soon|winners?|record-breaking|has just)\b/i;
const SAYS = /\b(is|are|was|were|has|have|had|can|could|will|would|does|do|did|became|become|becomes|means?|comes?|came|makes?|made|adds?|added|brings?|says?|said|shows?|found|finds?|needs?|uses?|used|lets?|allows?|captured|ran|wrote|won|spent|gave|got|went|took|saw|knew|thought|told|left|kept|stood|began|felt|brought|built|bought|sold|held|grew|drew|flew|broke|chose|lost|paid|sat|sent|taught|gives?|keeps?|helps?|\w{3,}ed|isn.t|aren.t|don.t|doesn.t|didn.t|we.re|it.s|that.s|can.t)\b/i;
const ENGLISH = new Set('the of and is to in a for with that are it on was as by from this be an at or have has not we you your our their its more than which can if he she they them his her my would never what when who there about just like been some out could should into because after before since only over down every how without'.split(' '));
const LASTING = /\b(did you know|comes from|refers to|is (a|an|the|called|known)|are (a|an|the|called|known)|means|not related|in (the )?(1[0-9]\d\d|\d{3}0s)|was (a|an|the|one)|one of the|some|many|most|always|never|why|how|every|each)\b/i;

const count = (text, pattern) => (text.match(pattern) ?? []).length;
// "De haven is in de oude tijd ..." has two of them as well, so without a mark for English one word has to be there that no neighbour has.
const ELSEWHERE = new Set('a an as at be been by can for from have he her if in is just like me more of on or out over since so to was we will'.split(' '));
/** The marks of the networks are often wrong, so the words themselves decide; a mark for another language only asks for more proof. */
function english(text, lang) {
  const all = text.toLowerCase().match(/[a-z']+/g) ?? [], common = all.filter((w) => ENGLISH.has(w)), marked = /^en\b/i.test(lang ?? '');
  return common.length / Math.max(1, all.length) >= (lang && !marked ? 0.25 : 0.15) && (marked || common.some((w) => !ELSEWHERE.has(w)));
}

/** What is known about a post without its words: only numbers and yes or no, so it may be kept where the text may not.
 *  @param {object} post the shape of docs/WEB.md; also read, when they are there: reply, repost, labels, sensitive, visibility */
export function factsOf(post) {
  if (!post || typeof post.text !== 'string') throw new TypeError('factsOf needs a post with its text.');
  const { text, note = '' } = post, bare = text.replace(LINK, ' ').replace(/\s+/g, ' ').trim(), tail = text.trim().replace(/(\s*(#[\p{L}\p{N}_]+|:[\w+-]+:|[\p{Extended_Pictographic}\uFE0F\u200D]+))+$/u, ''), last = [...tail.matchAll(LINK)].at(-1);
  const links = Math.max(count(text, LINK), post.links?.length ?? 0, Number(Boolean(post.card))), said = bare.replace(/[#@]/g, '');
  return Object.freeze({
    own: !(post.reply || post.repost || (post.labels ?? []).length || post.sensitive || post.cut || note || (post.visibility && post.visibility !== 'public')) && !/^\s*(@|re:|rt\b|\.@)/i.test(text), linked: Boolean(post.url && post.time),
    english: english(said, post.lang), sensitive: SENSITIVE.reduce((n, s) => n + Number(s.test(said)), 0), length: bare.length,
    quoting: Boolean(post.quote), points: POINTS.test(text), calls: CALLS.test(bare), days: DAYS.test(bare), mentions: count(text, /(^|[\s(])@[\w.-]+/g),
    links, linkInside: Boolean(count(text, LINK) > 1 || (last && last.index + last[0].length < tail.length - 1)), says: SAYS.test(bare) && /[.!?\u2026]/.test(bare), asks: /\?\s*$/.test(bare), news: NEWS.test(bare), lasting: LASTING.test(bare),
  });
}

/** What speaks against a post, or null. Only the last two can be set. */
export function against(f, { most, link, calls }) {
  if (!f.own) return 'not a whole own post';
  if (!f.linked) return 'no date or address';
  if (!f.english) return 'not English';
  if (f.sensitive) return 'sensitive';
  if (f.quoting) return 'answers another post';
  if (f.points) return 'points at something';
  if (f.days) return 'tied to a day';
  if (f.mentions) return 'names an account';
  if (!f.says) return 'no full sentence';
  if (!f.length || f.length > most) return 'length';
  if ((link === 'none' && f.links) || (link === 'end' && f.linkInside)) return 'link';
  return calls && f.calls ? 'asks for something' : null;
}

const lasting = (f) => Number(!f.news) * 2 + Number(f.lasting) - Number(f.asks) * 0.5;
/** Chooses among rows { facts, at } (at: time in ms). near: how well a row suits the place; it only orders. @returns the row or null */
export function chooseRow(rows, { now, tuning = {}, near = () => 0 }) {
  const t = { ...QUOTING, ...tuning }, worth = t.order === 'newest' ? () => 0 : (row) => lasting(row.facts);
  return rows.filter((row) => row.at <= now && !against(row.facts, t)).map((row) => ({ row, near: near(row), worth: worth(row) }))
    .sort((a, b) => b.near - a.near || b.worth - a.worth || b.row.at - a.row.at)[0]?.row ?? null;
}

const CHOICES = { link: ['none', 'end', 'any'], order: ['timeless', 'newest'], calls: [true, false] };
const simple = (text) => text.replace(LINK, ' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const timeOf = (value, what) => { const ms = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value); if (!Number.isFinite(ms)) throw new TypeError(`${what} has to be a time.`); return ms; };
const millis = (time) => (typeof time === 'number' ? time : Date.parse(time)); // NaN for a post without a usable date: it is never chosen

/** @param {object[]} posts what one public account wrote, in the shape of docs/WEB.md
 *  @param {{now:number|string|Date, shown?:Iterable<string>, about?:string, tuning?:object}} options shown: id or address of posts this figure has
 *    already said. about: words of the place; they only decide between posts that are fit anyway
 *  @returns {{post:object, why:string}|null} the post itself, unchanged, or null: the figure is silent */
export function chooseQuote(posts, { now, shown = [], about = '', tuning = {} } = {}) {
  if (!Array.isArray(posts)) throw new TypeError('chooseQuote needs a list of posts.');
  for (const [key, value] of Object.entries(tuning)) if (!(key in QUOTING) || (key in CHOICES && !CHOICES[key].includes(value))) throw new RangeError(`chooseQuote knows no setting ${key}: ${value}.`);
  const at = timeOf(now, 'now'), told = new Set(shown), was = (p) => told.has(p.id) || told.has(p.url), texts = new Set(posts.filter(was).map((p) => simple(p.text)));
  const place = new Set(simple(String(about)).split(' ').filter((w) => w.length > 3)), fit = (row) => (place.size ? simple(row.post.text).split(' ').filter((w) => place.has(w)).length : 0);
  const rows = posts.filter((p) => !was(p) && !texts.has(simple(p.text))).map((post) => ({ post, facts: factsOf(post), at: millis(post.time) }));
  const row = chooseRow(rows, { now: at, tuning, near: fit });
  // true by the rules above, whatever the post is about
  return row && { post: row.post, why: `Chosen because it needs no picture, belongs to no particular day${{ ...QUOTING, ...tuning }.calls ? ' and asks for nothing' : ''}.` };
}
