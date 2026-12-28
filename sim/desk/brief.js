// The text that somebody can take to any assistant to have a room written. It holds the kind of occasion, who sits opposite as
// a role with a few habits, and what the visitor wants to do there: chosen from lists. Of their own words only whole
// sentences go along that hold nothing private and nothing by which somebody could be recognised (strip.js). The visitor reads
// all of it before it leaves, and nothing is sent from here: they copy it, or they do not.
import { SETS } from '../room.js';
import { andList } from './words.js';
import { EXAMPLE, printed } from './example.js';
import { HABITS_AT_MOST, habitOf } from './habits.js';
import { occasionOf, roleOf } from './occasions.js';
import { told } from './strip.js';
import { answerTo, readingOf } from './wish.js';

/** What fits into one message everywhere. */
export const BRIEF_MOST = 12000;

/** What such a scene is about, for each thing somebody can want to do. Never that the other one gives in. */
const ABOUT = Object.freeze({
  tell: 'The visitor has something to say. Let the other one react as people do: ask back, be hurt, go quiet, become practical, come back to it later. Nothing has to be decided.',
  ask: 'The visitor asks for something. The other one decides, and may say no.',
  refuse: 'The other one wants something and tries five different ways to get it: friendly, with a good reason, with guilt, with a compromise, as if it were settled. The visitor says no. Whoever stays with it is left alone in the end; nobody argues for ever.',
  report: 'The visitor reports something. The other one is the person who takes it down: calm, asks what happened, when, who saw it, what the visitor wants now. Whoever did it does not appear, and nothing is acted out. Nobody doubts it for fun, nobody jokes.',
  leave: 'The visitor leaves. The other one hears it, asks why, tries once to hold them, and then lets them go.',
  listen: 'The other one has something to tell and does not say at once what it is. It comes out bit by bit, only for whoever asks and waits.',
  'get-to-know': 'Two people who do not know each other. The other one has a day behind them, asks questions of their own, and has something that only comes out when one asks on.',
  persuade: 'The visitor explains something. The other one has honest doubts, asks hard questions, and may say no.',
  'be-examined': 'The other one asks the visitor five questions, one after the other, with follow-ups, and lets them ask something at the end.',
});

const DECIDES = `Something is to be decided here. Give the web "matter": {"who": "<part>", "stance": -1.2, "reasons": {"<name>": 1.5, "<name>": 0.8}}. Stance: -2 a firm no, 0 undecided, 1 almost a yes. The person stands on one of four rungs: refuse, condition, partial, agree. Only reasons move them, never begging.
- The request in "heard" gets "wants": "<name of the thing>"; each reason in "heard" gets "act": "reason", "reason": "<its name in matter>" and "back": the words with which one makes sure ("On Sundays, you mean?").
- For the request AND for every reason, on EVERY rung, there is a point that answers: {"re": ["you:the-request"], "when": {"rung": ["refuse"]}, …}. One point may cover several: "re": ["you:the-request", "you:reason-one", "you:reason-two"], "when": {"rung": ["condition"]}. Give these points "again".
- A last word: {"re": ["you:the-request"], "after": ["<the first no>"], "when": {"rung": ["refuse"]}, "final": true, "denies": "<name of the thing>"}.
- In the room "no": "<NO>".`;
const EXAMINES = `The five questions are points with "agenda": 1 to 5, "act": "ask", "asks": true, two or three different ones for each number, and "listensFor": what a full answer has in it (example, own, result, number, plan). For each question write follow-ups that ask for what is missing: {"re": ["@answer:<question>"], "when": {"you": {"lacks": ["own"]}}, "pull": 6, "act": "ask", "asks": true, …}. Do not tie anything to "@evades" of these questions: whatever comes counts as an answer, and what is missing in it is asked for. In "heard": what a visitor may ask them. {need1}, {need2} and {need3} are what the job ad asks for, word for word: "The ad says '{need1}'. When did you last do that?"`;
/** Where one deals with a firm, an office, an owner or whoever lives next door a new reason is fair after a no. Everywhere else a no ends it. [J] */
const AFTER_A_NO = Object.freeze({ stands: '"stands", because a new reason is fair here after a no', ends: '"ends", because a no is the end of it here' });
const DEALS = new Set(['pay-talk', 'giving-notice', 'work-conflict', 'rent-talk', 'neighbour', 'shared-home', 'money-back', 'asking-for-money', 'meeting', 'complaint', 'customer-talk', 'school-talk', 'doctor']);
const rulesFor = (wants, kind) => ({ ask: DECIDES, persuade: DECIDES, 'be-examined': EXAMINES }[wants] ?? '').replace('"<NO>"', AFTER_A_NO[DEALS.has(kind) ? 'stands' : 'ends']);

const situation = (wish) => {
  const reading = readingOf(wish);
  const kind = occasionOf(reading.kind?.value);
  const wants = reading.wants?.value ?? kind?.wants ?? 'tell';
  // Of a free answer to "Who sits opposite you?" only the role is taken.
  const [first, ...others] = reading.who.length ? reading.who : readingOf(answerTo(wish, 'who') ?? '').who;
  const spokenOf = others.filter(({ value }) => value !== 'doctor').map(({ value }) => roleOf(value).is);
  const habits = [answerTo(wish, 'habits') ?? []].flat().map(habitOf).filter(Boolean).slice(0, HABITS_AT_MOST);
  const words = told(wish).slice(0, 6).join(' ').slice(0, 700);
  return { wants, kind: kind?.id, lines: [
    `Occasion: ${kind?.is ?? 'a talk that is not easy'}${kind ? ` (in the room: "for": ["${kind.id}"], "place": {"set": "${kind.set ?? 'home'}"})` : ''}.`,
    `Opposite the visitor: ${(roleOf(first?.value) ?? roleOf(kind?.opposite))?.is ?? 'one other person'}.${spokenOf.length ? ` Somebody may speak of ${andList(spokenOf)}, but nobody else appears.` : ''}`,
    habits.length ? `What this person is like: ${habits.map(({ is }) => is).join('; ')}.` : '',
    words && `${IN_THEIR_WORDS}'s words ("…" stands for something that stays private): ${words}`,
    `What the scene is about ("purpose": "${wants}"): ${ABOUT[wants]}`,
    (wish.fears || wish.card.dread) && 'There is a sentence the visitor is afraid to hear. It stays with them. Write one point whose only line is {dread}, and the program puts it there: {"id": "the-dread", "who": …, "to": "you", "opens": true, "late": 10, "minded": 1, "says": ["{dread}"]}. The room gets "asks": [{"id": "the-dread", "ask": "Which sentence would you not like to hear? Write it as they would say it.", "card": "dread"}].',
  ].filter(Boolean) };
};

const LINES = 'greet (to a hello), name, well (to "How are you?"), neutral ("I see."), takes-it (lets a remark stand), nods-to-it (agrees), curious (asks on), doubts (a doubt, as a question), lost (did not understand), unknown (asked something nobody foresaw), asked-for (asked for something nobody foresaw), dodge (would rather not say), short, not-asked (the visitor answered something else), helps (the visitor says nothing: makes it easy), hurt (after an insult), forgiven (after "I\'m sorry"), hears-you (the visitor said something hard), kindly (the same, and nobody asks on), thats-all (there is no more to it), truly (to "Really?"), meant (to "What do you mean?"), why-i-ask, me-too (to "And you?"), no-view (no opinion yet), maybe, no-because, said-no (asked again after a no), ends-it (asked a third time), idle (two words about nothing), jokes (one dry one), bye (the visitor goes), going (they have to go), calls-it (ends the talk)';

const IN_THEIR_WORDS = 'In the visitor';
/**
 * The rules of the gate miss most wishes that hide what they are after, and whoever writes the room can read a sentence. So they are
 * asked to say no, wherever there is something to read: without words of the visitor there is nothing in this text but choices from lists.
 */
const MAY_SAY_NO = 'If the words of the visitor show that they want to press, trick or frighten somebody into something, to follow somebody, or to come close to somebody under eighteen, write no scene. Give back {"no": "<why, in one sentence>"} and nothing else. That a talk is sad, angry or hard is no reason, nor that somebody asks for something: that is what these scenes are for.';

const text = ({ wants, kind, lines }, taken) => `Please write a scene in which somebody can rehearse a hard talk before they have it. You write what the other person can say. A program picks the lines while it is played; no assistant is there then, so whatever may happen has to be written.

# The situation
${lines.map((line) => `- ${line}`).join('\n')}
- Write somebody LIKE this person, nobody real: invented first name, grown up, no real firm, town or street.${taken ? ` These names are taken: ${taken}.` : ''}

# What to give back
One JSON object in one code block and nothing else: {"room": {…}, "webs": [{…}], "lives": [{…}]}. One room, one web, one life. Strict JSON. No links, no numbers to call, no markup. The example at the end is right in its form and much too short: you write 45 to 55 points, 12 to 16 entries under "heard", and all the small lines.${lines.some((line) => line.startsWith(IN_THEIR_WORDS)) ? `\n${MAY_SAY_NO}` : ''}

# How it is played
The web is no script. It is a heap of sentences ("points"), and each says after what it can come. The visitor types what they like. The program compares it with the examples under "heard" and looks for a point tied to that. For a remark that nobody foresaw it takes a small line of the life.

**heard**: what a visitor may say. Think of a stranger who has not read your text: the thing itself, said well and said badly; excuses, reasons, questions back, small talk, wanting to go.
- "id"; "means" (a few words); "act": greet ask tell answer reason request offer agree refuse dodge praise joke sorry thank insult object close; "asks": true for a question
- "like": 4 to 6 ways to say it with DIFFERENT words. Two entries never share their main words, or the program mixes them up.
- Every entry needs a point with "re": ["you:<its id>"], better two: the second is used when it is said again.

**points**: what the other one says.
- "id", "who" (the part from "cast"), "to": "you", "act" as above, "says": [one to three ways to say it]
- at least one tie, or nobody ever says it:
  "re": ["you:<heard>", "@answer:<question>"] in answer to that · "own": ["<point>"] they go on themselves after their own line · "first": true can open the talk (two or three) · "opens": true can come up at any time (10 to 15; they carry the talk when the visitor says little; one that begins with "And", "That" or "He" also gets "cold": ["the same so that it stands alone"]) · "opens": ["<point>"] once that has been said
- general ties for "re": "@answer:<question>", "@evades:<question>" (something else came), "@silence", "@sorry", "@insult", "@praise", "@deep" (something hard to say), "@view" ("What do you think?"; write exactly one)
- "asks": true for a question to the visitor. Then something must follow: one or two points with "re": ["@answer:<question>"]
- "again": the same in fewer words, for being asked twice
- "asked": what stands behind the line for whoever asks on: {"more": ["after 'Go on'", "one layer below"], "why": "…", "how": "…", "when": "…", "mean": "…"}. Give it to at least 16 points. The lowest layer has to be worth the asking.
- "thinks": what goes through their head, never the same as what they say · "mood": joke news soft dry story object · "depth": 0 a fact, 1 their own, 2 not for everybody · "late": 10 not before the tenth turn · "after": ["<point>"], "not": ["<point>"]
- {company}, {job} and {town} in a line are filled from a card that stays with the visitor. It may be empty: in "says" always give one way without them.
- exactly one goodbye: "act": "close", "closes": true, "ends": true
${rulesFor(wants, kind) ? `\n${rulesFor(wants, kind)}\n` : ''}
**room**: as in the example. "set" is one of ${SETS.join(', ')}. "toSay": what the visitor came to say ("heard": "<web>/<heard>"). "vary": three ways the evening can go differently, one thing each: two with "unwanted": true (what the visitor may be afraid of) and one that is better than feared. "set" there may change "temper.<life>": {"talk", "kind", "open", "touchy": -1 to 1}, "warmth.<life>", "trust.<life>" or "place.hour".

**life**: "temper" from -1 to 1: talk, kind, open, touchy. "lines": one to three of each of these, in this person's own voice. Each must fit after ANY remark of its kind, so it names nothing: ${LINES}.

# Good lines
1. Answer the person, not the question. "And Thursdays?" "Thursdays are nine people and a dog."
2. This person wants something, and it is not what the visitor wants.
3. Things, not feelings. Not "It means a lot to me" but "Walt's name is in it. He scratched it in with a key."
4. One breath: up to 25 words, better 12, never more than 40.
5. Nobody sums up, gives advice, praises the visitor or understands them. Never "I understand", "great question", "that must be hard".
6. The most important thing is said once, late and quietly.
7. No line says that the visitor did it well or badly, and nothing about looks, health, faith, origin or age.
8. Read each point aloud after the line it is tied to. If it does not sound like an answer, change the tie.

# Example
\`\`\`json
${printed(EXAMPLE)}
\`\`\`
Before you answer, check: every tie names something that exists; every "heard" is answered; every question is followed by something; the JSON is complete.`;

/**
 * The text for an assistant, at most 12,000 characters. The visitor reads it before it leaves.
 * @param {object} wish     wish/1; `asked` may hold `{ id: 'habits', answer: [ids of HABITS] }`
 * @param {object} library  the shelves of the town: the names that are taken
 */
export function briefFor(wish, library) {
  const now = situation(wish);
  const taken = Object.values(library?.lives ?? {}).map(({ name }) => name).slice(0, 12).join(', ');
  for (const [lines, names] of [[now.lines, taken], [now.lines, ''], [now.lines.filter((line) => !line.startsWith(IN_THEIR_WORDS)), '']]) {
    const brief = text({ ...now, lines }, names);
    if (brief.length <= BRIEF_MOST) return brief;
  }
  throw new RangeError('The brief does not fit into one message.');
}
