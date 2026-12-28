// Tables as other platforms export them: commas, quotes around what holds a comma, a line break inside quotes, a mark at the very beginning.

/** @returns {string[][]} */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const end = () => { row.push(cell); cell = ''; }, line = () => { end(); if (row.length > 1 || row[0] !== '') rows.push(row); row = []; };
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') end();
    else if (c === '\n') line();
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) line();
  return rows;
}
/** The rows as objects. Only the columns that are asked for are taken out; all others are left behind here.
 *  @param {Object<string, RegExp>} columns what a column is called later, and how its heading can look
 *  @returns {{rows:object[], has:Set<string>}} has: the columns the file really has */
export function table(text, columns) {
  const all = parseCsv(text), at = all.findIndex((r) => Object.values(columns).some((like) => r.some((h) => like.test(h.trim())))); // LinkedIn puts a few lines of notes above some of its tables
  if (at < 0) return { rows: [], has: new Set() };
  const where = Object.entries(columns).map(([name, like]) => [name, all[at].findIndex((h) => like.test(h.trim()))]).filter(([, i]) => i >= 0);
  return { rows: all.slice(at + 1).map((r) => Object.fromEntries(where.map(([name, i]) => [name, (r[i] ?? '').trim()]))), has: new Set(where.map(([name]) => name)) };
}
