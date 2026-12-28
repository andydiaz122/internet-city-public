// Reads everything written for the rooms straight from the files, so that whoever writes sees a change at once.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const root = new URL('../../sim/content/', import.meta.url);
const read = (path) => { try { return JSON.parse(readFileSync(new URL(path, root), 'utf8')); } catch (error) { throw new Error(`sim/content/${path}: ${error.message}`); } };
const shelf = (name) => {
  const folder = new URL(`${name}/`, root);
  const files = existsSync(folder) ? readdirSync(folder).filter((file) => file.endsWith('.json')).sort() : [];
  return Object.fromEntries(files.map((file) => read(`${name}/${file}`)).map((one) => [one.id, one]));
};

export const loadLibrary = () => ({ lives: shelf('lives'), webs: shelf('webs'), manners: shelf('manners'), rooms: shelf('rooms'), said: shelf('said'), common: read('common.json'), moments: read('moments.json').moments });

/** The room of that name, or, for the name of a web, a plain table with everybody who has a part in it. */
export function roomOf(library, id) {
  if (library.rooms[id]) return library.rooms[id];
  const web = library.webs[id];
  if (!web) throw new Error(`There is no room and no web called "${id}". Rooms: ${Object.keys(library.rooms).join(', ')}. Webs: ${Object.keys(library.webs).join(', ')}.`);
  const cast = Object.fromEntries(Object.entries(web.cast).map(([part, { life }]) => [part, life]));
  return { id, people: Object.values(cast), cast: { [id]: cast }, purpose: 'get-to-know', no: 'stands' };
}
