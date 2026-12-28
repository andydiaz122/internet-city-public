// The moving picture of a page: rough and quick while something moves, sharp as soon as it stands still, and never more of
// it than the visitor can take.

const ROUGH = { format: 'jpeg', quality: 72, maxFramesInFlight: 2, sendLastFrame: true };
const SHARP = { format: 'jpeg', quality: 92, optimizeForSpeed: true };
const STILL = 160; // ms without a new picture: it has come to rest
const LULL = 400; // ms: a single change after this much silence is a blinking cursor or a clock ...
const HANDS_OFF = 1000; // ... unless the visitor has just done something
const ROOM = 150_000; // bytes that may wait in the connection
const ON_WAY = 3; // pictures sent and not yet drawn

/** @param {{page:object, ws:{send:Function, buffered:number, open:boolean}}} o */
export function createPictures({ page, ws }) {
  let on = false, last = null, lastAt = 0, touchedAt = 0, onWay = 0, confirms = false, roomTimer = null;
  let sharpTimer = null, sharpening = false, sharpOwed = false;
  const thanks = [];

  // Chrome sends the next picture only when we have thanked it for this one, and keeps just the newest until then. So when the
  // connection is slow, pictures are left out instead of arriving late.
  const room = () => ws.buffered < ROOM && (!confirms || onWay < ON_WAY);
  function thankWhenThereIsRoom() {
    clearTimeout(roomTimer);
    while (thanks.length && room()) thanks.shift()();
    if (!thanks.length) { if (sharpOwed) sharpenIn(STILL); return; }
    // The visitor says when a picture is drawn. The connection has to be asked whether it has emptied.
    if (ws.open && ws.buffered >= ROOM) roomTimer = setTimeout(thankWhenThereIsRoom, 8);
  }
  function deliver(picture) {
    if (ws.send(picture)) onWay += 1;
  }

  function onPicture({ data, sessionId }) {
    thanks.push(() => page.send('Page.screencastFrameAck', { sessionId }).catch(() => {}));
    const picture = Buffer.from(data, 'base64'), now = Date.now();
    if (on && !last?.equals(picture)) { // taking a sharp picture makes Chrome send the same one again
      const alone = last && now - lastAt > LULL && now - touchedAt > HANDS_OFF;
      last = picture;
      lastAt = now;
      // Text would shimmer if a rough and a sharp picture took turns at every blink of a cursor.
      if (!alone) deliver(picture);
      sharpenIn(alone ? 0 : STILL);
    }
    thankWhenThereIsRoom();
  }

  function sharpenIn(ms) {
    clearTimeout(sharpTimer);
    sharpTimer = setTimeout(sharpen, ms);
  }
  async function sharpen() {
    // Without room nothing new comes through, which does not mean that the page stands still.
    sharpOwed = sharpening || thanks.length > 0;
    if (sharpOwed || !on) return;
    sharpening = true;
    const before = last;
    const picture = await page.picture(SHARP).catch(() => null);
    sharpening = false;
    if (!on) return;
    if (sharpOwed || last !== before) sharpenIn(STILL); // it moved meanwhile
    else if (picture) deliver(picture);
  }

  const deaf = page.on((method, params) => { if (method === 'Page.screencastFrame') onPicture(params); });

  return {
    async start() {
      if (on) return;
      on = true;
      last = null;
      await page.send('Page.startScreencast', ROUGH);
      if (!on) await page.send('Page.stopScreencast'); // somebody has stepped outside meanwhile
    },
    async stop() {
      on = false;
      clearTimeout(sharpTimer);
      await page.send('Page.stopScreencast').catch(() => {});
    },
    /** The visitor has drawn a picture. Whoever says this once is waited for from then on. */
    drawn() { confirms = true; onWay = Math.max(0, onWay - 1); thankWhenThereIsRoom(); },
    /** The visitor did something, so whatever changes now is urgent. */
    touched() { touchedAt = Date.now(); },
    /** The page has a new size, or has just arrived. Chrome sometimes shows no picture of that before the next change. */
    lookAgain() { if (on) sharpenIn(STILL); },
    end() { on = false; deaf(); clearTimeout(sharpTimer); clearTimeout(roomTimer); },
  };
}
