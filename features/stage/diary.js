// What stays of a rehearsal: entries of the kind `rehearsal` in the vault, and only if the visitor wants one. Never the state of a talk, never
// how it ended, never that somebody was in danger. The names of the fields are those of docs/FEATURES.md.
const DAY = /^\d{4}-\d\d-\d\d$/;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const AFTERWARDS = Object.freeze([
  ['whatTheySaidFirst', 'What did they say first?'],
  ['whatWasNotRehearsed', 'What came that you had not rehearsed?'],
  ['result', 'What came of it?'],
  ['whenNext', 'Is there a next time, and when?'],
]);

const two = (n) => String(n).padStart(2, '0');
/** The day by the clock of the visitor, as in a field for a date. */
export const dayOf = (now) => { const d = new Date(now); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const isDay = (text) => DAY.test(text ?? '') && dayOf(new Date(`${text}T12:00:00`)) === text;
export const sayDay = (day) => (isDay(day) ? `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}` : '');
const clean = (value) => Object.fromEntries(Object.entries(value).filter(([, v]) => v !== '' && v !== null && v !== undefined));

/** @param {{scene:string, runs:number, now:number, keepWords:boolean, sentence?:string, realDate?:string}} o */
export const practised = ({ scene, runs, now, keepWords, sentence = '', realDate = '' }) => clean({ scene, when: dayOf(now), runs, sentenceTried: keepWords === true ? sentence.trim().slice(0, 600) : '', realDate: isDay(realDate) ? realDate : '' });
/** The four answers after the real talk, added to what was kept before. */
export const added = (value, answers) => clean({ ...value, ...Object.fromEntries(AFTERWARDS.map(([key]) => [key, String(answers[key] ?? '').trim().slice(0, 1200)])) });

const entries = (list) => (Array.isArray(list) ? list : []).filter((e) => e?.value && typeof e.value.scene === 'string');
const answered = (value) => AFTERWARDS.some(([key]) => value[key]);
/** The talks whose day has passed and about which nothing has been said yet. today: the day itself counts, too; days: longer ago than this, nobody asks any more */
export const waiting = (list, now, { today = false, days = 14 } = {}) => entries(list).filter(({ value }) => isDay(value.realDate) && !answered(value) && (today ? value.realDate <= dayOf(now) : value.realDate < dayOf(now)) && value.realDate >= dayOf(now - Math.min(days, 36500) * 864e5));
export const kept = entries;
/** Asked once and never again: without a date there is nothing to ask about. */
export const unasked = ({ realDate, ...value }) => value;
