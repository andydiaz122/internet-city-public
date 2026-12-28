// What the city works out from the answers, for the page that shows it. Nothing here is ever stored: it is made when somebody looks, and says what it rests on.
const PRIOR = 3, SURE = 1.28; // the published share is worth three days, as in the forecasts; four of five true values lie this many spreads around

/** The sides of a person in plain words. The names of the questionnaire stand beside them; none of them is a verdict. */
export const SIDES = Object.freeze({
  'ipip-C1': 'Getting things done', 'ipip-C4': 'Doing more than is asked', 'ipip-C5': 'Starting and carrying on', 'ipip-C6': 'Thinking before acting', 'ipip-N1': 'Worrying',
  'ipip-E1': 'Being at ease with people', 'ipip-E3': 'Taking the lead', 'ipip-O4': 'Liking change', 'ipip-O5': 'Liking theory and hard reading', 'ipip-A1': 'Trusting others',
  'riasec-R': 'Building and repairing', 'riasec-I': 'Finding things out', 'riasec-A': 'Art, music and writing', 'riasec-S': 'Helping and teaching', 'riasec-E': 'Leading and selling', 'riasec-C': 'Order, records and numbers',
});

/** On how many days of a week each deed probably happens. A range, because a few days say little.
 *  @returns {{id:string, name:string, days:number, low:number, high:number, usual:number}[]} days: how many days the visitor has told about; usual: other people */
export function habitsOf({ questions, known }) {
  return questions.days.deeds.flatMap(({ id, name, weekday, weekend }) => {
    const rows = known.answers.filter((a) => (a.of ?? a.id) === id), days = rows.reduce((n, a) => n + (a.days ?? 1), 0), usual = (5 * weekday + 2 * weekend) / 7;
    if (!days) return [];
    const p = (rows.reduce((n, a) => n + a.answer, 0) + PRIOR * usual) / (days + PRIOR), off = SURE * Math.sqrt((p * (1 - p)) / (days + PRIOR)), week = (x) => Math.round(7 * Math.min(1, Math.max(0, x)));
    return [{ id, name, days, low: week(p - off), high: week(p + off), usual: Math.round(70 * usual) / 10 }];
  });
}
/** What was taken how often, of the times when only one of the two things had it. @returns {{mark:string, taken:number, of:number}[]} */
export function tastesOf({ known }) {
  const marks = new Map();
  for (const { marks: [a, b], answer } of known.answers.filter((x) => x.board === 'taste' && x.marks?.length === 2)) {
    for (const [mine, others, taken] of [[a, b, answer === 0], [b, a, answer === 1]]) for (const mark of mine.filter((m) => !others.includes(m))) { const at = marks.get(mark) ?? { mark, taken: 0, of: 0 }; marks.set(mark, { mark, taken: at.taken + taken, of: at.of + 1 }); }
  }
  return [...marks.values()].sort((x, y) => y.taken / y.of - x.taken / x.of || y.of - x.of);
}
