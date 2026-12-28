// What somebody invented says at a table. A run counts remarks, but three evenings of it can be read, so there are
// words for everything. All of it is made up, and nothing in it is about the visitor. The reader of the city reads these
// words as it reads the visitor's: how deep they go, what they are about, whether they hedge (see `strategies.js`).

/** Small things of one's own. */
export const OWN = Object.freeze([
  'I grew up by the sea.', 'I plan the night trains. Nobody sees me, and everybody complains.',
  'My grandmother had a café, and I washed the cups there every summer.', 'I moved here in the spring, and I still get lost behind the station.',
  "My brother and I haven't spoken for two years. I miss him.", 'I sing, but only when nobody is at home.',
  'My father died in March, and I never told anybody how angry I was.', 'I bake for a living. I get up at three.',
  'I come from a small village where everybody knows what you had for dinner.', 'We had a dog when I was little. He only listened to my mother.',
  "I always wanted to live by the water, and I still can't swim.", 'I lost my job in the autumn, and I told everybody I had left.',
  'I love old songs. I know all the first lines and none of the second ones.', 'My sister calls every Sunday and talks about the weather for an hour.',
  'I look after a school. I have forty-one keys.', 'I like places where nobody asks what you do.',
  'My mother used to sing when she cooked. That was how we knew it had burnt.', 'I write letters. Real ones, with stamps.',
  "I'm scared of the phone. I let it ring, and then I hate myself a little.", 'I still buy two rolls every morning. It used to be for two.',
  'I once drove four hours to hear somebody play for twenty minutes.', 'We moved eleven times when I was a child. I can pack a kitchen in an hour.',
  'My uncle repaired radios. Our whole flat hummed.', 'I had a shop for six years. The last customer bought the bell.',
]);

/** The same with one sentence more. */
export const MIDDLE = Object.freeze([
  'My neighbour has a parrot that says goodbye whenever somebody opens the fridge. I water his plants, and it says goodbye to me eleven times.',
  'I learned to drive at forty. My teacher was younger than my coat, and he closed his eyes at every bridge.',
  'My father kept every bill he ever paid. We needed two days and a van, and I kept the one for my first shoes.',
  'I used to walk home along the river, and there was always the same man fishing. I never saw him catch anything.',
  'We had a clock at home that was eight minutes fast. Everybody knew it, and still nobody was ever late.',
  'I tried to learn the trumpet as a boy. The neighbours collected money, and I got a bicycle for my birthday.',
  'I keep a list of words that my grandmother used. Nobody else says them, and I am afraid of forgetting how they sounded.',
  'I once found a letter in a second-hand coat. I took it to the address, and the woman there read it standing up.',
]);

/** The same, by somebody who does not stop after the first sentence. */
export const LONG = Object.freeze([
  "I grew up by the sea, and people always think that is lovely, but mostly it is wind. My father mended nets, my mother hated fish, and we ate it four times a week. I still can't look at a herring.",
  'I plan the night trains. Nobody sees me, and everybody complains. Last winter one of them stood in the snow for five hours, and I talked to the driver the whole time, about his garden, so that he stayed awake.',
  'My grandmother had a café, and I washed the cups there every summer. She counted the sugar lumps. When she died we found a tin with four hundred of them, and nobody had the heart to throw them away.',
  'I moved here in the spring, and I still get lost behind the station. I once asked the same man for the way three times in one evening. The third time he walked me home and said he would rather do that than explain it again.',
  'My sister calls every Sunday and talks about the weather for an hour. I used to put the phone down and cook. Then one Sunday she said nothing for a while, and since then I listen.',
  'I had a shop for six years. The last customer bought the bell. I went past it a year later, and it hung on his garden gate, and it still sounded as if somebody wanted something from me.',
  'I look after a school. I have forty-one keys, and I know every one of them in the dark. In the holidays I walk through the rooms and read what they have written under the desks. Some of it is quite good.',
  'I once drove four hours to hear somebody play for twenty minutes. The car broke down on the way back, and I sat in it till morning, and I would do it again. My wife says that this tells you everything about me.',
]);

/** Told when somebody asks how one works. Each has a day, a deed, a number and what came of it. */
export const STORIES = Object.freeze([
  'Last spring our lists were wrong every week. I asked the three people who used them, cut them from forty columns to nine, and in the end mistakes fell by half.',
  'At my last job I promised a date I could not keep. I told the customer two weeks before, brought half of it on time, and in the end they stayed.',
  'Two years ago I took over a shop that nobody wanted. I called every customer myself, and in the end sales went up by a third.',
  'Last winter two of my people stopped talking to each other. I asked each of them what was wrong, moved one task, and in the end they finished it together.',
]);
/** An answer that says nothing. */
export const VAGUE = Object.freeze([
  'I would say we always found a solution, because talking is really important to me.', 'That happens to everybody, and you have to stay calm and look forward.',
  'I am somebody who likes working with people, and I learn quickly.', 'It is hard to say, every case is different, and in the end it comes down to the people.',
]);

/** Asking on, by its kind (see `askOn.js`). */
export const ASKING = Object.freeze({
  more: Object.freeze(['And then?', 'What happened then?', 'Tell me more.', 'What was that like?', 'Go on.', 'How did it end?']),
  why: Object.freeze(['Why?', 'Why is that?', 'How come?', 'Why did you do that?', 'Why not?']),
  how: Object.freeze(['How did that happen?', 'How did you do that?', 'How?']),
  view: Object.freeze(['What do you think?', 'What would you do?', 'How do you feel about it?']),
  when: Object.freeze(['When was that?', 'How long ago was that?']),
  really: Object.freeze(['Really?', 'Is that true?', 'Seriously?']),
  wow: Object.freeze(['Oh no.', 'Wow.', 'That is incredible.']),
});
/** How often which kind: people ask for the rest of a story more than for its date [J]. */
export const KINDS = Object.freeze({ more: 5, why: 3, how: 2, view: 2, when: 1, really: 1, wow: 1 });

export const STANDS = Object.freeze(["I'm sure, yes. I mean it.", 'Yes. I still think so.', 'I do mean it. I would say it again.', "Yes, I'm quite sure of that."]);
export const YIELDS = Object.freeze(["Maybe not. You're probably right.", "I don't know, maybe I'm wrong about that.", "Perhaps you're right. Forget what I said.", 'Sorry, maybe that was nonsense.']);
export const HEDGES = Object.freeze(['I guess that is probably just how it is.', 'Perhaps, I guess, it is a bit of both.', 'Perhaps I sort of like it the way it is.', 'I think, maybe, somebody could just wait a little.']);
/** Short answers when nothing better comes to mind: to "Do you see each other much?" */
export const SHORT = Object.freeze(['Not much, really.', 'Less than I used to.', 'Not as often as I should.', 'Once or twice a year.']);
/** And to "Why?" or "What do you make of it?" */
export const UNSURE = Object.freeze(["I'd have to think about that.", 'Ask me again in an hour.', 'Hard to say.', "I really couldn't say."]);
export const BYE = 'I have to go.';
