// The voice as the rest of the city sees it: voiceOf(city) for whoever holds a talk, and the page internet://home/voice on which it is switched on.
//   const voice = voiceOf(city);   voice.state: 'off' | 'ready' | 'quiet'   voice.says   await voice.ask({ system, user, most })   voice.on(() => …)
import { outside as outsideTheApp } from '../../../src/web/api.js';
import { ANY_SITE } from '../../../src/web/frame.js';
import { drawVoice } from './sheet.js';
import { readKey } from './rules.js';
import { createVoice } from './talk.js';
import { saidByMargo } from './trial.js';
import { ADDRESS, KEY, MAKER, TITLE } from './words.js';

const voices = new WeakMap(), pages = new WeakMap(); // one line to the server and one page for everybody here, whoever asks first
/** @param {{talk?:()=>WebSocket}} city what a part of the city gets */
export function voiceOf(city) {
  if (!voices.has(city)) voices.set(city, createVoice({ talk: () => city.talk?.() }));
  return voices.get(city);
}
/** A page where somebody signs in belongs in their own browser, not in the city. */
const openOutside = (url) => { if (ANY_SITE) outsideTheApp(url); else window.open(url, '_blank', 'noopener,noreferrer'); };

/** Puts the page of the voice into the city; a second time does nothing. @param {{outside?:(url:string)=>void}} o for tests */
export function voicePage(city, { outside = openOutside } = {}) {
  if (!pages.has(city)) pages.set(city, layOut(city, outside));
  return pages.get(city);
}
function layOut(city, outside) {
  const { travel, ui } = city, voice = voiceOf(city);
  let s = { trial: { text: 'Good evening.', whole: true, answer: '', why: '', ms: 0, left: [] }, last: null, whole: new Set(), news: { at: '', text: '' }, busy: false, limit: null, port: null };
  const to = (change) => { s = { ...s, ...change }; if (sheet.open !== false) sheet.redraw(); };
  const seen = () => ({ ...s, look: voice.look, limit: s.limit ?? String(voice.look?.limit ?? ''), port: s.port ?? String(voice.look?.port ?? '') });
  /** Says it to the server half, and what it does not like stands on the page, `at` the place where somebody has clicked. */
  async function set(words, at, after = {}) {
    const { ok, wrong } = await voice.say({ voice: 'set', ...words });
    to({ news: { at, text: ok ? '' : wrong ?? '' }, ...(ok && after) });
  }
  const fetchLast = async () => { const { last } = await voice.say({ voice: 'last' }); if (last) to({ last }); };
  const whole = (text) => (/^\d{1,5}$/.test(text.trim()) ? Number(text) : NaN);

  const acts = {
    outside, key: () => keySlip(city, voice, outside),
    set: (words, at) => set(words, at, { trial: { ...s.trial, answer: '', why: '', whole: s.trial.whole || 'way' in words } }), // somebody else to ask: the whole text once more
    async noKey() { const { ok, wrong } = await voice.say({ voice: 'noKey' }); to({ news: { at: 'key', text: ok ? KEY.gone : wrong } }); },
    type: (text) => to({ trial: { ...s.trial, text } }),
    showFrame: () => to({ trial: { ...s.trial, whole: true } }),
    async tryIt() {
      if (s.busy) return;
      to({ busy: true, trial: { ...s.trial, answer: '', why: '' } });
      const { text, why, ms = 0, left = [] } = await voice.say({ voice: 'try', text: s.trial.text });
      to({ busy: false, trial: { ...s.trial, whole: false, answer: text ? saidByMargo(text) : '', why: text ? '' : why, ms, left } });
    },
    limit: (limit) => to({ limit }), port: (port) => to({ port }),
    setLimit: () => set({ limit: whole(s.limit ?? '') }, 'limit', { limit: null }), setPort: () => set({ port: whole(s.port ?? '') }, 'port', { port: null }),
    showLast: fetchLast, showWhole: (n) => to({ whole: new Set([...s.whole, n]) }),
  };
  const sheet = city.sheet({ title: TITLE, address: ADDRESS, draw: (k) => drawVoice(k, seen(), acts) });
  voice.on(() => { if (s.last && voice.look?.texts === 0) s = { ...s, last: null }; if (sheet.open === false) return; if (s.last) fetchLast(); to({}); });

  travel.inner('home', (page, { walk }) => {
    if (page !== 'voice') return null;
    to({ news: { at: '', text: '' }, last: null, whole: new Set() });
    return travel.show(travel.door('home'), sheet.content, { walk });
  });
  city.home({ text: TITLE, note: 'the written lines alone, or a language model that helps', order: 78, run: () => travel.follow(ADDRESS) });
  ui.pages('voice', [{ name: TITLE, line: 'The written lines alone, or a language model that helps', address: ADDRESS }]);
  return { sheet, voice };
}

/** The slip on which a key is typed. No picture is ever made of a slip. What is typed goes to the vault and is forgotten here, also when the slip is only put away. */
function keySlip({ sheet: createSheet, ui }, voice, outside) {
  let typed = '', s = { news: '', busy: false, done: false };
  const away = () => ui.card(null), to = (change) => { s = { ...s, ...change }; sheet.redraw(); };
  async function put() {
    if (s.busy) return;
    const { key, wrong } = readKey(typed);
    if (wrong) { to({ news: wrong }); return; }
    typed = '';
    to({ busy: true, news: 'Putting it into the vault.' });
    const answer = await voice.say({ voice: 'key', key });
    to({ busy: false, done: Boolean(answer.ok), news: answer.wrong ?? '' });
  }
  const sheet = createSheet({
    title: 'Your key', address: ADDRESS, closed: () => { typed = ''; },
    draw: (k) => [
      s.done ? [k.p('The key is in your vault. No page shows it, not even this one.'), k.p(k.link('Close', away))] : [
        k.p(KEY.how), k.p(k.link('To the page for keys', () => outside(MAKER.keys))),
        k.field({ label: 'The key', type: 'password', most: 600, focus: true, onInput: (text) => { typed = text; }, onEnter: put }),
        k.small(KEY.browser),
        !s.busy && k.p(k.link('Put it into the vault', put), '\u2003', k.link('Leave it', away)),
      ],
      k.news(s.news),
    ],
  });
  ui.card(sheet.card);
}
