// The vault as a part of the server: opened when the page first asks for it, or at the start when somebody starts the city by hand.
import { createIdentity } from './identity.mjs';
import { fileKeys, systemKeys } from './keys.mjs';
import { createLine } from './line.mjs';
import { openVault } from './vault.mjs';

/** Which store keeps the key, and which one gives it up. @param {string} [wish] "system", "file", or nothing: in a file, where it lies already */
function stores(wish, folder, program) {
  if (wish === 'system') return { keys: systemKeys({ folder, program }), otherKeys: fileKeys(folder) };
  if (wish !== 'file') return {};
  try { return { keys: fileKeys(folder), otherKeys: systemKeys({ folder, program }) }; } catch { return {}; } // no key store on this system: then no key lies in one
}

/** @param {{folder?:string, keyFolder?:string, key?:string, program?:string, demo?:boolean, log?:(text:string)=>void}} o  no folder: nothing is written down.
 *    key: what stands after --key; program: tests put a pretend key store here; demo: a made-up person lives here, so that nobody needs their own data to try the city or to work on it */
export async function createVaultPart({ demo = false, log = console.error, key, program, ...place } = {}) {
  const vault = await openVault({ ...place, ...(place.folder && stores(key, place.keyFolder, program)), log });
  if (demo) await (await import('./demo.mjs')).moveIn(vault, { log });
  return { attach: createLine(vault, { log }), erase: () => vault.erase(), close: () => vault.close(), vault, identity: createIdentity(vault) };
}
