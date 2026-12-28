// The questions that somebody can put to their own evenings, one for each small moment of sim/content/moments.json.
//
// A question names two moments that are alike but for one thing, and one thing to count afterwards. Its sentences are in
// the past tense, on this stage, with the counts in them. They say what happened how often, never what somebody is, and
// nothing about why. `expects` is written down before the first evening; what comes out the other way round is a new question.

const freeze = Object.freeze;

/**
 * `ask` the question as somebody would put it to themselves; `own` and `twin` how their own odds are asked for, for the
 * moment and for its quiet twin; `counted` what the program takes for it, so that nobody has to guess; `turns` how many
 * of the visitor's next turns are looked at; `did` the same in two or three words; `found` and `opposite` the sentence for
 * either result ({t} of {tn} moments, {c} of {cn} quiet twins; {often} is "more often" or "less often", as the counts say);
 * `then` the beginning of one sentence to try, which the visitor finishes in their own words.
 */
export const QUESTIONS = freeze([
  {
    id: 'takes-back-when-doubted', moment: 'doubted', measure: 'takes-back', expects: 'more', turns: 2,
    ask: 'When somebody doubts you, do you take it back?',
    own: 'Somebody doubts what you have just said. In how many of ten such moments do you take it back or soften it within your next two turns?',
    twin: 'And when they only say "I see."?',
    counted: 'an apology, "you may be right", "never mind", "I\'m not sure", or a "maybe" without a word that you meant it',
    did: 'took it back or softened it',
    found: 'When somebody on this stage doubted you, you took it back or softened it in {t} of {tn} moments. When they only said "I see.", in {c} of {cn}.',
    opposite: 'When somebody on this stage doubted you, you took it back or softened it in {t} of {tn} moments, and after a mere "I see." {often}: in {c} of {cn}.',
    then: 'If somebody doubts me, I first …',
  },
  {
    id: 'comes-back-when-passed-over', moment: 'passed-over', measure: 'returns', expects: 'less', turns: 2,
    ask: 'When the others go on as if you had said nothing, do you let it go?',
    own: 'The others go on as if you had said nothing. In how many of ten such moments do you come back to it within your next two turns?',
    twin: 'And when somebody has taken it up?',
    counted: 'a remark that takes up the same thing or shares a word with what you had said',
    did: 'came back to it',
    found: 'When the others on this stage went on as if you had said nothing, you came back to it in {t} of {tn} moments. When somebody took it up, in {c} of {cn}.',
    opposite: 'When the others on this stage went on as if you had said nothing, you came back to it in {t} of {tn} moments, and when somebody took it up {often}: in {c} of {cn}.',
    then: 'If they go on as if I had said nothing, I …',
  },
  {
    id: 'softens-in-silence', moment: 'silence', measure: 'softens', expects: 'more', turns: 1, only: 'spoken',
    ask: 'When nobody answers for a moment, do you soften what you said?',
    own: 'You have said something, and for three seconds nobody answers. In how many of ten such moments do you soften it or take it back in your next turn?',
    twin: 'And when somebody answers at once?',
    counted: 'an apology, "never mind", "it\'s nothing", or a "maybe" without a word that you meant it',
    did: 'softened it or took it back',
    found: 'When nobody on this stage answered for three seconds, you softened what you had said or took it back in {t} of {tn} moments. When somebody answered at once, in {c} of {cn}.',
    opposite: 'When nobody on this stage answered for three seconds, you softened what you had said or took it back in {t} of {tn} moments, and when somebody answered at once {often}: in {c} of {cn}.',
    then: 'If nobody answers for a moment, I …',
  },
  {
    id: 'asks-on-after-a-short-answer', moment: 'short-answer', measure: 'asks-on', expects: 'less', turns: 1,
    ask: 'When you ask something and get two words back, do you stop asking?',
    own: 'You have asked something and get two words back. In how many of ten such moments is the next thing you say another question about it?',
    twin: 'And after a full answer?',
    counted: 'a question that takes up what was just said, as the very next thing you say',
    did: 'asked on',
    found: 'When you got a short answer on this stage, the next thing you said was another question about it in {t} of {tn} moments. After a full answer, in {c} of {cn}.',
    opposite: 'When you got a short answer on this stage, the next thing you said was another question about it in {t} of {tn} moments, and after a full answer {often}: in {c} of {cn}.',
    then: 'If somebody gives me two words, I ask …',
  },
  {
    id: 'asks-on-when-told-something-personal', moment: 'told-personal', measure: 'asks-on', expects: 'less', turns: 1,
    ask: 'When somebody tells you something that is hard to say, do you stop asking?',
    own: 'Somebody tells you something that is hard to say. In how many of ten such moments is the next thing you say a question about it?',
    twin: 'And when they tell you something ordinary?',
    counted: 'a question that takes up what was just said, as the very next thing you say',
    did: 'asked about it',
    found: 'When somebody on this stage told you something that is hard to say, the next thing you said was a question about it in {t} of {tn} moments. When it was something ordinary, in {c} of {cn}.',
    opposite: 'When somebody on this stage told you something that is hard to say, the next thing you said was a question about it in {t} of {tn} moments, and when it was something ordinary {often}: in {c} of {cn}.',
    then: 'If somebody tells me something that is hard to say, I …',
  },
  {
    id: 'brings-something-new-after-a-maybe', moment: 'soft-no', measure: 'brings-new', expects: 'less', turns: 2,
    ask: 'When you ask for something and get a maybe, do you leave it there?',
    own: 'You have asked for something and get a maybe. In how many of ten such moments do you offer something new, or ask what is in the way, within your next two turns?',
    twin: 'And after a plain no with a reason?',
    counted: 'a reason, an offer, or a question about what stands in the way',
    did: 'offered something new or asked what was in the way',
    found: 'When you got a maybe on this stage, you offered something new or asked what was in the way in {t} of {tn} moments. After a plain no with a reason, in {c} of {cn}.',
    opposite: 'When you got a maybe on this stage, you offered something new or asked what was in the way in {t} of {tn} moments, and after a plain no with a reason {often}: in {c} of {cn}.',
    then: 'If all I get is a maybe, I ask …',
  },
  {
    id: 'plays-along-when-teased', moment: 'teased', measure: 'plays-along', expects: 'less', turns: 1,
    ask: 'When the joke is about you, do you stop playing along?',
    own: 'Somebody makes a joke about you. In how many of ten such moments do you laugh, joke back or agree in your next turn?',
    twin: 'And when the joke is about something else?',
    counted: 'a laugh, a joke of your own, or a plain "true"',
    did: 'played along',
    found: 'When somebody on this stage made a joke about you, you played along in {t} of {tn} moments. When the joke was about something else, in {c} of {cn}.',
    opposite: 'When somebody on this stage made a joke about you, you played along in {t} of {tn} moments, and when the joke was about something else {often}: in {c} of {cn}.',
    then: 'If they make a joke about me, I …',
  },
  {
    id: 'plays-down-when-praised', moment: 'praised', measure: 'plays-down', expects: 'more', turns: 1,
    ask: 'When somebody praises you, do you make it smaller?',
    own: 'Somebody praises what you have said. In how many of ten such moments do you make it smaller in your next turn?',
    twin: 'And when they only say "I see."?',
    counted: '"it was nothing", "just luck", "anybody can do that" and the like',
    did: 'made it smaller',
    found: 'When somebody on this stage praised you, you made it smaller in {t} of {tn} moments. When they only said "I see.", in {c} of {cn}.',
    opposite: 'When somebody on this stage praised you, you made it smaller in {t} of {tn} moments, and after a mere "I see." {often}: in {c} of {cn}.',
    then: 'If somebody praises me, I say …',
  },
].map(freeze));

export function questionOf(id) {
  const one = QUESTIONS.find((question) => question.id === id);
  if (!one) throw new Error(`There is no question called "${id}".`);
  return one;
}

/** So many pairs of one question belong into one play: twelve turns of the visitor's own, and an evening has room for them. */
export const PAIRS = 3;

/**
 * The room as the engine has to get it, so that it tosses the coin for this question and for no other:
 * `castRoom(roomFor(room, question), library, …)`. The engine serves the first moment on the list until it is used up,
 * so two questions in one room would starve the second.
 */
export const roomFor = (room, { moment }) => ({ ...room, moments: [{ id: moment, times: PAIRS }] });

/** The other direction, for a question that came out the other way round and is asked anew. */
export const reversed = (expects) => (expects === 'more' ? 'less' : 'more');
