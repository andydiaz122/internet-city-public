// From files to what could be kept of them. Everything happens in the memory of this page: nothing is sent, and what is not kept is gone when the page is left.
import { ZipError, openZip } from './zip.js';
import { SOURCES, mayOpen, sourceOf } from './sources.js';

export const LARGEST = 150 * 2 ** 20; // bytes of a single file outside an archive
const TOGETHER = 40; // files at once
const decode = (bytes) => { const start = new Uint8Array(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, Math.min(2, bytes.byteLength)); return new TextDecoder(start[0] === 0xff && start[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(bytes); };
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** The words of a Word document, one line for every paragraph. */
export const wordsOf = (xml) => (xml.match(/<w:p[ >].*?<\/w:p>/gs) ?? []).map((p) => (p.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>|<w:tab\/>|<w:br\/>/g) ?? []).map((t) => (t.startsWith('<w:t>') || t.startsWith('<w:t ') ? t.replace(/<[^>]*>/g, '') : ' ')).join('').replace(/&(?:#(\d+)|(\w+));/g, (all, n, name) => (n ? String.fromCodePoint(Math.min(0x10ffff, +n)) : ENTITIES[name] ?? all))).join('\n');

/** Every file that may be read, with its text: from an archive only those that are on the list. */
async function open(files) {
  const texts = [], shut = [], wrong = [];
  for (const file of files.slice(0, TOGETHER)) {
    try {
      const first = new Uint8Array(await file.slice(0, 4).arrayBuffer()), zip = first[0] === 0x50 && first[1] === 0x4b;
      if (/\.docx$/i.test(file.name) && zip) { const body = (await openZip(file)).find((e) => e.name === 'word/document.xml'); if (body) texts.push({ from: file.name, name: file.name, text: wordsOf(decode(await body.bytes())), source: SOURCES.find((s) => s.id === 'cv') }); else wrong.push(`“${file.name}” holds no text.`); continue; }
      if (zip) { const inside = await openZip(file), good = inside.filter((e) => mayOpen(e.name)); for (const e of good) texts.push({ from: file.name, name: e.name, text: decode(await e.bytes()), source: mayOpen(e.name) }); shut.push({ from: file.name, n: inside.length - good.length }); if (!good.length) wrong.push(`In “${file.name}” there is nothing the city knows how to read. None of its ${inside.length} files was opened.`); continue; }
      if (/\.pdf$/i.test(file.name) || (first[0] === 0x25 && first[1] === 0x50)) { wrong.push(`“${file.name}” is a PDF, and a PDF cannot be read here. Save it as .docx, or copy its text into the field below.`); continue; }
      if (file.size > LARGEST) { wrong.push(`“${file.name}” is too large to be read here.`); continue; }
      const text = decode(new Uint8Array(await file.arrayBuffer())), source = sourceOf(file.name, text.slice(0, 600));
      if (!source || /\u0000/.test(text.slice(0, 2000))) wrong.push(`“${file.name}” is nothing the city knows how to read.`); else texts.push({ from: file.name, name: file.name, text, source });
    } catch (error) { wrong.push(error instanceof ZipError ? error.message : `“${file.name}” could not be read.`); }
  }
  return { texts, shut, wrong };
}

/** @param {File[]} files  @returns {Promise<{found:object[], wrong:string[]}>} found: what each source could give, with `keep` for every fact; nothing is stored yet */
export async function look(files, { now }) {
  const { texts, shut, wrong } = await open([...files]), found = [];
  for (const source of SOURCES) {
    const mine = texts.filter((t) => t.source.id === source.id);
    for (const group of source.each ? mine.map((t) => [t]) : mine.length ? [mine] : []) {
      const names = [...new Set(group.map((t) => t.from))];
      let read = null;
      try { read = source.read(group, { now }); } catch { /* not what it says it is */ }
      if (!read) { wrong.push(`${names.map((n) => `“${n}”`).join(', ')}: the city expected “${source.name}” and found nothing in it that it can use.`); continue; }
      const left = shut.filter((s) => names.includes(s.from)).reduce((n, s) => n + s.n, 0);
      found.push({ ...read, source: source.id, name: source.name, file: names.join(', ').slice(0, 200), shut: left, facts: read.facts.map((f) => ({ ...f, keep: !f.ask })) });
    }
  }
  return { found, wrong };
}
/** The name of an import: the same file brought again takes the place of the one before. */
export const importId = ({ source, file }) => `${source} ${file.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 80)}`;

/** @param {{book:object, now?:()=>number, changed?:()=>void}} o */
export function createBringing({ book, now = Date.now, changed = () => {} }) {
  let state = { busy: false, found: [], wrong: [], kept: [], pasted: '' }, turn = 0;
  const set = (news) => { state = { ...state, ...news }; changed(); };
  async function take(files) {
    const mine = ++turn;
    set({ busy: true, wrong: [], kept: [], found: [] });
    const { found, wrong } = await look(files, { now: now() });
    if (mine === turn) set({ busy: false, found, wrong });
  }
  return {
    get state() { return state; }, take,
    write(pasted) { state = { ...state, pasted }; },
    paste() { const text = state.pasted; if (!text.trim()) return undefined; state = { ...state, pasted: '' }; return take([new File([text], 'pasted text.txt')]); },
    tick(at, n, keep) { set({ found: state.found.map((f, i) => (i === at ? { ...f, facts: f.facts.map((x, j) => (j === n ? { ...x, keep } : x)) } : f)) }); },
    drop(at) { set({ found: state.found.filter((_, i) => i !== at) }); },
    /** Counts and the notes that are ticked. What was read is forgotten with this. */
    keep(at) {
      const f = state.found[at];
      if (!f) return;
      const id = importId(f), from = `file/${id}`, facts = f.facts.filter((x) => x.keep), before = book.entries('fact').filter(({ value }) => value.from === from);
      const taken = book.put('import', { file: f.file, name: f.name, items: f.items, of: f.of, first: f.first ?? null, last: f.last ?? null, ...(f.counts && { counts: f.counts }) }, { source: f.source, id });
      facts.forEach(({ kind, what, when = 'unknown', how_often = null, quote = null }, n) => book.put('fact', { kind, what, when, how_often, quote, from, confirmed: true }, { source: f.source, id: `${from}/${n + 1}` }));
      // The same file again takes the place of the first. What is left over of the first goes only when the vault has taken the new: it may refuse it.
      taken.then((ok) => { if (ok) before.filter((e) => Number(e.id.slice(from.length + 1)) > facts.length).forEach(book.remove); });
      set({ found: state.found.filter((_, i) => i !== at), kept: [...state.kept, { id, name: f.name, source: f.source, facts: facts.length }] });
    },
  };
}
