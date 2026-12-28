// The line to the server half: something is to be done, and there is an answer or a sentence that says why not. It opens when it is first
// needed. While one thing is being done a second click on it is the same click.
const PATIENCE = 45_000; // ms: a check at a register may have to wait for the register
const SILENT = 'The city does not answer. What you have typed stays here; try again in a moment.';

/** @param {{talk:()=>WebSocket, changed?:()=>void}} o  changed: something has begun or ended, so that the pages can say so */
export function createLine({ talk, changed = () => {} }) {
  const waiting = new Map(), under = new Map(); // number -> { ok, no }; what is being done -> its promise
  let ws = null, opening = null, n = 0;
  const lost = () => { ws = null; const all = [...waiting.values()]; waiting.clear(); for (const { no } of all) no(new Error(SILENT)); };
  async function open() {
    if (ws?.readyState === 1) return ws;
    return (opening ??= new Promise((ok, no) => {
      const line = talk();
      line.addEventListener('open', () => { ws = line; ok(line); }, { once: true });
      line.addEventListener('close', () => { if (ws === line || !ws) lost(); no(new Error(SILENT)); }, { once: true });
      line.addEventListener('message', ({ data }) => { let said; try { said = JSON.parse(data); } catch { return; } const asked = waiting.get(said?.n); if (!asked) return; waiting.delete(said.n); if (said.error) asked.no(new Error(said.error.message)); else asked.ok(said.ok); });
    }).finally(() => { opening = null; }));
  }
  async function ask(act, given) {
    const line = await open(), number = ++n;
    return new Promise((ok, no) => {
      const patience = setTimeout(() => { waiting.delete(number); no(new Error(SILENT)); }, PATIENCE), end = (fn) => (value) => { clearTimeout(patience); fn(value); };
      waiting.set(number, { ok: end(ok), no: end(no) });
      line.send(JSON.stringify({ ...given, act, n: number, id: `${number}-${Math.random().toString(36).slice(2)}` }));
    });
  }
  return {
    open: () => open().catch(() => {}),
    /** @returns {Promise<any>} rejects with an Error whose message is meant for the visitor */
    act(act, given = {}) {
      const name = `${act} ${given.club ?? ''} ${given.who ?? given.person ?? given.turn ?? ''}`;
      if (!under.has(name)) { under.set(name, ask(act, given).finally(() => { under.delete(name); changed(); })); changed(); }
      return under.get(name);
    },
    busy: (act, club = '') => [...under.keys()].some((name) => name.startsWith(`${act} ${club}`)),
  };
}
