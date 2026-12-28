// What Robin Vale, who does not exist, has tried out on the stage: one talk whose day was yesterday, and one that is still to come.
import { dayOf, practised } from './diary.js';

const DAY = 864e5;

export const demo = (now) => [
  { kind: 'rehearsal', source: 'practice', at: now - 3 * DAY, value: practised({ scene: 'ask-for-pay', runs: 2, now: now - 3 * DAY, keepWords: true, sentence: 'Between 70,000 and 76,000, from March.', realDate: dayOf(now - DAY) }) },
  { kind: 'rehearsal', source: 'practice', at: now - DAY, value: practised({ scene: 'oral-exam', runs: 1, now: now - DAY, keepWords: false, sentence: '', realDate: dayOf(now + 9 * DAY) }) },
];
