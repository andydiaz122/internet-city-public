// What people bring to the desk: the kinds of occasion, who can sit opposite, and by which words one notices them.
// Rules and word lists, no model. A study of 16 invented texts found 2.8 of 7 things said on average
// (docs/research/20_deep_simulation/what-a-situation-is-made-of.md): most of what matters is not said, and is not guessed here.
const freeze = Object.freeze;
const kind = (id, is, wants, words, more = {}) => freeze({ id, is, wants, words: new RegExp(`(?:${words})`, 'gi'), ...more });

/** `is` in the middle of a sentence; `wants` what one mostly wants there; `opposite` who mostly sits there; `set` the place (sim/room.js);
 *  `weight`: "interview" names the occasion itself, while "bank" may only be where it takes place. */
export const OCCASIONS = freeze([
  kind('job-interview', 'a hiring talk', 'be-examined', '\\b(?:job |second |first |third |final |phone |video )?interview(?:s|er|ers|ing)?\\b|\\bhiring (?:talk|manager|panel)\\b|\\brecruiter\\b|\\bassessment cent(?:er|re)\\b|\\bappl(?:ied|ying) for (?:a|the|this) (?:job|position|post)\\b', { opposite: 'interviewer', set: 'office', weight: 2 }),
  kind('oral-exam', 'an oral examination', 'be-examined', '\\boral (?:exam|examination)\\b|\\bviva\\b|\\bdefen[cs]e of my\\b|\\bdefend my (?:thesis|dissertation|project)\\b|\\bthesis defen[cs]e\\b|\\bexaminers?\\b', { opposite: 'examiner', set: 'office', weight: 2 }),
  kind('report', 'reporting what somebody did', 'report', '\\breport(?:ing)? (?:it|him|her|them|this|my|the|a|what|that)\\b|\\bfile a complaint\\b|\\bmake a complaint\\b|\\bharass(?:ed|es|ing|ment)?\\b|\\bbull(?:ied|ies|ying)\\b|\\bhuman resources\\b|\\bHR\\b', { opposite: 'official', set: 'office' }),
  kind('pay-talk', 'a talk about pay', 'ask', '\\b(?:pay|salary|wage)[- ]?(?:rise|raise|increase|review|talks?)\\b|\\b(?:a|my|pay) raise\\b|\\bmore (?:money|pay|salary)\\b|\\bnegotiat\\w+ (?:my|the) (?:salary|pay|offer)\\b|\\bpromotion\\b|\\bpaid (?:more|less|fairly)\\b', { opposite: 'boss', set: 'office' }),
  kind('giving-notice', 'giving notice', 'leave', '\\b(?:quit(?:ting)?|resign(?:ing|ation)?|hand(?:ing)? in my notice|give (?:my )?notice|leav(?:e|ing) (?:my|this|the) (?:job|company|firm|team))\\b', { opposite: 'boss', set: 'office' }),
  kind('first-day', 'the first days in a new team', 'get-to-know', '\\b(?:first day|first week|new (?:team|job|colleagues|office|department))\\b', { opposite: 'colleague', many: 'several', set: 'office' }),
  kind('work-conflict', 'something at work that has to be said', 'tell', '\\b(?:colleague|co-?worker|team ?mate|team leader)\\b|\\bat work\\b|\\bmy (?:boss|manager|supervisor)\\b', { opposite: 'colleague', set: 'office', weight: 0.5 }),
  kind('first-date', 'a first date', 'get-to-know', '\\b(?:first|second|blind) date\\b|\\b(?:a|my|the|our) date\\b(?! of)|\\bon a date\\b|\\bdating app\\b', { opposite: 'date', set: 'bar', weight: 2 }),
  kind('break-up', 'the end of a relationship', 'leave', '\\bbreak(?:ing)? up\\b|\\bsplit(?:ting)? up\\b|\\bend(?:ing)? (?:it|things|the relationship|our relationship)\\b|\\bleav(?:e|ing) (?:my|him|her) ?(?:husband|wife|partner|boyfriend|girlfriend)?\\b(?! (?:job|company|alone))|\\bdivorce\\b', { opposite: 'partner', set: 'home' }),
  kind('not-coming', 'an invitation one will not accept', 'tell', '\\b(?:not|won\'t|can\'t|cannot) (?:be able to )?(?:come|be|go|make it|attend|be there)\\b.{0,30}\\b(?:wedding|party|birthday|dinner|christening|funeral|trip|holiday)\\b|\\b(?:turn(?:ing)? down|decline|cancel) .{0,20}\\binvitation\\b', { opposite: 'friend', set: 'home' }),
  kind('rent-talk', 'a talk with whoever owns the flat', 'refuse', '\\bland(?:lord|lady)\\b|\\b(?:the|my|our) rent\\b|\\btenan(?:t|cy)\\b|\\bmy deposit\\b', { opposite: 'landlord', set: 'home' }),
  kind('neighbour', 'a talk with a neighbour', 'ask', '\\bneighbou?rs?\\b|\\b(?:upstairs|next door)\\b', { opposite: 'neighbour', set: 'home' }),
  kind('shared-home', 'something at home that has to be said', 'ask', '\\b(?:flat|house|room)mates?\\b|\\bshared (?:flat|house|kitchen)\\b|\\bdishes\\b', { opposite: 'flatmate', set: 'kitchen' }),
  kind('family-business', 'something the family expects', 'refuse', '\\btake over (?:the|my|his|her|their|our) \\w+|\\bfamily (?:business|firm|farm|shop|bakery)\\b', { opposite: 'father', set: 'bakery' }),
  kind('family-news', 'news for the family', 'tell', '\\btell(?:ing)? (?:my|our|the|her|his) (?:parents|mother|father|mum|mom|dad|sister|brother|family|son|daughter|grand\\w+|in-laws)\\b', { opposite: 'mother', set: 'kitchen' }),
  kind('friend-news', 'something a friend has to hear', 'tell', '\\btell(?:ing)? (?:a|my|an) (?:\\w+ )?friend\\b', { opposite: 'friend', set: 'home' }),
  kind('money-back', 'money that is owed', 'ask', '\\b(?:owes? me|lent (?:him|her|them|my|a)|pay me back|money back|get my money)\\b', { opposite: 'friend', set: 'home' }),
  kind('asking-for-money', 'asking somebody for money', 'persuade', '\\b(?:loan|bank|investors?|lender|sponsor)\\b', { opposite: 'lender', set: 'office' }),
  kind('apology', 'an apology', 'tell', '\\bapologi[sz]e\\b|\\bapology\\b|\\bsay (?:that )?(?:i am|i\'m) sorry\\b|\\bmake it up to\\b', { opposite: 'friend', set: 'home' }),
  kind('group', 'an evening among people', 'get-to-know', '\\b(?:party|small talk|dinner party|networking|reunion|get-together|at the bar|in a bar|group of|new in town|know nobody|the new one|(?:known|know) each other for years|make friends|don\'t know any(?:body|one)|meet people)\\b', { opposite: 'stranger', many: 'several', set: 'bar' }),
  kind('meeting', 'a meeting', 'tell', '\\b(?:meeting|presentation|present(?:ing)? (?:my|our|the|a)|pitch(?:ing)?|team call)\\b', { opposite: 'colleague', many: 'several', set: 'meeting' }),
  kind('complaint', 'a complaint', 'ask', '\\b(?:refund|complain(?:ing|t)?|invoice|repair|customer service|warranty|bring (?:it|this|something) back)\\b', { opposite: 'official', set: 'office' }),
  kind('letting-go', 'telling somebody that they lose their job', 'tell', '\\blet(?:ting)? (?:him|her|them|somebody|someone|one of (?:them|us)) go\\b|\\b(?:fire|lay(?:ing)? off|dismiss) (?:him|her|them|somebody|someone|\\w+ people)\\b|\\blose their jobs?\\b', { opposite: 'colleague', set: 'office' }),
  kind('customer-talk', 'a talk with a customer', 'tell', '\\b(?:customers?|clients?)\\b', { opposite: 'customer', set: 'office' }),
  kind('school-talk', 'a talk with a school', 'tell', '\\b(?:her|his|their) (?:class )?teacher\\b|\\bat school\\b|\\bheadmaster\\b', { opposite: 'teacher', set: 'office', weight: 0.5 }),
  kind('partner-talk', 'a talk between two who live together', 'tell', '\\bmy (?:wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?)\\b', { opposite: 'partner', set: 'home', weight: 0.5 }),
  kind('family-talk', 'a talk in the family', 'tell', '\\bmy (?:parents|mother|father|mum|mom|dad|sister|brother|son|daughter|grand\\w+|aunt|uncle|\\w+-in-law)\\b', { opposite: 'mother', set: 'kitchen', weight: 0.5 }),
  kind('doctor', 'a talk with a doctor', 'ask', '\\b(?:my|the|a) (?:doctor|dentist|gp|specialist)\\b', { opposite: 'doctor', set: 'office' }),
]);
export const occasionOf = (id) => OCCASIONS.find((one) => one.id === id) ?? null;

const role = (id, is, words, more = {}) => freeze({ id, is, words: new RegExp(`\\b(?:${words})\\b`, 'gi'), ...more });
/** Who can sit opposite. `is` goes after "you sit opposite" and into the brief, where nobody has a name. */
export const ROLES = freeze([
  role('interviewer', 'somebody who hires', 'interviewers?|recruiters?|hiring managers?|panel'), role('examiner', 'an examiner', 'examiners?|professors?'),
  role('boss', 'a boss', 'boss|manager|supervisor|team leader|line manager|chief|head of department'), role('colleague', 'a colleague', 'colleagues?|co-?workers?|team ?mates?|the team|my team|new team'),
  role('parents', 'two parents', 'parents|mum and dad|mom and dad|mother and father', { many: 2 }), role('father', 'a father', 'father|dad|stepfather|father-in-law'), role('mother', 'a mother', 'mother|mum|mom|stepmother|mother-in-law'),
  role('sister', 'a sister', 'sister|sister-in-law'), role('brother', 'a brother', 'brother|brother-in-law'), role('grandparent', 'a grandparent', 'grandmother|grandfather|grandma|grandpa|gran'),
  role('partner', 'a partner', 'wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?'), role('ex', 'a former partner', 'ex|ex-(?:wife|husband|boyfriend|girlfriend|partner)'), role('friend', 'a friend', '(?:best |old |good )?friends?'),
  role('date', 'somebody one has just met', 'date|crush|somebody i like|someone i like'), role('landlord', 'whoever owns the flat', 'landlord|landlady|property manager|letting agent'), role('neighbour', 'a neighbour', 'neighbou?rs?'),
  role('flatmate', 'somebody one lives with', '(?:flat|house|room)mates?'), role('lender', 'somebody with money to lend', 'investors?|lender|bank(?:er)?'), role('doctor', 'a doctor', 'doctor|dentist|gp|specialist'),
  role('teacher', 'a teacher', 'teachers?|lecturer|tutor|coach'), role('customer', 'a customer', 'customers?|clients?'), role('official', 'somebody at a desk', 'human resources|hr|officials?|clerk|union rep|works council|ombuds\\w+'),
  role('grown-child', 'a grown-up son or daughter', '(?:grown-up |adult |grown )(?:son|daughter|children|kids)'), role('stranger', 'people one does not know', 'strangers?|nobody i know|new people'),
]);
export const roleOf = (id) => ROLES.find((one) => one.id === id) ?? null;

/** What somebody wants to be able to do, by the verb they use for it. The first that fits counts. */
export const WANTS = freeze([
  ['refuse', '(?:say|saying|tell(?:ing)? \\w+(?: \\w+)?) no\\b|refus(?:e|ing)|turn(?:ing)? (?:it |him |her |them |this )?down|declin(?:e|ing)|(?:won\'t|will not|don\'t want to|do not want to|not going to) (?:pay|take over|accept|lend|sign|do it|do that|work (?:on|over|late))|push(?:ing)? back|stand(?:ing)? my ground|not give in'],
  ['report', 'report(?:ing)? (?:it|him|her|them|this|what|my|the|that|a)\\b|(?:file|make|filing|making) a complaint'],
  ['leave', 'break(?:ing)? up|split(?:ting)? up|quit(?:ting)?\\b|resign(?:ing)?\\b|(?:hand(?:ing)? in|giv(?:e|ing)) (?:my )?notice|leav(?:e|ing) (?:him|her|them|my (?:husband|wife|partner|boyfriend|girlfriend|job)|the (?:job|firm|company|party))|move out|end(?:ing)? (?:it|things) with'],
  ['listen', 'listen(?:ing)?\\b|be there for|let (?:him|her|them) talk|hear (?:him|her|them) out'],
  ['persuade', 'persuad(?:e|ing)|convinc(?:e|ing)|win(?:ning)? (?:him|her|them|\\w+) over|sell(?:ing)? (?:my|the|our) (?:idea|plan|product)|pitch(?:ing)?'],
  ['ask', 'ask(?:ing)? (?:for|if|whether|him|her|them|my|the)\\b|negotiat(?:e|ing)|request(?:ing)?\\b|get (?:my )?money back'],
  ['tell', 'tell(?:ing)? |say(?:ing)? (?:that|it|what|sorry|i)\\b|admit(?:ting)?|confess(?:ing)?|explain(?:ing)?|apologi[sz](?:e|ing)|bring(?:ing)? (?:it|this) up|break(?:ing)? the news'],
  ['get-to-know', 'get(?:ting)? to know|meet(?:ing)? (?:people|somebody|someone|new|them|him|her)|small talk|mak(?:e|ing) friends|join(?:ing)? (?:in|a|the)'],
  ['be-examined', 'answer(?:ing)? (?:their|the|his|her) questions|(?:pass|passing) (?:the|my|this)|get(?:ting)? (?:the|this|that) job'],
].map(([id, words]) => freeze([id, new RegExp(`\\b(?:${words})`, 'i')])));
