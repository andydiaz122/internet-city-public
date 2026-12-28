// The page of one goal: where one starts and how many get through, side by side; then the steps, what would change it, what came of it,
// and the visitor's own next step as the last thing.
import { people } from '../chances.js';
import { QUESTIONS } from '../desk.js';
import { drawRows } from '../rows.js';
import { FIVE, withAnswer, withFirst, withNext } from '../said.js';
import { talkFor } from '../talks.js';
import { between, facts, fateOf, gain, listed, noun, offer, outcome, passing, SURE, titled } from '../words.js';
import { missing } from './ask.js';
import { planFields } from './plan.js';
import { countryOf } from './list.js';

const GAP = '\u2003'; // between two links
const REAL = /^Only a real result/; // the questions of evidence.json that ask for a test, not for an opinion

/** @param k the kit of a sheet  @param {object} desk  @param {string} id of the goal  @param {{walk:(id:string)=>void, typed:{when?:string, then?:string}, brief:boolean}} go  brief: a small window */
export function drawGoal(k, desk, id, go) {
  if (desk.state !== 'there') return missing(k, desk);
  const view = desk.view(id), change = (fn) => desk.change(id, fn);
  const links = k.p(k.link('Another goal', 'internet://rehearsal/goal'), GAP, k.link('All goals', 'internet://rehearsal/goals'), GAP, k.link('Where the figures come from', 'internet://rehearsal/sources'));
  if (view.wrong) return [k.p('What the vault holds about this goal does not fit together, so the city names no figure.'), k.small(view.wrong), k.p(k.link('Forget it and start again', () => desk.forget(id))), links];
  return [
    k.p(view.goal.oneLine), k.small(`Example for ${countryOf(view.goal.country).replace(/^United/, 'the United')}. The way may be another where you live.`),
    go.brief ? [result(k, view, id, go), questions(k, view, change)] : k.columns(questions(k, view, change), staying(k.box(...[result(k, view, id, go)].flat(9)))), // on a telephone the answer comes before six questions
    steps(k, desk, view, id), offers(k, desk, view, id), happened(k, desk, view, id), nextStep(k, desk, view, id, go), k.rule(), links,
  ];
}

/** The figures stay in sight while one answers what stands beside them. */
function staying(box) { if (box?.style) { box.style.position = 'sticky'; box.style.top = '0'; } return box; }

function questions(k, { ask, said, answers, from, walk }, change) {
  const ahead = new Set(walk.steps.map((s) => s.id)), [start, ...groups] = ask.first, left = start.choices.filter((c) => !(said.own[c.id]?.passed > 0)), asked = ask.inputs.slice(0, QUESTIONS);
  const effect = (id) => [...walk.used, ...walk.left].find((u) => u.id === id)?.why ?? ''; // what this answer has moved, or why it counts for nothing
  return [
    k.heading('Where do you start?'),
    left.length > 1 && k.choice({ label: 'My next step is', options: left, value: walk.steps.find((s) => left.some((c) => c.id === s.id))?.id ?? null, onPick: (step) => change((s) => withFirst(s, 'start', step)) }),
    groups.filter((g) => ahead.has(g.id)).map((g) => k.choice({ label: g.ask, options: [...g.choices, { id: null, name: 'none of these' }], value: said.first[g.id] ?? null, hint: g.otherwise ? `Otherwise counted: ${g.otherwise}.` : '', onPick: (group) => change((s) => withFirst(s, g.id, group)) })),
    asked.length > 0 && k.small('Compare yourself with people who start the same way. Leave out what you do not know: what is left out does not count.'),
    asked.map((q) => k.choice({ label: q.ask, options: [...FIVE, { id: null, name: 'leave it out' }], value: answers[q.id] ?? null, hint: [from[q.id] ? `Filled in from your answers at home about ${listed(from[q.id])}. There you were compared with people in general, not with those who start here, so change it if it is wrong.` : REAL.test(q.how) ? 'Only a real result counts here.' : '', effect(q.id)].filter(Boolean).join(' '), onPick: (value) => change((s) => withAnswer(s, q.id, value)) })),
    !asked.length && k.p('There are no more questions for this goal.'),
  ];
}

function result(k, view, id, go) {
  const { walk, told, figures, piles, of } = view, said = outcome(walk, told), changed = figures.filter((f) => f.changed).length;
  const words = [said.main, ...said.more], fates = piles.map((p) => [String(p.many), fateOf(p, walk)]);
  if (!walk.steps.length) return [k.heading('How many get through'), k.p(said.main)];
  return [
    k.heading('How many get through'),
    walk.chain.length > 0 && drawRows(k, figures, fates.map((f) => f.join(' ')).join(', ')),
    changed > 0 && k.small(`Marked: ${changed} of ${of.toLocaleString('en-US')} whose way changes with what you mean to do.`),
    k.large(words[0]), said.range && k.range(said.range), words.slice(1).map((w) => k.p(w)),
    walk.chain.length > 0 && [k.table(fates, { right: [0] }), k.p(k.link(`Let ${of === 1000 ? 'a thousand' : 'a hundred'} ${noun(walk.per)} walk it`, () => go.walk(id)))],
    walk.chain.length === 0 && walk.steps.length > 1 && k.p('If you are past this step already, say so under “My next step is”.'),
    k.small('Your answers move this less than most people think. The steps themselves decide.'),
  ];
}

function steps(k, desk, { walk }, id) {
  if (!walk.steps.length) return null;
  const main = walk.steps.filter((s) => !s.side), beside = walk.steps.filter((s) => s.side), one = (s) => step(k, desk, s, id, walk);
  return [k.heading('The steps'), k.steps(main.map(one)), beside.length > 0 && [k.p('Beside the way, shown and not counted in:'), k.list(beside.map(one))],
    walk.overall.map((w) => k.p(`Counted by others for the whole way: ${people(w.share)}${w.from ? `, from ${w.from}` : ''}${w.to ? ` to ${w.to}` : ''}. `, w.source && k.link(`${w.source.title}, ${w.source.year}`, w.source.url)))];
}
function step(k, desk, s, id, walk) {
  const { known, missing: unknown } = facts(s), { gate } = desk.stepOf(id, s.id) ?? {}, talk = talkFor(s.id), moved = s.chance && people(s.chance.middle) !== people(s.crowd);
  const who = s.group && titled(s.group), year = s.year && !String(who).includes(s.year) ? `, ${s.year}` : '';
  return [
    k.p(k.strong(s.name), s.chance ? `: ${passing(s.crowd)}.` : ': rate unavailable.', moved && ` With your answers ${people(s.chance.middle)} (honest range ${between(s.chance)}).`),
    k.small(s.words, ' ', s.chance && who && `Counted: ${who}${year}. ${SURE[s.confidence] ?? ''} `, s.source && [`Source${s.source.year && !s.source.title.includes(s.source.year) ? `, ${s.source.year}` : ''}: `, k.link(s.source.title, s.source.url)]),
    k.small([...known.map(([what, text]) => `${what}: ${text}.`), unknown, gate ? '' : 'No study says what makes a difference here, so no answer moves this step.', walk.per && s.per && s.per !== walk.per ? `This counts ${noun(s.per)}, not ${noun(walk.per)}, so it is not multiplied with the others.` : ''].filter(Boolean).join(' '), talk && [' ', k.link('Rehearse a talk for this step', `internet://rehearsal/stage/${talk.scene}`)]),
  ];
}

function offers(k, desk, { offers: list, walk, of }, id) {
  if (!walk.steps.length) return null;
  if (!list.length) return [k.heading('What would change it'), k.p(walk.chain.length ? 'The studies the city knows found nothing that moves these steps.' : 'The city has no rate for the next step, so it cannot estimate what would change it.')];
  return [k.heading('What would change it'), k.steps(list.map((o) => {
    const { text, cost, rests } = offer(o);
    return [k.strong(text), `. ${gain(o.more, of, walk)}. `, k.link(o.on ? 'Leave it out again' : 'Count it in', () => desk.lever(id, o.id, !o.on)), k.small(`Costs ${cost}. ${rests}`)];
  }))];
}

function happened(k, desk, { walk, said }, id) {
  const next = walk.steps.find((s) => !s.side), last = desk.lastTry(id), { many, score } = desk.score, tries = said.own[next?.id]?.tries ?? 0;
  return [k.heading('What came of it'),
    next && [k.p(`Have you really tried “${next.name}”? `, k.link('I got through', () => desk.tried(id, next.id, true)), GAP, k.link('I did not get through', () => desk.tried(id, next.id, false))),
      k.small(tries ? `Tried ${tries === 1 ? 'once' : `${tries} times`} so far.` : 'Only real tries count. A rehearsal never moves a number.')],
    k.news(last ? `${last.passed ? 'Written down: you got through' : 'Written down: you did not get through'} “${last.name}”.` : ''), last && k.p(k.link('Take it back', () => desk.takeBack())),
    many > 0 && k.small(score === null ? `The city has kept what it had said before ${many === 1 ? 'one try' : `${many} tries`}. After ten it tells you how good its figures were for you.` : `How good the city's figures were for you, over ${many} tries: ${score.toFixed(2)}. 0 would be perfect; always saying 50 of 100 would give 0.25.${score > 0.25 ? ' So for you they were worse than a coin.' : ''}`)];
}

function nextStep(k, desk, { said }, id, go) {
  const save = (when, then) => desk.change(id, (s) => withNext(s, when, then));
  return [k.heading('Your next step'), ...planFields(k, { next: said.next, typed: go.typed, save, again: desk.fresh, example: 'take one old examination' })];
}
