// Where somebody has worked and learned: from a curriculum vitae as text, or from the tables of a LinkedIn export. Only what stands in the file, and every line is shown before it is kept.
// Nothing is concluded from it: no age from the dates, no origin from a name or a language, no reason for a gap.
import { touchy } from '../hush.js';
import { table } from './csv.js';
import { MONTHS } from './dates.js';

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?', DATE = `(?:${MONTH}\\s+|\\d{1,2}[/.])?(?:19|20)\\d\\d`;
const SPAN = new RegExp(`(${DATE})\\s*(?:-|–|—|to|until|/)\\s*(${DATE}|present|now|today|current)|\\b(?:since|from)\\s+(${DATE})|(${DATE})`, 'i');
/** What belongs to nobody but the visitor or to somebody else: address, telephone, birth, family, referees. */
const PRIVATE = /@|\b(?:phone|tel|mobile|address|street|avenue|zip|postcode|born|birth|nationality|citizenship|marital|married|single|children|referees?|references?|passport|gender|age)\b|(?:\+|00)\d[\d\s()/-]{6,}|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/i;
const HEADS = [['work', /^(?:(?:work|professional|relevant)\s+)?(?:experience|employment(?: history)?|work history|career|positions?)$/i], ['school', /^(?:education|studies|training|qualifications|academic background)(?: and training)?$/i], ['skills', /^(?:(?:technical|key|core)\s+)?(?:skills|competenc(?:es|ies)|tools)$/i], ['away', /^(?:personal(?: details| information| data)?|contact(?: details)?|referees?|references?|hobbies|interests|languages|profile|summary|about me|publications|awards)$/i]];
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const nothing = (s) => touchy(s) !== null && touchy(s) !== 'money' && touchy(s) !== 'your age';

/** Month and year as a number of months, or null. @param {string} s */
function monthsOf(s, now) {
  if (/present|now|today|current/i.test(s)) return { at: now.getFullYear() * 12 + now.getMonth(), exact: true };
  const year = /(?:19|20)\d\d/.exec(s)?.[0], word = /[a-z]{3}/i.exec(s)?.[0].toLowerCase(), digits = /^(\d{1,2})[/.]/.exec(s.trim())?.[1], month = word ? MONTHS.findIndex((m) => m.toLowerCase().startsWith(word)) : digits ? digits - 1 : -1;
  return year ? { at: year * 12 + Math.max(0, month), exact: month >= 0 } : null;
}
/** "June 2019 to March 2021, 1 year 9 months". How long only when both ends name a month. */
export function spanInWords(from, to, now = new Date()) {
  if (!to) return from;
  const [a, b] = [monthsOf(from, now), monthsOf(to, now)], n = a?.exact && b?.exact && b.at >= a.at ? b.at - a.at : 0, years = Math.floor(n / 12), months = n % 12;
  const long = [years && `${years} ${years === 1 ? 'year' : 'years'}`, months && `${months} ${months === 1 ? 'month' : 'months'}`].filter(Boolean).join(' ');
  return `${from} to ${/present|now|today|current/i.test(to) ? 'today' : to}${long ? `, ${long}` : ''}`;
}

export function readCv(text, { now }) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.replace(/^[\s•·*–-]+/, '').replace(/\s+/g, ' ').trim()), facts = [], skills = [];
  let part = 'top', dropped = 0;
  lines.forEach((line, i) => {
    if (!line) return;
    const head = HEADS.find(([, like]) => like.test(line.replace(/:$/, '')));
    if (head) { part = head[0]; return; }
    if (part === 'away' || PRIVATE.test(line) || nothing(line)) { dropped++; return; }
    if (part === 'skills') { skills.push(...line.replace(/^[^:]{1,30}:/, '').split(/[,;|•·]/).map((s) => s.trim().replace(/[.]$/, '')).filter((s) => s.length > 1 && s.length < 50)); return; }
    const span = SPAN.exec(line);
    if (!span || part === 'top') return;
    const rest = line.replace(span[0], ' ').replace(/[(),|–—\s-]+$/, '').replace(/^[(),|:–—\s-]+/, '').replace(/\s{2,}/g, ' ').trim(), title = rest || [lines[i - 1], lines[i + 1]].find((l) => l && !SPAN.test(l) && !PRIVATE.test(l) && !HEADS.some(([, h]) => h.test(l)));
    if (title) facts.push({ kind: part === 'school' ? 'event' : 'role', what: `${part === 'school' ? 'Learned' : 'Worked'}: ${title.slice(0, 160)}`, when: spanInWords(span[1] ?? span[3] ?? span[4], span[2], new Date(now)), quote: line.slice(0, 300) });
  });
  const claims = [...new Set(skills)].filter((s) => !nothing(s)).slice(0, 20).map((s) => ({ kind: 'skill', what: s, when: 'you wrote it', quote: s }));
  if (!facts.length && !claims.length) return null;
  const jobs = facts.filter((f) => f.kind === 'role').length;
  return {
    items: facts.length + claims.length, of: 'line', facts: [...facts.slice(0, 30), ...claims],
    says: `${many(jobs, 'job')}, ${many(facts.length - jobs, 'entry', 'entries')} under education, ${many(claims.length, 'skill')}.`,
    limits: `${dropped ? `${dropped} ${dropped === 1 ? 'line' : 'lines'} with contact or private details ${dropped === 1 ? 'was' : 'were'} left out. ` : ''}A skill is what you wrote, not something the city has seen.`,
  };
}

const COLUMNS = {
  positions: { title: /^title$/i, at: /^company/i, from: /^start/i, to: /^(finish|end)/i }, education: { at: /^school/i, title: /^degree/i, from: /^start/i, to: /^end/i }, skills: { name: /^name$/i },
  certifications: { name: /^name$/i, at: /^authority$/i, from: /^start/i }, languages: { name: /^name$|^language$/i }, projects: { name: /^title$/i, from: /^start/i, to: /^(finish|end)/i }, courses: { name: /^name$/i },
  learning: { name: /title$/i, done: /complet/i },
};
/** @param {Object<string, string>} texts the tables by their names without ".csv", in small letters */
export function readLinkedIn(texts, { now }) {
  const of = (name) => (texts[name] === undefined ? [] : table(texts[name], COLUMNS[name]).rows.filter((r) => Object.values(r).some(Boolean) && !Object.values(r).some(nothing))), span = (r) => (r.from ? spanInWords(r.from, r.to || (r.to === '' ? 'present' : ''), new Date(now)) : 'unknown');
  const entry = (kind, what, when, r) => ({ kind, what: what.slice(0, 200), when, quote: Object.values(r).filter(Boolean).join(', ').slice(0, 300) });
  const learning = of('learning'), done = learning.filter((r) => r.done && !/^n\/?a$/i.test(r.done)).length;
  const facts = [
    ...of('positions').filter((r) => r.title).map((r) => entry('role', `Worked: ${r.title}${r.at ? `, ${r.at}` : ''}`, span(r), r)),
    ...of('education').filter((r) => r.at || r.title).map((r) => entry('event', `Learned: ${[r.title, r.at].filter(Boolean).join(', ')}`, r.from ? spanInWords(r.from, r.to, new Date(now)) : 'unknown', r)),
    ...of('certifications').filter((r) => r.name).map((r) => entry('event', `Certificate: ${r.name}${r.at ? `, ${r.at}` : ''}`, r.from || 'unknown', r)),
    ...of('projects').filter((r) => r.name).map((r) => entry('event', `Project: ${r.name}`, r.from ? spanInWords(r.from, r.to, new Date(now)) : 'unknown', r)),
    ...of('skills').filter((r) => r.name).slice(0, 25).map((r) => entry('skill', r.name, 'you wrote it', r)),
    ...of('languages').filter((r) => r.name).map((r) => entry('skill', `Language: ${r.name}`, 'you wrote it', r)),
    ...of('courses').filter((r) => r.name).slice(0, 15).map((r) => entry('event', `Course: ${r.name}`, 'unknown', r)),
    ...(learning.length >= 5 ? [{ kind: 'habit', what: `Finished ${done} of ${learning.length} courses on LinkedIn Learning`, when: 'by the export' }] : []),
  ];
  if (!facts.length) return null;
  const n = (kind, start) => facts.filter((f) => f.kind === kind && f.what.startsWith(start)).length;
  return { items: facts.length, of: 'line', facts: facts.slice(0, 60), says: `${many(n('role', 'Worked'), 'position')}, ${many(n('event', 'Learned'), 'school')}, ${many(facts.filter((f) => f.kind === 'skill').length, 'skill or language', 'skills and languages')}.`, limits: 'Contacts, messages, recommendations and what LinkedIn guesses about you are in the export too. They are not opened.' };
}
