// A goal that is not in the file. Nearly always the honest answer about the chance is "I do not know" (the study tried 48 published rates in six
// classes, and only one class was narrow enough to say anything). What can still be said is the order of the steps and how to find out one's own rate.
const TYPES = [ // tried in this order; the first that fits
  { id: 'level', words: /\b(speak|learn|fluent|language|play the|instrument|piano|guitar|violin|draw|paint|code|cook|swim|dance|sing)\b/, name: 'reaching a level', steps: ['Find out how many hours others needed to reach this level.', 'Decide how many hours a week you have. The two together give the years.', 'Be tested by somebody who does not know you.'], once: 'one month in which you kept your hours' },
  { id: 'stop', words: /\b(stop|quit|give up|less|without|no more)\b/, name: 'stopping something', steps: ['Name a day on which you stop.', 'Get through the first month.', 'Still be without it after a year.'], once: 'one try, from the day you stopped' },
  { id: 'mark', words: /\b(under|in less than|\d+\s?(kg|km|k|miles|minutes|hours|pounds|kilos)|run|race|climb|lift|bench|marathon|triathlon|ironman|summit)\b/, name: 'a measured mark', steps: ['Begin, and be still at it after a month.', 'Reach the start.', 'Reach the mark.'], once: 'one attempt at the mark' },
  { id: 'gate', words: /\b(job at|work (at|for)|get into|admitted|accepted|scholarship|internship|hired|join|win|award|prize|championship|olympics?|medal|contest|cast in)\b/, name: 'a gate with a limited number of places', steps: ['Meet the conditions.', 'Apply.', 'Get through each round.', 'Accept.'], once: 'one application', most: 'At most about 1 in 8 applications to an open call like this is accepted, and for famous firms and schools far fewer: 1 in 100 to 1 in 300 where it was counted. Applications are not people. Counted at 11 such gates.' },
  { id: 'own', words: /\b(open|start|launch|found|build|release|publish|sell|own|make a|create)\b/, name: 'something of your own', steps: ['Start, with a first version.', 'Find the first person who pays for it or uses it.', 'Be still there after one year.', 'Be still there after five.'], once: 'one thing you brought to a first customer or reader' },
  { id: 'habit', words: /\b(every day|daily|habit|each (day|week|morning)|regularly|more often|wake up|sleep|read more|write more|exercise)\b/, name: 'a habit', steps: ['Start.', 'Be still at it after a month.', 'Do it without having to decide.'], once: 'one try, from the first day to the day you stopped' },
  { id: 'work', words: /\b(become|be an?|work as|\w+(er|or|ist|ian|ant|man|woman|smith|wright|keeper))\b/, name: 'an occupation', steps: ['Find out which training or paper the work asks for.', 'Finish it.', 'Find the first post.', 'Stay.'], once: 'one application for a first post' },
];

/** @returns {{type:string|null, name:string, steps:string[], once:string|null, most:string|null}} type null: the goal cannot be checked yet, so the city asks back */
export function ladder(text) {
  const line = ` ${String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `, found = TYPES.find((t) => t.words.test(line));
  return found ? { type: found.id, name: found.name, steps: found.steps, once: found.once, most: found.most ?? null } : { type: null, name: '', steps: [], once: null, most: null };
}
