// The list of everything that has been written for the rooms: sim/content/library.js. It is a program made from the names
// of files, and rooms come from many people. So a name may hold nothing but small letters, digits and hyphens.
export const SHELVES = Object.freeze(['lives', 'webs', 'manners', 'rooms', 'said']);
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.json$/;

/** What is wrong with the name of a file, or null. `one` is what stands in it. */
export function fits(name, one) {
  if (!NAME.test(name)) return 'A name has only small letters, digits and hyphens, like the-old-piano.json.';
  const id = name.slice(0, -5);
  return one?.id === id ? null : `The file says that it is "${one?.id}". Its name and its id have to be the same.`;
}

/** The text of the list. `names` holds the files of each shelf. */
export function listOf(names) {
  const files = SHELVES.map((shelf) => [shelf, names[shelf] ?? []]);
  for (const name of files.flatMap(([, list]) => list)) if (!NAME.test(name)) throw new Error(`${JSON.stringify(name)}: ${fits(name)}`);
  const known = (shelf, name) => `${shelf}_${name.slice(0, -5).replaceAll('-', '_')}`;
  const imports = files.flatMap(([shelf, list]) => list.map((name) => `import ${known(shelf, name)} from ${JSON.stringify(`./${shelf}/${name}`)} with { type: 'json' };`));
  const objects = files.map(([shelf, list]) => `  ${shelf}: { ${list.map((name) => `${JSON.stringify(name.slice(0, -5))}: ${known(shelf, name)}`).join(', ')} },`);
  return `// Written by \`node tools/check-content.mjs --list\`. Everything that has been written for the rooms of the town.
import common from "./common.json" with { type: 'json' };
import moments from "./moments.json" with { type: 'json' };
${imports.join('\n')}

export const library = Object.freeze({
${objects.join('\n')}
  common, moments: moments.moments,
});
`;
}
