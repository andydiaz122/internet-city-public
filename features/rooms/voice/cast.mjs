// The names of the invented people, for the second net: somebody may be called like one of them.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

/** @param {string} folder features/rooms  @returns {string[]} none when they cannot be read: then a name is taken out everywhere */
export function castOf(folder) {
  const lives = path.join(folder, '..', '..', 'sim', 'content', 'lives');
  try { return readdirSync(lives).filter((name) => name.endsWith('.json')).map((name) => JSON.parse(readFileSync(path.join(lives, name), 'utf8')).name).filter((name) => typeof name === 'string'); } catch { return []; }
}
