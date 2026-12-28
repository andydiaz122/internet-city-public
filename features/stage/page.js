// The rehearsal stage: twelve talks that somebody may have before them, tried out with an invented person who answers.
import { Group, Vector3 } from 'three/webgpu';
import { CAST } from './cast.js';
import { createActors } from './actor.js';
import { waiting } from './diary.js';
import { ADDRESS, createPapers } from './papers.js';
import { createPlay } from './play.js';
import { boardMatrix, BOARD, buildIdle, buildStill, createLamps, footprints } from './set.js';
import { NARROW } from './shot.js';
import { createSubtitle } from './subtitle.js';
import { createDusk } from './dusk.js';
import { createVoice } from './voice.js';

const EYES = 1.62; // metres above the ground, of the visitor
const FIRST_TREE = 'ask-for-pay'; // on the board behind the stage until there has been a talk

export async function create(city) {
  const [file, bill, harder] = await Promise.all(['scenes.json', 'playbill.json', 'harder.json'].map((name) => city.data(name)));
  const { pages, panes, things, travel, me, memory, ways } = city, group = new Group(), bodies = new Group(), idle = buildIdle(city.materials), lamps = createLamps(), still = buildStill(city.materials);
  group.name = 'stage';
  group.userData.bake = false;
  bodies.name = 'stage people';
  group.add(bodies, idle, lamps.mesh);
  for (const print of footprints) ways.add(print);

  const actors = createActors({ group: bodies, materials: city.materials }), subtitle = createSubtitle({ narrow: () => innerWidth < NARROW });
  lamps.mesh.onBeforeRender = (renderer) => actors.compiling.watch(renderer);
  const settings = { hard: {}, aloud: true }, last = new Map(); // in this page only: how each talk went the last time
  const wanted = new Map(file.scenes.flatMap((s) => [[s.counterpart.name, CAST[s.id].voices], ...(CAST[s.id].second ? [[CAST[s.id].second.name, CAST[s.id].second.voices]] : [])]));
  const voice = createVoice({ wanted: (name) => wanted.get(name) ?? [], allowed: () => settings.aloud && memory.get('settings')?.sound !== false });

  let drawn = FIRST_TREE;
  const papers = createPapers({
    sheet: city.sheet, me, travel, scenes: bill.order.map((id) => file.scenes.find((s) => s.id === id)), bill, harder, voice, settings,
    begin: (id) => play.begin(id), last: (id) => last.get(id) ?? null, wipe: (id) => last.delete(id),
  });
  const play = createPlay({
    city, file, harder, bill, actors, group, idle, lamps, dusk: createDusk(), voice, subtitle, settings,
    done(id, state) { last.set(id, state); drawn = id; const sheet = papers.waysOf(id); sheet.redraw(); pages.setContent(panes.branches, sheet.content); },
    open: (id) => travel.follow(`${ADDRESS}/${id}/ways`),
  });

  const gate = pages.addPane({ kind: 'post', matrix: boardMatrix, width: BOARD.width, height: BOARD.height, near: 9, far: 60, pageWidth: 1230 });
  pages.setContent(gate, papers.list.content);
  pages.setContent(panes.branches, papers.waysOf(FIRST_TREE).content);
  const board = things.add({ kind: 'desk', pane: gate, name: 'the board of the stage', about: () => ({ verb: 'Pick a talk', title: 'The rehearsal stage', line: 'Twelve talks, tried out with somebody invented', address: ADDRESS }) });
  const tree = things.add({ kind: 'desk', pane: panes.branches, name: 'the board behind the stage', about: () => ({ verb: 'Read', title: 'Every way a talk can go', line: papers.name(drawn), address: `${ADDRESS}/${drawn}/ways` }) });
  travel.inner('rehearsal', (page, { walk }) => {
    const [first, id, more] = page.split('/');
    if (first !== 'stage') return null;
    if (more === 'ways' && papers.waysOf(id)) return travel.show(tree, papers.waysOf(id).content, { walk });
    const sheet = id === 'notes' ? papers.diary : (id && papers.pageOf(id)) || papers.list;
    return travel.show(board, sheet.content, { walk });
  });
  city.ui.pages('stage', [{ name: 'Rehearsal stage', line: 'twelve talks, tried out first', address: ADDRESS }, ...papers.ids.map((id) => ({ name: papers.name(id), line: 'a talk to try out', address: `${ADDRESS}/${id}` }))]);

  // At home there is one line. When the day of a real talk has passed, it asks about it.
  const due = () => waiting(me.all('rehearsal'), Date.now())[0] ?? null;
  city.home({
    get text() { return due() ? 'How was it?' : 'The rehearsal stage'; },
    get note() { const entry = due(); return entry ? `the talk you tried out on the stage: ${papers.name(entry.value.scene).toLowerCase() || 'one of the twelve'}` : 'a talk that lies before you, tried out first'; },
    run: () => travel.follow(due() ? `${ADDRESS}/notes` : ADDRESS), order: 40,
  });
  me.on('rehearsal', papers.refresh);
  me.load('rehearsal').then(papers.refresh, () => {}); // without a vault the stage plays all the same

  const eyes = new Vector3();
  return { group, still: [still], play, update(dt, t) { lamps.update(dt); play.update(dt); actors.update(dt, t, eyes.copy(city.walker.position).setY(city.walker.position.y + EYES)); } };
}
