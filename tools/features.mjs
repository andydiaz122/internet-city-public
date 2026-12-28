// The parts of the city that live in folders of their own: features/<name>/. What such a folder may hold says docs/FEATURES.md.
import fs from 'node:fs';
import path from 'node:path';

const NAME = /^[a-z][a-z0-9-]{0,29}$/;

/** The names of the parts that bring a certain file along, such as "page.js". */
export function featuresWith(file, root) {
  const folder = path.join(root, 'features');
  const names = fs.existsSync(folder) ? fs.readdirSync(folder) : [];
  return names.filter((name) => NAME.test(name) && fs.existsSync(path.join(folder, name, file))).sort();
}
