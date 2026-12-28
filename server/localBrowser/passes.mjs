// A robot check that lets somebody in hands out a pass: a cookie that opens the door the next time as well. We do not want to
// get in that way either, so the pass is taken back. Nothing else is: what the visitor has on that site stays.
const MEMORY = 200; // frames whose beginnings are remembered

/** @param {(method:string, params:object) => Promise<object>} send  to the page */
export function createPasses(send) {
  const begun = new Map(); // frame id -> { url, before }: the cookies its site had here when the document in it was asked for
  const cookies = async (url) => (await send('Network.getCookies', { urls: [url] })).cookies;
  const same = (a, b) => ['name', 'domain', 'path', 'value'].every((k) => a[k] === b[k]);
  return {
    /** A document is asked for now. Chrome does things in their order, so nobody has to wait for this. */
    note(frameId, url) {
      begun.delete(frameId); // so that the newest stands last
      begun.set(frameId, { url, before: cookies(url).catch(() => []) });
      if (begun.size > MEMORY) begun.delete(begun.keys().next().value);
    },
    /** @returns {() => Promise<void>} takes away the cookies that have come since the document now in this frame was asked for.
     *    A function, because its time may come later, when the next document is there already. */
    undo(frameId) {
      const { url, before } = begun.get(frameId) || {};
      return async () => {
        if (!url) return;
        const [old, all] = await Promise.all([before, cookies(url)]);
        const passes = all.filter((cookie) => !old.some((o) => same(o, cookie)));
        await Promise.all(passes.map(({ name, domain, path, partitionKey }) => send('Network.deleteCookies', { name, domain, path, partitionKey })));
      };
    },
  };
}
