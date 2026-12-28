// How somebody is who sits opposite, in habits that can be ticked. Habits are enough to write "somebody like" a person, and
// they point to nobody. There is no field for free words here on purpose: that is where a name would slip in.
const freeze = Object.freeze;
const habit = (id, says, is) => freeze({ id, says, is });

/** `says` ends the sentence "When it gets difficult, they …" on the desk; `is` goes into the brief. */
export const HABITS = freeze([
  habit('asks-back', 'answer with a question', 'answers a question with a question'), habit('goes-quiet', 'go quiet', 'goes quiet when something is hard, and lets the pause stand'),
  habit('jokes', 'make a joke', 'makes a joke when it gets serious'), habit('interrupts', 'interrupt', 'interrupts and finishes sentences for others'),
  habit('gets-loud', 'get loud', 'gets loud when cornered, and is sorry later'), habit('yes-means-no', 'say yes and mean no', 'says yes and means no'),
  habit('numbers', 'talk about money and numbers', 'comes back to money and numbers'), habit('stories', 'tell a long story', 'tells a story instead of answering'),
  habit('takes-it-hard', 'take it personally', 'takes things personally and says so'), habit('solves', 'offer solutions at once', 'offers a solution before the sentence is over'),
  habit('stays-polite', 'stay polite and do not move', 'stays polite and does not move an inch'), habit('counts-favours', 'remind me what they did for me', 'reminds others of what was done for them'),
  habit('changes-subject', 'change the subject', 'changes the subject'), habit('listens', 'listen, then say one sentence', 'listens to the end and then says one sentence'),
  habit('no-time', 'have no time', 'has no time and says so'), habit('settled', 'talk as if it were settled', 'talks as if everything were settled already'),
]);
export const habitOf = (id) => HABITS.find((one) => one.id === id) ?? null;
/** Three describe somebody; with more than five nobody can be written any more. */
export const HABITS_AT_MOST = 5;
