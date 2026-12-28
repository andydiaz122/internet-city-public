// Other people with names and talk, at all distances: node tools/lab.mjs src/people/visitors.lab.js --sheet
//   --query plain    without the city around them        --query calm    as for somebody who wants no movement
//   --query cold     does not wait until everybody has a body, so that one can watch them come
import { buildCity } from '../world/city.js';
import { createWays } from '../world/ways.js';
import { createPresence } from '../web/presence.js';
import { CHOICES, DEFAULT_LOOK, createHero } from './hero.js';
import { createPretendStreet } from './visitors/pretendStreet.js';
import { createVisitors } from './visitors.js';

const plain = new URLSearchParams(location.search).has('plain');
export const ground = plain;
const south = 0, east = Math.PI / 2, north = Math.PI, west = -Math.PI / 2; // a figure with heading 0 faces +z
const LONG = 'I walked all the way back to 2006 this morning, and the very first post on the street says only that somebody is setting up their account. It is smaller than I thought it would be. Have you seen it yet?';

/** cam: as the camera of the game stands, two metres up and 3.4 behind the visitor (you). */
export const views = {
  meeting: { you: [0.4, 13.6], people: [{ name: 'Ada', at: [1.5, 11.2], heading: -0.5, say: 'Hello! Have you been to the library yet?' }, { name: 'Tim', at: [-1.7, 9.4], heading: 0.5 }, { name: 'Grace Hopper', at: [4.4, 4.5], heading: west }, { name: 'Vint', at: [-4.5, -2], heading: east, say: 'Over here' }] },
  distances: { you: [2.2, 20], people: [{ name: 'two metres', at: [1.2, 21.3], heading: south }, { name: 'eight metres', at: [0.4, 15.5], heading: south, say: 'Eight metres away' }, { name: 'twenty-five', at: [3.4, -1.6], heading: south, say: 'Twenty-five metres away' }, { name: 'thirty-eight', at: [-0.6, -14.6], heading: south, say: 'Thirty-eight metres away' }, { name: 'forty-five', at: [5.4, -21.5], heading: south, say: 'too far to read' }] },
  crowd: { you: [0.4, 13.6], people: ['Ada Lovelace', 'Tim', 'Grace Hopper', 'Vint', 'Margaret Hamilton', 'Alan', 'Radia Perlman', 'Karen'].map((name, i) => ({ name, at: [0.6 + 1.1 * Math.cos(i * 0.785), 7.5 + 1.1 * Math.sin(i * 0.785)], heading: i, say: i === 2 ? 'Is this the queue for the bike shop?' : i === 5 ? 'I think so' : undefined })) },
  words: { you: [0.4, 13.6], people: [{ name: 'a'.repeat(24), at: [-3.4, 8], heading: 0.4, say: 'w'.repeat(200) }, { name: 'محمد الخوارزمي', at: [0.8, 6.8], say: ['مرحبا! هل رأيت المكتبة في نهاية الشارع؟ إنها أكبر مما كنت أتوقع.'] }, { name: '村上 さくら', at: [4.6, 8.4], heading: -0.5, say: ['こんにちは。今日はとても静かな午後ですね。図書館まで一緒に歩きませんか。'] }, { name: 'WWWWWWWWWWWWWWWWWWWWWWWW', at: [2.7, 1.5], say: 'fi' }] },
  talk: { you: [0.4, 13.6], people: [{ name: 'Ada', at: [-1.8, 9], heading: 0.4, say: LONG }, { name: 'Tim', at: [2.4, 9.4], heading: -0.6, say: ['One', 'Then a second sentence, a little longer than the first', 'And the last one'] }] },
  corner: { you: [15, 9], from: [13.4, 2, 12.2], to: [30, 1.7, -3], people: [{ name: 'in the street', at: [27, 2.4], heading: west, say: 'You can see me' }, { name: 'behind the house', at: [34, 8.8], heading: west, say: 'You cannot see me' }, { name: 'on the square', at: [19, 4.4], heading: west }] },
  walking: { you: [0.4, 13.6], people: [{ name: 'Ada', at: [-6, 8], walk: [6, 8], speed: 2.5 }, { name: 'Tim', at: [5, 5], walk: [-5, 5], speed: 6.2, say: 'I am late' }, { name: 'Grace', at: [2, 11], walk: [-1, -10], speed: 2.5 }] },
  // As many as the server lets in, all on the square: every third walks, every fifth says something.
  full: { you: [0.4, 13.6], people: Array.from({ length: 39 }, (_, i) => {
    const angle = i * 2.4, far = 2.2 + 1.9 * Math.sqrt(i), at = [0.4 + far * Math.cos(angle), 2 + far * Math.sin(angle)];
    return { name: `Visitor ${i + 1}`, at, heading: i, walk: i % 3 ? undefined : [0.4 - far * Math.cos(angle), 2 - far * Math.sin(angle)], speed: 2.5, say: i % 5 ? undefined : 'What a busy evening this is' };
  }) },
  page: { you: [0.4, 13.6], page: true, people: [{ name: 'in front of the page', at: [-0.8, 7.4], say: 'Look at this' }, { name: 'behind the page', at: [1.6, 3], say: 'I am behind it' }] },
};
for (const v of Object.values(views)) {
  v.fov = 47;
  v.cam = v.from || [v.you[0], 2.05, v.you[1] + 3.4];
  v.look = v.to || [v.you[0], 1.72, v.you[1]];
}

export default async function lab({ THREE, engine, scene, camera, materials, query }) {
  const near = (o) => Math.abs(o.matrix.elements[12]) < 60 && o.matrix.elements[14] < 40 && o.matrix.elements[14] > -90;
  const city = plain ? null : await buildCity({ scene, materials, engine, lots: near, places: near });
  const ways = city ? createWays(city.obstacles) : null, height = ways?.height || (() => 0);
  const idOf = (choice) => (typeof choice === 'string' ? choice : choice.id);
  const clothes = (i) => Object.fromEntries(Object.entries(CHOICES).map(([part, all], k) => [part, idOf(all[(i * (k + 2) + k) % all.length])]));
  const street = createPretendStreet(), presence = createPresence({ connect: street.connect, name: 'Me' });
  const visitors = createVisitors({ presence, camera, terrain: height, materials, calm: query.has('calm'), lots: plain ? [] : undefined });
  scene.add(visitors.group);
  const you = await createHero({ look: DEFAULT_LOOK, materials });
  you.group.rotation.y = north;
  scene.add(you.group);
  const [cutout] = engine.cutouts;
  cutout.place({ matrix: new THREE.Matrix4().setPosition(0.4, 1.7, 5.2), width: 5, height: 2.9, pageWidth: 900 });
  cutout.element.innerHTML = '<div style="font:30px/1.4 Times;padding:40px">A live web page stands here, behind the canvas.<br><br>The slip of somebody in front of it lies on top of it, the slip of somebody behind it does not show.</div>';
  window.__visitors = { visitors, presence, street };
  // Until everybody has a body nobody speaks, and tools/lab.mjs, which counts the pictures, is kept waiting with its own.
  const [bodies] = visitors.group.children;
  let expected = 0, held = 0;
  const complete = () => bodies.children.length === expected && bodies.children.every((body) => body.scale.x === 1);
  const play = (people) => {
    street.play(people.map((p, i) => ({ look: clothes(i + 1), ...p })));
    expected = query.has('cold') ? 0 : people.length;
    held = engine.frame;
    if (!expected) street.begin();
  };
  return {
    update(dt, t) {
      you.move({ speed: 0, turn: 0 }); you.update(dt, t); city?.update(dt, t); visitors.update(dt, t);
      if (!expected) return;
      if (complete()) { expected = 0; street.begin(); } else engine.frame = held;
    },
    onView(view) {
      cutout.opacity = view.page ? 1 : 0;
      if (view.you) you.group.position.set(view.you[0], height(...view.you), view.you[1]);
      if (view.people) play(view.people);
    },
  };
}
