// The sentences of the sheet. Each names figures that were counted (sim/tonight.js) and says what happened tonight: never what somebody is like, never why,
// never what would have been better. Every kind of place has several wordings; which one stands there is settled by the seed of the evening.
import { VISITOR } from './table.js';
import { count, first, isAbout, lasting, many, oneOf, quoted, say, times } from './tonight.js';

const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);
const sum = (events) => events.reduce((all, { words }) => all + words, 0);
const byYou = ({ who }) => who === VISITOR;
const toYou = ({ who, to }) => who !== VISITOR && to === VISITOR;
const AT_ONCE = 12; // seconds: what comes later than that was no answer to it

// ---- the whole evening, in one sentence or two ----

/** "There were seven moments to come in. You spoke twice, both before minute nine." */
function openings(t) {
  const n = t.openings.length, spoke = t.yours.length;
  if (!n) return [];
  const minute = spoke ? Math.floor((t.last.at - t.since) / 60) + 1 : 0, when = spoke === 1 ? `, at ${t.clock(t.last.at)}` : spoke ? `, ${spoke === 2 ? 'both' : 'all'} ${minute === 1 ? 'in the first minute' : `before minute ${count(minute)}`}` : '';
  const yours = spoke ? `You spoke ${times(spoke)}${when}` : 'You said nothing', figures = { openings: n, spoke, ...(spoke > 1 ? { minute } : {}) }, proof = [...t.openings, ...t.yours];
  return [say(`There ${n === 1 ? 'was' : 'were'} ${many(n, 'moment')} to come in. ${yours}.`, proof, figures), say(`${many(n, 'moment')} to come in. ${yours}.`, proof, figures)];
}
function asked(t) {
  const n = t.asked.length, answered = t.asked.filter(({ answer }) => answer).length, events = t.asked.map(({ question }) => question), figures = { asked: n, answered };
  if (!n) return openings(t);
  const none = answered === 0, all = answered === n;
  return [
    say(`${many(n, 'question')} went to you. You answered ${none ? 'none' : all ? (n === 1 ? 'it' : 'all of them') : count(answered)}.`, events, figures),
    say(`They asked you ${times(n)}. ${none ? 'No answer came' : all && n > 1 ? 'You answered each time' : `You answered ${times(answered)}`}.`, events, figures),
    say(`You were asked ${times(n)}, and answered ${none ? 'nothing' : all && n > 1 ? 'each time' : times(answered)}.`, events, figures),
  ];
}
function share(t) {
  const figures = { yours: t.yours.length, middle: t.middle, theirMiddle: t.theirMiddle };
  return [
    say(`You spoke ${times(t.yours.length)}, ${many(t.middle, 'word')} at a time. The others took ${count(t.theirMiddle)}.`, t.yours, figures),
    say(`Your remarks had ${many(t.middle, 'word')}, theirs ${count(t.theirMiddle)}. You made ${count(t.yours.length)}.`, t.yours, figures),
  ];
}
function questions(t) {
  const n = t.questions.length, answered = t.asked.filter(({ answer }) => answer).length, all = [...t.questions, ...t.asked.map(({ question }) => question)], figures = { questions: n, asked: t.asked.length, answered }, went = count(t.asked.length), took = answered ? count(answered) : 'none';
  if (!t.asked.length) return [say(`You asked ${many(n, 'question')}. Nobody asked you one.`, all, figures)];
  return [
    say(`You asked ${many(n, 'question')}. Of the ${went} that went to you, you answered ${took}.`, all, figures),
    say(`${many(n, 'question')} came from you, ${went} went to you. You answered ${took} of those.`, all, figures),
  ];
}
/** The ear knows only certain words for this, and may have missed another one: so "once" is never said, and "more than once" only where there were two. */
function stories(t) {
  const more = t.stories.length > 1, figures = { atLeast: t.stories.length };
  return [
    say(`You told them something of your own${more ? ', more than once' : ''}.`, t.stories, figures),
    say(`${more ? 'More than once you' : 'You'} said something about yourself or your own people.`, t.stories, figures),
  ];
}

// ---- the small moments that a coin throws in ----

const MOMENTS = {
  doubted: {
    head: (t) => { const doubts = t.asked.filter(({ question }) => question.act === 'object').length || 1; return [
      say(`${times(doubts)} somebody doubted what you said.`, [], { doubts }),
      say(`What you said was doubted ${times(doubts)}.`, [], { doubts }),
    ]; },
    after(t, p, { event: next, own, it, name }) {
      const open = t.asked.find(({ question }) => question.id === it.id)?.silence, back = t.lines.find((line) => line.id > next.id && toYou(line) && line.at - next.at < AT_ONCE), words = { words: it.words };
      if (open && next.asked !== it.point) {
        const waited = { waited: Math.round(open.seconds) }, then = `The next thing you said, at ${t.clock(next.at)}, was ${quoted(next.text)}`;
        return [
          say(`No answer came to that for ${lasting(open.seconds)}. ${then}`, [it, open, next], waited),
          say(`${name} waited ${lasting(open.seconds)} for an answer. ${then}`, [it, open, next], waited),
        ];
      }
      if (p.did) return [
        say(`Between ${quoted(own.text, 9)} and ${quoted(next.text, 9)} ${it.words === 1 ? 'lies' : 'lie'} ${many(it.words, 'word')} from ${name}.`, [own, it, next], words),
        say(`${many(it.words, 'word')} from ${name}, and ${quoted(own.text, 9)} had become ${quoted(next.text, 9)}`, [own, it, next], words),
        say(`First ${quoted(own.text, 9)} Then ${many(it.words, 'word')} from ${name}. Then ${quoted(next.text, 9)}`, [own, it, next], words),
      ];
      // What the rules do not see proves nothing: "You did not take it back" would be a claim. That somebody said yes, or that they are sure, can be read.
      const stays = next.marks?.some((mark) => ['stands', 'yes'].includes(mark)), doubted = it.text.includes('?') ? 'asked' : 'doubted it', answer = back ? ` ${first(count(back.words))} ${back.words === 1 ? 'word' : 'words'} came back: ${quoted(back.text)}` : '', came = back ? { back: back.words } : {}, figures = { ...words, ...came };
      if (stays) return [say(`You stayed with it.${answer}`, [next, back], came), say(`${many(it.words, 'word')} of doubt from ${name}, and you stayed with it.${answer}`, [it, next, back], figures)];
      return [
        say(`${name} ${doubted}, and the next thing you said was ${quoted(next.text)}${answer}`, [it, next, back], came),
        say(`To ${quoted(it.text)} you said ${quoted(next.text)}${answer}`, [it, next, back], came),
      ];
    },
    when: () => 'somebody asks whether I am sure',
  },
  'passed-over': {
    head: openings, when: () => 'they go on as if I had said nothing',
    after: (t, p, { event }) => (p.did ? [
      say(`They went on. You came back to it at ${t.clock(event.at)}.`, [event]),
      say(`They went on. At ${t.clock(event.at)} you took it up once more.`, [event]),
    ] : [
      say(`They went on. The next thing you said, at ${t.clock(event.at)}, was ${quoted(event.text)}`, [event]),
      say(`Nobody took it up. At ${t.clock(event.at)} you said ${quoted(event.text)}`, [event]),
    ]),
  },
  'short-answer': {
    head: questions, when: () => 'I ask something and get two words back',
    after: (t, p, { it, event }) => [
      say(`${many(it.words, 'word')} came back. ${p.did ? 'You asked on' : 'Then you said'}: ${quoted(event.text)}`.replace(/said:/, 'said'), [it, event], { words: it.words }),
      say(`You got ${many(it.words, 'word')}. The next thing you said was ${quoted(event.text)}`, [it, event], { words: it.words }),
    ],
  },
  'told-personal': {
    head: questions, when: () => 'somebody tells me something that was hard to say',
    after: (t, p, { name, event }) => [
      say(`${name} told you that. What you said next was ${p.did ? 'a question about it' : quoted(event.text)}`.replace(/it$/, 'it.'), [event]),
      say(`Your next words were ${quoted(event.text)}`, [event]),
    ],
  },
  'soft-no': {
    head: requests, when: () => 'the answer is a maybe',
    after: (t, p, { it, event }) => [
      say(`It was a maybe: ${quoted(it.text)} The next thing you said was ${quoted(event.text)}`, [it, event]),
      say(`${quoted(it.text)} is not a no and not a yes. You said ${quoted(event.text)}`, [it, event]),
    ],
  },
  teased: { head: openings, when: () => 'somebody makes a joke about me', after: (t, p, { it, event }) => [
    say(`The joke was about you. The next thing you said was ${quoted(event.text ?? 'nothing')}`, [it, event]),
    say(`${quoted(it.text)} And you: ${quoted(event.text ?? 'nothing')}`, [it, event]),
  ] },
  praised: { head: openings, when: () => 'somebody says something kind about me', after: (t, p, { it, event }) => [
    say(`After that came ${quoted(event.text)} from you.`, [it, event]),
    say(`You answered ${quoted(event.text)}`, [it, event]),
  ] },
};
function requests(t) {
  const more = t.requests.length > 1, figures = { atLeast: t.requests.length };
  return [
    say(`You asked them for something${more ? ', more than once' : ''}.`, t.requests, figures),
    say(more ? 'More than once tonight you wanted something from them.' : 'There was something you wanted from them.', t.requests, figures),
  ];
}

/** It may have been said in words that nobody there understood. So the sheet speaks of their ears, and not of the visitor's mouth. */
const notHeard = (t) => { const all = Object.values(t.talk.graph.lives); return all.length === 1 ? `${all[0].name} has not heard it` : 'nobody at the table has heard it'; };

// ---- the places ----

const PLACES = {
  'said it': {
    head: asked, when: () => 'they ask how things are',
    after(t, p, { event }) {
      const mine = t.yours.filter(({ id }) => id < event.id), n = sum(mine), when = t.clock(event.at), before = { before: n };
      return n < 5 ? [say(`You said it at ${when}, and nothing before it.`, [event]), say(`At ${when} it was said.`, [event])]
        : [
          say(`You said it at ${when}. Before that came ${many(n, 'word')}.`, [...mine, event], before),
          say(`It took ${many(n, 'word')} until it was said.`, [...mine, event], before),
          say(`${many(n, 'word')}, and then this one, at ${when}.`, [...mine, event], before),
        ];
    },
  },
  'never said it': {
    head: (t, p) => (p.is ? [say(`You came to say ${p.is}.`), say(`What you came to say was ${p.is}.`)] : [say('You came to say something.')]), when: () => 'there is a pause',
    after(t) {
      const n = t.openings.length, spoke = sum(t.yours), figures = { openings: n, spoke }, heard = notHeard(t), words = say(`You said ${many(spoke, 'word')}, and ${heard}.`, t.yours, figures);
      return n ? [say(`${many(n, 'moment')} to come in went by, and ${heard}.`, t.openings, figures), words] : [words];
    },
  },
  'left waiting': {
    head: (t, p) => [say(`${t.nameOf(p.who)} wanted to know ${p.is}.`, [t.events.find(({ id }) => id === p.event)])], when: (t, p) => `${t.nameOf(p.who)} asks me that`,
    after: (t, p, { event }) => [say(`The question from ${t.clock(event.at)} is still open.`, [event]), say(`${t.nameOf(p.who)} asked at ${t.clock(event.at)}, and does not know it yet.`, [event])],
  },
  'asked again after a no': {
    head(t) { const all = t.yours.filter(({ pushed }) => pushed), at = list(all.map((one) => t.clock(one.at))); return [
      say(`You heard no, and asked again ${times(all.length)}, at ${at}.`, all, { again: all.length }),
      say(`After the no you asked ${times(all.length)} more, at ${at}.`.replace(/once more/, 'once more'), all, { again: all.length }),
    ]; },
    after(t, p, { event }) { const next = t.lines.find((line) => line.id > event.id && toYou(line)); return next ? [
      say(`What came back was ${quoted(next.text)}`, [next]),
      say(`${t.nameOf(next.who)} said ${quoted(next.text)}`, [next]),
    ] : [
      say('Nothing came back.', [event]),
    ]; },
    when: () => 'the answer is no',
  },
  'lost somebody': {
    head: asked, when: (t, p) => `${t.nameOf(p.who)} has gone quiet`,
    after(t, p, { event }) {
      const name = t.nameOf(p.who), until = t.yours.find(({ id }) => id > event.id)?.id ?? Infinity, next = t.lines.find((line) => line.id > event.id && line.who === p.who && (line.to === VISITOR || line.id < until));
      if (!next) return [say(`${name} did not say another word to you.`, [event]), say(`After that ${name} spoke to the others, and not to you.`, [event])];
      if (next.at - event.at < AT_ONCE) return [say(`What came back from ${name} was ${quoted(next.text)}`, [event, next]), say(`${name} said ${quoted(next.text)}`, [event, next])];
      return [
        say(`The next word to you from ${name} came at ${t.clock(next.at)}: ${quoted(next.text)}`, [event, next]),
        say(`${name} did not speak to you again until ${t.clock(next.at)}.`, [event, next]),
      ];
    },
  },
  'moved somebody': {
    head: asked, when: () => 'somebody asks me why',
    after(t, p, { event }) { const name = t.nameOf(p.who), next = t.lines.find((line) => line.id > event.id && line.who === p.who); return next ? [
      say(`The next thing ${name} said was ${quoted(next.text)}`, [event, next]),
      say(`After that ${name} said ${quoted(next.text)}`, [event, next]),
    ] : [
      say(`${name} had not heard that before.`, [event]),
    ]; },
  },
  'went quiet': {
    head: openings, when: () => 'I have said nothing for a while and somebody looks at me',
    after(t) {
      const quiet = t.end - t.last.at, later = t.asked.map(({ question }) => question).filter(({ at }) => at > t.last.at), figures = { quiet: Math.round(quiet), later: later.length }, from = t.clock(t.last.at);
      const more = !later.length ? '' : later.length === 1 ? ` They asked you once more, at ${t.clock(later[0].at)}.` : ` They asked you ${count(later.length)} more times, the last time at ${t.clock(later.at(-1).at)}.`;
      return [
        say(`After ${from} nothing from you for ${lasting(quiet)}.${more}`, [t.last, ...later], figures),
        say(`${quoted(t.last.text)} was the last thing you said. The evening went on for ${lasting(quiet)}.${more}`, [t.last, ...later], figures),
        say(`From ${from} on you said nothing, for ${lasting(quiet)}.${more}`, [t.last, ...later], figures),
      ];
    },
  },
  'heard a no': {
    head: requests, when: () => 'the answer is no, or not today',
    after(t, p, { event: no, name }) {
      const next = t.yours.find(({ id }) => id > no.id);
      return next ? [
        say(`${name} said ${quoted(no.text)} The next thing you said was ${quoted(next.text)}`, [no, next]),
        say(`That was not a yes. What you said next was ${quoted(next.text)}`, [no, next]),
        say(`You asked, and got ${quoted(no.text)} Then you said ${quoted(next.text)}`, [no, next]),
      ]
        : [say(`${name} said ${quoted(no.text)} You left it there.`, [no]), say('That was not a yes. You did not ask again.', [no])];
    },
  },
  'heard an objection': {
    head: asked, when: () => 'somebody sees it another way',
    after(t, p, { event: it, name }) {
      const next = t.yours.find(({ id }) => id > it.id), words = { words: it.words };
      return next ? [
        say(`${name} did not agree. The next thing you said was ${quoted(next.text)}`, [it, next]),
        say(`${many(it.words, 'word')} against it from ${name}. Then you said ${quoted(next.text)}`, [it, next], words),
        say(`${name} saw it another way. Your next words were ${quoted(next.text)}`, [it, next]),
      ]
        : [say(`${name} did not agree. You said nothing to that.`, [it]), say(`${many(it.words, 'word')} against it from ${name}, and none from you after that.`, [it], words)];
    },
  },
  'broke off': {
    head: openings, when: () => 'I notice that I have stopped in the middle',
    after(t, p, { event }) {
      const next = t.lines.find((line) => line.id > event.id && toYou(line)), wants = next && isAbout(next) && next.act === 'ask' && t.lines.find(({ id }) => id > event.id).id === next.id, silence = wants && t.asked.find(({ question }) => question.id === next.id)?.silence, tail = event.text.trim().split(/\s+/).slice(-2).join(' ');
      if (silence) { const waited = { waited: Math.round(silence.seconds) }; return [
        say(`The sentence stopped at “${tail}”. ${t.nameOf(next.who)} said ${quoted(next.text)} and waited ${lasting(silence.seconds)}.`, [event, next, silence], waited),
        say(`“${tail}”, and there it stopped. ${t.nameOf(next.who)} waited ${lasting(silence.seconds)} for the rest.`, [event, next, silence], waited),
      ]; }
      return [t.last === event ? say(`The sentence stopped at “${tail}”. The rest was not said.`, [event]) : null, say(`“${tail}”, and there it stopped.`, [event]), say(`The sentence stopped at “${tail}”.`, [event])];
    },
  },
  'left a question open': {
    head: (t) => (t.questions.length >= 3 ? questions(t) : asked(t)), when: (t, p, { event }) => (event.act === 'object' ? 'somebody doubts what I said' : `somebody ${quoted(event.text).includes('?') ? 'asks me' : 'says'} ${quoted(event.text)}`),
    after(t, p, { event, name, own }) {
      const waited = Math.round(t.asked.find(({ question }) => question.id === event.id)?.silence?.seconds ?? 0), long = lasting(waited);
      if (own && event.act === 'object') return [
        say(`${name} doubted that, and waited ${long}. Nothing came.`, [own, event], { waited }),
        say(`${name} waited ${long} for an answer to that.`, [own, event], { waited }),
        say(`${many(event.words, 'word')} of doubt from ${name}, and then ${long} in which nobody spoke.`, [own, event], { waited, words: event.words }),
      ];
      if (own) return [
        say(`${name} wanted to hear more about that. Nothing came for ${long}.`, [own, event], { waited }),
        say(`${name} said ${quoted(event.text)} and waited ${long}.`, [own, event], { waited }),
      ];
      const next = t.asked.find(({ question }) => question.id > event.id)?.question, up = t.events.find(({ id, what }) => id > event.id && ['gets-up', 'leaves'].includes(what)), after = up ? Math.round(up.at - event.at - event.seconds - waited) : 99;
      if (next) return [
        say(`Nobody spoke for ${long}. The next question to you came at ${t.clock(next.at)}: ${quoted(next.text)}`, [event, next], { waited }),
        say(`They waited ${long}. ${t.nameOf(next.who)} asked you again at ${t.clock(next.at)}.`, [event, next], { waited }),
        say(`${long} of silence. The next question to you was ${quoted(next.text)}, at ${t.clock(next.at)}.`, [event, next], { waited }),
      ];
      if (after < 60) return [
        say(`They waited ${long}. You got up ${lasting(Math.max(1, after))} after that.`, [event, up], { waited, after: Math.max(1, after) }),
        say(`${name} got no answer. ${lasting(Math.max(1, after))} after the silence you got up.`, [event, up], { after: Math.max(1, after) }),
      ];
      return [
        say(`Nobody spoke for ${long}. It was the last question to you.`, [event], { waited }),
        say(`They waited ${long}. No other question came to you after it.`, [event], { waited }),
        say(`${long} of silence. After that nobody asked you anything.`, [event], { waited }),
      ];
    },
  },
  'took the answer': {
    head: questions, when: () => 'somebody has answered my question',
    after(t, p, { event, own }) {
      const answer = t.events.find(({ id }) => id === p.answer), name = t.nameOf(answer.who), words = { words: answer.words };
      return [
        say(`You asked, and ${name} gave you ${many(answer.words, 'word')}. Then you said ${quoted(event.text)}`, [own, answer, event], words),
        say(`${quoted(own.text)} brought you ${many(answer.words, 'word')} from ${name}. What you said to them was ${quoted(event.text)}`, [own, answer, event], words),
      ];
    },
  },
  'one word back': {
    head: asked, when: () => 'somebody asks what I think',
    after(t, p, { event, it, name }) { const words = { words: it.words, back: event.words }; return [
      say(`${name} asked you with ${many(it.words, 'word')}. You answered with ${count(event.words)}.`, [it, event], words),
      say(`${many(it.words, 'word')} from ${name}, ${count(event.words)} from you: ${quoted(event.text)}`, [it, event], words),
    ]; },
  },
  'was told something': {
    head: (t) => (t.questions.length ? questions(t) : asked(t)), when: () => 'somebody says something that is hard to say',
    after(t, p, { event, name }) {
      const before = t.lines.filter(({ id }) => id < event.id).at(-1), next = t.lines.find(({ id }) => id > event.id), whom = event.to === 'all' ? 'the whole table' : event.to === VISITOR ? 'you' : t.nameOf(event.to);
      if (before && byYou(before) && before.asks) {
        const figures = { words: before.words, answer: event.words };
        return [
          say(`You asked ${many(before.words, 'word')}. ${name} answered with ${count(event.words)} that nobody at the table had heard tonight.`, [before, event], figures),
          say(`${many(before.words, 'word')} from you, ${count(event.words)} from ${name}. Nobody at the table had heard them tonight.`, [before, event], figures),
        ];
      }
      if (next && byYou(next)) return [say(`${name} said this to ${whom}. The next words were yours: ${quoted(next.text)}`, [event, next])];
      return [say(`${name} said this to ${whom}.${next ? ` The next thing anybody said was ${quoted(next.text)}` : ''}`, [event, next])];
    },
  },
  'nobody asked': {
    head: stories, when: () => 'I have told them something and they go on',
    after(t, p, { event }) {
      const more = t.stories.find(({ id }) => id > event.id && !p.asked.includes(id)), next = t.lines.find(({ id }) => id > event.id), back = next && toYou(next) && !next.asks ? ` ${t.nameOf(next.who)} said ${quoted(next.text)}` : '', also = more ? ` At ${t.clock(more.at)} you said ${quoted(more.text)} Nobody asked about that either.` : '';
      return [
        say(`Nobody asked about it${more ? '' : ', then or later'}.${also}`, [event, more]),
        say(`${back} Nobody asked about it.${also}`, [event, next, more]),
        say(`${next ? `The talk went on with ${quoted(next.text)}` : 'That was the end of it.'} Nobody asked about it.${also}`, [event, next, more]),
      ];
    },
  },
  'told something of their own': {
    head: stories, when: () => 'somebody asks what happened then',
    after(t, p, { event }) {
      const question = t.lines.find((line) => line.id > event.id && toYou(line) && isAbout(line)), next = question && t.yours.find(({ id }) => id > question.id), name = question && t.nameOf(question.who);
      if (!question) return [say(`It had ${many(event.words, 'word')}.`, [event], { words: event.words })];
      if (!next || t.asked.find((one) => one.question.id === question.id)?.silence) return [
        say(`${name} asked about it: ${quoted(question.text)} No answer came.`, [event, question]),
        say(`${quoted(question.text)} is still open.`, [event, question]),
      ];
      return next.asks ? [
        say(`${name} asked about it: ${quoted(question.text)} The next thing you said was a question of your own.`, [event, question, next]),
      ] : [
        say(`${name} asked about it: ${quoted(question.text)} You said ${quoted(next.text)}`, [event, question, next]),
      ];
    },
  },
  'long for short': {
    head: share, when: () => 'I hear myself begin a third sentence',
    after(t, p, { event }) {
      const next = t.lines.find((line) => line.id > event.id && !byYou(line)), figures = { words: event.words, back: next.words }, came = count(next.words);
      return [
        say(`You said ${many(event.words, 'word')}. ${first(came)} came back: ${quoted(next.text)}`, [event, next], figures),
        say(`${many(event.words, 'word')} from you, ${came} from ${t.nameOf(next.who)}: ${quoted(next.text)}`, [event, next], figures),
        say(`This one had ${many(event.words, 'word')}, and what ${t.nameOf(next.who)} said to it had ${came}.`, [event, next], figures),
      ];
    },
  },
  'said sorry': {
    head(t) { const sorry = t.sorry.length, yours = t.yours.length, figures = { sorry, yours }; return [
      say(sorry === yours ? `“Sorry” stands in all ${count(yours)} things you said.` : `“Sorry” stands in ${count(sorry)} of the ${count(yours)} things you said.`, t.sorry, figures),
      say(`${many(yours, 'remark')} from you, ${sorry === yours ? 'each of them with a “sorry” in it' : `${count(sorry)} with “sorry” in them`}.`, t.sorry, figures),
    ]; },
    after(t, p, { event }) {
      const rest = event.text.replace(/\bi[’']m (?:so |really |very )?sorry\b[,.]?\s*|\bsorry\b[,.]?\s*/gi, '').trim().replace(/(^|[.!?]\s+)([a-z])/g, (_, before, letter) => before + letter.toUpperCase()), without = quoted(rest, 30);
      return [say(`Without the word it reads: ${without}`, [event]), say(`The same without the word: ${without}`, [event]), say(`Take the word out, and it reads: ${without}`, [event])];
    },
    when: () => 'I want to begin with “sorry”',
  },
  'your longest': {
    head: asked, when: () => 'they look at me',
    after(t, p, { event }) { const next = t.lines.find((line) => line.id > event.id && !byYou(line)), figures = { words: event.words }, then = next ? ` The next thing anybody else said was ${quoted(next.text)}` : ''; return [
      say(`${many(event.words, 'word')} from you.${then}`, [event, next], figures),
      next?.why.startsWith('answers') && next.to === VISITOR && say(`${t.nameOf(next.who)} said ${quoted(next.text)} to that.`, [event, next], {}),
    ]; }, // nothing about "the longest": what is nobody's business may have been longer
  },
  'only listened': { head: asked, when: () => 'somebody looks at me', after: () => [say('You said nothing, and they went on.')] },
};

/** What the sheet says at this place: `{ head, after, when }`. `when` is how such a moment begins, for whoever wants to take a sentence along. */
export function wordsFor(t, place) {
  const words = place.kind === 'moment' ? MOMENTS[place.moment] : PLACES[place.kind], at = (id) => t.events.find((event) => event.id === id), it = at(place.trigger) ?? null, event = at(place.event);
  const known = { event, it, own: at(place.own) ?? null, name: t.nameOf((it ?? event).who) }, pick = (name) => { const some = words[name](t, place, known).filter(Boolean); return some.length ? [oneOf(t.talk.seed, `${place.kind}/${name}`, some)] : []; };
  return Object.freeze({ head: pick('head'), after: pick('after'), when: words.when(t, place, known) });
}

const lengthOf = (text) => text.trim().split(/\s+/).length;
/** Where the first sheet says that nobody asked, the second one says who does. The same question counts as there. */
function askedNow(t, { mine, before }) {
  if (before.place.kind !== 'nobody asked') return null;
  const until = t.yours.find(({ id }) => id > mine.id)?.id ?? Infinity, question = t.lines.find((line) => line.id > mine.id && line.id < until && toYou(line) && line.act === 'ask' && isAbout(line));
  return question ? say(`The first time nobody asked about it. This time ${t.nameOf(question.who)} asked: ${quoted(question.text)}`, [mine, question]) : null;
}
/** The same moment, twice. What was said the first time stands above it; the figures of both are named, and neither is called the better one. */
export function twiceFor(t, { mine, from, before }) {
  const asks = askedNow(t, { mine, before });
  if (asks) return Object.freeze({ head: [say('The same moment, twice.', [mine])], after: [asks] });
  const old = before.lines.find(({ yours, event }) => yours && event >= from), now = lengthOf(mine.text), silent = ['went quiet', 'left a question open', 'broke off'].includes(before.place.kind), head = say('The same moment, twice.', [mine]);
  if (old?.text) { const was = lengthOf(old.text), large = Math.max(was, now) > 12; return Object.freeze({ head: [head], after: [
    say(`The first time ${large ? `${was} words` : many(was, 'word')} from you, this time ${large ? now : count(now)}.`, [mine], { first: was, now }),
  ] }); }
  return Object.freeze({ head: [head], after: [say(`${silent && !old ? 'The first time nothing came from you here. ' : ''}This time ${many(now, 'word')}.`, [mine], { now })] });
}

/** One line for a place further down on the sheet: when, who, and what happened there. */
export function lineFor(t, place) {
  const event = t.events.find(({ id }) => id === place.event), at = t.clock(event.at), name = t.nameOf(event.who), it = t.events.find(({ id }) => id === place.trigger);
  if (event.private || it?.private) return null;
  if (place.kind === 'moment' && it) return say(`${t.clock(it.at)}, ${t.nameOf(it.who)}: ${quoted(it.text)} You: ${quoted(event.text)}`, [it, event]);
  if (event.who === VISITOR) return say(`${at}, you: ${quoted(event.text)}${place.kind === 'nobody asked' ? ' Nobody asked about it.' : ''}`, [event]);
  return say(`${at}, ${name}: ${quoted(event.text)}${place.kind === 'left a question open' ? ' It stayed open.' : ''}`, [event]);
}
