// internet://home/vault: everything the city keeps about its visitor, where it came from, and the switches.
import { SILENT } from '../../src/app/me.js';
import { KINDS } from '../../src/app/me/kinds.js';
import { drawVault } from './sheet.js';
import { createSlips } from './slips.js';

const ADDRESS = 'internet://home/vault', SOON = 200; // ms: what changes together is looked up once
const NO_ANSWER = 'The city did not answer. Try it again in a moment.';

export function create(city, more) {
  const { me, ui, travel } = city, slips = createSlips(city, more);
  let s = { sources: null, sent: [], more: false, shut: null, busy: '' }, timer = null, line = null;
  const to = (change) => { s = { ...s, ...change }; sheet.redraw(); };

  /** Asks the vault what lies in it. While it cannot be reached the page shows what it knew last, and says so. */
  async function look() {
    try {
      const [sources] = await Promise.all([me.sources(), me.load('sent')]);
      line?.close();
      to({ sources, sent: me.all('sent'), shut: null });
    } catch { to({}); askWhatIsWrong(); }
  }
  const soon = () => { timer ??= setTimeout(() => { timer = null; look(); }, SOON); };

  /** There is no line to the vault. If that is because its key is missing, the server half of this part knows it. */
  function askWhatIsWrong() {
    if (line || me.trouble === SILENT) return; // the city itself is away: then its other half does not answer either
    const mine = city.talk();
    line = mine;
    mine.addEventListener('message', ({ data }) => { const { shut, paper } = JSON.parse(data); if (shut) to({ shut: { words: shut, paper } }); });
    mine.addEventListener('close', () => { if (line === mine) line = null; });
  }
  /** Once the vault is open `me` finds it by itself, and the page hears of that. @returns {Promise<void>} rejects with what is wrong with the code */
  function openShut(code) {
    return new Promise((ok, fail) => {
      if (line?.readyState !== 1) { fail(new Error(NO_ANSWER)); askWhatIsWrong(); return; }
      const answered = ({ data }) => { const { open, wrong } = JSON.parse(data); if (!open && !wrong) return; stop(); if (open) ok(); else fail(new Error(wrong)); }, gone = () => { stop(); fail(new Error(NO_ANSWER)); }, asked = line;
      const stop = () => { asked.removeEventListener('message', answered); asked.removeEventListener('close', gone); };
      asked.addEventListener('message', answered);
      asked.addEventListener('close', gone);
      asked.send(JSON.stringify({ code }));
    });
  }

  const acts = {
    async pause({ source, paused, title }) {
      if (s.busy) return;
      to({ busy: source });
      try { await me.pause(source, !paused); await look(); } catch (error) { ui.tell(`${title}: ${error.message}`); }
      to({ busy: '' });
    },
    takeOut: slips.takeOut, along: slips.along, bringIn: slips.bringIn,
    paper: () => slips.paper({ again: Boolean(me.paper) }), tryPaper: slips.tryPaper, withdraw: slips.withdraw, openShut: () => slips.openShut(openShut),
    showAll: () => to({ more: true }),
    forget: () => ui.open('settings', { forget: true }),
  };
  const sheet = city.sheet({ title: 'Your vault', address: ADDRESS, draw: (k) => drawVault(k, { ...s, kept: me.kept, trouble: me.trouble, place: me.place, paper: me.paper }, acts) });

  for (const kind of [...Object.keys(KINDS), 'file', 'source', 'paper', 'trouble']) me.on(kind, () => { if (sheet.open) soon(); });
  travel.inner('home', (page, { walk }) => { if (page !== 'vault') return null; look(); return travel.show(travel.door('home'), sheet.content, { walk }); });
  city.home({ text: 'Your vault', note: 'what the city keeps about you, where it came from, and how to take it along or delete it', order: 80, run: () => travel.follow(ADDRESS) });
  ui.pages('vault', [{ name: 'Your vault', line: 'What the city keeps about you, and the switches', address: ADDRESS }]);
  return {};
}
