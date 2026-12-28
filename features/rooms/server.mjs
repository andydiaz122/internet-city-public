// The server half of the rooms. A talk needs no server: the engine runs in the page. Only the way to a language model leads through here,
// for whoever has switched it on at internet://home/voice.
import { castOf } from './voice/cast.mjs';
import { createDoor } from './voice/door.mjs';
import { createLine } from './voice/line.mjs';

export function create({ vault, policy, log, folder }, more) {
  const door = createDoor({ vault, policy, log, cast: castOf(folder) }, more), line = createLine(door, { log });
  return {
    attach: line.attach,
    /** First whoever waits for an answer hears that there will be none, then the lines go. */
    async close() { door.close(); await new Promise(setImmediate); line.close(); },
  };
}
