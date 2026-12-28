// Where a person's vault lies: never in the project, which others may see, and never in the folder of the app's window, which
// goes to the Trash when somebody removes that window. The key lies somewhere else again, so that a copy of the vault alone is worth nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../../tools/bundle.mjs';

const VAULT = 'Internet City Vault', KEY = 'internet-city-public';

/** @returns {{folder:string, keyFolder:string}} */
export function usualPlace({ platform = process.platform, env = process.env, home = os.homedir() } = {}) {
  if (platform === 'win32') {
    const local = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), roaming = env.APPDATA || path.join(home, 'AppData', 'Roaming');
    return { folder: path.join(local, VAULT), keyFolder: path.join(roaming, KEY) };
  }
  const folder = platform === 'darwin' ? path.join(home, 'Library', 'Application Support', VAULT) : path.join(env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'internet-city-vault');
  return { folder, keyFolder: path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), KEY) };
}

/** The real path of a folder that need not exist yet: links on the way are followed, or a link could lead back into the project. */
function real(folder) {
  const above = path.dirname(folder);
  try { return fs.realpathSync(folder); } catch { return above === folder ? folder : path.join(real(above), path.basename(folder)); }
}

/** A folder chosen by hand. Throws, in words for the visitor, when it lies in the project. */
export function chosenPlace(folder, { project = ROOT } = {}) {
  const at = path.resolve(folder), inside = path.relative(real(project), real(at));
  if (inside !== '..' && !inside.startsWith('..' + path.sep) && !path.isAbsolute(inside)) throw new Error('A vault cannot lie in the folder of the city: whoever publishes the city would publish it too. Choose another folder.');
  return { folder: at, keyFolder: usualPlace().keyFolder };
}
