// Robin, invented. Nobody has given these answers: they are drawn from a made-up character with a fixed seed, so that the pages can be tried without showing oneself.
// The forecasts beside them are real ones: each is locked before its answer is looked at, as in the city.
import { readFileSync } from 'node:fs';
import { createQuestions, DAY, dayOf, keyOf } from './questions.js';
import { NOBODY } from './forecast.js';

const read = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, import.meta.url), 'utf8'));
/** How Robin, invented, differs from others, in steps of the published spread. */
const CHARACTER = { 'ipip-C1': 0.2, 'ipip-C4': 0.6, 'ipip-C5': -1.4, 'ipip-C6': -0.3, 'ipip-N1': 0.9, 'ipip-E1': -0.8, 'ipip-E3': -1.1, 'ipip-O4': 0.9, 'ipip-O5': 1.3, 'ipip-A1': 0.7 };
const DEEDS = { cook: [6, 1, 1, 1], clean: [1, 0, 0, 1], shop: [2, 0, 1, 0], meet: [1, 0, 0, 0], tv: [2, 0, 0, 1], sport: [4, 1, 0, 1] }; // days of seven, then three yesterdays
const SAID = [
  ['2.1', 'In March I started to build a bookcase for the hall. I thought it would take three weekends. It was done in July.', [
    { kind: 'event', what: 'Built a bookcase for the hall', when: 'March to July', quote: 'In March I started to build a bookcase for the hall.' },
    { kind: 'estimate', what: 'Expected three weekends for the bookcase, needed about four months', quote: 'I thought it would take three weekends.' }]],
  ['2.3', 'Started 5, finished 2, still going 2, dropped 1.', [{ kind: 'estimate', what: 'Of 5 larger things started in the last twelve months 2 are finished, 2 still going, 1 dropped', quote: 'Started 5, finished 2, still going 2, dropped 1.' }]],
  ['4.1', 'I asked a colleague how to cut a dovetail joint. I went over and asked at lunch.', [{ kind: 'event', what: 'Asked a colleague for help, face to face', quote: 'I asked a colleague how to cut a dovetail joint.' }]],
  ['7.1', 'I want to have sold three pieces of furniture I made myself. There would be three receipts.', [{ kind: 'goal', what: 'Have sold three pieces of furniture made by hand', when: 'a year from now', quote: 'I want to have sold three pieces of furniture I made myself.' }]],
];
const CALENDAR = [
  { kind: 'habit', what: 'Tuesday 18:00 to 19:30: class', how_often: 1, when: 'every week' }, { kind: 'habit', what: 'Thursday 07:00 to 08:00: sport', how_often: 1, when: 'every week' },
  { kind: 'limit', what: 'Monday to Friday 09:00 to 13:00: work', how_often: 5, when: 'every week' },
];

function chance(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }

/** @param {number} now  @returns {{kind:string, source:string, id:string, at:number, value:object}[]} */
export const demo = (now) => {
  const questions = createQuestions({ lines: read('items'), work: read('work-lines'), days: read('days'), pairs: read('pairs') }), { forecasts, blockOf } = questions, toss = chance(7), entries = [];
  const normal = () => Math.sqrt(-2 * Math.log(1 - toss())) * Math.cos(2 * Math.PI * toss());
  const add = (kind, id, value, at, source = 'questions') => entries.push({ kind, source, id, at, value });
  let known = NOBODY, clock = now - 4 * DAY;
  function say(item, board, value, counted) {
    clock += 6_000;
    const locked = counted ? forecasts.lock(item, known, clock - 5_000) : null, { id, ...about } = item, key = keyOf(item);
    add('answer', key, { value, item: id, board, ...Object.fromEntries(['day', 'of', 'days', 'marks'].filter((k) => about[k] !== undefined).map((k) => [k, about[k]])) }, clock);
    if (locked) add('forecast', key, { question: key, kind: board, stranger: locked.stranger, city: locked.city, item: locked.item, behind: locked.behind, at: locked.at, outcome: value, settledAt: clock }, clock);
    known = forecasts.learn(known, item, value, clock);
  }
  function line(item) {
    const { mean, sd } = questions.lines.scales.find((s) => s.id === item.scale).norms, step = mean / 4 + CHARACTER[item.scale] * (sd / 2.6) + 0.75 * normal(), to = Math.min(5, Math.max(1, Math.round(step)));
    return item.keyed === -1 ? 6 - to : to;
  }
  for (let sitting = 0; sitting < 4; sitting++) {
    clock = now - (3 - sitting) * DAY - 3 * 3_600_000;
    const today = dayOf(clock);
    for (const [id, days] of Object.entries(DEEDS)) {
      if (sitting) say({ id, board: 'deeds', day: today - 1 }, 'deeds', days[sitting], true); else say({ id: `${id}.week`, board: 'deeds', of: id, days: 7, day: today - 1 }, 'deeds', days[0], false);
    }
    for (let n = 0; n < 10; n++) {
      const next = forecasts.next({ answers: [...known.answers, ...questions.items.filter((i) => blockOf(i) !== 'words').flatMap(({ id }) => [{ id }, { id, day: today - 1 }])] }, { day: today, seed: 7 });
      if (next?.board === 'words') say(next.item, 'words', line(questions.byId.get(next.item.id)), next.counted);
    }
  }
  SAID.forEach(([item, words, facts], i) => {
    const at = now - 2 * DAY + i * 90_000;
    add('answer', `interview/${item}`, { value: 'said', item, board: 'interview', words }, at);
    facts.forEach((fact, n) => add('fact', `interview/${item}/${n + 1}`, { ...fact, from: `interview/${item}`, confirmed: true }, at + 1000));
  });
  const brought = now - DAY, day = (back) => new Date(now - back * DAY).toISOString().slice(0, 10);
  add('import', 'calendar', { file: 'robin-invented.ics', name: 'Calendar', items: 214, of: 'event', first: day(190), last: day(1), counts: { work: 120, class: 26, sport: 31, club: 0, travel: 4, busy: 33 } }, brought, 'calendar');
  CALENDAR.forEach((fact, n) => add('fact', `file/calendar/${n + 1}`, { ...fact, from: 'file/calendar', confirmed: true }, brought + 1000, 'calendar'));
  return entries;
};
