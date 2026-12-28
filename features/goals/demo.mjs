// Robin is a fictional student preparing for a first software job.
const DAY = 86_400_000;

export function demo(now = Date.now()) {
  return [
    { kind: 'goal', source: 'you', id: 'software-engineer', at: now - 2 * DAY, value: {
      words: 'I want to work as a software engineer', goal: 'software-engineer', first: { start: 'first-job' }, answers: { job_knowledge: 0.7, work_sample: 1.5 }, levers: ['search_course'], own: { 'first-job': { tries: 1, passed: 0 } },
      next: { when: 'Monday evening', then: 'write one automated test for my portfolio project' }, since: now - 90 * DAY,
    } },
    { kind: 'record', source: 'you', id: 'robin-first-application', at: now - 30 * DAY, value: { what: 'Work in the field', tried: 1, through: 0, since: now - 30 * DAY, goal: 'software-engineer', step: 'first-job' } },
  ];
}
