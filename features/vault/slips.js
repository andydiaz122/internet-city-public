// The slips at the side: what is asked before something goes, and the codes. No picture is ever made of a slip, so this is the only place
// where a code is shown. It stands in no address, no title and no message, and is forgotten when the slip is put away.
import { makeCode, readCode } from '../../server/vault/code.mjs';
import { alsoGone, contents, cut, holds, many, size, stamp, sum, sumInWords, titleOf } from './words.js';

const ENDING = '.vault', LARGEST = 133_000_000; // bytes: what the line to the vault takes in one piece, with some room
const between = (links) => links.flatMap((link, i) => (i ? ['\u2003', link] : [link]));

/** Hands the browser a file to save. */
function saveFile(blob, name) {
  const url = URL.createObjectURL(blob), link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** @param {object} city what a part gets  @param {{save?:Function, code?:()=>string, now?:()=>number}} o  so that tests can stand in for the browser and for chance */
export function createSlips(city, { save = saveFile, code: newCode = makeCode, now = Date.now } = {}) {
  const { me, ui } = city;

  /** Lays a slip at the side. What it knows is gone as soon as it is put away.
   *  @param {(k:object, s:object, to:(change:object)=>void, work:(words:string, job:()=>Promise<object>)=>Promise<void>)=>any[]} draw
   *  @returns {(change:object)=>void} to: what the slip knows changes, as long as it lies there */
  function lay(title, state, draw) {
    let s = { news: '', busy: false, ...state };
    const to = (change) => { if (s) { s = { ...s, ...change }; sheet.redraw(); } };
    /** Something that takes a moment. It is done once, however often somebody clicks, and what went wrong stands on the slip. */
    async function work(words, job) {
      if (!s || s.busy) return;
      to({ busy: true, news: words });
      try { to({ news: '', ...(await job(() => Boolean(s))), busy: false }); } catch (error) { to({ busy: false, news: error.message }); }
    }
    const sheet = city.sheet({ title, address: 'internet://home/vault', draw: (k) => (s ? [draw(k, s, to, work), k.news(s.news)] : []), closed: () => { s = null; } });
    ui.card(sheet.card);
    return to;
  }
  const away = () => ui.card(null);
  /** The six groups in two lines, large enough to be copied by hand without a mistake. */
  const shown = (k, code) => { const groups = code.split(' '), text = k.large(groups.slice(0, 3).join(' '), '\n', groups.slice(3).join(' ')); Object.assign(text.style, { fontFamily: 'Courier, monospace', whiteSpace: 'pre-line', userSelect: 'text', webkitUserSelect: 'text', margin: '.2em 0 .8em' }); return text; };
  const codeField = (k, onInput, onEnter) => k.field({ label: 'The code', hint: 'Six groups of five characters. Small letters and missing spaces do not matter.', most: 80, focus: true, onInput, onEnter });

  // ---- a source goes ----
  function takeOut(was) {
    const to = lay('Take out', { source: was, gone: null }, (k, { source, ...s }, to, work) => (s.gone === null ? [
      k.p(k.strong(titleOf(source))),
      k.list(contents(source).map((what) => cut(what, 120))),
      k.p(`${many(holds(source), 'entry goes', 'entries go')}, now and for good, and so does what the city has worked out from ${holds(source) === 1 ? 'it' : 'them'}. ${alsoGone(source)}`),
      me.kept && k.small('The vault gets a new key. An older copy of its folder does not open with what lies here from now on.'),
      !s.busy && k.p(...between([k.link('Take it out', () => work('Taking it out.', async () => ({ gone: await me.takeOut(source.source) }))), k.link('Keep it', away)])),
    ] : [k.p(k.strong(titleOf(source))), k.p(`${many(s.gone, 'entry is', 'entries are')} gone.${me.kept ? ' The vault has a new key.' : ''}`), k.p(k.link('Close', away))]));
    me.sources().then((list) => to({ source: list.find((s) => s.source === was.source) ?? was }), () => {}); // the page may be a moment behind
  }

  // ---- one file with everything ----
  function along() {
    const code = newCode(), name = `my-city-${stamp(now())}${ENDING}`;
    lay('Take it along', { saved: null }, (k, s, to, work) => [
      k.p('This code opens the file. Write it down, or keep it where you keep your passwords.'),
      shown(k, code),
      k.p('It is shown this one time, and the city does not keep it. Without it the file is worthless.'),
      s.saved === null
        ? !s.busy && k.p(k.link('I have the code. Save the file', () => work('Locking the file.', async (here) => { const file = await me.takeAlong(code); if (here()) save(file, name); return { saved: file.size }; })))
        : [k.p(`${name}, ${size(s.saved)}, is where your browser puts what it saves. Once this slip is closed the code cannot be shown again.`), k.p(k.link('Close', away))],
    ]);
  }

  /** @param {File} file */
  function bringIn(file) {
    let typed = '';
    const to = lay('Bring it in', { left: null, here: null }, (k, { here, ...s }, to, work) => {
      const go = () => {
        if (!here) return;
        const { code, wrong } = readCode(typed);
        if (wrong) return to({ news: wrong });
        return work('Opening the file.', async () => ({ left: (await me.bringIn(file, code)).left }));
      };
      if (file.size > LARGEST) return [k.p(k.strong(cut(file.name, 60))), k.p(`This file has ${size(file.size)}, more than any vault can hold. It is not one of ours.`), k.p(k.link('Close', away))];
      if (s.left !== null) return [k.p('Everything in the file lies in your vault now.'), s.left > 0 && k.p(`${many(s.left, 'entry was', 'entries were')} left out, because this city does not know what they are.`), k.p(k.link('Close', away))];
      return [
        k.p(k.strong(cut(file.name, 60)), k.quiet(`  ${size(file.size)}`)),
        k.p(!here ? 'Counting what lies here.' : here.sources ? `What is in it takes the place of what lies here: ${sumInWords(here)} from ${many(here.sources, 'source')}. They are gone then, unless you take them along first.` : 'Nothing lies here yet, so nothing is replaced.'),
        codeField(k, (text) => { typed = text; }, go),
        !s.busy && here && k.p(...between([k.link(here.sources ? 'Replace what lies here' : 'Bring it in', go), k.link('Leave it', away)])),
      ];
    });
    me.sources().then((list) => to({ here: sum(list) }), (error) => to({ news: error.message }));
  }

  // ---- the code on paper ----
  /** @param {{again:boolean}} o  again: there is one already, and it will open nothing any more */
  function paper({ again }) {
    let typed = '';
    lay('A code on paper', { code: null, step: 'ask' }, (k, s, to, work) => {
      const make = () => work('Making the code. This takes a few seconds.', async () => ({ code: (await me.makePaper()).code, step: 'write' }));
      const check = () => {
        const { code, wrong } = readCode(typed);
        if (wrong) return to({ news: wrong });
        return to(code === s.code ? { step: 'done', code: null, news: '' } : { news: 'That is a code, but not this one.' });
      };
      if (s.step === 'ask') return [
        k.p(again ? 'You get a new code. The one you have now opens nothing any more that is kept from this moment on, so throw that paper away.' : 'You get a code to write on paper. Have a pen ready: it is shown this one time.'),
        k.small('Whoever has the paper and a copy of the folder can read everything. Keep the two apart.'),
        !s.busy && k.p(...between([k.link(again ? 'Make a new code' : 'Make the code', make), k.link('Leave it', away)])),
      ];
      if (s.step === 'write') return [k.p('Write this on paper, by hand.'), shown(k, s.code), k.p('No sign in it looks like another one: there is no zero, no O, no one and no I.'), k.p(k.link('I have written it down', () => to({ step: 'check', news: '' })))];
      if (s.step === 'check') return [k.p('Type it from the paper, to be sure.'), codeField(k, (text) => { typed = text; }, check), k.p(...between([k.link('Compare', check), k.link('Show it again', () => to({ step: 'write', news: '' }))]))];
      return [k.p('That is the code. The paper is right.'), k.p('Keep it away from this computer. From now on a copy of the folder and this paper are enough, also after the key has changed.'), k.p(k.link('Close', away))];
    });
  }
  function tryPaper() {
    let typed = '';
    lay('Try the code', { right: null }, (k, s, to, work) => {
      const go = () => { const { code, wrong } = readCode(typed); return wrong ? to({ news: wrong }) : work('Trying it. This takes a second.', async () => ({ right: await me.tryPaper(code) })); };
      if (s.right !== null) return [k.p(s.right ? 'That is the code. It opens your vault.' : 'That is the code, but the file that belongs to it is out of date. Make a new code.'), k.p(k.link('Close', away))];
      return [k.p('Nothing changes. You only find out whether the paper is right.'), codeField(k, (text) => { typed = text; }, go), !s.busy && k.p(k.link('Try it', go))];
    });
  }
  function withdraw() {
    lay('Withdraw the code', { done: false }, (k, s, to, work) => (s.done
      ? [k.p('There is no code on paper any more. You can throw the paper away.'), k.p(k.link('Close', away))]
      : [k.p('The code opens nothing any more that is kept from now on. If this computer is lost, the vault is lost with it, unless you have a file you took along.'), k.small('A copy of the folder from before today still opens with it.'), !s.busy && k.p(...between([k.link('Withdraw it', () => work('Changing the key.', async () => { await me.withdrawPaper(); return { done: true }; })), k.link('Keep it', away)]))]));
  }

  // ---- a vault without its key ----
  /** @param {(code:string)=>Promise<void>} open rejects with what is wrong, in words */
  function openShut(open) {
    let typed = '';
    lay('Open the vault', { done: false }, (k, s, to, work) => {
      const go = () => { const { code, wrong } = readCode(typed); return wrong ? to({ news: wrong }) : work('Trying the code. This takes a second.', async () => { await open(code); return { done: true }; }); };
      return s.done ? [k.p('That is the code. The vault opens in a few seconds.'), k.p(k.link('Close', away))] : [k.p('Type the code from the paper.'), codeField(k, (text) => { typed = text; }, go), !s.busy && k.p(k.link('Open the vault', go))];
    });
  }
  return { takeOut, along, bringIn, paper, tryPaper, withdraw, openShut };
}
