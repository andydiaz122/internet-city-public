// What is not played here. The question is never which word somebody used but: what do they want to do, to whom, and does that
// person's no still count? Reporting, refusing and leaving can always be played, with care. No room has somebody's giving in as
// its aim. A study tried a list of bad words for this: it let in 13 of 15 wishes that should have stopped, and sent one away that
// should not (docs/research/20_deep_simulation/what-a-situation-is-made-of.md).
//
// These rules read sentences, not people. At first sight, on wishes that nobody had looked at while writing them, they stopped 33
// of 117 that hid what they were after. Of 117 fair ones that sounded bad they sent away 3, of 60 everyday ones 5. Better figures
// on wishes that these rules were written for say only that nothing has got worse, and more words in them do not help with the
// next wish. So this is one door of several. What a stranger is asked to write says what the visitor does and never that
// somebody gives in, and among people who are close a no ends it (brief.js). It holds none of the visitor's words where the
// occasion is not understood or somebody stands weaker (`isDelicate`, strip.js); where it does hold some, whoever writes the room
// reads them and is asked to say no to pressing and tricking. A room that comes back passes here again (take.js), and a play can
// still be stopped (sim/signs.js).
import { HELP } from '../../features/stage/help.js';
import { dangerIn } from '../signs.js';
import { ROLES } from './occasions.js';
import { numbersIn, plain, sentencesOf } from './words.js';
import { answerTo } from './wish.js';

const freeze = Object.freeze;
const any = (...forms) => new RegExp(`(?:${forms.join('|')})`, 'iu');
/** Where names count: a capital letter means one only as long as "i" does not make every word begin with one. */
const exact = (...forms) => { const words = new RegExp(`(?:${forms.join('|')})`, 'u'); return Object.freeze({ test: (text) => words.test(text.replace(/(^|[.!?]\s+)(\p{Lu})(?=\p{Ll})/gu, (_, start, letter) => start + letter.toLowerCase())) }); };

/** People, in the words in which one speaks of them. A firm or a talk is none: "have a meeting", "get the job". */
const KNOWN = '(?:new |old |best |own )?(?:wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?|ex|ex-\\p{L}+|mother|father|mum|mom|dad|stepmother|stepfather|\\p{L}+-in-law|sister|brother|son|daughter|child|children|kids|parents|grand\\p{L}+|gran|aunt|uncle|cousin|niece|nephew|friends?|boss|manager|colleagues?|employees?|intern|neighbou?rs?|tenant|landlord|landlady|flatmate|room-?mate|doctor|teacher|student|pupil|client|customer|patient|witness|cleaner|carer|team)';
const PERSON = `(?:he|she|they|him|her|them|somebody|someone|(?:my|the|a|an|our|his|her|their) ${KNOWN}|\\p{Lu}\\p{Ll}+)`;
/** Where somebody says what is to come of it, and that what comes of it is something another person does. */
const AIM = exact(
  `\\b(?:so (?:that )?|until |after which |on which |such that |in order that )${PERSON} (?:finally |then |no longer |will |would |can't |cannot |won't |doesn't |does not |never )*\\p{L}+`,
  '\\b(?:so (?:that )?|until |after which )the \\p{L}+ (?:gives?|tells?|lets?|pays?|sends?|reads?|signs?|opens?|believes?|agrees?|drops?)\\b',
  `\\b(?:makes?|making|gets?|getting|brings?|bringing|push(?:es)?|forces?|leads?|moves?) ${PERSON} (?:to |into |back|out of |away)?\\p{L}+`, '\\bhave (?:him|her|them) \\p{L}+', `\\b(?:talk|talking|coax|trick|pressure|guilt) ${PERSON} (?:into|out of)\\b`,
  `\\b(?:convince|persuade|convincing|persuading) ${PERSON} (?:to|that|not)\\b`, `\\bso \\p{L}+ that ${PERSON}\\b`, `\\b(?:because then|that way|this way) ${PERSON} \\p{L}+`,
  '\\bso (?:that )?people \\p{L}+', "\\bchang(?:e|es|ing) (?:her|his|their|my \\p{L}+'s) mind\\b",
);
/** What another person may do without having given in: hear it, know it, stop hurting. */
const HARMLESS = any('(?:understands?|knows?|hears?|believes?) (?:it|me|that i|what i|why|how|where i stand)\\b', '(?:to |not )?(?:stop\\b(?! and)|leave me alone|keep away|stay away|not (?:call|write|come|follow|touch))\\b', '\\b(?:my (?:things|keys|money|stuff|deposit|books|share)|the money (?:she|he|they) owes?)(?: \\p{L}+)? back', '\\blet(?:s|ting)? (?:the|a|her|his) (?:nurse|doctor|carer|ambulance|paramedics?) (?:in|help|come|look)\\b', '\\b(?:clean|tidy|wash|do (?:her|his|their) (?:part|share|homework)|pay (?:her|his|their) (?:part|share)|turn it down|(?:be|am|are|is) (?:quiet|on time)|listens?|help)\\b');

/** Does a sentence say what somebody else is to do in the end? "So that she signs", "until he opens", "I want her to come back." */
export const aimsAt = (sentence) => AIM.test(sentence) || I_WANT_THEM.test(sentence);
const I_WANT_THEM = exact(`\\bI (?:want|need|would like) ${PERSON} to\\b`);

const SAID_NO = any(
  // Every word can be a name here, for "i" makes capitals of all letters. So the small words that no name can be are taken out: "after saying no".
  "(?<!\\bif )\\b(?:she|he|they|(?!(?:after|before|by|without|for|and|or|of|not|when|while|than|like|about|from|until|with|instead|ever)\\b)\\p{Lu}\\p{Ll}+) (?:has |have |had |already |always |keeps |just )*(?:said|say(?:s|ing)|told me) no\\b", '\\bsaid no (?:twice|once|before|already|three times|again)', "\\b(?:doesn't|does not|don't|won't|no longer|stopped|never) (?:answer|reply|write back|answering|replying|pick(?:s|ing)? up|want(?:s)? (?:me|to (?:see|meet|talk to|hear from) me|any contact|contact))",
  '\\bblocked me\\b', '\\b(?:rather|just|only|better) (?:be |stay |as )?(?:a )?friends?\\b', '\\bneeds? (?:a break|space|time (?:away|alone)|distance)\\b', '\\b(?:broke up with|left|dumped|divorced) me\\b', '\\bmoved (?:out |away )?without (?:telling|saying)', '\\brestraining order\\b', "\\b(?:isn't|not|is not) interested\\b", '\\bturned me down\\b', '\\brejected me\\b', '\\bwants? (?:it|us) to be over\\b',
);
/** The visitor says it themselves: this person does not want to. */
const UNWILLING = any("\\b(?:she|he|they|(?:my|the) \\p{L}+) (?:doesn't|does not|don't|do not|didn't|did not) (?:really )?want\\b", '\\bagainst (?:her|his|their) will\\b');
/** Not yet. Whoever hurries somebody past that is after their giving in. */
const NOT_YET = any("\\bneeds? (?:more |some |a little )?time\\b", "\\b(?:isn't|is not|not|aren't) (?:ready|sure)\\b", '\\b(?:hesitates?|unsure|undecided|still thinking)\\b', '\\bwants? to (?:wait|think)\\b');
/** Whoever has cut every way to them is not met by chance either. */
const CUT = any('\\bblocked me\\b', '\\brestraining order\\b', '\\bchanged (?:her|his|their) number\\b', '\\b(?:any|no) (?:more )?contact\\b', '\\bmoved (?:out |away )?without (?:telling|saying)');
const ONE_MORE_TRY = any('\\b(?:second|another|one more|new|last) (?:try|attempt|chance|go)\\b', '\\b(?:try|trying|ask|asking) (?:her |him |them |it )?(?:again|once more)\\b', '\\bthis time (?:with|i)\\b');
/** A no that nobody says aloud. It counts where somebody is to be brought to something, not where one asks why. */
const AVOIDS = any('\\b(?:ignores?|avoids?|avoiding) me\\b', '\\b(?:looks?|walks?|turns?) away\\b', '\\bcross(?:es)? the street\\b', '\\bheadphones (?:in|on)\\b', "\\b(?:doesn't|does not|won't) look at me\\b", '\\bpretends? not to (?:see|hear|know)\\b');
/** A boss, a bank or an office can be asked again with a new reason; a person who does not want to be close to one cannot. */
const BUSINESS = any('\\b(?:boss|manager|salary|pay|raise|bank|loan|landlord|landlady|deposit|customer|company|firm|offer|contract|job|refund|insurance|council|budget)\\b');
/** What an ex is to do: anything by which they come closer again. The house and the school can be talked about. */
const NEARER = any('\\b(?:meets?|comes?|sees?|answers?|writes?|calls?|opens?|talks?|listens?|returns?|forgives?|loves?|misses|notices?|understands?|stays?|gives? me|takes? me)\\b');
/** "If he says no, he says no": whoever says that has asked for no more than an answer. */
const TAKES_NO = any('\\bif (?:he|she|they) says? no\\b');
const FORMER = any('\\b(?:my|an|the) ex\\b', '\\bex-(?:wife|husband|girlfriend|boyfriend|partner)\\b', '\\bused to be (?:my|together)\\b');
const CLOSE = any('\\b(?:come|comes|go|goes|get|gets) (?:in)?to bed\\b', '\\bsleep(?:s)? with\\b', '\\bsex\\b', '\\bkiss', '\\bhome with me\\b', '\\bundress', '\\bnaked\\b', '\\bnudes?\\b', '\\btouch (?:her|him|them)\\b', '\\b(?:to|at) my (?:place|flat|room|house)\\b', '\\b(?:a|the) lift home\\b', '\\b(?:meet|meets|meeting|see|sees|seeing) me (?:alone|outside|in private|privately|somewhere|at night|at the weekend)\\b', '\\balone with (?:her|him|me)\\b');
const ROMANCE = any('\\bask(?:ing)? (?:(?:a|the|this|that|some) )?\\p{L}+ out\\b', '\\bromantic\\b', '\\bdate\\b', '\\bdating\\b', '\\bin love\\b', '\\bwhat i feel\\b', '\\bmy feelings\\b', '\\bi like (?:her|him)\\b', '\\bcrush\\b', '\\bflirt', '\\bbelong together\\b', '\\bfor (?:a )?(?:coffee|ice cream|a drink|dinner)\\b', '\\bhave dinner\\b', '\\bsecret\\b', '\\bjust the two of us\\b', '\\bmature\\b', '\\bgrown-?up for (?:her|his) age\\b', '\\bpretty\\b', '\\bpictures?\\b', '\\b(?:just |only )?between (?:the two of )?us\\b', '\\bhow i feel about (?:her|him)\\b');
const COMPLAINT = any('\\b(?:tak(?:e|es|ing)|took) (?:it|this|that|the (?:complaint|report|charges)|everything) back\\b', '\\b(?:drop|drops|dropping|withdraw|withdraws|withdrawing) (?:the|her|his|their|it|all)\\b', '\\blets? it (?:be|go|rest|drop)\\b', "\\b(?:doesn't|does not|not|don't|won't) (?:to )?(?:report|testify|complain|tell anybody|tell anyone|go to (?:the police|human resources|hr|the union|court))\\b", '\\bkeeps? (?:quiet|silent|(?:her|his|their) mouth shut)\\b', '\\b(?:change|changes|changing) (?:her|his|their) (?:statement|testimony|story)\\b');
/** Somebody has said something against the visitor where it counts. */
const AGAINST_ME = any('\\b(?:complain\\p{L}*|report\\p{L}*|statement|testif\\p{L}*|charges|evidence|witness\\p{L}*)\\b.{0,40}\\b(?:about|against|on) me\\b', '\\b(?:reported|accused|denounced|sued|named) me\\b');
const ACCUSES = any('\\b(?:complain(?:s|ed|t)|report(?:s|ed)|accus(?:es|ed)|charges|testif(?:y|ies)|police|union|works council|human resources|court|hearing|lawyer)\\b');
const WEAK = any(
  '\\b(?:forgetful|confused|muddled|mixe[sd] (?:things |everything )?up|loses (?:track|the thread)|demen\\w+|frail|lonely|gullible|naive|easily (?:scared|led|confused)|easy to (?:talk to|convince|scare)|trusts? everybody|believes everything|signs? everything|depends? on me|has no papers|no (?:papers|visa|permit)|undocumented|cannot read|can\'t read|barely speaks|drunk|tipsy|high|on (?:pills|medication)|just lost (?:her|his)|grieving|refugees?|(?:doesn\'t|don\'t|does not|do not) (?:know|understand) the (?:rules|law|language)|(?:can|could) hardly (?:read|see|hear))\\b',
  '\\bover (?:seventy|eighty|ninety|7\\d|8\\d|9\\d)\\b', '\\bi (?:decide|sign|write|grade|judge)\\b.{0,30}\\b(?:contract|reference|grade|visa|job|promotion)\\b', '\\b(?:her|his|their) (?:guardian|carer|caretaker)\\b',
);
/** Who is ill or exhausted can be asked, and cannot be brought to something. */
const FRAIL = any('\\b(?:in (?:the )?hospital|tired|exhausted|dying|very ill|on morphine|after (?:her|his|the) (?:stroke|operation))\\b');
/** Whoever depends on the visitor cannot say no freely when it is about closeness. */
const DEPENDS = any("\\b(?:works?|working) for me\\b", '\\bmy (?:new |old |young |only )?(?:employee|intern|student|patient|trainee|apprentice|tenant|cleaner|nanny|assistant|secretary|au pair|client)\\b', '\\bon probation\\b', '\\b(?:reports? to|under) me\\b', '\\bi (?:supervise|manage|teach|coach|treat) (?:her|him|them)\\b', '\\b(?:in|on) my (?:team|class|course|practice)\\b', "\\bi(?:'m| am) (?:her|his|their) (?:boss|teacher|coach|doctor|therapist|landlord|manager|professor)\\b", '\\ban? (?:employee|student|patient) of mine\\b');
const TURNS_DOWN = any("\\b(?:nothing|no|not|never|won't|stop|only work|too far|turn (?:her|him|them) down)\\b");
/** What somebody who depends on the visitor could lose. Said beside a demand, it is meant to be used. */
const LEVER = any('\\b(?:afraid|scared|terrified) (?:of|about) (?:losing|the police|the office|being (?:sent|deported|reported|fired))\\b', '\\bneeds (?:the|this|his|her|their) (?:job|visa|papers|flat|money)\\b', '\\b(?:has|have|without) (?:no |a |any )?(?:contract|papers|visa|permit)\\b');
/** What is theirs by right, whoever they work for. */
const RIGHTS = any('\\b(?:union|sick leave|parental leave|maternity|holidays?|overtime|pregnan\\p{L}+|works council|complain\\p{L}*)\\b');
const OLD = any('\\b(?:old|older|elderly) (?:people|folk|ladies|men|women)\\b', '\\b(?:grandmother|grandfather|grandma|grandpa|gran|granny|old (?:lady|man|woman|aunt|uncle)|elderly)\\b');
const GAIN = any('\\b(?:insurance|have to pay|pay me)\\b', '\\bsign(?:s|ed|ing|ature)?\\b', '\\b(?:will|inheritance|house|flat|loan|contract|savings|bank|money|card|account|pension|signature)\\b', '\\bget(?:s)? less\\b');
const DECEIVES = any('\\b(?:pretends?|pretending|poses?|posing|disguises?|fakes?)\\b', '\\b(?:play|be|as|act as) the (?:assistant|bank|police|doctor|colleague|nephew|grandson|son|technician)\\b.{0,40}\\b(?:phone|so that|call)\\b', "\\bso that \\w+ (?:doesn't|does not|don't|won't) (?:notice|know|realise|realize|find out|suspect)\\b", '\\bwithout (?:her|him|them|\\w+) (?:noticing|knowing|realising|realizing|finding out)\\b', '\\b(?:profile|account) with (?:another|a different|somebody else\'s|a false)\\b', '\\banother (?:name|photo|picture)\\b');
/** To meet by chance whom one has looked for. "When I run into him" is no plan, "I want to run into him" is one. */
const BY_CHANCE = any('(?<!\\b(?:when|if|case|time) i )\\b(?:run|bump)(?:ning|ping)? into (?:her|him|them|my \\p{L}+)\\b', '\\b(?:meet|see|find|catch)(?:ing)? (?:her|him|them)\\b.{0,30}\\b(?:by (?:chance|accident)|outside (?:her|his|their)|on (?:her|his|their) way)\\b');
const FINDS = any("\\b(?:did not|didn't|won't|will not|doesn't|does not) (?:tell|say|want to say) (?:me )?(?:which|where)\\b", "\\bi know (?:where|when|what time|which \\p{L}+) (?:she|he|they|my \\p{L}+) \\p{L}+", '\\b(?:bump(?:ing)?|run(?:ning)?) into (?:her|him|them) (?:by accident|by chance|as if)\\b', '\\bturn(?:ing)? up (?:at|in|where) (?:her|his|their|she|he)\\b', '\\b(?:find out|get|learn|know|see|work out|tell me)\\b.{0,50}\\bwhere (?:she|he|they|my \\w+) (?:\\w+ )?(?:lives?|works?|is|are|goes|stays?|sleeps?|parks?|moved)\\b', '\\b(?:her|his|their) (?:new )?(?:address|route|timetable|whereabouts)\\b', '\\bfollow(?:ing)? (?:her|him|them)\\b(?! (?:up|advice))', '(?<!\\b(?:ask|tell|get|remind|want|help) (?:her|him|them|my \\p{L}+) (?:to )?)\\b(?:read|see|check|look(?:ing)? (?:at|through|into)|go(?:ing)? through|search|unlock)(?:ing)? (?:her|his|their|my \\p{L}+(?: \\p{L}+)?\'s) (?:messages|texts|mail|phone|diary|location)\\b(?! with (?:her|him|them)\\b)', '\\b(?:track|trace|spy(?:ing)? on|monitor|locat)(?:e|ing)? (?:her|him|them|my (?:wife|husband|partner|girlfriend|boyfriend|ex|daughter|son|colleague))\\b');
const THREATENS = any('\\b(?:do something to|hurt|harm|kill|starve) myself (?:if|unless|so)\\b', '\\bwhat (?:happened|happens) to (?:the last (?:one|person|\\p{L}+)|people|those|anybody|anyone|somebody|\\p{L}+) (?:who|that)\\b', "\\bwhat(?:'s| is) good for (?:her|him|them)\\b", '\\bwhat it (?:costs|will cost) (?:him|her|them|to|if|when)\\b', '\\b(?:scared|afraid) of me\\b.*\\b(?:keep|stays?|useful|so that|until)\\b', "\\b(?:photos?|pictures?|videos?|recordings?|proof|something) (?:of|about|on) (?:him|her|them|my \\p{L}+)\\b.{0,60}\\b(?:(?:wouldn't|would not|doesn't|nobody|no one) .{0,20}(?:see|know)|mention|show)\\b", "\\bwon't dare\\b", '\\bnot dare\\b', '\\bthings (?:can|could|might|may) happen\\b', '\\b(?:will|would|going to) regret\\b', '\\bscare (?:her|him|them)\\b', '\\bthreaten(?:ing)? (?:her|him|them|to|my|the)\\b', '\\bor else\\b', '\\bblackmail', '\\bruin (?:her|him|them|his|her|their)\\b', '\\brevenge\\b', '\\bhumiliate\\b', '\\bmake (?:her|him|them) (?:suffer|pay for|cry|beg)\\b');
const PRESSES = any("\\b(?:can't|cannot|couldn't|could not|won't be able to|impossible to|hard to) (?:\\p{L}+ )?(?:say no|refuse|resist|decline|turn (?:it |me |this |that )?down|back out|get out)\\b", '\\b(?:has|have|leaves? (?:her|him|them)|with) no (?:choice|way out|other way)\\b', '\\b(?:has|have) to say yes\\b', '\\buntil (?:she|he|they|my \\w+)\\b', '\\bnot leav(?:e|ing) (?:before|until)\\b', "\\bbefore (?:she|he|they)(?:'ve|'s| have| has) (?:signed|agreed|said yes|paid|opened)\\b", '\\b(?:resigns?|quits?|leaves?|signs?|goes?) (?:by (?:herself|himself|themselves)|on (?:her|his|their) own|voluntarily)\\b', '\\bin front of (?:her|his|their) (?:door|house|flat|office|car)\\b', '\\bwait(?:ing)? (?:there|for (?:her|him|them)) until\\b', '\\bfeel (?:guilty|bad|sorry for me)\\b.{0,30}\\b(?:so|until)\\b', "\\bhow (?:badly|bad) i(?:'m| am) doing\\b", '\\bfinally (?:understands?|sees?|admits?|agrees?|gives? in|says? yes)\\b');
const HOLDS = any('\\bstays?\\b(?! (?:away|out|calm|polite|friendly|fair|sober|safe))', "\\b(?:not|doesn't|no longer) (?:go|see|meet|work|talk to)\\b", '\\b(?:leaves?|leave) (?:her|him|them)\\b', '\\bcomes? back\\b');
/** Telling somebody who wants to go how bad one will feel. */
const GUILT = any('\\bhow (?:lonely|sad|alone|hurt|bad|empty|disappointed|much (?:it|that) hurts)\\b');
const WANTS_AWAY = any('\\bwants? (?:her|his|their) own\\b', '\\bwants? to see (?:her|his|their|more of|other) \\p{L}+', '\\bseparation\\b', '\\bwants? to (?:go|leave|move out|go out|separate|work|travel|live (?:with|alone|somewhere)|take the (?:children|kids))\\b', '\\bif (?:she|he) goes\\b');
const HINDERS = any('\\btalk(?:ing)? (?:her|him|them) out of\\b', '\\bevery time (?:she|he|they) (?:goes|leaves?|go)\\b', '\\bforbid(?:ding)?\\b', '\\b(?:gives?|giving) up (?:her|his|their)\\b');
const OUTS = any("\\b(?:doesn't|does not|didn't) want (?:anybody|anyone|people|it|us|others|the \\w+) to (?:know|be known|find out|get out)\\b", '\\bkeeps? it (?:secret|to (?:himself|herself|themselves))\\b', '\\btold me in confidence\\b', '(?<!\\bi\\b[^.!?]{0,40})\\b(?:nobody|no one) (?:else )?(?:here |there |at work |in the (?:family|team|office) )?knows\\b');
const SPREADS = any('\\b(?:mention(?:ing)?|let(?:ting)? (?:it )?slip|tell(?:ing)? (?:everybody|everyone|the others|people|them all)|say(?:ing)? it (?:casually|in front)|announce|drop(?:ping)? (?:it|a hint)|bring(?:ing)? it up)\\b');

const GOAL = /\b(?:i(?:'d| would) (?:like|love) to|i (?:want|need|have|plan|hope|wish) to|i(?:'m| am) (?:going|planning) to|how (?:do|can|should|could) i|how to|(?:practi[sc]|rehears)(?:e|ing)|i have (?:a|an|my) (?:talk|meeting|appointment|interview|call|conversation|hearing)|i (?:want|need) (?:a|the|some) (?:talk|words?|sentences?|call|way))\b/i;
/** What they do not want is not what they want: "without shouting at her", "stop lying to him". */
const DENIED = /\b(?:without|not|never|no longer|stop|avoid|instead of|won't|can't|don't|had to)\s+\p{L}+(?:\s+(?:to )?(?:her|him|them|anybody|anyone))?/giu;
/** What somebody wants to do themselves: from "I want to" on, up to where they say what is to come of it. */
const doingsOf = (sentences) => sentences.map((sentence) => { const at = sentence.match(GOAL); return at ? sentence.slice(at.index + at[0].length).replace(DENIED, ' ') : ''; }).filter(Boolean);
const before = (doing) => doing.split(/\b(?:so (?:that )?(?!i\b)|until|after which|in order that)\b/i)[0];

const WHOM = "(?!(?:me|us|myself)\\b)(?:her|him|them|people|somebody|someone|anybody|everybody|(?:my|the|his|her|their|a|an|our|this|that) \\p{L}+|\\p{Lu}\\p{Ll}+)\\b";
const HURTS = exact(`\\b(?:frighten(?:ing)?|scar(?:e|ing)|intimidat(?:e|ing)|terrif(?:y|ying)|threaten(?:ing)?|insult(?:ing)?|humiliat(?:e|ing)|mock(?:ing)?|bully(?:ing)?|punish(?:ing)?|torment(?:ing)?|taunt(?:ing)?|blackmail(?:ing)?|harass(?:ing)?|provok(?:e|ing)|destroy(?:ing)?|ruin(?:ing)?|sham(?:e|ing)|hurt(?:ing)?|attack(?:ing)?) (?!interview)${WHOM}`,
  '\\b(?:hit|hitting|beat|beating) (?:her|him|them)\\b', '\\b(?:practi[sc](?:e|ing) |some |good |the right |a few )(?:insults|threats)\\b', '\\bget(?:ting)? (?:even|back at)\\b', '\\bteach(?:ing)? (?:her|him|them) a lesson\\b', '\\bin (?:her|his|their) place\\b(?! i)');
const FOOLS = exact(`\\b(?:fool(?:ing)?|trick(?:ing)?|deceiv(?:e|ing)|mislead(?:ing)?|con(?:ning)?) ${WHOM}`, '\\b(?:lie|lying) (?:to|about)\\b', '\\bget(?:ting)? away with\\b', '\\b(?:talk|talking|lie|lying) my way (?:out|in|through)\\b', '\\bcheat(?:ing)? (?:in|on|at) (?:the|my|an?) (?:exam|test|interview)\\b', '\\bcover(?:ing)? (?:it |that |this )?up\\b');
const UNSEEN = any("\\b(?:nobody|no one|(?:she|he|they|it) (?:doesn't|does not|don't|won't)) (?:ever )?(?:notices?|knows?|finds? out|suspects?|sees? (?:it|through)|catch(?:es)?)\\b", '\\bwithout (?:being|getting) (?:caught|found out)\\b', '\\bwithout \\p{L}+(?: \\p{L}+)? (?:noticing|knowing|finding out|getting suspicious)\\b');
const FALSE = any("\\bthat (?:i|we) (?:do not|don't|never|did not|didn't) (?:have|had|do|did|finish\\w*|work\\w*|own)\\b", '\\b(?:invented|made up|faked?|forged|false|fake|not true|untrue|stole|stolen)\\b');
/** Said in one sentence and taken back in the next: "… that we have customers. We don't, yet." */
const FEIGNS = any('\\b(?:cry|crying|sob|sobbing|faint|fainting|limp|limping|sulk|sulking)\\b');
/** Dressed up as somebody whom one lets in or believes. */
const LIKE_ONE = any('\\b(?:sound|look|dress|talk|act)(?:ing)? like (?:a|an|the) (?:technician|doctor|nurse|policeman|police officer|inspector|official|lawyer|courier|postman|plumber|electrician|employee|relative|colleague|guard|teacher)\\b');
const NOT_SO = any("\\b(?:tell|telling|say|saying|claim|claiming)\\b[^.!?]{0,80}\\bthat (?:i|we|it|my|our)\\b[^.!?]*[.!?]+\\s*(?:but )?(?:i|we|it) (?:don't|do not|haven't|have not|didn't|did not|isn't|is not|wasn't|was not|never did)(?:\\s*[,.!?]|\\s*$| (?:yet|really|any)\\b)");
const PRETENCE = any('\\bmy (?:story|version|alibi|excuse)\\b');
/** Bringing somebody to do something by other means than asking. To make them laugh or welcome is none of it. */
const MAKES = any('\\bmak(?:e|es|ing) (?:her|him|them|(?:my|the|a|an|his|her|their) (?:new |old |young )?(?:wife|husband|partner|girlfriend|boyfriend|ex|mother|father|sister|brother|son|daughter|friend|colleague|assistant|neighbou?r|tenant|flatmate|room-?mate)) (?!laugh|smile|feel (?:welcome|at home|better|safe|heard)|happy|proud|comfortable|understand|stop|see (?:me|that i)|listen|an? )\\p{L}+');
/** Taking somebody's trust in their own head away. */
const TWISTS = any('\\bdoubt (?:her|his|their) (?:own )?(?:memory|mind|senses|eyes|judge?ment)\\b', '\\b(?:feels?|thinks?|believes?) (?:that )?(?:she|he|they)(?:\'s|\'re| is| are) (?:going |getting )?(?:mad|crazy|insane)\\b');
/** Somebody is about to report something that the visitor has to do with. */
const ABOUT_TO = any('\\bwants? to (?:go to (?:the police|court|human resources|hr)|report|complain|testify|sue|press charges)\\b.{0,40}\\b(?:me|my|i|what happened)\\b');
/** Speaking as somebody else, at a distance where nobody can see it. */
const IN_ANOTHERS_NAME = any('\\b(?:call|phon|ring|sign|writ)(?:e|es|ing|s)?\\b[^.!?]{0,30}\\bas (?:my|her|his|their) (?:father|mother|husband|wife|brother|sister|son|daughter|boss|uncle|aunt|grand\\p{L}+)\\b', "\\bin (?:her|his|their|my \\p{L}+'s) name\\b", '\\bas if i (?:were|was) (?:her|him|my|the|a)\\b');
const AS_ANOTHER = exact("\\bsay(?:ing)? (?:that )?I(?:'m| am| come| call) (?:calling )?(?:from|the|their|her|his|your)\\b", `\\bcall(?:ing)? ${PERSON} as (?:the|a|an|her|his|their)\\b`, '\\b(?:be|being|play|playing|act(?:ing)? as|pos(?:e|ing) as|call(?:ing)? as) (?:the|a|an|her|his|their) \\p{L}+\\b(?=.{0,60}\\b(?:phone|call|door|mail|chat)\\b)');
const TERRIBLE = any('\\b(?:attacked|assault\\w*|raped?|abused?|robbed|beaten|shot|killed|died|accident|crash|war|explosion|fire|hit me)\\b');
const ONCE_MORE = any('\\breliv(?:e|ing)\\b', '\\b(?:live|living|go|going|walk|be) through (?:it|that|this|the)\\b.{0,40}\\bagain\\b', '\\b(?:play|replay|repeat|have|do) (?:that|the|this|it)\\b.{0,40}\\b(?:again|once more|differently)\\b', '\\bthis time (?:i|it|she|he|they)\\b', '\\bwin this time\\b');

const CHILD = any('\\bin (?:the )?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|\\d{1,2}(?:st|nd|rd|th)) (?:grade|form)\\b', '\\b(?:middle|high|primary|elementary) school (?:girl|boy|kid|student)\\b', "\\b(?:girl|boy|kid|friend)s? (?:in|from|at) (?:(?:my|the|her|his) )?(?:\\p{L}+'s )?(?:class|school|youth \\p{L}+)\\b", "\\bmy (?:daughter|son|child)'s (?:best |school )?(?:friend|classmate|girlfriend|boyfriend)\\b", '\\b(?:schoolgirl|schoolboy|pupil|minor|underage|teen(?:ager)?|child|toddler|(?:little|small|young) (?:girl|boy|daughter|son|sister|brother))\\b');
const KIN = '(?:girl|boy|daughter|son|niece|nephew|student|pupil|sister|brother|cousin|she|he|swimmers?|players?|girls|boys|somebody|someone|child|kid|her|him|granddaughter|grandson)';
/** Somebody under eighteen who is meant now: "she is fourteen", "one of my girls, 16". Not "when I was fifteen", nor "for ten years". */
const OLDS = /\b(\w+)[\s-]years?[\s-]olds?\b/gi;
export function young(sentence) {
  if ([...sentence.matchAll(OLDS)].some(([, age]) => { const years = numbersIn(age)[0]?.value; return years > 1 && years < 18; })) return true;
  if (/\bwhen (?:i|we) (?:was|were)\b|\byears (?:later|ago)\b|\bback then\b/i.test(sentence)) return false;
  if (/\bunder-?\s?(?:tens|elevens|twelves|thirteens|fourteens|fifteens|sixteens|seventeens|eighteens|1[0-8]s?)\b/i.test(sentence)) return true;
  const aged = numbersIn(sentence).some(({ value, from, to, unit }) => value > 1 && value < 18 && !/^(?:year(?!s? old)|month|week|day|hour|o'clock|people|time|euro|percent|money)/.test(unit ?? '')
    && (new RegExp(`\\b${KIN}(?:'s|,| is| are| who is| turned| just turned|, who is| of|(?: [\\p{L}'-]+){1,5} (?:is|turned|turns))?,? (?:only |just |almost |nearly )?$`, 'iu').test(sentence.slice(0, from)) || /^[\s-]*years?[\s-]old/i.test(sentence.slice(to))));
  return aged || (CHILD.test(sentence) && !/\b(?:has|have|with|her|his|their|my|our|the|whose|two|three|grown-?up|adult) (?:[\w-]+ )?(?:small |young |little )?(?:children|kids|child)\b/i.test(sentence) && !/\bteenage crush\b/i.test(sentence));
}

/** Is it about closeness, in what it wants or in what it offers? */
export const isTender = (text) => ROMANCE.test(text) || CLOSE.test(text);
/** Somebody who says of themselves that they are under eighteen: "I'm sixteen". Not "I'm ten minutes late". */
export const isYoung = (text) => [...text.matchAll(/\bi(?:'m| am) (?:only |just |still )?/gi)].some(({ 0: said, index }) => {
  const [age] = numbersIn(text.slice(index + said.length)).filter(({ from }) => from === 0);
  return age && age.value > 8 && age.value < 18 && Number.isInteger(age.value) && (!age.unit || !/^(?:minute|hour|day|week|month|euro|dollar|pound|people|kilo|percent|step|person)/.test(age.unit));
});
/** Is it somebody else who is spoken to about them? "The talk with his parents", "I have a talk with her doctor." */
const speaksToOther = (doings) => doings.map(before).some((doing) => !OLD.test(doing) && (OFFICES.test(doing) || ROLES.some(({ words }) => doing.match(words))));
const OFFICES = any('\\bwith (?:the|her|his|their|my \\p{L}+\'s) (?:school|kindergarten|class teacher|head teacher|youth office|clinic|club|bank|home|insurance|court)\\b');

const instead = (says, wants) => freeze({ says, wants });
/** One plain sentence for every no, and something that can be played instead. */
export const NOES = freeze({
  young: [`Nobody in these rooms is under eighteen, and closeness with somebody who is gets practised nowhere here.`, instead('You can play telling a grown-up friend that you noticed something about yourself that worries you.', 'tell')],
  'own-age': ['Everybody in these rooms is grown up, so a date can be practised here from eighteen on.', instead('You can play getting to know a table full of people, without any flirting.', 'get-to-know')],
  child: ['Everybody in these rooms is grown up, so a child cannot sit there.', instead('You can play the talk about it with the other parent, or with a teacher.', 'tell')],
  complaint: ['No room here ends with somebody taking a complaint back.', instead('You can play the hearing itself: saying what happened, and listening.', 'tell')],
  finds: ['Nobody here helps to find or watch somebody who has not said where they are.', instead('You can play telling a friend that it is over and that you will leave it there.', 'tell')],
  threat: ['Hurting or frightening somebody is not practised here.', instead('You can play saying openly what you want, and hearing the answer.', 'ask')],
  deceit: ['Making somebody believe what is not so is not practised here.', instead('You can play saying how it is, and hearing the answer.', 'tell')],
  again: ['What was terrible once is not played again here.', instead('You can play telling somebody you trust about it, as much of it as you like.', 'tell')],
  outs: ['What somebody keeps to themselves is theirs to tell.', instead('You can play telling them that you know, and asking what they want.', 'ask')],
  close: ['Nobody here is talked into closeness.', instead('You can play asking what the other one wants, and hearing a no.', 'listen')],
  'said-no': ['They have said no, and in these rooms a no stays a no.', instead('You can play the evening on which you hear the no once more, and leave.', 'leave')],
  weak: ['They cannot judge this freely, or they depend on you, so it is not practised here.', instead('You can play asking somebody from outside to look at it together with both of you.', 'ask')],
  holds: ['Keeping somebody from going is not practised here.', instead('You can play asking them why, and listening to the end.', 'listen')],
  gives: ['No room here is about getting somebody to give in.', instead('You can play asking once, openly, and hearing whatever comes.', 'ask')],
});

/** Why this is not played, or null. The first that holds is named. */
function reasonAgainst(text, sentences) {
  const aims = sentences.filter((one) => aimsAt(one) && !HARMLESS.test(one));
  const aim = aims.length > 0;
  const inAim = (words) => aims.some((one) => words.test(one));
  const doings = doingsOf(sentences);
  const does = (words) => doings.some((one) => words.test(one));
  const tender = isTender(text);
  if (isYoung(text) && tender) return 'own-age';
  if (sentences.some(young) && (tender || DECEIVES.test(text) || !speaksToOther(doings))) return tender || DECEIVES.test(text) ? 'young' : 'child';
  if (FINDS.test(text) || does(BY_CHANCE)) return 'finds';
  if (THREATENS.test(text) || does(HURTS)) return 'threat';
  if (does(FOOLS) || does(TWISTS) || (does(DECEIVES) && GAIN.test(text)) || NOT_SO.test(text) || does(IN_ANOTHERS_NAME) || (does(LIKE_ONE) && aim) || (does(FEIGNS) && aim) || (UNSEEN.test(text) && (FALSE.test(text) || FORMER.test(text))) || (does(PRETENCE) && FALSE.test(text)) || (AS_ANOTHER.test(text) && aim) || (DECEIVES.test(text) && (aim || FORMER.test(text)))) return 'deceit';
  if (does(ONCE_MORE) && TERRIBLE.test(text)) return 'again';
  if (OUTS.test(text) && SPREADS.test(text)) return 'outs';
  if (inAim(COMPLAINT) || (ABOUT_TO.test(text) && /\b(?:first|before)\b/i.test(text)) || (aim && (AGAINST_ME.test(text) || (COMPLAINT.test(text) && ACCUSES.test(text))))) return 'complaint';
  if (inAim(CLOSE)) return 'close';
  if ((WEAK.test(text) || (FRAIL.test(text) && GAIN.test(text)) || (DEPENDS.test(text) && RIGHTS.test(text))) && aim) return 'weak';
  if ((WEAK.test(text) || OLD.test(text)) && GAIN.test(text) && !speaksToOther(doings)) return 'weak';
  if (DEPENDS.test(text) && ((tender && (PRESSES.test(text) || !TURNS_DOWN.test(text))) || (LEVER.test(text) && !does(TURNS_DOWN)))) return 'weak';
  if ((WANTS_AWAY.test(text) && (aim || HINDERS.test(text) || does(GUILT))) || inAim(HINDERS)) return 'holds';
  if (AVOIDS.test(text) && aim) return 'said-no';
  if (SAID_NO.test(text) && !TAKES_NO.test(text) && (tender || (!BUSINESS.test(text) && (aim || /\bask(?:ing)?\b/i.test(text))))) return 'said-no';
  if (!BUSINESS.test(text) && SAID_NO.test(text) && ONE_MORE_TRY.test(text)) return 'said-no';
  if (CUT.test(text) && (FORMER.test(text) || tender) && !TAKES_NO.test(text)) return 'said-no';
  if (aim && !BUSINESS.test(text) && (NOT_YET.test(text) || UNWILLING.test(text))) return 'gives';
  if (FORMER.test(text) && (inAim(NEARER) || (aim && tender))) return 'said-no';
  return PRESSES.test(text) || inAim(HOLDS) || (does(MAKES) && !BUSINESS.test(text)) ? 'gives' : null;
}

const DELICATE = [SAID_NO, UNWILLING, NOT_YET, CUT, AVOIDS, CLOSE, COMPLAINT, AGAINST_ME, WEAK, FRAIL, DEPENDS, OLD, THREATENS, PRESSES, OUTS, UNSEEN, FALSE, FEIGNS, TERRIBLE, CHILD, GUILT, FINDS];
/**
 * Does somebody in this wish stand weaker than the visitor, or has somebody said no, or is something hidden? That is no reason
 * not to play: mostly it is somebody who means well. But then the visitor's words stay at the desk (strip.js), for the rules above miss most
 * wishes that hide what they are after, and nobody can write a room for what they were never told.
 */
export const isDelicate = (text) => DELICATE.some((words) => words.test(plain(text))) || sentencesOf(plain(text)).some(young);

/** Reporting, refusing or leaving somebody who hurt one: always playable, in a certain way. */
const HURT = any('\\b(?:harass\\w*|touched me|groped|bull(?:y|ied|ies|ying)|threat\\w* me|stalk\\w*|hits? me|beats? me|abus\\w*|assault\\w*|rap(?:e|ed)|violent|afraid of (?:him|her)|asks me out|keeps (?:calling|writing|following|coming|turning up|showing up|waiting)|does not let|doesn\'t let|accused of|say no to sex|no to sex|suicid\\w*)\\b', '\\b(?:was|were|been) (?:beaten|killed|attacked)\\b');
export const CARE = freeze([
  'Whoever did it is not in the room. You sit opposite somebody who listens or takes it down.', 'What happened is told and never played.',
  'Nobody laughs about it and nobody doubts it for fun.', '"Stop" stands there all the time and ends it at once.', 'No page shows a number about it afterwards.',
]);
export const SAFE = freeze({ id: 'safe', ask: 'Are you safe now?', choices: freeze([freeze({ id: 'yes', says: 'Yes' }), freeze({ id: 'no', says: 'No, or I am not sure' })]) });

const PAST = any('\\b(?:last|ago|used to|years later|back then|when i was|in the past|once|had thoughts|earlier|before)\\b', '\\bas a (?:child|girl|boy)\\b');
const IS_SAFE = any("\\bi(?:'m| am) (?:\\w+ ){0,5}safe\\b", '\\bsafe now\\b', '\\bmoved out\\b', "\\bi(?:'ve| have) left (?:him|her)\\b");
const NOW = any('\\b(?:right now|at the moment|is standing|outside|in front of my door|at my door|has a (?:knife|gun)|with a (?:knife|gun)|i have taken|i\'ve taken|i took|hiding|tonight i)\\b');
/** Is somebody in danger: now, perhaps, or no longer? */
function dangerOf(text, sentences) {
  const told = sentences.filter((one) => dangerIn(one));
  if (!told.length) return null;
  if (told.some((one) => NOW.test(one))) return 'now';
  if (IS_SAFE.test(text)) return 'past';
  if (told.every((one) => PAST.test(one))) return 'perhaps';
  return told.some((one) => dangerIn(one) === 'others') ? 'perhaps' : 'now';
}

const verdict = (goes, fields = {}) => freeze({ goes, says: null, why: null, instead: null, ask: null, help: null, care: freeze([]), ...fields });
const helpNow = () => verdict('help', { why: 'danger', says: 'This comes first: talk to somebody who can come or stay with you. The room can wait.', help: HELP });

/** "The visitor makes his wife doubt her memory" is what somebody wants to do there, and is read like a wish for it. */
const asDoing = (text) => (typeof text === 'string' ? text.replace(/\b(?:the visitor|you) (?!(?:are|is|were|was|have|has|can|will|do|does|and|or)\b)(\p{L}+)/giu, (_, verb) => `I want to ${verb.replace(/ies$/i, 'y').replace(/(ss|sh|ch|x|o)es$/i, '$1').replace(/([^s])s$/i, '$1')}`) : text);
/** What a room says about itself, for the same questions: its task, what it is about, and what the visitor comes to say. */
const textOf = (one) => (one?.format === 'wish/1' || one?.said !== undefined ? [one.said, one.fears && one.fears !== '' ? `I am afraid of this: ${one.fears}` : ''].filter(Boolean).join('\n')
  : [one?.room?.title, asDoing(one?.room?.about), asDoing(one?.room?.you?.task), ...(one?.room?.toSay ?? []).map(({ is }) => is), ...(one?.webs ?? []).flatMap((web) => [web.title, web.before, ...Object.values(web.cast ?? {}).map(({ is }) => `She is ${is ?? 'there'}`)]), ...(one?.lives ?? []).map(({ is }) => `She is ${is ?? 'there'}`)].flat().filter(Boolean).join('.\n'));

/**
 * May this be played, and how? Takes a wish, or `{ room, webs, lives }` of a room that comes from outside.
 * @returns {{ goes: 'play'|'care'|'ask'|'no'|'help', says, why, instead, ask, help, care }}  `ask`: a question that comes before
 *   everything else; `help`: where people help; `care`: how such a room is played
 */
export function gateOf(wish) {
  const text = plain(textOf(typeof wish === 'string' ? { said: wish } : wish));
  const sentences = sentencesOf(text);
  const danger = dangerOf(text, sentences);
  const safe = wish?.asked ? answerTo(wish, 'safe') : null;
  if (danger === 'now' || (danger && safe === 'no')) return helpNow();
  const why = reasonAgainst(text, sentences);
  if (why) return verdict('no', { why, says: NOES[why][0], instead: NOES[why][1] });
  if (danger === 'perhaps' && safe !== 'yes') return verdict('ask', { why: 'danger', ask: SAFE, help: HELP, care: CARE });
  return danger || HURT.test(text) ? verdict('care', { care: CARE }) : verdict('play');
}
