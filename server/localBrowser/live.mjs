// Live pages: somebody has stepped into a shop whose site does not let itself be framed, and uses it through a websocket.
// Pictures go out as binary messages, everything else is JSON with a `type` (see docs in src/web/stream.js).
import { createInput } from './input.mjs';
import { createPictures } from './pictures.mjs';
import { BrowserError } from './pipe.mjs';
import { sleep } from './settle.mjs';

const FIRST_PAINT = 2500; // ms a page gets to show something before we show whatever there is
const PULSE = { every: 4000, silence: 5000 }; // ms: how often a page that somebody uses is asked whether it is still there, and how long it may think about it
const REST = 30 * 60_000; // ms a page stays open that nobody looks at. Its visitor opens it anew on coming back
const SIZE = { least: 200, most: 2600 };
const CLOSED = { ended: 1000, leaving: 1001, refused: 1008, again: 1012, busy: 1013 }; // websocket close codes
const AGAIN = new Map([['gone', 'The private browser stopped.'], ['slow', 'The private browser does not answer. Your computer may have too much to do.']]);
const INWARD = new Set(['protocol', 'script', 'not_yet', 'replaced']); // what our parts say to each other

const side = (value, usual) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Math.round(Math.min(SIZE.most, Math.max(SIZE.least, Number(value)))) : usual);

/** @param {{open:Function, most?:number, rest?:number, pulse?:{every:number, silence:number}, log?:Function}} o */
export function createLivePages({ open, most = 3, rest = REST, pulse = PULSE, log = console.error }) {
  const pages = new Set();

  /** Serves one websocket until it closes. Never rejects: what goes wrong is told to the visitor. */
  async function attach(ws, wanted) {
    const say = (type, what) => ws.send(JSON.stringify({ type, ...what }));
    const size = { width: side(wanted.width, 1280), height: side(wanted.height, 800) };
    const me = { active: true, restingSince: 0, end };
    let page = null, input = null, pictures = null, list = null, over = false, showing = false, judged = '', forgotten = null, asking = false, stuck = false;

    function end(code, reason, message) {
      if (over) return;
      over = true;
      clearTimeout(forgotten);
      clearInterval(heart);
      pages.delete(me);
      if (reason) say('failed', { code: reason, message });
      ws.close(code, message || '');
      pictures?.end();
      page?.close();
    }
    ws.onClose(() => end(CLOSED.ended));
    /** A page that hangs cannot say so, and its last picture looks as if all were well. */
    const heart = setInterval(async () => {
      if (asking || !showing || !me.active) return;
      asking = true;
      const silent = !(await page.answers(pulse.silence));
      asking = false;
      if (over || silent === stuck) return;
      stuck = silent;
      say('stuck', { on: stuck });
    }, pulse.every);
    heart.unref();

    // What the page tells us goes on to the visitor, except what only concerns us.
    const pass = {
      info: (what) => say('info', what),
      under: ({ cursor, link, tip }) => say('cursor', { cursor, link, tip }),
      blocked(what) { say('blocked', what); if (page?.closed) end(CLOSED.refused, what.reason, what.message); },
      opened: (what) => say('opened', what),
      said: (what) => say('said', what),
      choices(what) { list = what; const { id, items, selected, box } = what; say('choices', { id, items, selected, box }); },
      painted: () => { me.painted?.(); },
      loaded: () => { pictures?.lookAgain(); lookAround().catch(() => {}); },
      gone: () => end(CLOSED.again, '', AGAIN.get('gone')), // without "failed": coming back is worth a try
    };
    /** A site can also turn us away in the middle, with a page that says so. (Robot checks are told as "blocked".) */
    async function lookAround() {
      const { ok, reason, message } = await page.verdict(), { address } = page.info;
      if (ok || ['empty', 'robot_check'].includes(reason)) { judged = ''; return; }
      if (judged === address) return;
      judged = address;
      say('blocked', { address, reason, message });
    }

    /** Pictures flow while somebody is inside. The very first one is shown in any case. */
    async function show() {
      if (over || !showing) return;
      if (me.active) await pictures.start(); else await pictures.stop();
      await page.send('Page.setWebLifecycleState', { state: me.active ? 'active' : 'frozen' });
    }

    const hear = {
      pointer: (m) => input.pointer(m), wheel: (m) => input.wheel(m), key: (m) => input.key(m),
      text: (m) => input.text(m), compose: (m) => input.compose(m), paste: (m) => input.paste(m),
      copy: async () => say('copied', { text: await input.copy() }),
      cut: async (m) => { say('copied', { text: await input.copy() }); await input.key({ ...m, kind: 'down' }); await input.key({ ...m, kind: 'up' }); },
      back: () => page.back(), forward: () => page.forward(), reload: () => page.reload(),
      go: ({ url }) => page.go(String(url)),
      choose({ id, index }) { if (list?.id === id) { const { from } = list; list = null; return page.choose({ from, id }, index); } return undefined; },
      async size(m) {
        Object.assign(size, { width: side(m.width, size.width), height: side(m.height, size.height) });
        await page.resize(size.width, size.height);
        pictures.lookAgain();
      },
    };
    ws.onMessage((data, binary) => {
      if (binary || over) return;
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (m?.type === 'active') {
        me.active = Boolean(m.on);
        me.restingSince = me.active ? 0 : Date.now();
        clearTimeout(forgotten);
        if (!me.active) {
          input?.release();
          forgotten = setTimeout(() => end(CLOSED.busy, 'busy', 'This page was put away because nobody has used it for a while.'), rest);
          forgotten.unref();
        }
        show().catch(() => {});
      } else if (m?.type === 'drawn') pictures?.drawn();
      else if (page && Object.hasOwn(hear, m?.type)) {
        pictures.touched();
        // Refusals have been told already; the rest only fails when the page is closing.
        Promise.resolve(hear[m.type](m)).catch((error) => { if (!(error instanceof BrowserError)) log('private browser:', error); });
      }
    });

    try {
      if (pages.size >= most) {
        const [resting] = [...pages].filter((p) => !p.active).sort((a, b) => a.restingSince - b.restingSince);
        if (!resting) throw new BrowserError('busy', `The private browser has ${most} pages open already. Step outside one of them first.`);
        resting.end(CLOSED.busy, 'busy', 'This page was put away because others are open.');
      }
      pages.add(me);
      const painted = new Promise((ok) => { me.painted = ok; });
      const opened = await open({ ...size, tell: (kind, what) => { if (!over) pass[kind]?.(what); } });
      if (over) { await opened.close(); return; }
      page = opened;
      input = createInput(page);
      pictures = createPictures({ page, ws });
      await page.go(wanted.url);
      await Promise.race([painted, sleep(FIRST_PAINT)]);
      showing = true;
      if (!over) await pictures.start();
      if (!me.active) await show();
    } catch (error) {
      if (over) return;
      const code = error?.code, spoken = (error instanceof BrowserError && !INWARD.has(code) && code !== 'slow') || error?.name === 'PolicyError';
      if (!spoken) log('private browser:', error);
      if (AGAIN.has(code)) end(CLOSED.again, '', AGAIN.get(code));
      else end(code === 'busy' ? CLOSED.busy : CLOSED.refused, spoken ? code : 'broken', spoken ? error.message : 'This page could not be opened.');
    }
  }

  return {
    attach,
    /** How many pages somebody is using right now. */
    get active() { return [...pages].filter((p) => p.active).length; },
    close() { for (const page of [...pages]) page.end(CLOSED.leaving, 'closing', 'The city is closing.'); },
  };
}
