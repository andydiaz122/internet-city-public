// How a sheet is set: from the data of sim/sheet.js and what the visitor has written on it, to words, fields and links. It decides nothing about the evening.
const GAP = '\u2003';
const wide = (text) => text.replace(/ (?=[0-9]+(?::|\b))/g, ' ');

/** The lines of a place: the time, who, and the words, those of the visitor in bold. */
const linesOf = (k, lines) => k.table(lines.map(({ at, name, yours, text }) => {
  const words = text ?? 'something that is nobody’s business. It was not kept.';
  return [at, yours ? k.strong('you') : name, yours && text ? k.strong(words) : words];
}));
const said = (k, list) => list.map(({ text }) => k.p(wide(text)));

/** The place itself. Of a second try both are there, one under the other, and none is called the better one. */
function placeOf(k, sheet) {
  if (!sheet.before) return k.box(...said(k, sheet.head), linesOf(k, sheet.lines), ...said(k, sheet.after));
  return k.box(...said(k, sheet.head), k.small('The first time'), linesOf(k, sheet.before.lines), k.small('This time'), linesOf(k, sheet.lines), ...said(k, sheet.after));
}

function thoughtOf(k, thought) {
  return thought && k.box(k.p(`What ${thought.name} was thinking at ${thought.at}: `, `“${thought.text}”`), k.small('Written by us. In a real evening nobody hands you this line.'));
}

function takeOf(k, sheet, { take }, act) {
  return k.box(
    k.heading('To take along'),
    k.field({ label: 'If …', placeholder: sheet.when, value: take.when ?? '', lines: 2, most: 200, onInput: act.when }),
    k.field({ label: '… then I say:', value: take.say ?? '', lines: 2, most: 400, onInput: act.say }),
    k.field({ label: 'The day of the real talk', hint: 'At the round table in the town they ask you about it, once before that day and once after it.', type: 'date', value: take.day ?? '', most: 10, onInput: act.day }),
  );
}

/** What luck alone does to two of the numbers, and who played the hundred evenings that show it. */
function luckOf(k, lines) {
  if (lines === 'works') return k.small('How far luck alone goes is being worked out. A hundred evenings are played for it.');
  return lines.length > 0 && k.box(...lines.flatMap((one) => [k.p(one.text), one.high !== undefined && k.range(one)]), k.small('From a hundred evenings with somebody who is not you. They ask as often as you did, and talk as long.'));
}
function moreOf(k, { fold }, lines) {
  const { guess, places, unasked } = fold;
  return k.box(
    ...said(k, guess),
    luckOf(k, lines ?? fold.luck),
    places.length > 0 && k.box(k.small('Other places on this evening'), k.list(places.map(({ text }) => wide(text)))),
    unasked.length > 0 && k.box(k.small('Where there was more to hear'), k.list(unasked.map(({ text }) => wide(text)))),
  );
}
/** Where nothing leads back to the table any more, the reason. */
function backOf(k, { sheet, tries, barred }) {
  const why = sheet.again.why || (tries === null ? barred : 'You have been back here three times.');
  return why && k.small(why);
}
export const hasMore = ({ fold }) => fold.guess.length + fold.luck.length + fold.places.length + fold.unasked.length > 0;

/**
 * @param {object} k  the kit of src/web/sheet.js
 * @param {{sheet:object, wrote:object, on:boolean, more:boolean, leaving:boolean, tries:number|null, barred:string, news:string, back:string, luck?:object[]|'works', further?:boolean}} s  on: has the visitor answered the question, or passed it over?
 *   Before that nothing else is shown; tries: how often this place can still be played, null where no way leads back to the table, and `barred` says why; back: the words of the link away from here; luck: its lines, or that they are being worked out; further: that they can be
 */
export function drawSheet(k, s, act) {
  const { sheet, wrote } = s, first = [
    sheet.title && k.small(sheet.title),
    placeOf(k, sheet),
    k.field({ label: sheet.ask, value: wrote.wanted ?? '', lines: 2, most: 2000, focus: !s.on, onInput: act.wanted, onEnter: act.on }),
  ];
  if (!s.on) return [...first.filter(Boolean), k.p(k.link('Go on', act.on), k.quiet(`${GAP}You can leave it empty.`))];
  return [
    ...first, thoughtOf(k, sheet.thought),
    s.tries > 0 ? k.p(k.link('Say it now', act.again), k.quiet(`${GAP}The table goes back to ${sheet.place.at}. ${['', 'Once more.', 'Twice more.', 'You can do that three times.'][s.tries]}`)) : backOf(k, s),
    takeOf(k, sheet, { take: wrote.take ?? {} }, act),
    (hasMore(sheet) || s.further) && k.p(k.link(s.more ? 'Less from tonight' : 'More from tonight', act.more)),
    s.more && moreOf(k, sheet, s.luck),
    k.rule(),
    k.news(s.news),
    s.leaving ? k.p('It will be gone from everywhere, for good. ', k.link('Take it out', act.takeOut), GAP, k.link('Keep it', act.stays)) : k.p(k.link(s.back, act.back), GAP, k.link('Take this evening out of the vault', act.leaves)),
  ].filter(Boolean);
}
