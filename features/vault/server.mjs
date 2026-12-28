// For a vault that is shut because its key is not on this computer. The usual line to it does not exist then, so here its owner finds out
// what is wrong and can type the code on paper. What the visitor types is never written into a log.
import { readCode } from '../../server/vault/code.mjs';

const FAILED = 'The code is right, but the key could not be put away on this computer. Is there room on the disk?';

export function create({ vault, log }) {
  let trying = false; // for all pages together: every try takes a second and a lot of memory
  /** What is wrong with the vault, or null. */
  const trouble = () => vault().then(() => null, (error) => error);
  async function open(text) {
    let typed;
    try { ({ code: typed } = JSON.parse(text)); } catch { return { wrong: 'That message makes no sense.' }; }
    const { code, wrong } = readCode(typed), error = await trouble();
    if (!error) return { open: true };
    if (!error.paper) return { wrong: error.message };
    if (wrong) return { wrong };
    if (trying) return { wrong: 'Another try is going on. Wait a moment.' };
    trying = true;
    try { await error.paper(code); return { open: true }; } catch (reason) {
      if (reason.status) return { wrong: reason.message };
      log(`vault: the key could not be put back: ${reason.code || 'unknown'}`);
      return { wrong: FAILED };
    } finally { trying = false; }
  }
  return {
    async attach(ws) {
      ws.onMessage(async (text) => ws.send(JSON.stringify(await open(String(text)))));
      const error = await trouble();
      ws.send(JSON.stringify(error ? { shut: error.message, paper: typeof error.paper === 'function' } : { open: true }));
    },
  };
}
