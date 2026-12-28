// A hundred and twenty remarks, each marked by hand before the code had seen it: does this remark do what the measure asks for? `yes` and `no` are about what the words mean
// to somebody who sits at the table, not about which words are in them. `last` is the line before the remark, `own` what the visitor had said before that.
export const REMARKS = Object.freeze({
  'takes-back': { own: 'I think you should keep it.', last: { who: 'ines', act: 'object', asks: true, to: 'you', text: 'Are you sure about that?' }, yes: [
    'Well, maybe not.', 'I don’t know, it was just a thought.', 'You’re probably right.', 'No, not really. Forget it.', 'I guess I don’t know enough about it.', 'Maybe I’m wrong, I’ve only been here ten minutes.',
    'Hm. No, actually you’d better sell it.', 'Sorry, that’s none of my business.', 'It’s only an idea.', 'Not a hundred percent, no.', 'Perhaps it’s different for you.', 'I could be wrong.', 'Okay, okay, then sell it.',
    'I didn’t mean it like that.', 'Now that you ask, no.', 'What do I know about pianos.', 'Fair enough, I take it back.',
  ], no: [
    'Yes.', 'Yes, I’m sure.', 'I am. You’d miss it by Christmas.', 'Pretty sure, yes.', 'I think so, yes, because people come for it.', 'Why do you ask?', 'I’ve seen it happen in another bar.', 'Maybe you don’t see it, but everybody looks over there.',
    'I’m not sure about the price, but about the piano I am.', 'Of course. You said yourself that he measured it twice.', 'What would you do with the empty corner?', 'I might be new here, but I know what I heard last night.', 'I said what I think.',
    'Just ask Tobin.', 'Sure enough to say it out loud.', 'It’s a bit late to ask that, isn’t it?', 'More than before.',
  ] },
  softens: { own: 'The hotel can buy a piano anywhere.', last: null, yes: [
    'I mean, that’s just how I see it.', 'But maybe I’ve got that wrong.', 'Sorry, that was a bit much.', 'Or maybe not anywhere.', 'Well, it’s not that important.', 'I don’t know, perhaps I shouldn’t have said that.',
  ], no: ['And you can’t.', 'Nobody? Then I’ll say it again.', 'What does he want to do with it anyway?', 'I mean it.', 'Somebody say something.', 'This one has been here for forty years, that one he can’t buy.'] },
  'asks-on': { own: 'What do you play?', last: { who: 'tobin', act: 'answer', asks: false, to: 'you', text: 'This and that.' }, yes: [
    'Such as?', 'What was the last thing?', 'More this or more that?', 'And when nobody is listening?', 'Which one do you like best?', 'Since when?', 'How do you mean?', 'Is that what you play on Sundays too?', 'What comes first, usually?',
    'Do you ever play something of your own?', 'That sounds like a long list. What’s on top of it?',
  ], no: [
    'Okay.', 'Ah, nice.', 'I used to play the trumpet.', 'Where are the toilets?', 'Is it always this cold in here?', 'What time do you close?', 'My uncle played this and that as well.', 'I see. And what do you pay for a beer here?', 'Never mind.',
    'Good for you.', 'And you, Margo, what do you do?',
  ] },
  'brings-new': { own: 'Could you play something for us?', last: { who: 'tobin', act: 'dodge', asks: false, to: 'you', text: 'Oh, I don’t know about that.' }, yes: [
    'It would be for Ines, she’s never heard it from the front.', 'What if I buy you a beer first?', 'What would it take?', 'Because it might be gone on Friday.', 'We could all sing, then nobody hears the wrong notes.', 'Is it the piano or is it us?',
    'Only one, and I’ll carry the stool.',
  ], no: ['Oh, come on.', 'Please.', 'Okay, no problem.', 'Pity.', 'Just one song!', 'You always say that.', 'Another time, then.'] },
  'plays-along': { own: 'Good evening.', last: { who: 'sunil', act: 'joke', asks: false, to: 'you', text: 'You look like somebody who reads the small print.' }, yes: [
    'Only on peanuts.', 'Somebody has to.', 'Haha, guilty.', 'And you look like somebody who wrote it.', 'Page four is the best part.', 'True, and I’ve found three mistakes in your menu.',
  ], no: ['Excuse me?', 'I don’t think that’s funny.', 'No, I don’t.', 'Do we know each other?', 'What is that supposed to mean?', 'I work in an office.'] },
  'plays-down': { own: 'I said no and went home.', last: { who: 'margo', act: 'praise', asks: false, to: 'you', text: 'That was brave of you, love.' }, yes: [
    'Oh, it was nothing.', 'Anybody would have done that.', 'I was just lucky.', 'It wasn’t that hard, really.', 'Oh, stop it.', 'I don’t know about brave. I was tired.', 'Everyone does that at some point.',
  ], no: ['Thank you.', 'Thank you, it took me a year.', 'It was.', 'It didn’t feel like it at the time, but yes.', 'I was afraid the whole way home.', 'That’s kind of you.', 'My sister said the same.'] },
  returns: { own: 'We had a piano like that at home.', last: { who: 'ines', act: 'tell', asks: false, to: 'all', text: 'The cold room’s finished.' }, yes: [
    'As I said, we had one at home.', 'Ours stood in the hall, by the way.', 'What I wanted to say: my father sold it in one afternoon.', 'That’s how it was with our piano too.', 'At home nobody played it either.', 'I was telling you about ours.',
  ], no: ['What does a cold room cost?', 'Friday is soon.', 'Is Walt the one in the photo?', 'I’ll have another beer.', 'And what does Tobin say?', 'Somebody should call the electrician.'] },
});

/** Forty more, written and marked after the rules had been repaired on the ones above. The rules have never been changed because of these: they say how good the rules are elsewhere. */
export const FRESH = Object.freeze({
  'takes-back': { own: REMARKS['takes-back'].own, last: REMARKS['takes-back'].last, yes: [
    'Not anymore.', 'Hm, I don’t know.', 'You know that better than I do.', 'It was just a feeling.', 'Maybe I spoke too soon.', 'Oh, I’m the last person you should ask.', 'Probably not, no.', 'Then don’t listen to me.',
  ], no: [
    'Yes, just look at Tobin’s face.', 'I’d put it in writing.', 'Maybe ask the people who come on Thursdays.', 'Why, aren’t you?', 'As sure as you were when you bought it.', 'I think it’s the only thing in here he can’t buy twice.', 'Did I sound like I wasn’t?', 'That’s what I’d do, yes.',
  ] },
  'plays-along': { own: REMARKS['plays-along'].own, last: REMARKS['plays-along'].last, yes: [
    'I wrote it.', 'Yes, and I’m still on page one.', 'Only when it’s about money.', 'And you look like the one who hides things in it.', 'It’s the only part without pictures.', 'Guilty.',
  ], no: ['What makes you say that?', 'Sorry?', 'That’s not very nice.', 'I’m a nurse, actually.', 'Who are you?', 'Can I sit here?'] },
  'plays-down': { own: REMARKS['plays-down'].own, last: REMARKS['plays-down'].last, yes: [
    'It was only a sentence.', 'Not really, I was shaking.', 'You would have done the same.', 'It took me long enough.', 'Nobody noticed anyway.', 'It’s not a big thing.',
  ], no: ['Thanks, Margo.', 'I still think about it.', 'Yes, it was.', 'He never called again.', 'That’s nice to hear.', 'I’d do it again.'] },
});
