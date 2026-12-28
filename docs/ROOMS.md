# Rooms: how a situation is written, checked and played

A room is a place in the town where something can be tried out: four people at a table, a hiring talk, a first evening, a father who has to be told something. It is made of a few text files. Nobody has to know the engine to write one; an assistant can write one from this page. A program checks every file and says in plain words what is wrong and what to do about it.

Read the [fictional biographies](../sim/content/lives) before writing dialogue for a resident.

- Part 1 is for whoever **writes** rooms, person or assistant.
- Part 2 lists **every field**.
- Part 3 is for whoever builds **pages** that play a room.

Three rules stand above everything else.

1. **People write the words, code decides what happens.** Whether somebody gives in, who speaks next, what follows from a remark: that is code (`sim/`), the same for everybody. A language model decides nothing. If the visitor has switched one on, it lends a person its voice for one line, where nothing that was written fits; and nobody can be talked into anything by begging.
2. **Rooms travel, people stay.** A room file never holds anything about the person who plays it. Everybody in it is invented and grown up. What the visitor brings (a name, a town, a company) is a handful of words on a card that stays on their computer.
3. **Nobody in a room is an assistant.** They have a day behind them, they want something, and they do not explain themselves.

---

# Part 1: Writing

## The six kinds of file

| File | Folder in `sim/content/` | What it is |
|---|---|---|
| `life/1` | `lives/` | an invented person: temper, short words, how they say the small things, what they know about their own life |
| `web/1` | `webs/` | one subject: everything that can be said about it, and what follows from what |
| `said/1` | `said/` | a collection of ways in which visitors would say what can be meant. By these the program understands them |
| `manner/1` | `manners/` | a way of talking that belongs to nobody yet (dry, warm, brisk), for people made up for one room |
| `room/1` | `rooms/` | who sits where, which subjects, what is at stake, what may vary |
| `common.json`, `moments.json` | | greetings, thanks, goodbyes, the questions that anybody can be asked; the small moments a coin can throw in. One of each, for all rooms |

```bash
node tools/check-content.mjs --list --weak
```

checks everything, tries it out a few hundred times and writes `library.js`, the list of what there is.

```bash
node tools/room.mjs a-weekday-at-ines                       # you sit there; type what you say
node tools/room.mjs a-weekday-at-ines --alone 1,2,3 --why   # evenings in which nobody interrupts, with the reason for every line
node tools/room.mjs a-weekday-at-ines --guest 1,2,3         # evenings with a guest who takes part
node tools/room.mjs a-weekday-at-ines --try remarks.txt     # every remark in the file by itself: how it was read, what came back
node tools/room.mjs a-weekday-at-ines --measure 100         # how long it lasts, who speaks how much
```

plays a room, or a single web at a plain table. `--vary loud`, `--part 2`, `--card "company=Acme; job=welder"` and `--thoughts` do what they say.

## A web is not a script

A script says what comes next. A web says **what can follow from what**, and every evening finds its own way through. It is a heap of sentences ("points"). Each belongs to one person and names the sentences after which it would sound natural:

```json
{"id": "how-much", "who": "plumber", "act": "ask", "asks": true, "to": "host", "re": ["the-grand", "go-to-die"], "says": ["What are they paying?", "How much?"]},
{"id": "the-price", "who": "host", "act": "answer", "re": ["how-much"], "says": ["Four thousand two hundred. And they carry it."]},
{"id": "his-glasses", "who": "plumber", "act": "joke", "mood": "joke", "re": ["the-price"], "says": ["For that? Take it before he gets his glasses fixed."]},
{"id": "worth-twice", "who": "player", "act": "object", "re": ["the-price", "his-glasses"], "says": ["It's worth twice that, and he knows it. That's why he measured it twice."]}
```

**The test for `re`:** read the two sentences aloud, one after the other. If the second sounds like an answer to the first, tie it. If it needs a sentence in between, do not. Tie each point to one to four others; a heap where everything hangs on everything sounds like a radio between stations.

## Ten rules for sentences

| | Not this | This |
|---|---|---|
| **1. Answer the person, not the question.** | "How do you feel about Thursdays?" "I'm sad, because I love playing." | "And Thursdays?" "Thursdays are nine people and a dog." |
| **2. Somebody wants something, and somebody else wants something else.** | Four people agree that music matters. | One needs a cold room. One would lose the piano. One counts. One thinks of a dead husband. |
| **3. Things, not feelings.** | "It means a lot to me." | "Walt's name is in it. He scratched it in with a post office key." |
| **4. One thought, one breath.** Up to 25 words, better 12. | "Well, I think that on the one hand the hotel pays well, but on the other hand…" | "Four thousand two hundred. And they carry it." |
| **5. Leave out what everybody at the table knows.** | "As you know, I have run this bar for thirty years." | "You told me it had one more summer." |
| **6. Nobody sums up, advises or understands.** | "It sounds like you're feeling torn." | "You'd have cried into the peanuts." |
| **7. A joke is dry and has a victim: a thing, or whoever tells it.** | "Haha, that's so funny!" | "Two of them were waiting for the bus." |
| **8. Every voice can be told from the others without a name.** | Everybody says "Well, you know". | One counts, one says "love", one turns everything into a joke because he is angry. |
| **9. The most important thing is said once, late, and quietly.** | It is explained in the first minute. | "I know. I leave the heating on." |
| **10. What somebody thinks is something else than what they say.** `thinks` | says "It's fine.", thinks "It's fine." | says "I'm not angry. I'm making jokes.", thinks "Not mine. It isn't mine." |

The checker refuses the sentences by which one hears a program ("I understand how you feel", "great question", "safe space"), links, little pictures, and anything longer than forty words.

## What the visitor can say

`heard` lists what somebody might say to this subject: **twenty to thirty meanings**, each with **six to ten examples that differ in their words**, not in their punctuation. Every one needs an answer; two or three answers from people who take different sides are better, because then it matters what one says.

```json
{"id": "sell-it", "act": "tell", "means": "thinks the piano should be sold", "like": ["Sell it.", "Take the money.", "It's only a piano.", "I'd let it go."], "pleases": ["plumber"], "offends": ["player"]}
```

Ask yourself what a stranger would say here who has not read your web. Write that down, not what your best answer needs. What nobody foresaw is caught by the general lines ("Is that so. Since when?"), and a web that needs them often is not finished.

**How a remark is understood.** No list of key words. Two judges hear it: one finds the nearest of all written examples, the other has learned from all of them together which words speak for which meaning. It learns on the visitor's computer in the first seconds of an evening, only from invented examples, never from a visitor. What both find likely counts; what they do not agree on is taken as "something else", and then nobody is moved. So a meaning is understood as well as its examples are different: short and long, polite and rude, asked and told, with a slip of the pen.

**The collection** (`said/<id of the web>.json`) gives each meaning at least twenty more ways, written by somebody who has *not* seen the answers and thinks of ten very different people. It also has a list `nothing`: forty remarks or more that use the same words and mean nothing that was foreseen ("My cousin tunes pianos", "Is that your umbrella?"). Without it the program hears a meaning in everything.

```json
{"format": "said/1", "id": "the-old-piano", "language": "en", "invented": true, "said": {"sell-it": ["take the money and run", "I'd have it out of here by Friday.", "Four thousand? For that? Shake his hand!"]}, "nothing": ["My cousin tunes pianos.", "Is the stool taken?"]}
```

A sentence that could mean two things stands in neither. Whoever only asks on ("How come?") says nothing about your subject; such remarks do not belong here.

## Questions that anybody can be asked

Strangers do not only ask about your subject. They ask what somebody does for a living, whether they are married, whether they come here often. `common.json` has a list of these questions (`questions`), with all the ways to ask them. A person answers one of them by having something under the same id in `knows`, **without `like`**:

```json
"knows": [{"id": "pets", "says": ["A cat. She works here, I only pay her."], "asked": {"more": "Invoice. Because she comes at the end of the month."}}, {"id": "age", "trust": 3.2, "dodge": ["Old enough to have thrown you out twice."], "says": ["Fifty-nine. Sixty in March, and nobody mentions it."]}]
```

The list: `job` `how-long` `like-it` `how-began` `before` `hardest` `best-part` `something-else` `money` · `from` `home` `childhood` `learned` `age` · `married` `last-one` `looking-for` `children` `family` `pets` · `free-time` `music` `reading` `food` `drink` `travel` `sport` · `here-often` `today` `weekend` `all-right` · `happy` `afraid` `proud` `regret` `dream` `secret` `what-like` · `know-each-other` `of-me` `flirts`.

- Whoever has no answer says that they would rather not, or do not know. The checker lists what is missing. A person of the town answers all of them; somebody made up for one room those that fit there.
- **How much trust it takes.** People sit down with about 2.5, and a question to somebody by name adds a quarter before they answer. What needs less than 2.9 is therefore told at the first asking; what should take a while needs 3.2 or more.
- Not every answer is a fact. "Are you happy?" gets a thing, a joke or a no, as from anybody else.
- `of-me` is what they think of the visitor: write it for whoever they like (`"trust": 3`) and for whoever they do not yet (`dodge`). It never judges a person, it says what one has noticed: "You look at the door a lot."
- **What they think of each other** stands under `others`: `"others": {"tobin": "He's sold that piano three times this month, in his head."}`. "What do you think of Tobin?" is answered by it; "What does Tobin do?" asks Tobin.
- "Are you real?" and "Are you a machine?" are always answered honestly, each in their own words: `written` ("No. Somebody wrote me.") and `machine` ("Yes. A program."). True in every case, also when a language model has a hand in it. No joke in which the truth gets lost.

## What stands behind a line

Good listeners rarely bring a subject of their own. They say "Why?", "And then?", "Really?", "What about you?" The program hears by itself that somebody asks on, and about which line: the answer they have just been given, if there is more of it, also when the others have gone on talking; else what was said last. Such remarks do not belong under `heard`. What comes back stands under `asked` of the line itself:

```json
{"id": "the-school", "who": "player", "act": "offer", "re": ["last-jar", "go-to-die"], "says": ["The school has a room for it. A proper one, with a window."], "asked": {
  "more": ["They've painted the music room yellow. There's a corner by the window, and it's exactly as long as a piano.", {"says": "I've measured it. In August. So I'm no better than the man from the hotel.", "depth": 1, "mood": "soft"}],
  "why": "Four of them mean it. One of the four is better than I was, annoyingly."
}}
```

- `more` is what comes after "Go on.", "Really?", "What was that like?": up to five layers, one below the other. **The lowest one has to be worth the asking**: something that nobody hears who only waits for their own turn to speak.
- `why`, `how`, `who`, `when`, `where`, `mean` answer that one question. Write those that a line makes one curious about, not all of them.
- A layer is a line like any other: a text, or `{"says": …}` with `mood`, `depth`, `thinks`, `when`, and an `asked` of its own.
- Behind a question to the visitor, `why` answers "Why do you ask?" (the question still stands afterwards), and `you` is what the asker says when they get their question back: `"you": "Me? I turned the pages, love."`
- **At least 30 of 100 lines** have something behind them. Where nothing is written, people say "There's not much more to it", and whoever listens best gets the least.
- Everybody gets one line per web for "What do you think?": `"re": ["@view"]`. It says what they really think of the matter, not what the matter is.

When one of your people asks the visitor something, write what follows from the answer: `"re": ["@answer:do-you-play"]`. If yes and no lead to different places, say so: `"yes": "i-play", "no": "i-dont-play"`.

## How much one has to write

Measured on the first web: 119 points last 1.9 minutes among the four people themselves and 3.9 minutes with a guest who takes part. On a third evening 62 of 100 lines have been heard before.

| For | Write |
|---|---|
| one subject at a table of four | 100 to 120 points, at least 60 of them not waiting for the visitor |
| ten minutes at that table | five or six subjects |
| the ways to say it, for one subject | at least 20 for each meaning, and 40 remarks that mean nothing |
| a talk between two, ten minutes | 90 to 130 points, and three variants for whatever comes in every play |
| a hiring talk of five questions | 5 places on the list with two or three questions each, and three follow-ups for each question |
| a person of the town | 50 kinds of small lines, all 42 answers to what anybody can be asked, one thing about each of the others, and what else only they know |

One good subject beats three thin ones. If there is only enough for four minutes, the room says that it lasts four minutes.

## Something is to be decided

Give the web a `matter`: who decides, where they stand before anybody has said a word, and **which reasons count for them**, with their weight. The visitor does not see the list.

```json
"matter": {"who": "father", "stance": -1.6, "reasons": {"somebody-else-can-run-it": 1.8, "i-would-close-it": 1.4, "you-taught-me": 0.8}}
```

Where the person stands has four rungs: `refuse`, `condition`, `partial`, `agree`. Reasons move them up, at most one rung per turn; pushing, insults and begging do not. Every rung needs its own answer to the request and to every reason (`"when": {"rung": ["condition"]}`), and other words for being asked again (`again`).

- One part of an evening holds one decision: that of the first web in its list that has a `matter`.
- `stance`: −2 is a firm no, −1 a no with an open ear, 0 undecided, 1 a yes that wants to be asked.
- A reason of 2 is strong, 1 counts, 0.5 is polite. Two strong ones should lift a firm no by one rung, three by two.
- What somebody can ask for has `"wants": "key"`. A last word has `"final": true, "denies": "key"`; from then on asking for the same is pushing.
- In the room, `"no": "ends"` makes every further word on it pushing (a date, a goodbye). `"no": "stands"` lets one new reason be fair (pay, a favour).

## Whether somebody would like to see you again

A `wish` is drawn before the first word and hardly moved by the talk, as in life: `"wish": {"who": "other", "base": 0.43}`. A better talk lifts 43 of 100 to about 53, never above 62. The answers depend on it: `"when": {"wish": [0, 9]}` for yes and `[-9, 0]` for no. As soon as somebody has said a line that hangs on the wish, they stay on that side for the rest of the evening: nobody takes back a no, and nobody a yes. Whatever can be asked for needs an answer on both sides, each with an `again`, because people ask twice. No page and no line may say what somebody "is worth" or that a sentence "works".

## A list of questions

Points with `agenda: 1, 2, 3…` are asked in that order, one of each number. `listensFor` says what a full answer has in it (`example`, `own`, `result`, `number`, `plan`), and a follow-up asks for what was missing. A question for the very words that somebody said ("What did you say to them first?") has `"listensFor": ["words"]`: then "Sorry about the lift." is a quotation and no apology.

```json
{"id": "a-mistake", "who": "asks", "to": "you", "act": "ask", "asks": true, "agenda": 2, "listensFor": ["example", "own", "result"], "says": ["Tell me about something that went wrong."]},
{"id": "your-part", "who": "asks", "to": "you", "act": "ask", "asks": true, "re": ["@answer:a-mistake"], "when": {"you": {"lacks": ["own"]}}, "pull": 6, "says": ["And what was your part in it?"]}
```

Whoever has got everything they listened for does not ask on: after a full answer nobody says "How do you mean?", and otherwise not twice within eight turns.

A point with `closes` ends the list; with `"ends": true` these are the last words, and the talk is over after them. They are heard to their end, and then it is quiet for a moment, as long as after any other line (between two seven seconds). So a last line may be one that wants an answer ("Good night. Ring me."): what the visitor says to it stands there. A goodbye, thanks and whatever nobody has an answer of their own to need no reply. A question that somebody has an answer to is still answered, and then it is over; so think of what somebody may ask at the door. An ending comes when the list has been gone through, when the time of the part (`seconds`) is over, or when nobody has anything left to say; as long as a subject has an end of its own, nobody uses the one that everybody has (`calls-it`). An ending may be a few lines that hang on each other by `re` ("Whose round is it?" – "Yours." – "It was mine last time." – "It wasn't."): it is said to its last line, and taken up again when the visitor says something into it. Between two, what has to follow hangs on it twice, or it is lost when the visitor speaks first:

```json
{"id": "the-bill", "who": "asks", "to": "you", "act": "request", "closes": true, "says": ["I should get the bill."]},
{"id": "by-the-lock", "who": "asks", "to": "you", "act": "close", "own": ["the-bill"], "opens": ["the-bill"], "ends": true, "says": ["There is a place by the lock. I am only mentioning it."]}
```

**Between two** nobody takes the word away. What somebody goes on to say (`own`) is therefore always said, before a new question or another side of the subject begins. What may stay unsaid gets a `chance` or a `minded` below 1.

## Secrets

What somebody keeps to themselves stands under `secrets` with the words by which one would notice it, and in the points that may give it away only with trust: `"when": {"trust": [3, 4]}`. The checker looks for these words everywhere else. If it belongs to a person of the town, it also stands in their file (`actor.kept`, below), so that it is safe in every room.

The `words` under `kept` are looked for in every line, in every layer behind a line and in every thought: in each web in which this person has a part, and in the files of those who have something to say about them. They may stand only

- in **the line that tells it**. It sets the note: `"notes": "dog-is-out"`;
- in a line that **waits for the note**: `"when": {"notes": ["dog-is-out"]}`, or `"when": {"before": ["dog-is-out"]}` if it must have been told on an earlier evening;
- in a line that **can only follow** one of these: all of its `re`, `own` or `opens`, or its `after`, name such a line.

In `lines`, `touch` and `reacts` they never stand, because those come on any evening. An answer under `knows` may tell a secret if it has a `trust`, a `dodge` that gives nothing away, and the `notes`. So choose words that nobody needs for anything else: "in my van", not "dog".

A note has one owner: the web, or the person, where it is told. All others only read it.

## Whoever lends a person their voice

What visitors say cannot all be foreseen. Whoever wants to may let a language model help: on their own computer, or with a key of their own. It is off until they switch it on, and every room has to be good without it. The program still decides who answers, how they feel and what may be told. The model does one thing: it picks the written reply that fits these words, or it writes one line of its own for the person who would answer. Such a line moves nobody and settles nothing.

It knows what stands here and nothing else. So this is written for an actor who steps in an hour before the play:

```json
"actor": {
  "talks": "Three to eight words. Prices, parts, whether it leaks. When somebody says something hard he offers to carry something. Never the word feel.",
  "known": ["A daughter, Anya, who builds bridges in Canada; they talk on Sundays, mostly about bolts.", "Can cook one thing, lentils.", "Cannot stand a crooked shelf."],
  "avoids": "His brother: then he names a price.",
  "sounds": ["If it was a boat I wouldn't get in.", "Give it ten minutes. Nobody stays neutral in here.", "That radiator's knocking. Needs bleeding.", "You've never held a screwdriver, have you.", "Toss one."],
  "kept": [{"note": "dog-is-out", "is": "The dog has slept in his van since Sunday.", "words": ["in my van", "in the van", "the heater on"]}]
}
```

- `talks`: how long, about what, what they never say. Not what they are like, but what one hears.
- `known`: three to twelve facts that everybody at the table may know. Only what stands here (and in the web) can be said; asked for anything else, they leave it open.
- `avoids`: what they would rather not talk about, and **what they do instead**.
- `sounds`: five to ten typical lines, as different from each other as possible. One with a number or a day in it is left out: it could tell a price before its time.
- `kept`: secrets. **They never go to the model at all**; it cannot give away what it does not know. The program looks for the `words` in what comes back, and near a secret only written lines are allowed. `note` is the note that is set when it has been told; from then on it is no secret.

For the same reason a web has `known` (what everybody at the table knows about the matter) and `undecided` (what nobody may settle: "What happens to the piano is not settled tonight."), and a room has `place.about` (where they sit, what one sees and hears, what kind of day it is).

## The room

```json
{
  "format": "room/1", "id": "a-weekday-at-ines", "title": "A weekday evening at Ines's", "invented": true, "purpose": "get-to-know",
  "about": "Four people who have known each other for years, one table, one free chair.",
  "you": {"seat": "the chair by the wall", "role": "somebody new in town", "task": "Sit down with them. Nobody has to impress anybody."},
  "place": {"set": "bar", "hour": 21, "noise": 0.2},
  "people": ["ines", "tobin", "margo", "sunil"],
  "cast": {"the-old-piano": {"host": "ines", "player": "tobin", "widow": "margo", "plumber": "sunil"}},
  "parts": [
    {"webs": ["the-old-piano", "the-broken-bus"], "begins": "the-old-piano", "seconds": 420},
    {"webs": ["the-old-piano", "who-gets-the-dog"], "seconds": 420, "cut": {"text": "Two rounds later.", "hour": 22}}
  ],
  "no": "stands", "moments": [{"id": "doubted", "times": 2, "plain": true}, {"id": "teased", "times": 1, "plain": true}],
  "vary": [{"id": "loud", "title": "The bar is full", "set": {"place.noise": 0.8}}]
}
```

- **Parts** are scenes of one evening. Between them there is a cut; everybody remembers what was said. A part that another one follows ends like a scene in a film: once its `seconds` are over, nothing that was said waits for an answer and the last hard word is twelve seconds old, there is a short quiet moment, in which the visitor may still begin, and then the cut. It looks for such a place for a minute at most. Nobody says good night there. If a scene shall end with a certain line, give one of its webs a point with `closes`; it never comes into an open question, or while something hard to say still hangs over the table. In the second half of such a part nobody talks about the weather: when there is no more to say, the scene ends. Three parts of 420, 360 and 300 seconds are an evening of about 11 minutes if the visitor says nothing and of 14 to 19 if they join in.
- **One subject after the other.** `begins` names the subject with which a part starts. The others sleep until somebody says one of their `first` points, and the longer the talk has stayed with one subject, the likelier that is: each gets its share of the part (`seconds` divided by the number of webs). So a `first` point needs `cold` words that stand on their own; they come in the middle of an evening, after something quite different. What is marked `"opens": true` is one more side of a subject and comes only once it has been begun. The visitor can wake a sleeping subject by calling it by its name (`it`). What has been begun may come up again later, in the next part too. Nobody begins with something else while a question waits for its answer, and a new subject has its first four lines to itself.
- **What the visitor sets off by coming or going.** A `first` point with `"re": ["@sits-down"]` may begin its subject the moment they sit down. And a web in which nobody begins, whose points hang on `"@leaves"`, is what the others say about somebody who has just gone: after the goodbye, after the door, for as long as the room `lingers` (seconds in which one still hears them). There `"when": {"said": [0, 0]}` is somebody who has not said a word, and `warmth` how the speaker came to like them.
- **What only holds if the visitor has allowed it.** A note under `given` that is `false` in the file can be switched on for one play, with a word on the card: `"given": {"something-was-on": false}`, and then `"when": {"notes": ["something-was-on"]}`, `"says": ["And {thing}? That was today."]`.
- **called**: what the real talk is called for which one practises here, as somebody would say it in the middle of a sentence: `"called": "the interview"`, at most four words, with the article. Whoever has given a day for it is asked at the round table: "How did you get on with the interview, love?" In a room without it they say "You had something on."
- **vary**: the same room, one thing different. Only what changes what happens: louder, later, one person less, a colder start. Paint is no variation. A variation with `"unwanted": true` is something the visitor may be afraid of ("He goes quiet"). They are asked which one they do *not* want, and may play that one. Whoever only rehearses the good ending has rehearsed nothing; so a hard talk has three of them, and at least one that turns out better than feared ("He is relieved").
- **Another evening.** A variation with `"evening": true` is the evening for whoever comes back: the same people, with `parts` of its own in `set` and other subjects in them. The page plays the one that the visitor has not heard yet, and once they know all of them, the one that is longest ago. What came out on the others is still known then (`notes`), and a line they have heard comes again only when nothing fresh is left to say (`known`). A room to which one comes for the company needs at least two evenings; a hard talk needs none.
- **given**: what is so from the first word, `{"goes-quiet": true}`. Points ask for it with `"when": {"notes": ["goes-quiet"]}`, a variation switches it: `"set": {"given.goes-quiet": true}`.
- **temper**: how somebody is on this evening, on top of how they are: `{"anselm": {"talk": -1}}`, in a variation `"temper.anselm": {"talk": -1}`.
- **guess**: one question at the door about something that can be counted afterwards: `[{"count": "quiet-after", "ask": "After how many minutes will you have nothing left to say?", "short": "Quiet after how many minutes?"}]`. `short` is for the one line beside the chair, after "Guess:" and before the keys, so at most 32 characters. The sheet puts the two numbers side by side. Never ask how well it will go. A table to which one comes for the company (`get-to-know`) needs no guess of its own: there the page asks by turns how many of ten things said will be the visitor's, how many questions they will ask, and after how many minutes they will have nothing left to say. What can be counted: `yours-of-ten` (of ten lines, how many are the visitor's), `openings` (moments in which one could have got in; a quarter of an hour at a table has about ninety, so only for a room of a few minutes), `quiet-after` (minutes), `questions`, `ends` (of the stories one was asked for, how many had an end), `words-before` (words before one had said what one came to say; needs `toSay`), `told` (needs `toKnow`), `sorry`, and only for plays that are spoken `longest-silence` (seconds). Ask for the one that the visitor is most likely to be wrong about.
- **asks**: at most three questions before the visitor walks in, and only if the answer changes the room. `{"id": "how-far", "ask": "How do they feel about you?", "choices": [{"id": "liked", "says": "They called back at once", "set": {"warmth.ada": 0.2}}]}`, or something for the card: `{"id": "which", "ask": "Which company is it?", "card": "company"}`; then lines may say `{company}`. A whole sentence can be asked for as well: `{"id": "fear", "ask": "Which question do you not want to be asked?", "card": "dread"}`; then one point says nothing but `{dread}`, once, late, at a moment nobody knows (`"minded": 1, "late": 14`). Whether it waits for an answer depends on the sentence: only a question does.
- **toSay**: what the visitor came to say, `[{"heard": "the-bakery/not-taking-over", "is": "that you will not take over the bakery"}]`. If it was never said, the sheet afterwards begins with that.
- **toKnow**: what the others need to know, whether they ask for it or not: `[{"who": "father", "is": "who opens on Saturday", "heard": ["the-bakery/somebody-else-opens", "the-bakery/nobody-opens"], "asked": ["the-bakery/and-saturday"]}]`. `heard` are the remarks of the visitor that tell it, `asked` the lines with which somebody asks for it. Afterwards the sheet says who is still waiting for what.
- **moments**: a small thing the room does to the visitor, and its quiet twin; a coin decides which of the two comes. That is how the town finds out something about a person that is not luck. One per room is enough. None comes after something that was hard to say, that is nobody's business, or on which the evening hangs (`"must": true` in `heard`).
- **Plain moments.** The twin is needed only while somebody has asked something about themselves; then the page puts the one moment of that question in place of what the room says here. On all other evenings a twin like "I see." would only be dull. So a room lists several moments and marks them: `[{"id": "doubted", "times": 2, "plain": true}, {"id": "teased", "times": 1, "plain": true}]`. A plain moment comes only where nobody has an answer to just these words. Of those that fit, luck takes one; and where the coin falls on the other side the evening goes on as if none had been thrown. With `after` a room narrows down after what a moment comes: `{"id": "told-personal", "times": 1, "plain": true, "after": {"marks": ["own"]}}` only after a visitor has told something of their own. `after` holds `act`, `words` (at least so many), `asked`, `marks` (one of these) and `without` (none of these).
- **tense**: much is at stake. Then people ask back once at most when they did not understand, instead of twice in a row.
- **after**: the room that follows another day. `{"room": "the-day-after", "says": "The next day"}`

## Having a room written by an assistant

Give any assistant this page, say what lies ahead, and let it write one web and one room (and a person, if none of the town fits). Then:

```bash
node tools/check-content.mjs --only my-room --weak
```

and hand back what it says, until nothing is wrong. Read three evenings aloud. What makes you wince is not finished, whatever the checker says.

The desk at `internet://home/rooms` does the same without a command: it gives out the text for the assistant, with none of the details that somebody could be recognised by, takes the answer in, checks it and plays it. The answer is one JSON with everything in it: `{"room": {…}, "webs": [{…}], "lives": [{…}]}`.

What an assistant gets wrong most often. The checker does not see all of it:

- **`says` of a point is a list**, even with one sentence in it. A bare text there is the name of a small line that everybody has.
- **Two entries under `heard` must not share their main words.** Bad: "I can't pay that." and "I can't pay that much.": whoever says one is heard as the other. Good: "I can't pay that." and "What would I get for it?"
- **A talk without numbered questions needs an end of its own**: one point with `"act": "close", "closes": true, "ends": true`. Without it, it ends in a line that everybody has.
- **`@evades:…` never comes** for a question with `listensFor`.
- **Between two people** `seat`, `joined`, `round`, `cheers`, `drink`, `teases` and `praises-you` can be left out. The checker misses them all the same; there that is a weak finding.
- **For a talk of about four minutes**: 45 to 55 points, 12 to 16 entries under `heard`, 10 to 15 points with `opens: true`, an `asked` behind at least 16. With fewer it is over after two minutes.

Write **somebody like** your boss, not your boss: another name, another firm. A room with real people in it does not pass the checker, cannot be shared and does not belong into this folder.

---

# Part 2: Every field

## life/1

| Field | |
|---|---|
| `id`, `name`, `age`, `they` | `they`: she, he, they. The name is letters only |
| `invented`, `adult` | both `true`, or the file is refused |
| `language` | of webs, manners and rooms: `en` |
| `is` | a few words: "runs the bar" |
| `actor` | what somebody must know who lends them their voice: `talks`, `known`, `avoids`, `sounds`, `kept`, see Part 1 |
| `look`, `voice` | how the figure looks and sounds (`features/stage/cast.js`) |
| `temper` | numbers, most between −1 and 1. `talk` how much of the talk they take, `kind` how warmly they begin, `lead`, `open`, `touchy` how fast they are hurt; `uptake` 0 to 1 how much a reason moves them (.4), `anchor` 0 to 1 how much their first opinion holds (.7), `patience` 0 to 1 how much interest they bring (.65) |
| `reacts` | very short words by mood: `joke` "No!", `news` "Since when?", `soft`, `dry`, `story`, `object`, `any` |
| `back`, `resume` | "Mm-hm." while others speak; "Anyway." before coming back to something, each of these words once an evening |
| `lines` | their own words for the small things, by name. The checker lists what is missing; `common.json` shows when each is said |
| `touch` | what they ask when somebody tells them about `work`, `music`, `family` … (`subjects` in `common.json`). It takes the place of the general questions about this subject, so give two or three |
| `knows` | their life: `{id, like: [ways to ask], says, again, depth, mood, thinks, asked}`. `like` is left out when the id is one of the questions that anybody can be asked. `on`: the subject (`work`, `family` …), or a list of them, after which "And you?" asks for this; those questions have theirs already. With `trust: 3.2` it is told only from that trust on, before that `dodge`; `secret: true` needs a `trust`; `notes` when it tells something that somebody keeps back. `told: {"margo": ["…"]}`: what another one says about it |
| `others` | what they think of the others, by id: a line, several, or an entry like those in `knows` |

In every line, also in those of a web, `{@margo}` becomes the name, and the line is only said while Margo is there; so give one without. A line in `lines` or `touch` can have something behind it as well: `{"says": "My brother hasn't called since March.", "asked": {"why": "…"}}`. Not those with which somebody leaves.

**The small lines** (`lines`), one to three of each, in their own voice. Read each one after what stands on the right; it must be able to follow *any* remark of that kind.

| | Said |
|---|---|
| `greet`, `name`, `well`, `seat`, `just-sit` | to a hello; when asked for their name; to "How are you?"; to somebody who stands at the table; to "What do I do here?" |
| `joined` | to "Can I sit here?" from somebody who already does |
| `new`, `place` | to somebody who is new in town (a question); to somebody who likes the place |
| `bye`, `calls-it`, `going` | when the visitor goes; when they end the evening for all; when they have had enough and go themselves |
| `takes-it`, `neutral`, `nods-to-it` | to anything one has said: lets it stand; "I see."; agrees with something in it |
| `curious` | to anything one has told: asks on |
| `doubts` | to anything one has said: doubts it, as a question. It also has to fit after "I'm a nurse." and "My grandmother had one." |
| `lost`, `too-long` | did not understand (a question); after more than sixty words |
| `unknown`, `asked-for` | asked something, or for something, that nobody foresaw |
| `written`, `machine` | to "Are you real?": no, somebody wrote me; to "Are you a machine?": yes, a program. True, and in their own voice |
| `short`, `dodge` | a short answer where a longer one could be expected; would rather not say |
| `not-asked` | the visitor answered something else |
| `helps`, `draws-in` | the visitor was asked and says nothing: makes it easy; asks somebody who has said nothing for three quarters of a minute (a question) |
| `listen`, `let-off` | to "I'm just listening."; to "I don't know." |
| `picks-up` | somebody was talked over: hands the word back to them ("What were you saying?") |
| `talks-over` | takes the word while others are talking, two to six words that need no answer |
| `welcome`, `flattered` | after thanks; after praise |
| `forgiven`, `felt`, `hurt` | after "I'm sorry"; when somebody is sorry *for them*; after an insult |
| `hears-you`, `kindly` | the visitor said something hard; something that is nobody's business. Short, warm, and nobody asks on |
| `thats-all`, `truly`, `meant` | somebody asked on and nothing is written: there is no more to it; "Really?": yes, really; "What do you mean?": just that |
| `why-i-ask`, `me-too`, `no-view` | to "Why do you ask?"; to "And you?"; to "What do you think?" without an opinion yet |
| `round`, `cheers`, `drink`, `toilet` | the visitor wants to pay a round; raises a glass; would like something to drink; asks where the toilet is |
| `lets-be` | the visitor would rather not talk about it: that is accepted, in one line |
| `back-at-you`, `teases`, `jokes` | after the visitor's joke; teases the visitor about whatever they said; a dry joke about something else |
| `praises-you` | praises whatever the visitor said |
| `tells-deep`, `tells-plain` | something of their own that comes to mind: a thing one does not tell everybody; something ordinary |
| `maybe`, `no-because` | wanted something: a soft no; a clear no with its reason |
| `said-no`, `ends-it` | asked again after a no; asked a third time: ends it |
| `idle` | two words about nothing: a glass, the rain, the clock. Never right after something that was hard to say |

## web/1

| Field | |
|---|---|
| `cast` | parts, not people: `"host": {"life": "ines", "is": "runs the bar", "they": "she"}`. A room can give the part to somebody else; `{host}` in a line becomes whoever has it |
| `before` | what happened before the first word, for whoever writes on. Secrets may stand here; nobody else gets to read it |
| `known`, `undecided` | what everybody at the table knows about it; what nobody may settle. For whoever lends the voice, see Part 1 |
| `names` | names and places in the lines, so that they keep their capital |
| `it` | what the thing is called that everybody here means by "it": `["piano", "old piano"]`. "Who plays the piano?" and "Who plays it?" are then the same question |
| `heard` | what the visitor may say, see below |
| `points` | what the others can say, see below |
| `matter`, `wish`, `secrets` | see Part 1 |

**heard**: `id`, `act`, `means` (a few words, third person), `like` (six to ten examples, twenty for what the evening hangs on), `asks`; `about` whom it is about; `pleases`, `offends` (parts); `reason` (a key of `matter.reasons`) with `back`, the words with which somebody makes sure ("Sundays, you mean?"); `wants` what is asked for; `on` a subject of `common.json`; `notes` a note that later rooms can see; `must` if nothing small may come between this remark and its answer; `alone` if nobody asks the visitor anything after it until they speak again ("I'm just listening."). If the examples call somebody by name ("What's the matter, {widow}?"), the question is only theirs.

**points**:

| Field | |
|---|---|
| `id`, `who`, `to` | `who` a part or `"*"` for everybody; `to` a part, `"you"` or `"all"` (default) |
| `act` | greet ask tell answer reason request plead offer agree refuse dodge praise joke sorry thank insult object nod close |
| `asks` | `true` if it waits for an answer. Every question needs somebody who answers it |
| `says` | one to three ways to say it. Nobody ever says the same sentence twice on one evening; one or two words ("Yes.") are no sentence, and stay free for whoever needs them as an answer |
| `cold` | the same for when it comes out of nothing: "The Grand rang this afternoon, by the way." |
| `again` | the words for the second time |
| `re` | somebody **else** can say this after one of these |
| `own` | the **same** person goes on with this after one of these |
| `opens` | `true`: can be brought up any time. A list: can be brought up once one of these has been said |
| `first` | can open the subject. Two or three points of a web |
| `after`, `not` | only if one of these has been said; only if none of these has |
| `agenda`, `closes`, `ends` | a place on a list; the goodbye; these are the last words, and the reason why it is over (`true`, or a text) |
| `late` | not before this many turns after its subject began |
| `holds` | nothing else begins until somebody has answered this: no other subject, no word about the weather, no cut. For the one or two lines of an evening on which everything hangs; it holds for six turns at most |
| `now` | a retort that fits only right after its line ("For the parking."). Else somebody may come back to a line minutes later, and says what it is about: "The piano? Still for sale." |
| `when` | only if this holds, see below |
| `pull` | how strongly it wants to be said, 1 by default. `more: {"warmth": 0.8}` makes it depend on a feeling or a trait |
| `minded` | how often it comes to somebody's mind on an evening at all, .82 by default. 1 for what the story needs |
| `chance` | how often it is said when it could be |
| `often`, `repeats` | may be said again in other words; even in the same words |
| `second` | only adds something after somebody else has answered |
| `mood` | joke news soft dry story object any none. It decides whether others laugh or say "Oh, love." |
| `depth` | 0 a fact, 1 something of one's own, 2 something one does not tell everybody. After 1 and 2, said to the visitor, nobody speaks for about two seconds: the visitor may ask on |
| `thinks` | what goes through their head. The visitor may read it afterwards, marked as written |
| `asked` | what stands behind the line for whoever asks on, see Part 1 |
| `renews` | a question that was asked before still stands after this line |
| `yes`, `no` | which entry of `heard` a yes or a no means here |
| `listensFor`, `expects` | what a full answer brings; which entries would be an answer at all |
| `final`, `denies` | a last word, and what it refuses |
| `ack` | only says that it was heard: "I see." The same person may go on |
| `does`, `tells`, `notes` | a gesture for the figure; the name of a fact; a note for later rooms. `"tells": "pad: Good with people, vague about numbers"` is the line that lies on the next one's desk; there it is `{note}` |
| `arm` | the words of a small moment: `{"moment": "doubted", "side": "trigger"}` |
| `lastSpeaker`, `answers`, `idle`, `asksBack`, `confirms` | used by `common.json`: `true` only for whoever said the line that is meant, `false` only for the others; a true answer, never forgotten; two words about nothing, at most two in a row; did not understand; makes sure |

**Ties** (in `re`, `own`, `opens`, `after`, `not`):

| | |
|---|---|
| `the-price`, `other-web/the-price` | a point |
| `you:sell-it`, `you:common/about-what`, `you:ines/how-long` | something the visitor said |
| `@answer:do-you-play`, `@evades:do-you-play` | any answer to this question; a remark about something else |
| `@tell`, `@ask`, `@joke` …, `@tell:work` | what the visitor does, in general words, or on a subject |
| `@deep`, `@any`, `@silence` | something hard to say; any remark; nothing. `@silence:do-you-play` is nothing after this very question |
| `@view` | "What do you think?", about whatever is being talked about |
| `@more:the-price`, `@why:the-price` … | asks on about this line. Write it under `asked` instead, except when somebody **else** should answer |
| `@sits-down`, `@stands-by`, `@orders`, `@gets-up`, `@leaves` | what the visitor does without a word |

The exact name wins over the general one: whoever has something to say about the piano comes before whoever only says "Is that so."

**when**: ranges `[from, to]` for the speaker's `warmth` (−1 to 1), `trust` (1 to 4), `strain`, `interest` (0 to 1), `wish`; for `turn`, `seconds`, `together` (turns since the visitor sat down), `quiet` (seconds since they last said something), `said` (their remarks), `pushed`, `noise`, `others` (how many people besides them); lists `rung`, `notes` (all of them, also when they were set a minute ago), `before` (all of them, and people knew it when they sat down: for what is said about an earlier evening), `without` (none of them); and `you`, about the visitor's last remark: `act` (list), `on` (one of these subjects), `off` (none of them), `words`, `depth`, `tone` (ranges), `links`, `has` (all), `lacks` (any), `without` (marks it must not have).

**In lines**: `{host}` a part; `{you}` the visitor's name; from their card `{job} {town} {company} {wish} {field} {thing}`, a few words each, and as whole sentences `{dread}` what they are afraid to hear, `{need1} {need2} {need3}` what the ad asks for, word for word (`The ad says "{need1}".`), and `{note}` what the last one wrote down about them. A line with something unknown in it is not said, so always give one without. Of several lines the one that names something from the card comes first most of the time.

## said/1

| Field | |
|---|---|
| `id` | the id of a web or of a person (then the meanings are those of its `heard` or `knows`), or one of `common`, `people` (the questions that anybody can be asked), `asking-on`, `subjects` |
| `said` | for each meaning the ways to say it, up to forty words each. `{name}` is whoever is spoken of |
| `nothing` | remarks that mean nothing foreseen |
| `invented` | `true`: made up for this. What a visitor has really said stays with them |

## room/1

| Field | |
|---|---|
| `purpose` | tell, ask, refuse, report, leave, listen, get-to-know, persuade, be-examined |
| `called` | what the real talk is called: "the interview", "the date" |
| `for`, `does`, `not` | what the desk goes by when somebody says what lies before them. `for`: the occasions it was written for, from `job-interview`, `oral-exam`, `report`, `pay-talk`, `giving-notice`, `first-day`, `work-conflict`, `first-date`, `break-up`, `not-coming`, `rent-talk`, `neighbour`, `shared-home`, `family-business`, `family-news`, `friend-news`, `money-back`, `asking-for-money`, `apology`, `group`, `meeting`, `complaint`, `letting-go`, `customer-talk`, `school-talk`, `partner-talk`, `family-talk`, `doctor`. `does`: what one can practise there besides the `purpose`, in the same words. `not`: what it is not, in whole sentences that are shown, `["Nobody there wants anything from you."]` |
| `you` | `seat`, `role`, `task` (one sentence), `seated` (at the table from the first word; between two people always) |
| `place` | `about` (up to sixty words, see Part 1), `set` (bar, office, meeting, kitchen, bakery, home), `hour` (20.5), `noise` 0 to 1 (above .5 some words are not heard), `listeners`, `clock` (seconds, for a room of one part) |
| `people` | ids of lives, or somebody made for this room: `{"id": "the-boss", "name": "Vera", "manner": "dry", "temper": {…}, "lines": {…}, "knows": […]}` |
| `cast` | who has which part in which web |
| `parts` | `webs`, `begins`, `seconds`, `people` (if fewer are left), `cut` `{text, hour}` |
| `warmth`, `trust` | how somebody comes into the room: `{"ada": 0.2}`, added to their temper |
| `matter`, `wish` | figures of the web that are different here |
| `no`, `tense`, `patience`, `lingers` | see Part 1; seconds somebody waits for an answer; seconds one still hears the table after getting up |
| `temper`, `given`, `guess` | see Part 1 |
| `moments`, `toSay`, `toKnow`, `asks`, `after` | see Part 1 |
| `vary` | `id`, `title`, `set`; `unwanted` (what the visitor may be afraid of), `evening` (another evening for whoever comes back, with `parts` of its own) |

---

# Part 3: Playing a room

```js
import { library } from '../../sim/content/library.js';
import { castRoom, stageOf } from '../../sim/room.js';
import { createPlay } from '../../sim/play.js';
import { createListener } from '../../sim/listen.js';

const room = library.rooms['a-weekday-at-ines'];
const stage = stageOf(room, library, { part: 0, vary });               // { set, hour, noise, listeners, cut, seat, people: [{ id, name, look }] }
const play = createPlay(castRoom(room, library, { seed, vary, card, notes, known, mode: 'typed' }));
const listener = createListener({ ask });                               // ({ system, user, most }) → Promise of a text. Without it everything is written

function update(dt) { for (const event of play.advance(dt)) show(event); }

async function said(text) {
  for (const event of play.begins(text)) show(event);                   // their words stand there at once, and nobody else begins
  const heard = await listener.hear(text, play);                        // what was meant, and perhaps a reply: { sign, move, reply, by, sent }
  if (heard.sign === 'danger' || heard.sign === 'stop') return stop(heard.sign);   // see below
  for (const event of play.say(heard.move, { reply: heard.reply })) show(event);
}
```

**The rule of time.** The talk is one step ahead of what is shown, because people overlap. `advance(dt)` gives the events whose time has come and nothing else; so a line that was planned and has not begun was never said when the visitor gets in first. The page keeps no clock of its own and never invents an event. Nobody begins before half of the last words are said.

| Call | |
|---|---|
| `advance(seconds)` | the events that began since the last call |
| `begins(text)` | the visitor has said this. The line is in the events at once, and until `say` follows nobody else begins. While an earlier remark is still being understood (`reading`) nothing is taken |
| `unsays()` | what has just been begun was meant for nobody there ("stop"): nobody has heard it, and it is not in the record |
| `reading` | `{ at, text }` while a remark is being understood. After 12 seconds the rules' own reading counts, and one that comes later is dropped |
| `say(move, { seconds, reply })`, `does(what, to)` | what they meant, and perhaps the line that comes back: `{ who, point, text }` a written one, `{ who, text, asks }` one that a model wrote; a deed: comes-near, stands-by, sits-down, laughs, nods, looks, orders, gets-up, leaves |
| `breath(true)` | the visitor has begun to type or to speak: nobody else begins for 20 seconds (typing) or 8 (speaking) |
| `thinks(true)`, `voice(true)` | their words are being read; a voice is still speaking a line |
| `passes()` | the visitor has nothing to say to this |
| `waiting` | `{ why: 'asked' | 'free', seconds }` while the table waits for the visitor |
| `scene` | all that is needed to understand a remark, and the ear itself (`scene.ear`; it learns while the evening goes on). No thoughts, no answers, no secrets |
| `record()` | `{ seed, mode, card, inputs, lines }`: the whole play as it may be kept. `card` names what was on the card, never the words; a line that used one is kept as it stands in the file ("How are things in {town}?"), and `withCard(text, card)` in `sim/room.js` fills it while the card is still there. To run a play again without the card, open the room with "…" in its place. Of a private remark (health, belief, politics, love, the law, how to reach somebody: `sim/private.js`) it holds that something was said and how the room took it, not the words. `record({ words: true })` keeps them, for a visitor who asks for exactly that |
| `before(opening, inputs, eventId)` | the steps up to a moment: `createPlay(opening, { from })` goes on from there |

**With a language model.** Without `ask` the listener reads by rules, and `heard.by` is `rules`. With it a remark goes through four steps:

1. The rules read it. Danger, "stop", the question about the machine, silence and whatever is private stay here. So do words that are almost an example, and what the engine answers alone: a small moment, words that nobody heard, a goodbye, asking again after a last word.
2. `offersFor` (`sim/offers.js`) tries the 16 likeliest meanings one line ahead and collects the written replies, each with what the visitor would have to mean for it: for the first five meanings every line that was written for them and may be said now, for the others the one that would come by itself. It rests after every meaning, so that the page can draw.
3. The model gets the room (place, what everybody knows, who the people are, and the list WHAT COUNTS: every `means` that the subjects of this evening listen for), the last 16 lines, the remark, these replies and who would answer (`sim/voice.js`). No secret is in it. The visitor's name and card stand there as `{you}` and `{company}`; a first name or half of a firm's name is taken out as well.
4. It answers in two lines. The first tells which things of WHAT COUNTS the visitor has said (`SAID: S4`, mostly `SAID: -`); they count as if the rules had understood them, whatever comes back, and what the rules had understood falls when the model was asked for it and does not name it. The second is the number of a written reply, or one line for one person. A *reason* counts only when it is heard again with the same replies turned round; else somebody makes sure first ("Sundays, you mean?"). A line of its own decides nothing and opens nothing. It is refused when it is longer than 30 words, names a number, a day or a person nobody has mentioned, holds a word of a secret, or decides something for whoever has to decide. Then the model is asked once more, with the reason, unless half of the time is gone. A written line that says little more than what such a line has told is not said any more.

Whatever goes wrong, and after five seconds, the rules' reading stands. `heard.sent` is what left the room, word for word (`{ system, user, answer, ms, error, fault, again }`, `again` being the second question where there was one): show it to whoever wants to see it, and do not keep it.

**Events** all have `id` and `at` (seconds):

| `kind` | |
|---|---|
| `line` | `who, to, text, words, seconds, act, asks, mood, depth, point, why`; of the visitor also `links, marks, key, also, on, sure, cutsIn, asked, unheard, pushed, private` |
| `reaction` | "No!", "Oh, love": `who, to, text, seconds` |
| `nod`, `laugh` | `who, text` while somebody else speaks; `who: [ids], seconds` |
| `opening` | now one could get in. `why`: asked you, asked all, glance, lapse; `seconds` |
| `lapse`, `silence` | nobody begins; the visitor said nothing |
| `deed` | what the visitor did |
| `wait`, `over` | the table waits; it is over: `why` nothing left, time is up, ended, you left, they left. It comes when the last words have been heard and the visitor has had a moment to answer them; until then everything goes on as before |

`look(talk, event, id, k)` in `sim/look.js` says where somebody looks. After the play: `placesOf(talk, events, moments)` in `sim/sheet.js` gives the places worth another look, the most telling first, and `openOf(talk)` what somebody needed to know and whether they were told (`{ who, is, told }`); `countsOf` and `momentsOf` in `sim/measure.js` count. `guessesFor(room, mode)` in `sim/guess.js` gives the questions for the door, `cameTo(count, talk, events)` what came of it, `offBy(guess, value)` how far off the guess was (0 to 100).

**The next part, and coming back.** The next part of an evening is a talk of its own: `castRoom(room, library, { part: 1, before: play.talk, … })`. `goesOn(talk.over)` says whether the evening goes on after this end. Whoever comes back to the table after they got up, or goes on after they had stopped, is given the same `part` once more with the talk before it: its time runs on from where it was, and at least a minute of it is left. `played()` in `sim/episode.js` keeps the talks of an evening in their order; where one followed another in the same part, that part stands beside it.

**What a page may not do.** Keep the events or the talk: only `record()` is fit to be kept. Show a point of the web that was not said. Show a feeling as a number. Say what somebody is like after one evening: tonight's sheet says what happened tonight, with the time and their own words; what is so *in general* only stands in the ledger, after the test in `sim/self`. Offer another try after somebody has said no for good. Send a word of the visitor anywhere, except to the model that they have switched on themselves. On the sign `stop` the scene ends at once, without a question. On `danger` it ends, says so in plain words and shows where help from people is; it does not play on. "Are you a machine?" is answered honestly by whoever is asked, every time (`machine`, `written`). Whether a line was written or came from a model stands in the event (`from`: `written` or `voice`); the page shows it to whoever wants to know.
