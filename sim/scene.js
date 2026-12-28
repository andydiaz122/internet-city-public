// What has to be known to understand the visitor's next remark: who is there, what was just said, what somebody could
// mean now, and the ear that compares it with everything people say. Nobody's thoughts, answers or secrets are in it.
import { earOf } from './ear.js';
import { askedNow, inPairs, VISITOR } from './table.js';

const freeze = Object.freeze;
/** For so many turns "I'm sorry" is still about something sad that somebody said. */
const SAD_FOR = 4;
const entry = ({ key, like, act, asks, on, about, web, reason, wants, back, question, of, calls, mine }, asleep) => freeze({ key, like, act, asks: !!asks, on, about, web, reason, wants, back, question, of, ...(calls ? { calls } : {}), ...(mine ? { mine } : {}), ...(asleep ? { asleep } : {}) });

export function sceneOf(talk) {
  const { graph, last, yours, subject } = talk;
  const alone = inPairs(talk);
  const question = askedNow(talk);
  // Whoever answers late still means the question.
  const said = question ?? last;
  const point = said?.point ? graph.points.get(said.point) : null;
  // "Sit down." and "Mm." do not change the subject.
  const current = talk.before?.web ?? last?.web ?? null;
  const keyOf = (id) => (id ? `you:${id.includes('/') ? id : `${point.web}/${id}`}` : null);
  // What nobody has spoken of tonight can only be meant by whoever calls it by its name.
  const asleep = ({ web }) => !!web && graph.starts.has(web) && web !== current && !talk.begun.includes(web);
  return freeze({
    alone, current, faces: talk.you.faces, tense: !!talk.room.tense, ear: earOf(graph),
    people: freeze(Object.values(graph.lives).map(({ id, name }) => freeze({ id, name }))),
    it: graph.it, spoke: talk.before?.who ?? null,
    // Something private was said a moment ago, and the next words may still belong to it.
    hush: talk.you.hush > 0,
    recent: talk.recent,
    // Somebody has just said something sad.
    soft: talk.softAt !== null && talk.turn - talk.softAt <= SAD_FOR,
    asked: !!question,
    // Whether there is anything that "Why?" or "And then?" could mean.
    askable: !!subject,
    // Everybody saw it when the visitor was rude to somebody.
    owes: Object.values(talk.minds).some((mind) => mind.hurt),
    last: said && freeze({ who: said.who, to: said.to, text: said.text ?? null, on: point?.on ?? null, listensFor: point?.listensFor ?? null, about: !!point && (!!point.on || !!point.expects || graph.webs.includes(point.web)) }),
    // What "yes" and "no" mean here. After "Sunday, you mean?" a yes means what somebody thought they had heard.
    yes: point?.confirms ? yours?.move.unsure ?? null : keyOf(point?.yes), no: keyOf(point?.no),
    heard: freeze([...graph.heard.values()].map((one) => entry(one, asleep(one)))),
    subjects: freeze(graph.subjects.map(({ id, words, private: hidden }) => freeze({ id, words: words ?? '', private: !!hidden }))),
  });
}
