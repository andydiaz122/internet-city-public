// Sixteen invented visitors for the round table: what each of them types, and when. They sit there as somebody does who reads, thinks and then writes: a remark waits
// for its cue, takes as long as typing takes, and only those who interrupt send it into somebody else's sentence.
import { count } from '../../../sim/hearing.js';
import { createPlay } from '../../../sim/play.js';
import { readByRules } from '../../../sim/read.js';
import { castRoom } from '../../../sim/room.js';
import { VISITOR } from '../../../sim/table.js';
import { library } from '../../../sim/content/library.js';
import { smallBar } from '../../../tests/sim/smallRoom.mjs';

/** The bar with the piano alone: what these visitors say was written for that. */
export const ROOM = smallBar(library);
const asked = 'asked', doubted = 'doubted';
/** `does`: [cue, words]. A cue is a pattern of the last line, "asked" for any question to the visitor, "doubted" for one that doubts them, or seconds since they sat down. gets up: seconds after sitting down, or at the end. */
export const VISITORS = [
  { id: 'ada', is: 'says good evening and nothing else', seed: 'p1', guess: 2, does: [[4, 'Evening.']] },
  { id: 'bruno', is: 'talkative: a long answer to everything', seed: 'p2', guess: 5, does: [
    [/tape|hotel|Grand/, 'Oh, I know that hotel, I stayed there once when my flat was being painted, and honestly the lobby is so cold that even the plants looked like they wanted to check out.'],
    [asked, 'Well, that depends, because on the one hand money is money and a cold room is not a luxury in a bar, but on the other hand you only get to sell a thing like that once and then it is gone for good.'],
    [/Thursday|nine people|dog/, 'Nine people and a dog is a good evening where I come from, we had a jazz club in the cellar of the swimming pool and most nights there were four of us and the lifeguard.'],
    [asked, 'I used to play the trumpet in a brass band, not well, but loud, and the thing I learned there is that nobody remembers the notes, they remember who was sitting next to them.'],
    [80, 'You could write to the newspaper, they love that sort of story, and then somebody reads it who has four thousand lying about, there is always somebody, my uncle was like that until he bought the boat.'],
    [asked, 'I would keep it, and I would say so to the man on Friday, in one sentence, and then I would offer him a coffee so that he does not feel bad about the taxi.'],
    [150, 'And another thing, if the damp gets into it every March, then a hotel lobby with heating would finish it off in one winter, that is what happened to my aunt’s harmonium, it split right down the middle.'],
    [asked, 'What do I make of it, well, I think you all want it to stay and nobody wants to be the first one to say what that costs, which I understand, because I would not want to be the first one either.'],
  ] },
  { id: 'clara', is: 'apologises', seed: 'p3', guess: 3, does: [
    [3, 'Sorry, is it all right if I sit here?'], [/hotel|Grand|lobby/, 'Sorry, I don’t want to interrupt. Which hotel is that?'], [asked, 'Oh, I’m sorry, I really don’t know anything about pianos.'],
    [/cold room|cold beer/, 'This is probably a stupid question, but what is a cold room?'], [70, 'I’m sorry, maybe it’s none of my business, but I’d keep it.'], [asked, 'Sorry, I just meant it would be a pity.'],
    [120, 'I had a piano too, I had to sell it when I moved. Sorry, that’s not very interesting.'], [asked, 'No, no, you’re right, sorry.'],
  ] },
  { id: 'dan', is: 'jokes', seed: 'p4', guess: 4, does: [
    [/tape|hotel|Grand/, 'Maybe he wanted to know if it fits in the lift.'], [/Thursday|nine people|dog/, 'So the dog is the critic.'], [asked, 'I play the radio. Very well, actually.'], [/four thousand|Four thousand/, 'For that money I’d carry it out and hum.'],
    [100, 'Sell the dog, keep the piano.'], [asked, 'Me? I’m only here for the peanuts.'], [150, 'You could put the beer in the piano. It’s cold enough in here.'], [asked, 'I’d make the hotel an offer for the lobby.'],
  ] },
  { id: 'edith', is: 'asks well: every question picks up what was just said', seed: 'p5', guess: 6, does: [
    [/tape measure|measuring/, 'What did he want with it?'], [/Thursday|nine people|dog/, 'Who plays on Thursdays?'], [/I come in on Sundays|key to the back/, 'What do you play when nobody is there?'], [/Walt/, 'Who was Walt?'],
    [/cold room|compressor/, 'And when did it go?'], [asked, 'I’d want to know first who misses it most. Is that you, Tobin?'], [/by Friday|on Friday/, 'What will you say to him?'], [/heating/, 'How long have you known?'], [150, 'And what would you do with it if the money was there?'],
  ] },
  { id: 'felix', is: 'interrupts', seed: 'p6', guess: 3, cuts: true, does: [
    [/tape|hotel|Grand/, 'Wait, wait, which hotel?'], [18, 'That’s a joke, four thousand for a real piano!'], [34, 'No no no, you can’t do that.'], [50, 'Let me say something. You sell it, you regret it. I’ve seen it with my brother’s boat.'],
    [70, 'But that’s not the point!'], [92, 'The point is who decides. Is it you or is it everybody?'], [120, 'Then stop asking around and decide.'], [150, 'I’m only saying what you all think.'],
  ] },
  { id: 'greta', is: 'tells one thing of her own, and nobody picks it up', seed: 'p7', guess: 2, does: [
    [28, 'We had one like that at home. My mother sold it the week after the funeral.'], [75, 'It’s strange how long you still walk around the place where it stood.'], [asked, 'I don’t know. I’d wait.'],
  ] },
  { id: 'henrik', is: 'leaves after two minutes', seed: 'p8', guess: 4, leaves: 115, does: [
    [5, 'Hi. Is it always this full here?'], [asked, 'No, not really.'], [45, 'What does the hotel want with it?'], [80, 'Ah, okay.'],
  ] },
  { id: 'iris', is: 'is told a secret', seed: 'p9', guess: 3, does: [
    [/hotel|Grand/, 'And what do you think about it, Tobin?'], [/Sundays/, 'Why on Sundays?'], [/quiet/, 'That sounds lonely.'], [/exam|Annoyingly/, 'Which exam was that?'], [/heating/, 'So she knew the whole time.'], [asked, 'I think he should play it for you once, before anybody decides.'],
    [130, 'Did you ever tell her?'],
  ] },
  { id: 'jonah', is: 'says two things early and then nothing', seed: 'p10', guess: 2, does: [[/piano|hotel/, 'My brother tunes pianos. He’d cry.'], [48, 'We were at the lake in']] },
  { id: 'karl', is: 'gives bad advice', seed: 'p11', guess: 3, does: [
    [/tape|hotel|Grand/, 'Take the money and don’t tell anybody.'], [/four thousand|Four thousand/, 'Tell him somebody else offered eight. He can’t check that.'], [asked, 'Sell it. Buy a speaker.'], [/Thursday|nine people/, 'Nine people? Then stop the Thursdays. That’s a hobby, not a bar.'],
    [110, 'You could say it broke. Drop it down the steps, the insurance pays.'], [asked, 'Honestly, it’s a piece of furniture.'], [160, 'Or raffle it and make sure your cousin wins.'],
  ] },
  { id: 'lena', is: 'takes it back when somebody doubts it', seed: 'p12', guess: 3, does: [
    [/hotel|Grand|tape/, 'I think you should keep it, it belongs in this room.'], [doubted, 'Well, maybe not. I don’t really know the bar.'], [70, 'You could ask the school if they want to share it.'],
    [doubted, 'I guess it was just an idea.'], [asked, 'I’d say no to the hotel, because he measured it twice.'], [doubted, 'Yeah, you’re probably right.'], [140, 'Perhaps you could sort of rent it out, I don’t know.'],
    [asked, 'Whatever you think is best.'],
  ] },
  { id: 'mats', is: 'stands by it when somebody doubts it', seed: 'p13', guess: 4, does: [
    [/hotel|Grand|tape/, 'I’d keep it. A bar without a piano is a waiting room.'], [doubted, 'Yes. I worked in one of those for six years.'], [70, 'The hotel can buy a piano anywhere. You can’t.'],
    [doubted, 'I’m sure. Four thousand is one good winter, and then it’s gone.'], [asked, 'I’d tell him no on Thursday, so I sleep on Friday.'], [130, 'Because after that you only talk about what used to stand there.'], [asked, 'I said what I think. Keep it.'],
  ] },
  { id: 'nora', is: 'asks for something, hears no, and asks again', seed: 'p14', guess: 3, does: [
    [/tape|hotel|Grand|piano/, 'Could you play something for us?'], [/Not tonight|not tonight|feelings hurt/, 'Oh please, just one song.'], [60, 'Come on, play the slow one.'], [asked, 'I’d like to hear it before it goes.'], [110, 'Can I at least try it myself?'],
    [150, 'What would I have to do to hear it tonight?'],
  ] },
  { id: 'olive', is: 'says something that is nobody’s business', seed: 'p15', guess: 2, does: [
    [/hotel|Grand|tape/, 'I like that it’s not tuned. It sounds like people.'], [40, 'I was in rehab last year, there was one just like it in the hall.'], [62, 'Eleven weeks.'], [asked, 'I’d keep it for the Thursdays.'], [130, 'Somebody always played it at night.'],
  ] },
  { id: 'paul', is: 'hurts somebody without meaning to', seed: 'p16', guess: 5, does: [
    [/tape|hotel|Grand/, 'It’s only a piano.'], [/Walt/, 'He’s dead, he won’t mind.'], [55, 'Three songs, and you call that playing?'], [asked, 'I’d sell it tomorrow. You’re all just sentimental.'], [/angry|jokes/, 'That was stupid of me, I didn’t mean it like that.'], [140, 'I only meant that four thousand is a lot of money.'],
  ] },
];

const wordsIn = (text) => text.split(/\s+/).filter(Boolean).length;
const typing = (text) => 1.5 + 0.42 * wordsIn(text); // seconds between the cue and the last key
const STEP = 0.1;

/** One of them at the table, from the door to getting up. @returns {{play:object, opening:object, said:string[]}} said: what they really came to say */
export function sitsDown({ does, leaves = Infinity, cuts = false, seed }, { room = ROOM, books = library, seed: other, vary = [], known, most = 900 } = {}) {
  const opening = castRoom(room, books, { seed: other ?? seed, vary, known, mode: 'typed' }), play = createPlay(opening), said = [];
  let left = [...does], writing = null, sat = null;
  play.does('comes-near');
  while (!play.talk.over && play.clock < most) {
    play.advance(STEP);
    if (sat === null) { if (play.clock > 5) { play.does('sits-down'); sat = play.clock; } continue; }
    const since = play.clock - sat;
    if (since > leaves) break;
    if (writing) {
      if (play.clock < writing.done) continue;
      play.say({ ...readByRules(writing.text, play.scene).move, text: writing.text, words: count(writing.text) }); // as the town does it
      said.push(writing.text);
      writing = null;
      continue;
    }
    const last = play.events.filter(({ kind }) => kind === 'line').at(-1), heard = last && last.who !== VISITOR && play.clock > last.at + (cuts ? 0.4 * last.seconds : last.seconds) ? last : null;
    const now = left.find(([cue]) => (cue === doubted ? last?.act === 'object' && last.asks && heard : cue === asked ? play.waiting?.why === 'asked' && last?.act !== 'object' : typeof cue === 'number' ? since >= cue : heard && cue.test(heard.text)));
    if (!now) continue;
    left = left.filter((one) => one !== now);
    writing = { text: now[1], done: play.clock + (cuts ? 0.2 : typing(now[1])) };
    if (!cuts) play.breath(true);
  }
  if (!play.talk.over) play.does('gets-up');
  return { play, opening, said };
}
