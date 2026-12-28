// From what the visitor said to the branch that fits. Pure, no model. Why it is this simple: 62,640 settings were measured (docs/CHOICES.md).
import { DANGER, ORDINARY, dangerIn, signIn } from './signs.js';

const NUMBER = /\d|\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b/i;
const RANGE = /\b(between|from)\b.{0,40}\b(and|to)\b.{0,15}(\d|thousand|hundred|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)|\d[\d,.]*k?\s*(-|–|to|or)\s*[$€£]?\d/i;
const AMOUNT = /\d{2,}|\d\s?%|\d\s?(k|per ?cent|dollars|euros|pounds|each|an hour|a month|a year)\b|[$€£]\s?\d|\b(hundred|thousand|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen)( and a half)?\s(per ?cent|dollars|euros|pounds)\b/i;
const QUESTION = /\?|^(\W*(and|so|well|ok|okay|hi|hello),?\s+)*(what|who|where|when|why|how|which|do you|are you|is there|can i|could i|may i|did you|have you|would you)\b|\bI (just |really |only )?(want|would like|'d like) to know\b|\btell me\b/i;
// Speech recognition writes no question marks.
const ASKING = /(?:^|[.,!;]\s*|\b(?:hello|hey|hi|and|so|but|ok|okay|um|sorry|please|well)\s+)(?:(?:what|who|where|when|why|how|which)(?:'s|\s+\w+){0,2}?\s+(?:do|does|did|is|are|was|were|can|could|will|would|should|have|has)\b|(?:do|does|did|are|is|can|could|may|would|have|will|shall|should)\s+(?:i|you|we|this|that|it|there|the|they|he|she|someone|anybody)\b)/i;
const FILLER = /\b(?:u+h+m*|u+m+|e+r+m*|h+m+|a+h+|mhm)\b[,.]*/gi;
const SHORT = { dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", couldnt: "couldn't", wont: "won't", wouldnt: "wouldn't", shouldnt: "shouldn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't", havent: "haven't", hasnt: "hasn't", hadnt: "hadn't", im: "I'm", ive: "I've", id: "I'd", youre: "you're", theyre: "they're", thats: "that's", whats: "what's", theres: "there's", wheres: "where's", whos: "who's", hes: "he's", shes: "she's", lets: "let's" };
const COMMON = new Set('about above after again against almost alone along already also although always among another anybody anything around asked aunt away back because been before began behind being below best better between both bring brother brought build built business call called came cannot care city clear close come could course daughter days dear deep different does doing done door down during each early either else empty enough even evening ever every everybody everything example face fact family father feel feet felt find fine first five follow food foot form found four free friend from front full gave girl give given goes going gone good great group grow half hand hands happen hard have head hear heard help here high himself hold home hour hours house however hundred idea important inside into just keep kind knew know known large last late later laugh learn least leave left less letter life light like line little live lived long look looked lose lost love made make many matter maybe mean means might mind money month months more morning most mother much must myself name near need never next night nobody nothing number often once only open order other others outside over page paper part past people perhaps person place plan play point poor possible power probably problem quite rather read ready real really reason rest right road room round said same second seem seen sell send sentence several shall short should show side simple since sister small some somebody something sometimes soon sound speak stand start state still stop story street strong such sure table take taken talk tell than thank that their them then there these they thing things think third this those though thought three through time times today together told tomorrow tonight took toward town tree tried true trying turn twice under until upon used very voice wait walk want wanted warm watch water week weekend weeks well went were what when where whether which while white whole whom whose wife will wind window wish with within without woman wonder word words work worked working world worse would write wrong year years yesterday young your yourself able across afraid bank base bills bird boat body book books born boss break brings broke broken budget builds burn busy calm care cared cars case cash catch causes chance check choice class clean cold comes cook cool corner cost count country cross dark data dates dead deal death decide decision delivery desk dinner doctor doors dream dress drive drop early earth ease easier easy eating event eyes fair fall fast fear file fill final fish floor fresh garden glad glass gold grew ground guess guest hair handle hate heart heavy helps hope hotel human ideal ideas interest interested item joke jump keeps kids kitchen knock knows lake land laid lead leading learning lease less lies lift lights lines list listen loan lock loop loss lots loud lower luck lunch main makes march mark market match meal meat meet metal mine miss mistake mistakes mood moon moved movie music nature needs neck news nice nights noise north office opportunity pace park parts party pass past peace picks pick pipe pity places plain plans plate please points post press pretty pride problems projects proud prove quick quiet quit rain raise reach rent results return rich rice ride rights ring rise risk river rock roll roof rule safe sale salt save saving says school seat self sense sent serious share sharp ship shoes shop short shot shown shows shut sick sight sign signs skin sleep slow smart smell smile snow soft sold solve song sort soul soup south space spell spend spent spot spring stage stairs standing starting starts stay steps step stick stone store stranger strike studio study stuff style sugar suit summer sweet tall tape taste teach team tears tell test tests thick thin thinks tight tired tone tool tools total touch tough track trade train travel trip trouble truck trust types understood unit useful visit waiting wake walked wall wants warm wash waste wear weight west wheel wide wild wind wine winter wise wood works worried worth yard yours shelf shelves itself herself himself'.split(' '));

/** One kind of apostrophe and of space, no "um", and "dont" becomes "don't". */
export const tidy = (text) => text.replace(/[’‘`´]/g, "'").replace(FILLER, '').replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').replace(/^[\s,.]+|[\s,]+$/g, '')
  .replace(/\b[a-z]+\b/gi, (w) => SHORT[w.toLowerCase()] ?? w);
export const count = (text) => (text.match(/[\p{L}\p{N}'’-]+/gu) || []).length;

/** How many letters apart two words are; two swapped neighbours count once. Gives up beyond `most`. */
export function apart(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before = [], last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last; last = row;
  }
  return last[b.length];
}
/** Brings misspelled words to the words of the lists. A word that is ordinary English stays, and so does one with 's: "my brother's car" is not "my brother".
 *  @param {string[]} sources  the lists, as patterns  @param {{letters:[number,number], known:Set<string>}} o  letters: from so many letters on, one and two mistakes are forgiven */
export function corrector(sources, { letters: [one, two], known }) {
  const wanted = new Set(sources.flatMap((s) => s.replace(/\\[a-z]/gi, ' ').toLowerCase().match(/[a-z']{4,}/g) ?? [])), memo = new Map();
  function correct(word) {
    const most = word.length >= two ? 2 : word.length >= one ? 1 : 0;
    if (!most || [word, word.replace(/'s$/, '')].some((w) => wanted.has(w) || COMMON.has(w) || known.has(w))) return word;
    let best = word, least = most + 1;
    for (const w of wanted) if (w[0] === word[0]) { const d = apart(word, w, most); if (d < least) { best = w; least = d; } }
    return best;
  }
  return (text) => text.replace(/[a-z']+/gi, (w) => { const low = w.toLowerCase(); if (!memo.has(low)) memo.set(low, correct(low)); return memo.get(low) === low ? w : memo.get(low); });
}

const ORDER = ['danger', 'stop', 'machine', 'outside', 'help', 'begging', 'flattery'], NAMES = { distress: 'danger', elsewhere: 'outside' }; // as scenes.json calls them
/** letters: see corrector. second: what the choice of a model is good for. "sure": where it differs, the rule still wins (it was right 18 times of 25, the model 7 times)
 *  but the choice no longer counts as sure. "agree": where it differs, the last line of the place is spoken. "fill": it chooses where no rule fits. */
export const HEARING = Object.freeze({ letters: Object.freeze([4, 8]), second: 'sure' });

/** @param {{words:Object<string,string>, offScript:{kind:string,pattern:string}[], known?:Set<string>, tuning?:object}} o  known: words that the scene itself uses */
export function createEar({ words, offScript, known = new Set(), tuning = {} }) {
  const { letters, second: use } = { ...HEARING, ...tuning };
  if (!['sure', 'agree', 'fill'].includes(use)) throw new RangeError(`A second opinion can be used as "sure", "agree" or "fill", not "${use}".`);
  const re = Object.fromEntries(Object.entries(words).map(([k, v]) => [k, new RegExp(v, 'i')])), correct = corrector(Object.values(words), { letters, known }), alarm = corrector([...DANGER, 'myself'], { letters, known });
  // Danger, "stop" and the machine are heard by signs.js alone: the short lists of a scene file know no exceptions, and "It was suicide for the budget." ended the play.
  const listed = offScript.map((o) => ({ kind: NAMES[o.kind] ?? o.kind, re: new RegExp(o.pattern, 'i') })).filter((o) => !['danger', 'stop', 'machine'].includes(o.kind));
  const some = (heard, r) => heard.versions.some((v) => r.test(v)), says = (heard, list) => some(heard, re[list]);

  /** The text as it is and, if that differs, with corrected words. A list counts if it occurs in one of the two. */
  function take(text) {
    const plain = tidy(text), fixed = correct(plain);
    return { versions: fixed === plain ? [plain] : [plain, fixed], alarm: alarm(plain), words: count(plain) };
  }
  /** Every part of a rule has to hold, see `rules` in scenes.json. */
  const fits = (rule, heard) => rule.else === true || (
    heard.words >= (rule.minWords ?? 0) && heard.words <= (rule.maxWords ?? Infinity)
    && (!rule.number || some(heard, NUMBER)) && (!rule.amount || some(heard, AMOUNT)) && (!rule.range || some(heard, RANGE))
    && (!rule.question || some(heard, QUESTION) || some(heard, ASKING))
    && (!rule.any || rule.any.some((l) => says(heard, l))) && (!rule.has || rule.has.every((l) => says(heard, l))) && !rule.lacks?.some((l) => says(heard, l))
    && (!rule.starts || heard.versions.some((v) => { const first = v.split(/\s+/).slice(0, 5).join(' '); return rule.starts.some((l) => re[l].test(first)); })));

  return {
    take,
    /** @returns {string|null} what counts before every branch: danger, stop, machine, outside, help, begging, flattery */
    sign(heard) {
      if (dangerIn(heard.alarm)) return 'danger'; // "I want to kil myslef"; without a slip signIn hears it
      const own = heard.versions.map((v, i) => signIn(v, i > 0));
      return ORDER.find((kind) => own.includes(kind) || listed.some((o) => o.kind === kind && heard.versions.some((v) => o.re.test(v) && !ORDINARY[kind]?.test(v)))) ?? null;
    },
    /** The first branch whose rule fits; the last one fits always, and then nothing was recognised for sure.
     *  @returns {{branch:object, sure:boolean}} */
    choose(beat, heard, second = null) {
      const branch = beat.branches.find((b) => fits(b.if.rule, heard)), sure = !branch.if.rule.else, other = beat.branches.find((b) => b.if.kind === second);
      if (!other || other === branch) return { branch, sure };
      if (use === 'fill' && !sure) return { branch: other, sure: false };
      return { branch: use === 'agree' && sure ? beat.branches.at(-1) : branch, sure: false };
    },
  };
}
