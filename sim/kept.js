// What somebody keeps to themselves, and the words by which one would notice that it has got out. The secret stands in
// the file of the person, with the note that is set when it has been told. Until then nobody at the table may use one
// of these words of their own accord, whoever makes the sentence.
const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const pattern = (word) => word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+').replace(/['’]/g, "['’]");

/** The first of these words that stands in the text, or null. "ticket" also finds "tickets" and "ticket's". */
export const wordIn = (text, words = []) => words.find((word) => new RegExp(`(?<![\\p{L}\\p{N}])${pattern(word)}(?:e?s|['’]s)?(?![\\p{L}\\p{N}])`, 'iu').test(text)) ?? null;

/**
 * The lines that may speak of something kept back: those that tell it (`notes`), those that wait until it is out (`when.notes`, `when.before`),
 * and those that can only follow such lines. Everything else can come up while nobody knows yet.
 */
export function onceOut(note, points) {
  const names = (value) => list(value).includes(note);
  const free = new Set(points.filter(({ notes, when }) => names(notes) || names(when?.notes) || names(when?.before)).map(({ id }) => id));
  const led = (ties) => ties.length > 0 && ties.every((tie) => free.has(tie.replace(/^@[\w-]+:/, '')));
  const follows = (point) => led(list(point.after)) || led([...list(point.re), ...list(point.own), ...(point.opens === true ? ['anything'] : list(point.opens))]);
  for (let before = -1; before !== free.size;) {
    before = free.size;
    for (const point of points) if (!free.has(point.id) && !point.first && follows(point)) free.add(point.id);
  }
  return free;
}

/** What the people here keep back at this moment: `[{ who, note, is, words }]`. What has been told is no secret any more. */
export const keptNow = ({ graph, notes }) => Object.values(graph.lives).flatMap(({ id, actor }) => (actor?.kept ?? []).filter(({ note }) => !note || !notes.includes(note)).map((one) => ({ who: id, ...one })));

/** What was a secret and has been told on this evening or on an earlier one. */
export const toldNow = ({ graph, notes }) => Object.values(graph.lives).flatMap(({ id, actor }) => (actor?.kept ?? []).filter(({ note }) => note && notes.includes(note)).map((one) => ({ who: id, ...one })));
