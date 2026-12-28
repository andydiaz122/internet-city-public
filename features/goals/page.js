// The goal desk in The Rehearsal: its papers, its addresses, its line at home, the board above the finish and the hundred on the way.
import { data as fileOf } from '../../src/web/api.js';
import { createDesk } from './desk.js';
import { createProposals } from './proposed.js';
import { createSign } from './sign.js';
import { drawAsk } from './sheets/ask.js';
import { drawGoal } from './sheets/goal.js';
import { drawGoals, drawSources } from './sheets/list.js';
import { sentence } from './sheets/plan.js';
import { drawWalk } from './sheets/walk.js';
import { createWalkers } from './walk/index.js';
import { buildPointer } from './walk/pointer.js';
import { titled } from './words.js';

const HERE = 'internet://rehearsal/', DESK = `${HERE}goal`;
const isSmall = ({ width, height }) => width < 700 || height < 480; // as in src/app/travel.js: here a page has to fill the window to be read

export function create(city) {
  const { me, panes, pages, things, travel } = city, desk = createDesk({ me }), sheets = new Map();
  const go = { follow: (address) => travel.follow(address), again: () => papers.ask.redraw(), walk: (id) => letWalk(id) };
  const papers = {
    ask: city.sheet({ title: 'The goal desk', address: DESK, draw: (k) => drawAsk(k, desk, go) }),
    goals: city.sheet({ title: 'All goals', address: `${DESK}s`, draw: (k) => drawGoals(k, desk) }),
    sources: city.sheet({ title: 'Where the figures come from', address: `${HERE}sources`, draw: (k) => drawSources(k, desk) }),
  };
  /** The page of one goal. It is made when somebody asks for it, and what is half typed on it stays with it. */
  function goalPaper(id) {
    if (!sheets.has(id)) { const typed = {}; sheets.set(id, city.sheet({ title: () => titled(desk.nameOf(id) ?? 'A goal'), address: `${DESK}/${id}`, draw: (k) => drawGoal(k, desk, id, { ...go, typed, brief: isSmall(city.engine.size) }) })); }
    return sheets.get(id);
  }

  const place = things.add({ kind: 'desk', pane: panes.goal, name: 'the goal desk', about: () => ({ verb: 'Ask', title: 'The goal desk', line: 'What do you want to become, or to manage?' }) });
  pages.setContent(panes.goal, papers.ask.content);
  travel.inner('rehearsal', async (page, { walk }) => {
    const [, id] = /^goal\/([a-z0-9-]+)$/.exec(page) ?? [], open = async (sheet) => { const shown = await travel.show(place, sheet.content, { walk }); if (shown?.ok && isSmall(city.engine.size)) travel.fill(true); return shown; };
    if (id) { await opened; return desk.state === 'there' && !desk.has(id) ? open(papers.goals) : open(goalPaper(id)); }
    return page === 'goal' ? open(papers.ask) : page === 'goals' ? open(papers.goals) : page === 'sources' ? open(papers.sources) : null;
  });

  // ---- the hundred ----
  let walking = null, standing = ''; // the goal they walk for, and what of it one can see
  const walkers = createWalkers({ city, changed: () => { slip.redraw(); letter(); } });
  const slip = city.sheet({ title: () => titled(desk.nameOf(walking) ?? 'The way'), address: DESK, draw: (k) => drawWalk(k, desk, walking, { ...go, state: walkers.state, near: walkers.near, brief: isSmall(city.engine.size), look: walkers.look, end: walkers.end, page: () => { city.ui.card(null); travel.follow(`${DESK}/${walking}`); } }), closed: () => walkers.leave() });
  const looks = ({ walk, figures }) => JSON.stringify([walk.chain, walk.steps.map((s) => s.chance?.middle), figures]);
  async function letWalk(id) {
    const view = desk.view(id);
    if (!view.walk?.chain.length) return;
    walking = id; standing = looks(view);
    travel.leave({ quick: true });
    await walkers.start(view);
    city.ui.card(slip.card);
  }
  /** What stands in the street follows what the vault holds, like every page: one thing more to do, or all forgotten. */
  function follow() {
    if (!walkers.there) return;
    const view = desk.view(walking);
    if (!view.walk?.chain.length) { walkers.clear(); return; }
    if (looks(view) === standing) return;
    standing = looks(view);
    walkers.start(view, { instead: true });
  }

  /** The board names the goal the hundred walk for, else the one the visitor has worked on last. */
  const word = () => (walkers.there && desk.nameOf(walking)) || (desk.current?.name ?? null);
  const sign = createSign({ word, address: DESK });
  pages.setContent(panes.sign, sign.content);
  city.home({
    get text() { const { current } = desk; return current ? `Your goal: ${current.name}` : 'The goal desk'; },
    get note() { const { current } = desk; return current ? (current.said.next ? `next: ${sentence(current.said.next)}` : 'no next step yet') : 'what do you want to become, or to manage?'; },
    run: () => travel.follow(desk.current?.said.goal ? `${DESK}/${desk.current.said.goal}` : DESK),
  });

  let board = null;
  const letter = () => { if (word() !== board) { board = word(); sign.changed(); } };
  desk.on(() => { follow(); for (const sheet of [slip, ...Object.values(papers), ...sheets.values()]) sheet.redraw(); letter(); });
  // Nothing here waits: the papers hang from the start and say that the figures are on their way.
  const opened = Promise.all(['careers.json', 'evidence.json'].map((file) => city.data(file))).then(([careers, evidence]) => desk.open({ careers, evidence }), (error) => desk.fail(error.message));
  me.load('record').then(() => desk.fresh(), () => {});
  Promise.all([fileOf('you', 'items.json'), me.load('answer')]).then(([items]) => {
    const propose = createProposals(items), look = () => desk.propose(propose(me.all('answer')));
    me.on('answer', look);
    look();
  }).catch((error) => console.info(`The goal desk proposes nothing: ${error.message}`)); // without the part `you`, or without a vault

  return { group: walkers.group, still: [buildPointer('GOAL DESK')], update: (dt) => walkers.update(dt) };
}
