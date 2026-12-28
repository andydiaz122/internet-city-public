// A step of a goal that is a talk with somebody can be rehearsed: on the stage, and in a room of the town as soon as one is
// there. Each entry names a scene (stage/data/scenes.json), one of the steps that scene is for, the steps of a goal
// (data/careers.json) at which it helps, and what the desk is told when somebody comes from there. A test holds the files together.
import { library } from '../../sim/content/library.js';
import { makeWish } from '../../sim/desk/wish.js';

const INTERVIEW = { room: 'one-company', wants: 'be-examined' };
const FIRST_DAYS = { room: 'a-new-team', wants: 'get-to-know' };
export const TALKS = [
  { scene: 'interview-new-field', for: 'apply for a first job in a new field', ...INTERVIEW, said: 'I have an interview, and the field is new to me.', steps: ['residency-match', 'internship-match', 'lawyer-job', 'airline-job', 'first-classroom', 'find-apprenticeship', 'selection', 'tenure-track-post', 'first-job',
    'without-degree', 'job-in-field', 'top-firm-internship', 'journalism-job', 'course-to-industry', 'first-interview', 'second-interview', 'elite-firm', 'any-firm'] },
  { scene: 'pitch-to-lender', for: 'raise money', wants: 'persuade', said: 'I have a meeting with somebody who can put money into my plan.', steps: ['investor-meeting', 'partner-review'] },
  { scene: 'pitch-to-lender', for: 'start a business', wants: 'persuade', said: 'I want to ask a bank for a loan for my business.', steps: ['first-payroll'] },
  { scene: 'first-day', for: 'learn on the job', ...FIRST_DAYS, said: 'I start in a new team where everybody knows each other.', steps: ['residency', 'apprenticeship', 'field-training', 'certification'] },
  { scene: 'oral-exam', for: 'get a licence or a degree', wants: 'be-examined', said: 'I have an oral exam.', steps: ['finish-doctorate'] }, // a thesis is defended
  { scene: 'hard-criticism', for: 'show my work to somebody who knows', wants: 'listen', said: 'I want to show my work to somebody who knows, and hear what is wrong with it.', steps: ['first-sale'] },
  { scene: 'no-thanks', for: 'stop smoking', wants: 'refuse', said: 'Friends will offer me a cigarette, and I want to say no.', steps: ['attempt'] },
];

/**
 * @param {string} step   its id in careers.json
 * @param {object} rooms  the rooms that are there; without it those of the town
 * @returns {{ scene: string, for: string, room: string|null, part: number|null, wish: object }|null}  `room` is null until such a
 *   room exists; `wish` is what the desk begins with, for the visitor to change
 */
export function talkFor(step, rooms) {
  const talk = TALKS.find(({ steps }) => steps.includes(step));
  if (!talk) return null;
  // As the second argument of `map` there comes a number.
  const there = Object.hasOwn(typeof rooms === 'object' && rooms ? rooms : library.rooms, talk.room ?? '');
  const room = there ? talk.room : null;
  return { scene: talk.scene, for: talk.for, room, part: room ? 0 : null, wish: makeWish({ room, said: talk.said, wants: talk.wants }) };
}
