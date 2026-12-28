// Does a program answer at a port of this computer? The line is opened and closed again at once: nothing is sent, nothing is read.
// What such a program has to say stays between it and the visitor's own browser, which keeps sites apart from each other. If this
// program passed it on, any fault in the page would open a way around that.
import net from 'node:net';

/** @returns {Promise<boolean>} */
export function listens(port, { patience = 1000 } = {}) {
  return new Promise((ok) => {
    const line = net.connect({ host: 'localhost', port }); // tries [::1] and 127.0.0.1
    const done = (answer) => { line.destroy(); ok(answer); };
    line.once('connect', () => done(true)).once('error', () => done(false)).setTimeout(patience, () => done(false));
  });
}
