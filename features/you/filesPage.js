// internet://home/files: files from other platforms, read in this page. First the visitor sees what is in them, then decides what the city may keep.
import { box, GAP, nav, worry } from './links.js';
import { SOURCES } from './files/sources.js';
import { inWords } from './youPage.js';

export const ADDRESS = 'internet://home/files';
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function drawFiles(k, state) {
  const { book, bringing, open } = state;
  if (!book.ready || !bringing) return [k.p('One moment.'), nav(k, ADDRESS)];
  const { busy, found, wrong } = bringing.state, brought = book.entries('import'), kept = bringing.state.kept.filter((x) => brought.some((e) => e.id === x.id));
  return [
    worry(k, book, bringing.state.kept.some((x) => book.refused(x.source))),
    k.p('Other places know a good deal about you, and you can ask them for it. Bring the file here. It is read in this page and sent nowhere, not even to the city’s own server. You see what is in it before anything is kept.'),
    k.files({ label: 'Your file or files', many: true, text: 'Choose files', hint: 'Calendar, curriculum vitae, or an export from LinkedIn, Goodreads, Letterboxd, YouTube, Spotify, X, Netflix or git. A ZIP can stay a ZIP.', onFiles: bringing.take }),
    k.news(busy ? 'Reading.' : kept.length ? kept.map((x) => `${x.name}: the counts ${x.facts ? `and ${plural(x.facts, 'note')} ` : ''}are kept.`).join(' ') : ''),
    wrong.map((w) => k.p(w)),
    found.map((f, at) => drawFound(k, state, f, at)),
    kept.length > 0 && !found.length && k.p(k.link('See everything the city knows', 'internet://home/you')),
    brought.length > 0 && k.p(k.strong('Brought so far: '), brought.map((e) => `${e.value.name}, ${plural(e.value.items, e.value.of ?? 'row', e.value.of === 'series' ? 'series' : undefined)}`).join('; '), '. ', k.link('Look at it or remove it', 'internet://home/you')),
    k.rule(),
    k.p(k.link(open.has('sources') ? 'Hide where to get the files' : 'Where do I get such a file?', () => { if (open.has('sources')) open.delete('sources'); else open.add('sources'); state.redraw(); })),
    open.has('sources') && SOURCES.map((s) => k.p(k.strong(s.name), `  ${s.kind}. `, k.quiet(s.how))),
    k.field({ label: 'Or copy the text of your curriculum vitae in here', lines: 3, most: 20_000, value: bringing.state.pasted, onInput: bringing.write }),
    k.p(k.link('Read it', () => bringing.paste())),
    nav(k, ADDRESS),
  ];
}
function drawFound(k, { bringing }, f, at) {
  const n = f.facts.filter((x) => x.keep).length;
  return box(k,
    k.heading(f.name),
    k.p(`${f.says} `, k.quiet(`${f.file}${f.first ? `, ${inWords(f.first)} to ${inWords(f.last)}` : ''}${f.shut ? `. ${plural(f.shut, 'other file')} in the archive stayed shut` : ''}`)),
    f.facts.length ? [k.p('From this the city would note:'), f.facts.map((x, i) => k.check({ label: x.ask ? `${x.what}. ${x.ask}` : x.what, note: x.quote && x.quote !== x.what ? `${x.when === 'unknown' ? '' : `${x.when}  ·  `}in the file: ${x.quote}` : x.when === 'unknown' ? '' : x.when, on: x.keep, onChange: (on) => bringing.tick(at, i, on) }))] : k.p('It is not enough for a note. Only the counts would be kept.'),
    k.small(f.limits),
    k.p(k.link(n ? `Keep the counts and ${plural(n, 'note')}` : 'Keep the counts', () => bringing.keep(at)), GAP, k.link('Throw it away', () => bringing.drop(at))),
  );
}
