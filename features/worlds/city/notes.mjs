// What has gone to a world, in the visitor's own list ("What has left this computer"). Whoever sends something writes it down here before it goes,
// so that a world which never answers is in the list as well. Only the question who is there comes after the answer: until then nobody knows whether
// anybody is there who could have seen something.
import { DialError } from './dial.mjs';
import { knock } from './greet.mjs';
import { kept } from './kept.mjs';

const NOBODY = new Set(['unreachable', 'open_line']); // the ends of a call that nobody took; for all others somebody was there
/** The name of an entry of which there is one for a day and a place. */
export const daily = (what, address) => `${what}/${new Date().toISOString().slice(0, 10)}/${address}`.slice(0, 300);

/** @param {{vault:()=>Promise<object>}} o */
export function createNotes({ vault }) {
  /** @param {{id?:string, name?:string, what:string, why:string}} entry  id: it takes the place of an earlier one; name: what the world calls itself */
  async function write(address, { id, name, ...value }) {
    const box = await vault(), called = name ?? kept(box, 'world', address)?.name;
    box.put({ kind: 'sent', ...(id && { id }), source: 'walking', value: { to: called ? `${called} (${address})` : address, ...value } });
  }
  /** Somebody there has been asked and nothing more. */
  const asked = (address, name) => write(address, { id: daily('look', address), name, what: 'The question who is there. Whoever answers sees your internet address, as every website does; no card and no name went along', why: 'You looked at a world, or your city asked there for you' });
  return {
    write, asked,
    /** knock(), and when nothing comes of it, that is written down. */
    async reach(address, options) {
      try { return await knock(address, options); } catch (error) { if (error instanceof DialError && !NOBODY.has(error.code)) await asked(address); throw error; }
    },
  };
}
