// internet://registry/found: a club is founded in one page. The rule is put together from a closed list; what it says at the gate the program writes.
import { problems } from '../door.js';
import { SAYINGS, inPlainWords, sentence } from '../sayings.js';
import { addressOf } from '../state.js';
import { zoneWords } from '../tableTime.js';
import { GAP, NEVER, draft, run } from './kit.js';

const LIST = [
  ['Through people', ['written-answer', 'live-exam', 'member-vouching', 'paper-code-in-town', 'founder-judgement']],
  ['By oneself, and your computer looks for itself', ['code-own-website', 'code-github', 'code-orcid', 'dkim-mail']],
  ['At an official register', ['npi-registry', 'bar-register']],
];
const FIRST = { 'written-answer': { yes: 1, about: '' }, 'live-exam': { yes: 2, about: '' }, 'member-vouching': { vouchers: 1 }, 'dkim-mail': { domains: [] } };
const REGISTERS = ['npi-registry', 'bar-register'];
const NOTES = { 'founder-judgement': 'You read a few words and decide. The gate says so openly.', 'paper-code-in-town': 'You hang up a sheet with a code in a library or a shop, and the person tells you the code.', 'npi-registry': 'A register only says that such a person exists. So this needs somebody who vouches, too.', 'bar-register': 'A register only says that such a person exists. So this needs somebody who vouches, too.' };
const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const fresh = (desk) => ({ name: '', about: '', question: '', called: desk.me.one('name') ?? '', times: 'hourly', join: 'all', parts: new Map([['written-answer', { ...FIRST['written-answer'] }]]), alone: '', news: '' });

/** The tree of the rule from what has been chosen. Nothing chosen: the word of the host. */
export function ruleOf({ parts, join }) {
  const leaves = [...parts].map(([proof, given]) => { const more = Object.fromEntries(Object.entries(given).filter(([, v]) => (Array.isArray(v) ? v.length : v !== '' && v !== null))); return Object.keys(more).length ? { proof, with: more } : { proof }; });
  if (!leaves.length) return { proof: 'founder-judgement' };
  if (leaves.length === 1) return leaves[0];
  return join === 'any' ? { any: leaves } : join === 'two' && leaves.length > 2 ? { atLeast: 2, of: leaves } : { all: leaves };
}
/** Puts one of the three examples into the fields, to be changed at will. */
function use(form, one) {
  Object.assign(form, { name: one.name, about: one.forWhom, question: one.firstTopic, alone: one.alone, join: 'all', parts: new Map([[one.rule.proof, { ...(one.rule.with ?? {}) }]]), news: '' });
}

function condition(k, desk, form, id) {
  const on = form.parts.has(id), given = form.parts.get(id), set = (more) => { form.parts.set(id, { ...given, ...more }); desk.redraw(); };
  const readers = (key, label, n) => k.choice({ label, options: n.map((v) => ({ id: v, name: String(v) })), value: given[key], onPick: (v) => set({ [key]: v }) });
  return [
    k.check({ label: SAYINGS[id].title, note: on ? NOTES[id] ?? '' : '', on, onChange: (yes) => { if (yes) { form.parts.set(id, { ...(FIRST[id] ?? {}) }); if (REGISTERS.includes(id)) { form.parts.set('member-vouching', form.parts.get('member-vouching') ?? { vouchers: 1 }); form.join = 'all'; } } else form.parts.delete(id); desk.redraw(); } }),
    on && k.box(...[
      'about' in given && k.field({ label: id === 'live-exam' ? 'What is the talk about?' : 'What is the text about?', placeholder: '100 words on the chapter of this week', most: 80, value: given.about, onInput: (about) => { form.parts.set(id, { ...given, about }); }, onEnter: desk.redraw }),
      'yes' in given && readers('yes', id === 'live-exam' ? 'How many members talk with them' : 'How many members read it', [1, 2]),
      'vouchers' in given && readers('vouchers', 'How many members have to know them', [1, 2, 3]),
      'domains' in given && k.field({ label: 'Which addresses count? The part after the @', placeholder: 'university.example, city.example', most: 400, value: given.domains.join(', '), onInput: (text) => { form.parts.set(id, { ...given, domains: text.split(/[,\s]+/).filter(Boolean) }); }, onEnter: desk.redraw }),
    ].filter(Boolean)),
  ];
}

export function drawFound(k, desk) {
  const form = draft(desk, 'found', () => fresh(desk)), { line, follow } = desk, field = (label, key, more = {}) => k.field({ label, value: form[key], onInput: (text) => { form[key] = text; }, ...more });
  const rule = ruleOf(form), wrong = problems(rule), garden = desk.drafts.get('found garden') ?? null;
  const found = async () => {
    const zone = zoneHere(), { name, about, question, called, times, alone } = form;
    const answer = await run(desk, form, 'found', { name, about, question, called, times, alone, rule: ruleOf(form), zone, garden });
    if (answer) { desk.drafts.delete('found'); desk.drafts.delete('found garden'); desk.redraw(); follow(addressOf(answer.club)); }
  };
  return [
    k.p('A club begins with one person: you. You choose what it is about, put a question on the table, and say what somebody has to bring who wants to come in. ', garden ? `It will stand in garden ${garden}.` : 'It gets the first garden that is free.'),
    desk.ready().length > 0 && k.box(k.p('Three that already make sense for one person alone. Take one and change what you like:'), k.list(desk.ready().map((one) => [k.link(one.name, () => { use(form, one); desk.redraw(); }), k.quiet(`${GAP}${one.forWhom}`)]))),
    k.heading('The club'),
    field('Its name', 'name', { most: 60 }),
    field('What it is about, or for whom', 'about', { most: 160 }),
    field('The question on the first table', 'question', { most: 300, lines: 2, hint: 'A question that somebody can answer from their own life or reading works better than a subject.' }),
    field('What the others there shall call you', 'called', { most: 40, hint: 'It need not be your real name. Every club knows you under a key of its own, so two clubs cannot find out that they know the same person.' }),
    k.heading('Who may come in'),
    k.p('Choose what somebody has to bring. When it is there, you still say yes or no yourself.'),
    LIST.map(([title, ids]) => k.box(k.p(k.strong(title)), ids.map((id) => condition(k, desk, form, id)))),
    form.parts.size > 1 && k.choice({ label: 'How much of it?', options: [{ id: 'all', name: 'All of it' }, { id: 'any', name: 'One of it is enough' }, ...(form.parts.size > 2 ? [{ id: 'two', name: 'Any two of it' }] : [])], value: form.join, onPick: (join) => { form.join = join; desk.redraw(); } }),
    k.small(NEVER),
    k.heading('When turns appear'),
    k.choice({ label: 'Everybody has a few words a day. They do not appear at once, so nobody has to be quick.', options: [{ id: 'hourly', name: 'One turn a day, on the hour from 8:00 to 19:00' }, { id: 'letters', name: 'Three turns a day, at 8:00 and 18:00, like letters' }], value: form.times, onPick: (times) => { form.times = times; desk.redraw(); } }),
    k.small(`The club goes by your clock: ${zoneWords(zoneHere())}.`),
    k.rule(),
    wrong.length ? k.p('This rule does not work yet: ', wrong.map(inPlainWords).join('. '), '.') : k.p('At the gate will stand: ', k.strong(form.name || 'the name'), `. ${sentence(rule)}`),
    k.p(line.busy('found') ? k.quiet('The gate is being hung.') : k.link('Found this club', found)),
    k.news(form.news),
  ];
}
