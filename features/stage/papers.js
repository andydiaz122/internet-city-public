// The pages of the stage: the board at the gate with its twelve talks, one page for each, what has been kept, and the tree on the board behind.
import { choicesFor } from './harder.js';
import { AFTERWARDS, added, dayOf, isDay, kept, sayDay, unasked, waiting } from './diary.js';
import { GAP, soft } from './cards.js';
import { HELP } from './help.js';
import { minutesOf, treeOf, wayThrough } from './tree.js';

export const ADDRESS = 'internet://rehearsal/stage';
const INK = { asks: ['16', '#000'], said: ['16', '#000'], other: ['14', '#555'], end: ['16', '#000'] };

/** The drawing, for a sheet. */
function drawTree(k, scene, run) {
  const { width, top, height, lines, texts, dots } = treeOf(scene, run);
  return k.svg('svg', { viewBox: `0 ${top} ${width} ${height}`, role: 'img', 'aria-label': 'The talk as a tree. The same stands in words below.', style: 'display:block;width:calc(100% + 60px);margin:0 -30px .6em;', 'font-family': '"Times New Roman",Times,serif' },
    lines.toSorted((a, b) => a.strong - b.strong).map(({ d, strong }) => k.svg('path', { d, fill: 'none', stroke: strong ? '#000' : '#999', 'stroke-width': strong ? 6 : 1.4, 'stroke-linecap': 'round' })),
    dots.map(({ x, y, strong }) => k.svg('circle', { cx: x, cy: y, r: strong ? 8 : 4.5, fill: strong ? '#000' : '#999' })),
    texts.map(({ x, y, lines: rows, kind }) => k.svg('text', { x, y, 'font-size': INK[kind][0], fill: INK[kind][1], ...(kind === 'said' && { 'font-weight': '700' }) }, rows.map((row, i) => k.svg('tspan', { x, dy: i ? (kind === 'other' ? 16 : 19) : 0 }, row)))));
}

/** @param {{sheet:Function, me:object, travel:object, scenes:object[], bill:object, harder:object, voice:object, settings:object, begin:(id:string)=>void, last:(id:string)=>object|null, now?:()=>number}} o
 *    settings: { hard: {scene: which}, aloud: boolean }, changed here and kept only in this page; last: how the talk went the last time, or null */
export function createPapers({ sheet, me, travel, scenes, bill, harder, voice, settings, begin, last, wipe, now = Date.now }) {
  const byId = new Map(scenes.map((s) => [s.id, s])), pages = new Map(), say = (id) => bill.scenes[id];
  const long = (scene) => { const [a, b] = minutesOf(scene); return `about ${a} to ${b} minutes`; };
  const help = (k) => k.small(HELP.short); // high enough on a page to be seen in a small window, too
  const notes = { open: null, draft: {}, news: '' };

  const list = sheet({
    title: 'Twelve talks, tried out first', address: ADDRESS,
    draw: (k) => [
      k.p('Pick a talk that lies before you. Somebody invented stands on the stage and answers what you write. Afterwards you can have it again from the sentence that did not work.'),
      help(k),
      k.list(scenes.map((scene) => [k.link(say(scene.id).for, `${ADDRESS}/${scene.id}`), k.quiet(`${GAP}${say(scene.id).who}; ${long(scene)}`)])),
      kept(me.all('rehearsal')).length > 0 && k.p(k.link('What you have kept', `${ADDRESS}/notes`)),
      k.small('They are all invented; their answers were written beforehand. What you write is kept only if you say so.'),
    ],
  });

  function pageOf(id) {
    const scene = byId.get(id);
    if (!scene) return null;
    if (!pages.has(id)) {
      const { for: what, who, told } = say(id), choices = choicesFor(harder, id);
      const page = sheet({
        title: what, address: `${ADDRESS}/${id}`,
        draw: (k) => [
          k.small(`${who}; ${long(scene)}`),
          k.p(told.join(' ')),
          k.choice({ label: 'How shall it go?', options: choices, value: settings.hard[id] ?? 'written', onPick: (which) => { settings.hard = { ...settings.hard, [id]: which }; page.redraw(); } }),
          voice.there && k.check({ label: 'Speak the lines aloud', note: 'With a voice that lies on this computer. The words stand below as well.', on: settings.aloud, onChange: (on) => { settings.aloud = on; page.redraw(); } }),
          k.large(k.link('Begin', () => begin(id))),
          help(k),
          k.small(`You write what you say and press Enter; nothing listens to you. Stop is always beside it. ${scene.counterpart.name} is invented and the answers were written beforehand, so now and then one will not fit.`),
          k.p(k.link('Read every way it can go', `${ADDRESS}/${id}/ways`), '. ', k.link('All twelve talks', ADDRESS), '.'),
        ],
      });
      pages.set(id, page);
    }
    return pages.get(id);
  }

  const ways = new Map();
  function waysOf(id) {
    const scene = byId.get(id);
    if (!scene) return null;
    if (!ways.has(id)) ways.set(id, sheet({
      title: () => `${say(id).for}: every way`, address: `${ADDRESS}/${id}/ways`,
      draw(k) {
        const run = last(id), { forks, end, walked } = wayThrough(scene, run);
        return [
          k.p(walked ? 'The thick line is the way you took, with what you said. The thin ones are what could have come instead.' : 'Every question of this talk, and what can be said to it. Once you have had the talk, the way you took is drawn thick.'),
          drawTree(k, scene, run),
          k.steps(forks.map((fork) => {
            const taken = fork.branches.find((b) => b.taken), others = fork.branches.filter((b) => !b.taken);
            return [
              k.strong(`${fork.name}: “${fork.asks}”`),
              taken && k.p(`You: “${soft(taken.said)}” The stage took it so: somebody who ${taken.means}. The answer was: “${taken.then}”`),
              k.list(others.map((b) => k.quiet(`${taken ? 'Or' : 'Somebody who'} ${taken ? `somebody who ${b.means}` : b.means}: “${b.then}”`))),
            ];
          })),
          end && k.p(`It ended so: “${end.line}” ${end.means}`),
          k.p(k.link(walked ? 'Have it again' : 'Have this talk', `${ADDRESS}/${id}`), walked && '. ', walked && k.link('Wipe the board', () => { wipe(id); ways.get(id).redraw(); }), '.'),
          k.small('What stands here is gone when you close the city.'),
          help(k),
        ];
      },
    }));
    return ways.get(id);
  }

  const forWhat = (value) => say(value.scene)?.for ?? 'A talk that is not on this stage any more';
  function save(entry) {
    const { saved } = me.put('rehearsal', added(entry.value, notes.draft), { source: 'practice', id: entry.id });
    Object.assign(notes, { open: null, draft: {}, news: 'Kept, on this computer only.' });
    saved.then((ok) => { if (!ok) { notes.news = 'Your vault cannot be reached just now. It will be kept as soon as it can, if this page stays open.'; diary.redraw(); } }, () => { notes.news = 'This could not be kept.'; diary.redraw(); });
    diary.redraw();
  }
  const diary = sheet({
    title: 'What you have kept', address: `${ADDRESS}/notes`,
    draw(k) {
      const all = kept(me.all('rehearsal')), due = new Set(waiting(all, now(), { today: true, days: Infinity }).map((e) => e.id));
      return [
        k.news(notes.news),
        all.length ? k.p('That you have practised, when the real talk is, and afterwards how it was. Nobody else sees this.') : k.p('Nothing yet. After a talk on the stage you can keep that you have had it, and the day of the real one.'),
        all.map((entry) => {
          const { value } = entry, open = notes.open === entry.id, change = (key) => (text) => { notes.draft = { ...notes.draft, [key]: text }; };
          return k.box(
            k.p(k.strong(forWhat(value)), k.quiet(`${GAP}practised ${[sayDay(value.when), value.runs > 1 && `${value.runs} times`].filter(Boolean).join(', ')}`)),
            value.sentenceTried && k.quote(soft(value.sentenceTried)),
            isDay(value.realDate) && k.p(`${value.realDate < dayOf(now()) ? 'The real talk was on' : 'The real talk is on'} ${sayDay(value.realDate)}.`),
            ...AFTERWARDS.filter(([key]) => value[key]).map(([key, question]) => k.p(k.quiet(`${question} `), soft(value[key]))),
            ...(open ? [...AFTERWARDS.map(([key, label]) => k.field({ label, value: notes.draft[key] ?? value[key] ?? '', most: 1200, focus: key === AFTERWARDS[0][0], onInput: change(key) })),
              k.p(k.link('Keep it', () => save(entry)), GAP, k.link('Not now', () => { notes.open = null; notes.draft = {}; diary.redraw(); }))] : []),
            !open && k.p(
              due.has(entry.id) && [k.link('How was it?', () => { Object.assign(notes, { open: entry.id, draft: {}, news: '' }); diary.redraw(); }), GAP, k.link('Do not ask', () => { me.put('rehearsal', unasked(value), { source: 'practice', id: entry.id }); diary.redraw(); }), GAP],
              say(value.scene) && [k.link('Have it again', `${ADDRESS}/${value.scene}`), GAP],
              k.link('Take it out', () => { me.remove('rehearsal', entry.id); notes.news = 'It is gone.'; diary.redraw(); })),
          );
        }),
        k.p(k.link('All twelve talks', ADDRESS), '.'),
        help(k),
      ];
    },
  });

  /** What was kept has changed, here or elsewhere. */
  const refresh = () => { list.redraw(); diary.redraw(); };
  return { list, diary, pageOf, waysOf, refresh, name: (id) => say(id)?.for ?? '', who: (id) => say(id)?.who ?? '', ids: [...byId.keys()] };
}
