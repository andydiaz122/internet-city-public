// The server half of the streets: all shelves of the day at once, or one of them. It is never told what the visitor likes.
import fs from 'node:fs';
import path from 'node:path';
import { createKeeper } from './keeper.mjs';
import { readShelf } from './readers.mjs';

export function create({ safeFetch, folder, cacheDir, log = () => {} }) {
  const { shelves } = JSON.parse(fs.readFileSync(path.join(folder, 'data/shelves.json'), 'utf8')), readable = shelves.filter(readShelf.knows);
  const keeper = createKeeper({ shelves: readable, folder: path.join(cacheDir, 'shelves'), fetch: safeFetch, read: readShelf, log });
  return {
    answers: {
      /** While shelves are on their way only their number is told, unless the page has waited enough: all of them together are long. */
      async shelves(query) { const all = await keeper.all(); return { json: all.waiting && !query.get('enough') ? { waiting: all.waiting } : all }; },
      async shelf(query) { const found = await keeper.one(String(query.get('id') ?? '')); return { json: found ?? { missing: true, items: [] } }; },
    },
    patience: { shelf: 30_000 },
    close: () => keeper.close(),
  };
}
