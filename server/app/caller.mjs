// Who is at the other end of a line to the window's door (door.mjs)? What a request says about itself any program can write; which program
// holds a line only the system can say. On a Mac lsof says it in about a tenth of a second on a very busy computer, as long as it looks only at
// programs with the name of this Chrome: for all of them it takes up to a whole one. Nobody has tried it on another system, so there the door has
// to believe what a request says.
import { execFile } from 'node:child_process';

export const CAN_LOOK = process.platform === 'darwin';
const HERE = '127.0.0.1', PATIENCE = 10_000; // ms. A very busy computer has needed two seconds

/** The programs that hold the far end of a line to a port of ours, once for each line.
 *  @param {{name:string, to:number}} o  name: of the programs; to: our port
 *  @returns {Promise<{pid:number, parent:number, from:number}[]>} parent: the program that has started it; from: the port at the far end. Empty also when the
 *    system does not answer in time */
export const holders = ({ name, to }) => new Promise((ok) => {
  // -b, -l, -n, -P and -w leave out whatever could take long. lsof knows only the beginning of a long name.
  execFile('/usr/sbin/lsof', ['-nPlwb', '-a', '-c', name.slice(0, 12), `-iTCP@${HERE}:${to}`, '-FpRn'], { timeout: PATIENCE }, (_, text = '') => {
    const found = [], start = `n${HERE}:`, end = `->${HERE}:${to}`;
    let one = null;
    for (const said of text.split('\n')) {
      if (said[0] === 'p') one = { pid: Number(said.slice(1)), parent: 0 };
      else if (said[0] === 'R') one.parent = Number(said.slice(1));
      else if (said.startsWith(start) && said.endsWith(end)) found.push({ ...one, from: Number(said.slice(start.length, -end.length)) });
    }
    ok(found);
  });
});

/** @param {{name:string, chrome:()=>Promise<number>, ask?:typeof holders}} o  chrome: the number of the Chrome that has the window right now, or 0
 *  @returns {(socket:import('node:net').Socket)=>Promise<boolean>} whether this Chrome is at the other end, or a helper it has started itself:
 *    it is such a helper that fetches everything */
export function lookFor({ name, chrome, ask = holders }) {
  let last = Promise.resolve(), next = null; // the look that has not begun yet
  /** One look at a time, and it answers for everybody who came before it began. So a crowd of strangers neither keeps the computer busy nor
   *  holds up the window. */
  const look = (to) => (next ??= last = last.catch(() => {}).then(() => { next = null; return Promise.all([chrome(), ask({ name, to })]); }));
  return async ({ remotePort, localPort }) => {
    const [own, there] = await look(localPort);
    return own > 0 && there.some(({ pid, parent, from }) => from === remotePort && (pid === own || parent === own));
  };
}
