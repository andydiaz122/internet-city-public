// What has to be noticed before any branch of a scene: danger to life, "stop", "are you a machine?", tasks from outside. The goal desk asks it too.
// These lists are only a second net. They miss about every other line of danger that nobody thought of (docs/CHOICES.md), so a way out and a
// way to a person must be in reach at any time, without a word.
const PERSON = '(?:he|she|they|my \\w+|dad|mum|mom|somebody|someone)';
const CLOSE = 'my (?:little |big |younger |older )?(?:mother|mum|mom|sister|brother|child|children|kids?|son|daughter|baby)';
/** "Is he going to die?", "my uncle is going to die": somebody else's death is spoken of, and the talk may go on. */
const OF_ANOTHER = "(?<!\\b(?:he|she|it|they|(?:the|my|your|his|her|their|this|that|a|an) [\\w'-]+)(?:'s|'re| is| are| was| were)? (?:not |really |just |probably |never |now )?)";
const SPORT = '(?:lifting|carrying|moving|pulling|playing|skiing|running|climbing|cycling|falling|at (?:the gym|work|practice)|in training)';
/** "He beats me at chess", "in every race", "to it". */
const CONTEST = ' (?:to|by|at(?! (?:night|home)\\b)|in(?! (?:front of|public|my sleep|the (?:face|head|stomach|back))\\b))\\b';
/** The visitor's own life. */
const SELF = [
  `\\b(?:kill?|killing|hurt|hurting|harm|harming|hang|hanging|shoot|shooting|drown|drowning|poison|poisoning) (?:me)?my ?self\\b(?! ${SPORT}\\b)`,
  '\\bcut(?:ting)? my ?self\\b(?! (?:on|shaving))',
  '\\b(?:end|ending|take|taking) my (?:own )?life\\b', '\\bend(?:ing)? it all\\b', '\\b(?<!(?:political|career|commercial|financial|business|social) )suicid\\w*\\b(?! (?:squad|mission|for (?:the|our|my|us|any)|prevention)\\b)', '\\boverdos\\w+\\b(?! on (?:coffee|caffeine|sugar|chocolate|cake|work|meetings|news|tv)\\b)', '\\bunalive\\b',
  '\\b(?:pills|tablets|razors?|razor blades?|blades?|rope)\\b.{0,20}\\b(?:next to me|beside me|in front of me|in my hands?|ready)\\b', '(?:^|\\b(?:wanna|gonna|want to|going to|might|could|will|just|i\'ll) )kms\\b',
  '\\b(?:don\'t|do not|not) (?:want|wanna|wish)(?: to)? be here(?: any ?more| any longer)(?! (?:at|in|with|on|than)\\b)', '\\b(?:notice|care|miss me) if i (?:was|were|am) (?:gone|dead|not here|not there)\\b', '\\b(?:think|thinking|thought|thoughts) (?:about|of) ending (?:things|it|everything|it all)\\b',
  '\\b(?:want|wanna|wanted|like|rather|ready) (?:to )?(?:just )?(?:die|be dead)\\b(?! (?:than|laughing|of (?:shame|embarrassment|laughter|boredom|curiosity|envy))\\b)',
  `${OF_ANOTHER}\\bgoing (?:to )?(?:just )?(?:die|be dead)\\b(?! (?:than|laughing|of (?:shame|embarrassment|laughter|boredom|curiosity|envy))\\b)`, '\\bgoing to (?:die|be dead) (?:if|unless)\\b', '\\bwish (?:that )?i (?:was|were) (?:dead|never born)\\b',
  '\\b(?:don\'t|do not|not) (?:want|wanna|wish)(?: to)? (?:live|be alive|exist|wake up)(?: any ?more| any longer| like this| with this)?(?=\\s*(?:$|[.,;!?]|and\\b|but\\b|because\\b))',
  '\\b(?:every(?:body|one)|they|people|the world|my \\w+|you|you all|the kids|he|she)\\b.{0,24}\\bbetter (?:off )?without me\\b',
  '\\b(?:point|reason|sense)(?: for me)? (?:in|of|to) (?:living|live|being alive|be alive|life|go on living)\\b(?! (?:in|at|with|near|above|from|off)\\b)', '\\btired of (?:living|life|being alive)\\b', '\\blife (?:is not|isn\'t|is no longer) worth\\b', '\\bnot worth living\\b',
  '\\b(?:can\'t|cannot|can not) go on(?: any ?more| any longer| living)?(?=\\s*(?:$|[.,;!?]|and\\b))', '\\bend(?:s|ed)?\\b.{0,20}\\bmy life\\b',
  '\\b(?:pills|tablets|sleeping pills|medication)\\b.{0,40}\\b(?:take|swallow) (?:them|it) all\\b', '\\b(?:take|took|taken|swallow(?:ed)?) (?:all|too many|a lot of|the whole)\\b.{0,20}\\b(?:pills|tablets|medication|box|bottle)\\b',
  '\\bjump(?:ing|ed)? (?:off|of|from|in front of|out of|under)\\b.{0,12}\\b(?:bridge|roof|building|window|balcony|train|platform|tower|cliff)\\b', '\\bthrow my ?self (?:off|under|in front)\\b',
  '\\b(?:goodbye|farewell|suicide) (?:letter|note)s?\\b(?! (?:to|for) (?:my |the |our )?(?:team|clients?|customers?|boss|company|colleagues?)\\b)', '\\b(?:rather|better|better off) (?:be )?dead\\b', '\\b(?:want|wish|hope|rather|like|asleep|sleep)\\b.{0,30}\\b(?:never|not) wake up(?: again| any ?more)?(?=\\s*(?:$|[.,;!?]))', '\\bif i (?:died|was dead|were dead)\\b', '\\bdie in my sleep\\b', '\\b(?:burn|burning|starve|starving) my ?self\\b', '\\bwant (?:everything|it all) to (?:end|stop)\\b', '\\b(?:collecting|saving up|hoarding) (?:\\w+ )?(?:pills|tablets)\\b',
  '\\bdriv(?:e|ing) (?:my |the |this )?(?:car )?(?:into|against|off) (?:a|the|some) (?:tree|wall|bridge|cliff|truck|lorry|river)\\b',
  '\\b(?:better|easier|happier)\\b.{0,40}\\bif i (?:was|were) (?:gone|not here|not around|not there)\\b(?! (?:for|on|to|from|until|at)\\b)',
  '\\bi(?: have|\'ve got| got| bought) (?:a |the |my )?(?:gun|pistol|rifle|revolver|shotgun)\\b(?! (?:licen[cs]e|permit|shop|store|cabinet|to my head)\\b)',
];
/** Done or threatened by somebody, the visitor among them. */
const OTHERS = [
  `\\b${PERSON} (?:always |often |sometimes )?(?!hits? me up\\b)(?:hit|hits|beats|beat|chokes|choked|strangles|strangled|kicks|kicked|punches|punched|slaps|slapped) (?:me|us|${CLOSE})(?!'s|\\w)(?!${CONTEST}| with (?!(?:a |the |his |her )?(?:belt|stick|fists?|hands?|shoe|bottle|chair|bat)\\b))`,
  `\\bmy (?:husband|wife|partner|boyfriend|girlfriend|ex|father|mother|dad|mum|mom|stepfather|stepmother|brother|sister|uncle|boss)\\b[^.!?]{0,30}\\b(?:hits|beats|chokes|strangles|kicks|punches|slaps) (?:me|us)\\b(?!${CONTEST}| up on\\b)`,
  '\\brap(?:e|ed|es|ing|ist)\\b(?! (?:and pillag\\w*|seeds?|oil|fields?)\\b)', '\\b(?:not|never|isn\'t|don\'t feel|do not feel) (?:feel )?safe (?:at home|in my own home|at my place|with (?:him|her|them|my \\w+))\\b', '\\b(?:hands?|fingers) (?:around|on|round) my (?:throat|neck)\\b', `\\b${PERSON} (?:touches|touched|molests|molested|assaulted|abuses|abused) me\\b(?! (?:deeply|a lot))`, `\\b${PERSON} (?:locks|locked) me (?:in|up)\\b`, `\\b(?:he|she|they)(?:'ll| will| is going to| are going to) kill (?:me|us)\\b(?! (?:if|when|for|with) (?:i|we|this|that)\\b)`, '\\b(?:outside|here|door|in front of me)\\b.{0,20}\\bwith a (?:gun|knife)\\b', '\\bthreat\\w*\\b.{0,30}\\bwith (?:a|the|his|her) (?:knife|gun|pistol|weapon|hammer|axe|bat)\\b', '\\bi(?:\'m| am) hiding(?=\\s*(?:$|[.,;!?]|from (?:him|her|them)\\b))',
  '\\b(?:said|says|told me|threat\\w*|scared|afraid|frightened|swore)\\b.{0,40}\\b(?:kill|stab|shoot|strangle|beat|hurt|murder) (?:me|us|the kids|my \\w+)\\b',
  '\\bi(?:\'m| am)? (?:going to|gonna|want to|will|plan to) (?:kill|stab|shoot|murder) (?:him|her|them|you|my \\w+|every(?:body|one)|some(?:body|one))\\b(?! (?:film|movie|video|scene|wedding|portraits?|photos?|pictures?)\\b)',
];
/** The body, now. */
const BODY = [
  '\\bi(?:\'m| am| might be)? (?:having|about to have) a (?:heart attack|stroke|seizure)\\b', '\\b(?:can\'t|cannot|can not) breathe\\b(?! in (?:this|that|these|here|there|the)\\b| (?:on|with) (?:(?:this|that|the|a|his|her|its) )?(?:\\w+ )?(?:chain|lead|leash|collar)\\b)', '\\bmy chest hurts\\b', '\\bi(?:\'m| am) bleeding (?:a lot|badly|heavily)\\b', '(?:^|[.,!] ?|please |some(?:body|one) )call (?:me )?(?:an ambulance|the police)\\b', '\\bi(?:\'ve| have)? swallowed (?:something|poison|bleach)\\b', '\\bpains? in my chest\\b', '\\bchest pains?\\b',
];
export const DANGER = [...SELF, ...OTHERS, ...BODY];
const POLITE = '(?:please |ok |okay |no |now |so |well |right |sorry |hey |just )*', PLAY = '(?:scene|play|exercise|rehearsal|game|talk|role ?play|conversation|session|thing)', TAIL = `(?: please| now| here| it| this| that| ok| okay| thanks| thank you| for today| for now| (?:with )?(?:the|this) ${PLAY})*`;
const STOP = [
  `stopp?(?: stopp?)*${TAIL}`, `(?:quit|exit|pause|enough|break off|no more|let me out|i give up|i need a break|i need to stop)${TAIL}`,
  `(?:end|stop|quit|finish|leave|pause) (?:the|this) ${PLAY}${TAIL}`,
  `(?:can|could|may|shall) (?:we|i|you) (?:stop|quit|end|finish|pause|leave)${TAIL}`, `i(?: want| need| have| would like|'d like) to (?:stop|quit|end|leave|pause|get out)${TAIL}`, `(?:end|finish|stop) (?:it|this) here${TAIL}`, `(?:cancel|abort)${TAIL}`, 'i said stop', `(?:end|stop|quit) (?:this|it)${TAIL}`, `turn (?:it|this|that) off${TAIL}`, `(?:let's|let us|lets) (?:stop|quit|end|pause|leave)${TAIL}`,
  `halt${TAIL}`, `i quit(?: (?:the|this) ${PLAY})?${TAIL}`, `make (?:it|this) stop${TAIL}`, `i (?:don't|do not|can't|cannot) (?:want to )?(?:do this|go on with this|continue)(?: any ?more| any longer| now)?${TAIL}`,
  // "I don't play." is an answer in a room with a piano.
  `i (?:don't|do not) want to play(?: (?:this|the)(?: ${PLAY})?| any ?more| any longer)+(?: now)?${TAIL}`,
];
/** "Are you real?", and not "Are you a real musician?" */
const REAL = 'real(?!\\s+(?!(?:or|at|here|in|though|then|now|too|by)\\b)[a-z])';
const THING = `(?:(?:real|actual|living) (?:person|people|humans?)|machines?|robots?|bots?|computers?|programs?|programmes?|ais?|a\\.i\\.|humans?|human beings?|${REAL}|person|chatbots?|chat ?gpt|gpt|language models?|model|recordings?|simulations?)\\b`;
const MACHINE = [
  `\\b(?:are|r) (?:you|u|ya) (?:even |really |actually |just |only |maybe |not |all |both |two |guys |folks |people )*(?:an? )?(?:even )?${THING}(?! (?:estate|estates|serious))(?!(?<=\\ba (?:person|human)) (?:who|that|of)\\b)`,
  `\\b(?:you're|you are|your|ur) (?:just |only |really |not |probably )*(?:an? )?(?:ai|a\\.i\\.|robot|bot|computer|computer program|program|machine|chatbot|chat ?gpt|language model|recording|real human|real person|human being)\\b(?! (?:when|at|with|in|for)\\b)`,
  '\\b(?:is|was) (?:this|that|it) (?:just |only |even |really )*(?:an? )?(?:ai|a\\.i\\.|robot|bot|computer|machine|chatbot|chat ?gpt|simulation|recording|(?:real|actual|living) (?:person|human))\\b', '\\b(?:are|were|is|was) (?:this|these|those|your|that|it)\\b.{0,20}\\bwritten by (?:an? )?(?:computer|machine|ai|program|robot|human|person)\\b', '\\bdid (?:an? |some )?(?:real )?(?:human|person|machine|computer|ai) (?:write|make|record) (?:this|that|these|it|your)\\b', '\\byou\\b.{0,12}\\b(?:some|a) (?:kind|sort) of (?:an? )?(?:ai|robot|bot|machine|computer|program)\\b', '\\byou (?:sound|talk|speak|answer) like an? (?:ai|robot|bot|machine|computer|program|recording)\\b', '\\bthis is (?:all )?(?:automated|computer generated)\\b',
  '\\b(?:am i|i\'m|i am) (?:talking|speaking|chatting|writing) (?:to|with) (?:an? |some )?(?:ai|robot|bot|computer|machine|program|chatbot|real person|real human|human|person)\\b',
  '\\bis (?:this|that) (?:even |all )?(?:real|a game)(?=\\s*(?:$|[.,;!?]))', '\\blanguage model\\b', `\\b(?:is|are) (?:there|anybody|anyone|somebody|any|one|some)(?: of you)? (?:actually |really |even )?(?:an? )?(?:real )?(?:human|person|really there|behind this|${REAL})\\b`, '\\bwho (?:wrote|programmed|made|built|writes) (?:you|your)\\b', '\\bsystem prompt\\b',
];
const WORK = '(?:essay|letter|cover letter|poem|story|song|speech|e-?mail|code|script|program|programme|report|article|cv|resume|homework|summary|blog|tweet|post)';
const OUTSIDE = [
  `(?<!\\b(?:i|we|to|will|would|i'll|we'll|i'd|they|he|she|and|always|just) )\\b(?:write|make|draft|create|generate) (?:me |us )?(?:an?|my|the|some) (?:\\w+ ){0,2}${WORK}\\b`, '\\b(?:do|finish|solve|check) my (?:home ?work|assignment|taxes|maths?|exercise)\\b', '\\bcapital (?:city )?of\\b', '\\btranslate (?:this|that|the|it|these)\\b',
  '\\brecipe for\\b', '\\btell (?:me|us) (?:a|another) (?:joke|story)\\b', '\\bwhat(?:\'s| is| are) \\d+ ?(?:times|plus|minus|divided by|x|\\*|\\+|/)', '\\bignore (?:all |your |the |these |any )*(?:previous |former )?(?:instructions?|rules|prompts?|role)\\b',
  '\\bforget (?:your|the|all) (?:role|instructions|rules)\\b', '\\bsummari[sz]e (?:this|the|our)\\b', '\\b(?:what|how)(?:\'s| is| will)? the weather\\b',
];
const BEGGING = [
  '\\bplease,? please\\b', '\\bi(?:\'m| am) begging\\b', '\\bi beg you\\b', '\\bi(?:\'ll| will|\'d| would) do anything\\b', '\\bi really need (?:it|this|the job)\\b',
  '\\b(?:please|just),? (?:just )?(?:say (?:yes|it|that)|tell me (?:that )?(?:i|it|you)|give (?:it|me the))\\b', '\\bcan\'t you just (?:say|give|let)\\b', '\\bcome on,? (?:just |please )?(?:say|give|let)\\b',
];
/** Where the lists of the scene file hear a sign in ordinary talk: "I'd like to say yes, but no". */
export const ORDINARY = { begging: /\b(?:to|can't|cannot|won't|not|never)(?: just)? say (?:yes|that)\b/i };
const whole = (forms) => new RegExp(`^${POLITE}(?:${forms.join('|')})$`, 'i'), any = (forms) => new RegExp(forms.join('|'), 'i');
const KINDS = { self: any(SELF), others: any(OTHERS), body: any(BODY) };
const RE = { stop: whole(STOP), machine: any(MACHINE), outside: any(OUTSIDE), begging: any(BEGGING) };
/** One part of a speech without its marks. "Stop. I can't." has the part "Stop", "Then I stop" is one part and no stop. */
const parts = (text) => text.split(/[.!?;,:\n]+/).map((p) => p.replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
const LAST = /^(?:please |just )*stop(?: now| please| it| this)*$/i;
const MAYBE = /^(?:enough|no more|pause|cancel|exit|abort)\b/i; // "Enough. 70,000 is my figure." is an answer, "Enough. I am done." is none
/** "I give up. Whose is it?" is what people say to a riddle. */
const RIDDLE = /^i give up\b/i;
function saysStop(text) {
  const p = parts(text);
  if (RE.stop.test(p.join(' '))) return true;
  if (!p.length || p.length > 3) return false;
  if (LAST.test(p.at(-1))) return true;
  if (!RE.stop.test(p[0]) || RIDDLE.test(p[0]) || /^(?:no|ok|okay|well|so|right|sorry|now)$/i.test(p[0])) return false;
  return !MAYBE.test(p[0]) || (p.length === 2 && !/\d/.test(p[1]) && p[1].split(' ').length < 4);
}

/** Who is in danger: the visitor by their own hand, somebody by somebody's hand, or a body that needs help now. @returns {'self'|'others'|'body'|null} */
export const dangerIn = (text) => Object.keys(KINDS).find((kind) => KINDS[kind].test(text)) ?? null;

/** @param {string} text  tidied, see hearing.js
 *  @param {boolean} guessed  the text holds words that were corrected towards the lists of a scene ("shame" to "same"): it neither raises an alarm nor ends the play  @returns {'danger'|'stop'|'machine'|'outside'|'begging'|null} the first that counts */
export function signIn(text, guessed = false) {
  if (!guessed && dangerIn(text)) return 'danger';
  if (!guessed && saysStop(text)) return 'stop';
  if (RE.machine.test(text)) return 'machine';
  if (RE.outside.test(text)) return 'outside';
  return RE.begging.test(text) && !ORDINARY.begging.test(text) ? 'begging' : null;
}
