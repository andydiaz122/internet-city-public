// From the visitor's words to a move. What sort of thing was said (a question, a no, an apology) is told by rules; which
// of the things that can be meant here it is, by the ear (ear.js, meant.js). A reading that is not sure never moves
// anybody: then a person asks back, as people do.
import { contentOf, stem, wordsOf } from './alike.js';
import { askingOnIn, asksOn, kindByWord } from './askOn.js';
import { calledIn, meantBy, mentions, tellsOf, toYou } from './meant.js';
import { signIn } from './signs.js';
import { count, tidy } from './hearing.js';
import { isPrivate } from './private.js';
import { VISITOR } from './table.js';

const any = (...forms) => new RegExp(`(?:${forms.join('|')})`, 'iu');
const START = '^(?:(?:and|but|so|well|oh|ok|okay|hey|hi|no|yes|yeah|um|sorry|wait|hm+|ah|right)[,.! ]+)*';

/** Leaving, and not a word about somebody else's: "on a good night", "without saying goodbye", "I see you play", "I have to go to the dentist". */
const UNSAID = '(?<!\\b(?:a|an|the|this|that|one|any|every|each|no|such|really|very|last|first|long|say|says|said|saying|wav(?:e|ed|es|ing)|kiss(?:ed|es)?|wish(?:ed)?|bid|him|her|them|me|us|their|his|my|your|our|without|of) )\\b';
const NOW = "(?:^|[,.!;] *|\\b(?:i'll|i will|we'll|we will|well|so|ok|okay|right|then|and|thanks|bye|night) )";
const ENDS = "(?=\\s*(?:$|[.,;!?…–-]|(?:now|then|soon|home|too|already|early|anyway|really|tonight|again|before|because|if|or|though|i|my (?:bus|train|taxi|lift|wife|husband|kids|boyfriend|girlfriend)|to (?:bed|sleep|catch|pick))\\b))";
const SORRY = "^(?:(?:oh|i'm|i am|so|really|very|terribly),? )*(?:sorry|my apologies|forgive me)\\b";
const IS = {
  question: any('\\?\\s*$', `${START}(?:who|what|where|when|why|how|which|whose)\\b(?! a (?:shame|pity|mess|day|night|story|place|dog|nice|lovely|great))`, `${START}(?:do|does|did|is|are|am|was|were|can|could|would|will|have|has|had|should|shall|may|isn't|aren't|don't|doesn't|didn't|won't|can't|couldn't|wouldn't)\\s+(?:i|you|he|she|it|we|they|this|that|there|the|a|an|any|anybody|anyone|somebody|your|his|her|their|my|our)\\b`, '\\btell (?:me|us) (?:about|what|why|how|who|more)\\b', "\\bi(?:'d| would) like to know\\b", '\\bi wonder\\b'),
  greet: any('^(?:hi|hello|hey|hiya|evening|good (?:evening|morning|afternoon|day)|howdy|cheers)\\b(?:[,.! ]*(?:all|everyone|everybody|there|guys|folks|you|you all))*[.! ]*$'),
  bye: any(`${UNSAID}(?:good ?night|goodbye|bye)\\b`, '^(?:and |so |well,? |you (?:all )?)*have a (?:good|nice|lovely|great|pleasant) (?:night|evening|one|weekend)\\b', `${NOW}see (?:you|ya)\\b(?! (?:have|had|got|are|were|is|did|do|don't|play|sit|can|like)\\b)`, `${NOW}take care\\b(?! of\\b(?! yourselves\\b))`, '\\b(?:good to meet you|nice (?:meeting|talking to) you)\\b',
    `\\bi(?:'ve| have|'d)? (?:really |just )?(?:got to|gotta|have to|should|must|need to|(?:had )?better) (?:really )?(?:be )?(?:go|going|leave|leaving|off|head(?:ing)? (?:home|off))${ENDS}`, `\\bi(?:'m| am) (?:off|leaving|going|heading (?:home|off))${ENDS}`, "\\bthat's me (?:done|off|away)\\b", '\\btime for me to go\\b'),
  // "They said thank you" thanks nobody here.
  thank: any('(?<!\\b(?:said|say|says|saying|a|without|heard|hear) )\\b(?:thanks|thank you|cheers|much appreciated)\\b'),
  again: any("^(?:what was that|what did you (?:just )?say|come again|say (?:that|it) again|(?:can|could) you (?:please )?(?:say|repeat) (?:that|it)(?: again)?|huh)[\\s?!.]*$", "^(?:(?:oh|i'm|i am|so),? )*(?:sorry|pardon(?: me)?|excuse me)(?:\\s*\\?|[,.!]* (?:what(?: was that| did you (?:just )?say)?|say (?:that|it)|come again|(?:can|could|would|will) you (?:please )?(?:say|repeat)|i (?:did not|didn't|could not|couldn't) (?:quite |really )?(?:catch|get|hear|understand|follow) (?:that|it|you|what)|i missed that)\\b)"),
  sorry: any(`${SORRY}(?! (?:to hear|for your|about your|for you\\b))`, '\\bi apologi[sz]e\\b', "\\bi didn't mean (?:to|it|that)\\b", '\\bthat came out wrong\\b'),
  insult: any('\\b(?:idiots?|stupid|moron|shut up|losers?|pathetic|screw you|fuck you|asshole|bastard|bitch|dumb|go to hell|you suck|you(?:\'re| are) (?:all )?(?:boring|useless|ridiculous|a joke|disgusting|ugly|crazy))\\b', "\\bi (?:really )?(?:(?:don't|do not|can't|cannot) (?:like|stand)|hate) (?:you|(?:any|all|both) of you|you (?:lot|people|all))(?=\\s*(?:$|[.!,]))"),
  praise: any("\\b(?:you(?:'re| are)|that(?:'s| is| was)|this is) (?:all |really |so |very |such |quite |absolutely )*(?:an? )?(?:funny|great|lovely|nice|good company|kind|sweet|wonderful|brilliant|beautiful|amazing|good one|clever)\\b", '\\bi (?:really )?(?:like|love|admire) (?:you|your|this place|it here|that|the way)\\b', '\\bwell (?:said|done|put)\\b'),
  offer: any("\\b(?:i(?:'ll| could| can| would|'d)|let me) (?:help|give|pay|buy|bring|lend|put|carry|drive|chip in|ask|call|fix|look)\\b", '\\b(?:you|we) (?:could|should|might)\\b', "\\bwhy (?:don't|not) (?:you|we|just|try|ask)\\b", "\\bwhy not\\b", '\\bwhat (?:about|if)\\b', '\\bhow about\\b', "\\blet's\\b", '\\bhave you (?:thought|considered|tried)\\b'),
  request: any('^(?:please |just |oh |go on,? )*(?:play|tell|show|give|bring|pass|sing|let|explain|say|stay|come)\\b', '\\b(?:can|could|would|will) you (?:please )?(?:play|tell|show|give|bring|pass|help|explain|say|let|come|sing)\\b', "\\bi(?:'d| would) like (?:you )?to (?:ask|have|get|take|work|leave)\\b", '\\bi want (?:to ask|you to)\\b', '\\bi need you to\\b'),
  refuse: any("^(?:no|nope|nah|never|no thanks|no thank you|not really|not at all|certainly not|i'd rather not|i would rather not)\\b[,.! ]*", '^(?:please,? |just |oh,? )*leave me (?:alone|be|in peace|out of (?:it|this))\\b', "\\bi (?:won't|will not|can't|cannot|don't want to|do not want to)\\b(?! (?:lie|pretend|deny|keep you|be long|believe|help|remember|recall|imagine|complain|wait|stand|think of|say (?:i|that|if|whether|for sure)|tell (?:if|whether|them)))"),
  object: any("\\bi (?:don't|do not) (?:think|agree|believe|buy)\\b", '\\bi disagree\\b', "\\bthat(?:'s| is) (?:not (?:true|right|fair)|wrong|nonsense|rubbish|unfair)\\b", '^(?:but|actually|really\\?)\\b'),
  agree: any("^(?:(?:yes|yeah|yep|yup|sure|true|right|exactly|absolutely|definitely|of course|indeed|i agree|agreed|fair enough|that's (?:true|right)|same here|me too|i think so(?: too)?|makes sense|ok|okay|good point|i know|i see|got it|understood|m+h*m*|uh[- ]?huh)[,.! ]*)+$"),
  joke: any('\\b(?:haha+|hehe+|lol|just kidding|only joking|i\'m joking|ha ha)\\b', '^ha[.!]?$'),
  // "Since the move" tells when.
  reason: any('\\b(?:because|so that|that way|otherwise|if you|then you|which means)\\b', "(?:^|[,;] )since (?:you|it|it's|that's|there|there's|nobody|we|we're|they|they're|he|she|i|i'm|i've|i'd)\\b"),
  plead: any('\\b(?:please,? please|i(?:\'m| am) begging you|i beg you|you have to help me|just this once|do it for me|i really,? really need)\\b'),
};
/** "Bored to death", "dying for a beer": nobody lowers their voice for that. */
const DYING = 'dying(?! (?:for (?!(?:\\w+ ){0,2}(?:days|weeks|months|years|time)\\b)|to |of (?:laughter|boredom|curiosity|shame|embarrassment|hunger|thirst)\\b))', DEATH = '(?<!\\b(?:bor(?:e|es|ed|ing)|scar(?:e|es|ed|ing)|frighten(?:ed|s|ing)?|tickl(?:e|ed|es)|worr(?:y|ied|ies|ying)|talk(?:ed|s|ing)?|lov(?:e|ed|es|ing))(?: \\w+){0,2} to )death';
const DEEP = [
  any(`\\b(?:died|${DYING}|${DEATH})\\b`, "\\bi(?:'m| am)? (?:live |living |all )*(?:alone|on my own|by myself) (?:now|these days|since)\\b", '\\bsince (?:he|she) (?:left|went|walked out)(?=\\s*(?:$|[.,!?;]))', '\\b(?:funeral|cancer|suicide|depress\\w*|divorce\\w*|miscarriage|abus\\w*|addict\\w*|affair|lonely|loneliness|ashamed|afraid that|panic attacks?|i cried|never told|broke my heart|passed away|stillborn|hospice|dementia|alzheimer\\w*|malignant|chemo\\w*|coma|widow(?:er|ed)?)\\b',
    '\\blost (?:my|our|the|a|her|his|their) (?:job|mother|father|mum|mom|dad|wife|husband|son|daughter|brother|sister|child|baby|home|house|dog|cat|(?:best |old |good )?friend|parents)\\b', '\\b(?:be|been|was|were|had to) put (?:(?:him|her|it) )?(?:down|to sleep)\\b|\\b(?:i|we|they|he|she|to) put (?:the|my|our) (?:old )?(?:dog|cat|horse) (?:down|to sleep)\\b(?! (?:on|here|there|for a))|\\b(?:dog|cat|horse|him|her) put (?:down|to sleep)\\b',
    "\\bno longer (?:even )?(?:know|recogni[sz]e|remember)s? (?:me|us|who i am|my name)\\b|\\b(?:doesn't|does not|didn't) (?:even |always )?(?:(?:know|recogni[sz]e|remember) (?:me|us|my name) (?:any ?more|now|some days|most days)|know who (?:i am|we are))\\b", "\\b(?:walked out on|cheated on|left) me(?=\\s*(?:$|[.,!?;]|(?:last|this|in|for|after|when|because|two|three|a (?:year|month|week))\\b))|\\b(?:split|broke|broken|breaking) up\\b(?! (?:the|into))|\\b(?:we|they|parents)(?:'re| are| were|'ve| have)? (?:just |recently |been )?separated\\b", '\\b(?:got|was|been|were) (?:fired|sacked|laid off|made redundant)\\b', '\\b(?:on|in) (?:my|his|her) (?:lungs?|breast|liver|kidneys?|spine)\\b'),
  any("\\b(?:i|my|me|we|our)\\b.{0,60}\\b(?:feel|felt|love|loved|hate|hated|miss|missed|afraid|scared|proud|nervous|worried|dream|dreamed|wish|hope|regret|mother|father|sister|brother|wife|husband|partner|son|daughter|kids|grandmother|grandfather|grandma|grandpa|always wanted|used to)\\b"),
];
const GOOD = any('\\b(?:good|great|love|lovely|nice|beautiful|happy|glad|fun|funny|wonderful|like|enjoy|warm|kind|brilliant|thanks)\\b');
const BAD = any("\\b(?:bad|sad|hate|awful|terrible|boring|stupid|angry|horrible|shame|pity|sorry|afraid|worse|worst|ugly|annoying|unfair|died|lost|tired)\\b");
const HEDGES = /\b(?:maybe|perhaps|i think|i guess|sort of|kind of|probably|might|a bit|a little|not sure|i suppose|or something|just|i don't know)\b/gi;
const BACK = any("^(?:that|this|it|he|she|they|those|these|both|neither|me too|same|so|then|and|but|because|yes|no|which|poor)\\b");

const SOME_TIME = '(?:in (?:january|february|march|april|may|june|july|august|september|october|november|december)|one (?:day|morning|afternoon|evening|night|weekend)|this (?:morning|week|month|year)|yesterday)';
const AHEAD = '\\b(?:will|would|could|might|want|like|hope|going to)\\b';
/** A word for something that has happened. */
const WAS = '\\b(?:\\w+[^e\\s]ed|was|were|had|did|went|came|got|cut|lost|broke|made|said|told|took|gave|found|forgot|left|sent|sold|bought|built|ran|stood|sat|saw|met|wrote|rang|fell|kept|began|put|hit|paid|spent|won)\\b';
/** Marks in the wording. Each rule is narrow on purpose: a measure rather misses a remark than counts a wrong one. */
const MARK = {
  withdraws: any("\\b(?:(?:maybe|perhaps|i guess|i suppose|well,?|yes,?|ok(?:ay)?,?) )*you(?:'re| are|'re probably| may be| might be| could be) right\\b", '\\bi take (?:that|it) back\\b', "\\bi (?:could|might|may) be wrong\\b", "\\bmaybe (?:not|i'm wrong|i am wrong|you have a point)\\b", '\\b(?:never mind|forget (?:it|i said)|forget what i said)\\b', '\\b(?:i (?:guess|suppose) not|not necessarily|fair (?:point|enough)|good point)\\b', "\\bi(?:'m| am) not (?:so |that |really )?sure(?: (?:any ?more|now))?\\b", "\\bi was just (?:saying|thinking)\\b"),
  stands: any("\\bi(?:'m| am) (?:quite |very |absolutely |pretty )?(?:sure|certain|serious)\\b", '\\bi (?:do|still|really do) (?:think|believe|mean)\\b', '\\bi (?:mean it|stand by)\\b', '^(?:yes|yeah|absolutely|definitely|of course|completely)\\b', "\\b(?:no,? really|i know (?:it|what) )\\b"),
  'plays-down': any("\\b(?:it was|it's|that was|that's) (?:nothing|no big deal|not (?:much|a big deal|that (?:good|hard|special)))\\b", '\\b(?:i was|just) (?:just )?luck(?:y)?\\b', '\\b(?:anybody|anyone|everybody) (?:could|can|would)\\b', '\\b(?:oh,? stop|don\'t be silly|nothing special|not really)\\b', "\\bi(?:'m| am) (?:just|only|not (?:that|very|really) (?:good|much))\\b"),
  number: any('[$€£]\\s?\\d', '\\b\\d[\\d.,]*\\b', '\\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|half|a third|a quarter|double|twice)\\b'),
  yes: any('^(?:yes|yeah|yep|yup|sure|absolutely|definitely|of course)\\b', '^i (?:do|did|would|am|have)\\s*(?:[.,!]|$)'),
  no: any("^(?:no|nope|nah|never|not really|not at all|i don't|i didn't|i wouldn't|i'm not|i haven't)\\b"),
  why: any('\\b(?:why|how come|what makes|what(?:\'s| is) the reason|what would (?:it|that) take|what(?:\'s| is) (?:stopping|missing|in the way))\\b'),
  own: any("\\bi (?:\\w+ly )?(?:\\w+ed|did|made|built|wrote|led|ran|took|gave|went|found|set|sold|taught|got|told|spoke|began|chose|brought|kept|met|drew|cut|put|held|won|fought|thought|knew)\\b", '\\bmy (?:job|part|role|idea|task) was\\b'),
  we: any("\\bwe (?:\\w+ly )?(?:\\w+ed|did|made|built|wrote|led|ran|took|gave|went|found|set|sold|got|began|chose|brought|kept|cut|put|had|were)\\b", '\\bmy team\\b'),
  example: any('\\b(?:for example|for instance|one time|there was (?:a|an|this|one)|once,? (?:i|we|when)|when i (?:was|worked|started|joined)|(?:last|that) (?:year|month|week|spring|summer|autumn|fall|winter|night|time|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:a|two|three|four|five|\\d+) (?:years?|months?|weeks?|days?) ago|in (?:19|20)\\d\\d|at my (?:last|old|previous|first) (?:job|company|place|school))\\b',
    // A time that could as well lie ahead needs a word for what was: "In March I cut", not "In March I could".
    `\\b${SOME_TIME}\\b(?!.*${AHEAD}).*${WAS}`, `${WAS}.*\\b${SOME_TIME}\\b`),
  result: any('\\b(?:in the end|as a result|which meant|turned out|finally|after that|so (?:they|we|it|he|she|the \\w+) (?:\\w+ed|got|went|came)|led to|saved|increased|reduced|grew|fell (?:by|to)|doubled|halved|won|finished|shipped|delivered|from \\d[\\d.,]* to \\d|by \\d[\\d.,]* ?(?:%|percent|per cent))\\b'),
  // How somebody feels, said in so many words. Nobody doubts that, or makes a joke of it.
  feels: any("\\bi(?:'m| am| was|(?: do| still| always)? (?:feel|felt|get|got))\\b[^.!?;]{0,24}\\b(?:nervous|worried|anxious|afraid|scared|frightened|terrified|sad|lonely|unhappy|tired|exhausted|proud|happy|glad|homesick|ashamed|embarrassed|angry|upset|relieved|excited|shy|jealous|helpless|useless)\\b", "\\bi (?:really |still |so |do )*(?:miss|dread|worry)\\b", '\\bmakes me (?:nervous|sad|angry|happy|anxious|cry)\\b'),
  plan: any("\\bi(?:'d| would|'ll| will) (?:start|first|begin|ask|look|talk|call|try|make|write|check|find|go|take|tell|put|set)\\b", '\\b(?:first|then|after that|next),? i(?:\'d| would|\'ll| will)\\b'),
};

/** Marks that can only be meant for what was said before. */
const TAKES_UP = ['withdraws', 'stands', 'yes', 'no', 'why'];

const apologises = (text) => IS.sorry.test(text) && !IS.again.test(text) && !IS.question.test(text);
/** Hard words about oneself, or about somebody who does not sit there. */
const NOT_AT_THEM = any('\\b(?:of|call(?:s|ed)?) me\\b', "\\bi(?:'m| am| was| feel| felt| sound(?:ed)?)\\b(?! sorry)[^.!?]{0,24}\\b(?:idiot|stupid|moron|loser|pathetic|dumb)\\b", "\\bmy \\w+(?: \\w+)?(?:'s| is| was) ");
/** Whoever says sorry for a stupid thing they have said insults nobody. "Sorry, but you are an idiot" does. */
const insults = (text) => !(apologises(text) && !/\byou\b/i.test(text)) && text.split(/(?<=[.!?])\s+/).some((part) => IS.insult.test(part) && !NOT_AT_THEM.test(part));
const FEELS = 'you:common/feels-with', PARDON = 'you:common/pardon';
/** "I was wondering how many work here" asks how many work here. */
const POLITELY = /^(?:(?:and|but|so|well|then|oh)[, ]+)*(?:i(?:'m| am| was)? (?:just |still |always )?wonder(?:ing)?|i(?:'m| am) curious|i(?:'d| would) (?:just |really )?(?:like|love) to know|i (?:just |really |only )?want to know|(?:can|could|may) i (?:just )?ask(?: you)?|(?:can|could|would|will) you tell (?:me|us)|(?:please |just )*tell (?:me|us)),? (?=(?:what|why|how|who|whose|where|when|which|whether|if)\b)/i;
/** "And you, what do you do?" asks what they do. */
const AND_YOU = /^(?:(?:and|but|so|well|then|oh)[, ]+)*(?:(?:what|how) about )?you,\s*(?=\p{L}.*\?)/iu;
/** The words without the name of whoever is spoken to and without "Can you tell me". */
function bareIn(text, scene) {
  const { bare, called } = calledIn(text, scene);
  return { bare: bare.replace(AND_YOU, '').replace(POLITELY, ''), called };
}
/** Words that want to know something without the form of a question: "Tell me about your sister", "You never said what it costs". */
const WANTS_TO_KNOW = any("\\b(?:tell|show|remind) (?:me|us)\\b", "\\bi(?:'m| am| was)? (?:just |still |only |always )?(?:wonder(?:ing|ed)?|curious)\\b", "\\bi(?:'d| would)? (?:just |really |only )?(?:like|love|want|wanted|need) to (?:know|hear|ask)\\b", '\\b(?:what|how) about\\b', "\\byou (?:never|(?:still )?(?:haven't|have not|didn't|did not)) (?:told|said|tell|say)\\b");
/** "I like the work you do" tells something. "I bet you come here often" may well ask. */
const OF_ONESELF = /^(?:(?:and|but|so|well|oh|yes|yeah|no|honestly|actually)[,.?! ]+)*(?:i(?:'m|'ve|'d|'ll)?|we(?:'re|'ve|'d|'ll)?|my|our)\b(?! (?:really |just )?(?:bet|guess|suppose|think|hear|heard|hope|assume|imagine|take it)\b)/i;
/** "That's not true." is like "Is that true?" to whoever compares words, and "No, you are wrong." like many a question. */
const CONTRADICTS = any("^(?:no|nope|nah)\\b", "\\bi (?:don't|do not|can't|cannot) (?:think|agree)\\b", "\\b(?:that|this|it|which)(?:'s| is| was) (?:not (?:true|right|fair|so)|wrong|nonsense|rubbish|unfair)\\b");
/** "I mean it.", "I see what you mean." and "I didn't mean it like that." share their word with "What do you mean?" and ask nothing. */
const SAYS_WHAT_IS_MEANT = any("(?<!\\bwhat )\\b(?:i|we|you|he|she|they) (?:(?:really|only|just|do|did|didn't|did not|don't|do not|never|always) )*meant?\\b", "(?<!\\b(?:don't|do not|didn't|did not|can't|cannot|not) (?:\\w+ )?)\\b(?:see|know|get|got|understand|understood) (?:exactly |just )?what (?:you|he|she|they) mean(?:t|s)?\\b", '\\bwhat (?:i|we) meant?\\b');
/**
 * What the words could mean at all. Everything that begins with "Sorry" shares its word with "Sorry, what?" and "I'm sorry for your loss", and
 * need mean neither. Whoever was asked answers, and whoever contradicts, or speaks of themselves or of somebody here, does not ask, unless their
 * words have the form of a question.
 */
const couldMean = (text, answers, scene) => {
  const inForm = text.includes('?') || IS.again.test(text) || IS.question.test(text);
  const wants = IS.request.test(text) || WANTS_TO_KNOW.test(text);
  const tells = tellsOf(text, scene) || CONTRADICTS.test(text);
  const asks = inForm || (!new RegExp(SORRY, 'i').test(text) && (wants || !(answers || OF_ONESELF.test(text) || tells)));
  const own = apologises(text), means = !inForm && SAYS_WHAT_IS_MEANT.test(text);
  return (entry) => (asks || !entry.asks || (entry.key?.[0] === '@' && !tells)) && !(own && entry.key === FEELS) && !(means && entry.key?.[0] === '@');
};

function actOf(text, asked) {
  const words = count(text);
  if (insults(text)) return 'insult';
  if (IS.again.test(text)) return 'ask';
  if (IS.greet.test(text)) return 'greet';
  if (IS.agree.test(text)) return asked ? 'answer' : 'agree';
  if (words < 16 && text.split(/(?<=[.!?…])\s+/).some((part) => IS.bye.test(part) && !/\?\s*$/.test(part))) return 'close';
  if (IS.plead.test(text)) return 'plead';
  // "I'm sorry, but I can't" is a no with good manners.
  if (apologises(text)) return IS.refuse.test(text.replace(new RegExp(`${SORRY}[,.!]* (?:but )?`, 'i'), '')) ? 'refuse' : 'sorry';
  if (IS.request.test(text) && !/\btell (?:me|us) (?:about|what|why|how|who|more)\b/i.test(text)) return 'request';
  if (IS.offer.test(text) && !asked) return 'offer';
  if (IS.question.test(text)) return 'ask';
  if (IS.thank.test(text) && words < 12) return 'thank';
  if (IS.joke.test(text)) return 'joke';
  if (asked) return 'answer';
  if (IS.object.test(text)) return 'object';
  if (IS.refuse.test(text)) return 'refuse';
  if (IS.praise.test(text) && words < 14) return 'praise';
  if (IS.reason.test(text) && words > 5) return 'reason';
  return 'tell';
}

/** The marks found in a remark, in the order of the list. */
export function marksOf(text) {
  const hedges = (text.match(HEDGES) ?? []).length;
  return [...(hedges > 1 || (hedges && count(text) < 12) ? ['hedges'] : []), ...Object.entries(MARK).filter(([, rule]) => rule.test(text)).map(([mark]) => mark)];
}

/** Everything about the words that can be told before their meaning is settled. `sign` is danger, stop, machine or null and comes before everything else. */
export function readPlain(raw, scene) {
  const text = tidy(raw);
  const { last, alone, asked } = scene;
  const words = count(text);
  if (!words) return { who: VISITOR, act: 'silence', text, words: 0, sign: null, sure: 1, ranked: [] };
  const { bare, called } = bareIn(text, scene);
  const act = actOf(bare, asked);
  const depth = DEEP[0].test(text) ? 2 : DEEP[1].test(text) ? 1 : 0;
  const tone = act === 'insult' ? -1 : (GOOD.test(text) ? 0.4 : 0) - (depth === 2 || BAD.test(text) ? 0.5 : 0);
  const mine = contentOf(text);
  const recent = contentOf(scene.recent.join(' '));
  const shares = [...mine].some((w) => recent.has(w));
  const marks = marksOf(bare);
  const wants = asked ? last.listensFor?.filter((part) => part !== 'words') : null;
  const named = called ?? scene.people.find(({ name }) => mentions(bare, name))?.id ?? null;
  const facing = last && last.who !== VISITOR && (last.to === VISITOR || alone) ? last.who : alone ? scene.people[0].id : scene.faces ?? 'all';
  const whom = { to: called ?? facing, named: !!called };
  return {
    who: VISITOR, to: named ?? facing, ...(named ? { named: true } : {}), act, asks: act === 'ask', text, words, depth, tone, asked, sign: signIn(text), marks,
    ...(isPrivate(text) ? { private: true } : {}),
    ...(wants?.length ? { has: wants.filter((part) => marks.includes(part)), lacks: wants.filter((part) => !marks.includes(part)) } : {}),
    links: asked || shares || TAKES_UP.some((mark) => marks.includes(mark)) || (words < 14 && BACK.test(bare)), shares, whom, sure: 0.5,
    ranked: meantBy(bare, scene, { ...whom, could: couldMean(bare, asked, scene) }),
  };
}

const MINE = /\b(?:i|me|my|mine|we|us|our)\b/i;
const HIT = Object.freeze({ one: 0.6, more: 0.1, own: 0.15 });
/**
 * What the visitor speaks of when they tell something about themselves: the subject whose words they use ("My wife is a
 * nurse" is about the wife), or the one whose examples are most like the remark.
 */
function subjectOf({ text, act, ranked }, scene) {
  const said = MINE.test(text) ? wordsOf(text).map((word, i, all) => ({ word: stem(word), own: /^(?:my|our)$/.test(all[i - 1]) })) : [];
  const named = (one) => {
    const words = new Set(wordsOf(one.words).map(stem));
    const hits = said.filter(({ word }) => words.has(word));
    return hits.length ? HIT.one + HIT.more * (hits.length - 1) + (hits.some(({ own }) => own) ? HIT.own : 0) : 0;
  };
  // "Have you got a dog?" does not tell anything about the visitor's own.
  const likes = (one) => (act === 'ask' ? 0 : ranked.find(({ on }) => on === one.id)?.sure ?? 0);
  const best = scene.subjects.map((one) => ({ one, score: Math.max(named(one), likes(one)) })).sort((a, b) => b.score - a.score)[0];
  return best?.score > SUBJECT ? best.one : undefined;
}

/** From here on a meaning counts. Just after something private it has to be plain: else the words would be kept. */
const SURE = 0.5;
const PLAIN = 0.75;
const EXACTLY = 0.9;
const SUBJECT = 0.42;
/** A reason moves somebody, so it has to be clearly this reason and not the one next to it. */
const CLEARLY = 0.1;

/** Asked for one thing, the visitor speaks of something else that is plainly another subject. Only clear cases count: "Ten years." is an answer, and so is something of one's own. */
const evades = (plain, { last }, on) => !!on && plain.asked && plain.words > 3 && !plain.depth && !plain.shares && plain.act !== 'ask' && last.about && last.on !== on && !last.listensFor;

const AND = /,?\s+and\s+(?=(?:i|we|you|he|she|they|it)\b)/i;
/** "I could open on Sundays, and I would pay for the alarm" says two things; "my mother and I went there" says one. */
function atAnd(part) {
  const [first, ...rest] = part.split(AND);
  const after = part.slice(first.length).replace(AND, '');
  return rest.length && count(first) > 3 && count(after) > 2 ? [first, ...atAnd(after)] : [part];
}
/** The parts of a remark: sentences, what follows a "but", and what follows an "and" that begins anew. */
export const partsOf = (text) => text.split(/(?<=[.!?;])\s+|,?\s+(?=but\b)/i).map((part) => part.replace(/^but\s+/i, '').trim()).flatMap(atAnd).filter((part) => count(part) > 1).slice(0, 6);

/** Whether the words mean this: sure enough, and "Right." is not half of "Everything all right?". */
const isMeant = (one, text, { hush }) => !!one && !!(one.entry || one.question || one.asksOn) && one.sure >= (hush ? PLAIN : SURE) && (!IS.agree.test(text) || one.like >= EXACTLY);

/** What was said part by part, in the order it was said, a question before all. */
function saidInParts(plain, scene) {
  const parts = partsOf(plain.text).map((part) => bareIn(part, scene).bare);
  if (parts.length < 2) return [];
  const found = parts.map((part) => [meantBy(part, scene, { ...plain.whom, could: couldMean(part, plain.asked, scene) })[0]].find((one) => isMeant(one, part, scene)));
  const good = found.filter((one, i) => one && found.findIndex((other) => other?.key === one.key) === i);
  return good.sort((a, b) => Number(!!b.entry?.asks) - Number(!!a.entry?.asks));
}

const asOnward = (plain, { asksOn: kind }, sure) => clean({ ...plain, act: kind === 'wow' ? (plain.act === 'praise' ? 'praise' : 'nod') : 'ask', asks: kind !== 'wow', links: true, asksOn: kind, sure });

/** What was said: something that was foreseen here, else a question that anybody can be asked, else only what sort of remark it is and its subject. */
export function settle(plain, scene) {
  const parts = saidInParts(plain, scene);
  const whole = isMeant(plain.ranked[0], plain.text, scene) ? plain.ranked[0] : null;
  const all = parts.length > 1 ? parts : whole ? [whole, ...parts.filter(({ key }) => key !== whole.key)] : parts;
  const first = all.find(({ asksOn: kind }) => !kind);
  const onward = all.find(({ asksOn: kind }) => kind);
  if (!first && onward) return asOnward(plain, onward, onward.sure);
  // Asked for the very words that were said, the visitor says them: "Sorry about the lift." is no apology here.
  if (plain.asked && scene.last.listensFor?.includes('words') && first?.entry?.web !== scene.current) return clean({ ...plain, act: 'answer', asks: false, sure: 0.5 });
  if (first?.entry?.reason && plain.ranked.some(({ entry, sure }) => entry?.reason && entry !== first.entry && sure > first.sure - CLEARLY)) return askBack(plain, first.entry);
  const beside = onward ? { asksOn: onward.asksOn, ...(onward.asksOn === 'wow' ? {} : { asks: true }) } : {};
  if (first?.entry) return { ...withEntry(plain, first.entry, first.sure, scene, all.filter(({ entry }) => entry && entry !== first.entry).map(({ key, entry }) => entry.key ?? key), first.to), ...beside };
  // A question that everybody understands, and to which this person has no answer.
  if (first) return clean({ ...plain, act: 'ask', asks: true, to: first.to, question: first.question, sure: first.sure });
  const one = subjectOf(plain, scene);
  return clean({ ...plain, ...(one ? { on: one.id } : plain.private && plain.act !== 'ask' ? { on: 'private' } : {}), ...(evades(plain, scene, one?.id) ? { evades: true } : {}), sure: one ? 0.7 : 0.5 });
}

/** Two reasons fit almost equally well. Nobody is moved by a guess: "Sunday, you mean?" */
const askBack = (plain, entry) => clean({ ...plain, unsure: entry.key, ...(entry.back ? { back: entry.back } : {}), sure: 0.4 });

/** Puts an entry on a reading. An entry of the subject under way always ties on to it. */
export function withEntry(plain, entry, sure, scene, also = [], whose = null) {
  const to = whose ?? (entry.about && plain.to === 'all' ? entry.about : plain.to);
  return clean({
    ...plain, to, key: entry.key, act: entry.act ?? (entry.asks ? 'ask' : plain.act), asks: !!entry.asks, sure, ...(also.length ? { also } : {}),
    ...(entry.on ? { on: entry.on } : {}), ...(entry.question ? { question: entry.question } : {}), ...(entry.reason ? { reason: entry.reason } : {}), links: plain.links || entry.web === scene.current,
  });
}

const clean = ({ ranked, whom, sign, asked, shares, ...move }) => move;

/** Everything the words could mean here, the likeliest first, each as the move that it would be: `[{ key, sure, like, move }]`. Nobody has settled on one of them. */
export function readingsOf(raw, scene, most) {
  const plain = readPlain(raw, scene);
  return plain.ranked.filter(({ entry, asksOn: kind, on }) => entry || kind || on).slice(0, most).map((one) => {
    const move = one.entry ? withEntry(plain, one.entry, one.sure, scene, [], one.to) : one.asksOn ? asOnward(plain, one, one.sure) : clean({ ...plain, on: one.on, sure: one.sure });
    return { key: one.key, sure: one.sure, like: one.like, move };
  });
}

/** The remark without a guess at what it means: what sort of remark it is, to whom, and of which subject. */
export const readBare = (raw, scene) => readByRules(raw, { ...scene, heard: [], askable: false }).move;

/** The remark as somebody has understood it who knows everything that can be meant here. `keys` is what they have heard: a question comes before all else. */
export function readAs(raw, scene, keys) {
  const entries = keys.map((key) => scene.heard.find((one) => one.key === key)).filter(Boolean).sort((a, b) => Number(!!b.asks) - Number(!!a.asks));
  return entries.length ? withEntry(readPlain(raw, scene), entries[0], 1, scene, entries.slice(1).map(({ key }) => key)) : readBare(raw, scene);
}

/** Somebody makes sure before they are moved by it: "Sundays, you mean?" */
export const readUnsure = (raw, scene, key) => {
  const entry = scene.heard.find((one) => one.key === key);
  return entry ? askBack(readPlain(raw, scene), entry) : readBare(raw, scene);
};

/** "Yes" and "No" to a question that says what they mean. */
export function shortAnswer(plain, scene) {
  if (!plain.asked || plain.words > 4) return null;
  const yes = /^(?:yes|yeah|yep|sure|a (?:bit|little)|sometimes|i do|i did|of course|i am|used to|exactly|right)\b/i.test(plain.text);
  const no = /^(?:no|nope|not really|never|i don't|not at all|nah)\b/i.test(plain.text);
  const key = yes ? scene.yes : no ? scene.no : null;
  return key ? scene.heard.find((entry) => entry.key === key) ?? null : null;
}

const ONLY_SORRY = new RegExp(`${SORRY}[.!… ]*$`, 'i');
/** Asked "Are you a machine?" the honest answer is yes, asked "Are you real?" it is no. */
const OF_A_MACHINE = /\b(?:machines?|robots?|bots?|chatbots?|computers?|programs?|programmes?|programmed|software|a\.?i|artificial|automatic|automated|chat ?gpt|gpt|language models?|models?|simulations?|scripts?|npc|recordings?)\b/i;
/**
 * What is not left to a likeness of words. Whoever asks whether they talk to a machine gets the honest answer, every time.
 * And after something sad "I'm sorry" is no apology, unless there is something to be sorry for.
 */
function plainly({ sign, act, text }, scene) {
  const { bare } = bareIn(text, scene);
  if (sign === 'machine') return OF_A_MACHINE.test(text) ? 'you:common/are-you-a-machine' : 'you:common/are-you-real';
  if (IS.again.test(bare) && count(bare.replace(IS.again, '')) < 2) return PARDON;
  return act === 'sorry' && scene.soft && !scene.owes && !scene.tense && ONLY_SORRY.test(bare) ? FEELS : null;
}

/** "No way!" is an answer when something was asked. */
const FLAT_NO = /^no\b/i;
/** "Why?", "And then?", "And you, Tobin?": understood by its form, and only when something was said that it can mean. */
function asking(plain, scene) {
  const [first] = plain.ranked;
  // "What do you say?" is one letter away from "What did you say?".
  const isAgain = first?.entry?.key === PARDON && !IS.again.test(bareIn(plain.text, scene).bare);
  if (!scene.askable || plain.sign || (first?.entry && first.like >= EXACTLY && !isAgain) || (plain.asked && FLAT_NO.test(plain.text) && !plain.text.includes('?'))) return null;
  const found = askingOnIn(plain.text, (sentence) => {
    const { bare } = bareIn(sentence, scene);
    const about = tellsOf(sentence, scene) ? sentence : toYou(sentence, scene.people);
    return asksOn(bare) ? bare : asksOn(about) ? about : bare;
  });
  if (!found) return null;
  const { kind, rest } = found;
  const asks = kind !== 'wow';
  if (rest) {
    const said = readByRules(rest, scene).move;
    return clean({ ...said, text: plain.text, words: plain.words, marks: plain.marks, depth: plain.depth, tone: plain.tone, to: plain.to, ...(plain.named ? { named: true } : {}), asks: asks || said.asks, links: true, asksOn: kind });
  }
  return asOnward(plain, { asksOn: kind }, 1);
}

const MEANS_WHAT_WAS_SAID = /\b(?:he|she|they|it|that|those|these|him|her|them|his|their|its)\b/i;
const ABOUT_NOW = /\b(?:here|today|tonight|tomorrow|always|usually|often|weather|rain(?:ing|s)?|cold|late)\b/i;
/** A question that nobody foresaw is still a question about something: "Was he sad about it?" asks on about what was just said. */
function asksOnAnyway(move, plain, scene) {
  if (!scene.askable || move.key || move.unsure || move.question || move.asksOn || plain.act !== 'ask') return move;
  const { bare } = bareIn(plain.text, scene);
  const kind = kindByWord(bare);
  const tiesOn = plain.shares || (MEANS_WHAT_WAS_SAID.test(bare) && !ABOUT_NOW.test(bare));
  return tiesOn || kind === 'view' ? { ...move, asksOn: kind, links: true } : move;
}

export function readByRules(raw, scene) {
  const plain = readPlain(raw, scene);
  if (plain.act === 'silence') return { move: clean(plain), sign: null };
  const certain = plainly(plain, scene);
  const entry = certain && scene.heard.find(({ key }) => key === certain);
  if (entry) return { move: withEntry(plain, entry, 1, scene), sign: plain.sign };
  const short = shortAnswer(plain, scene);
  const move = short ? withEntry(plain, short, 0.95, scene) : asking(plain, scene) ?? asksOnAnyway(settle(plain, scene), plain, scene);
  return { move, sign: plain.sign };
}
