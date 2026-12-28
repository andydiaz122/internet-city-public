// The page's end of the line to its own server, and the one world the visitor is in. The line is opened when it is first needed and comes back by
// itself. So does the visit, with the card the visitor has said yes to, and with no other.
const PAUSES = [600, 1500, 4000, 10_000, 20_000]; // ms
const PATIENCE = 12_000;

/** @param {{talk:()=>WebSocket, renew:()=>Promise<any>, still:(address:string)=>boolean, onChange:()=>void, onMessage:(message:object)=>void, onBytes:(bytes:ArrayBuffer)=>void, pauses?:number[]}} o
 *    still: does the vault still know this world? It may have been emptied meanwhile. onChange: `at` is another now */
export function createGoing({ talk, renew, still, onChange, onMessage, onBytes, pauses = PAUSES }) {
  let socket = null, opening = null, tries = 0, timer = null, wanted = null, closed = false;
  let at = { state: 'out' };
  const set = (next) => { at = next; onChange(); };

  async function open(again = false) {
    if (socket?.readyState === 1) return socket;
    opening ??= (async () => {
      if (again) await renew().catch(() => {});
      const line = talk();
      line.binaryType = 'arraybuffer';
      await new Promise((ok, fail) => { const late = setTimeout(() => { line.close(); fail(new Error('late')); }, PATIENCE); line.addEventListener('open', () => { clearTimeout(late); ok(); }); line.addEventListener('close', () => { clearTimeout(late); fail(new Error('closed')); }); });
      line.addEventListener('message', ({ data }) => { if (socket === line) hear(data); });
      line.addEventListener('close', () => { if (socket === line) { socket = null; lost(); } });
      socket = line; tries = 0;
      return line;
    })().finally(() => { opening = null; });
    return opening;
  }
  function hear(data) {
    if (typeof data !== 'string') return onBytes(data);
    let message;
    try { message = JSON.parse(data); } catch { return undefined; }
    if (message.type === 'mine') { set({ ...at, card: message.card }); return undefined; }
    if (message.type !== 'state') return onMessage(message);
    if (message.state === 'out') { if (message.address && wanted && message.address !== wanted.address) return undefined; wanted = null; }
    return set({ ...message });
  }
  /** The city's own program is gone, or was started anew: with it the visit has ended. */
  function lost() {
    if (closed || !wanted) { if (at.state !== 'out') set({ state: 'out' }); return; }
    set({ ...at, state: 'lost', message: 'Your own city does not answer just now. It keeps trying.' });
    timer = setTimeout(async () => {
      if (!wanted || !still(wanted.address)) { wanted = null; set({ state: 'out' }); return; }
      try { (await open(true)).send(JSON.stringify({ do: 'enter', ...wanted })); } catch { lost(); }
    }, pauses[Math.min(tries++, pauses.length - 1)]);
  }

  /** @returns {Promise<boolean>} whether it went out */
  async function ask(what, more = {}) {
    try { (await open()).send(JSON.stringify({ do: what, ...more })); return true; } catch { return false; }
  }
  return {
    /** { state: 'out'|'connecting'|'in'|'lost', address, name, how, card, me, why, message } */
    get at() { return at; },
    ask,
    /** @param {string[]} [friends]  the keys of those whom the visitor lets this world know. They stay the same when the visit comes back by itself */
    async enter(address, how, card, friends = []) {
      clearTimeout(timer);
      wanted = { address, how, card, friends };
      set({ state: 'connecting', address, how });
      if (!await ask('enter', wanted)) { wanted = null; set({ state: 'out', address, why: 'line', message: 'Your own city does not answer. Reload the page.' }); }
    },
    /** The card others see from now on, also after the line was gone. */
    wear(card) { if (!wanted) return; wanted = { ...wanted, card }; ask('card', { card }); },
    out() { clearTimeout(timer); wanted = null; ask('out'); set({ state: 'out' }); },
    bytes(data) { if (socket?.readyState === 1 && at.state === 'in') socket.send(data); },
    close() { closed = true; clearTimeout(timer); socket?.close(); },
  };
}
