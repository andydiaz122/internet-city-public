// The visitor's figure and the passers-by.
//   node tools/lab.mjs src/lab/people.lab.js --sheet                        the hero: walking, from the front, his face, a frozen walk
//   ... --query part=clothes                                                every garment on both bodies
//   ... --query part=looks                                                  skins and hair in rows
//   ... --query part=crowd                                                  passers-by between plain walls
//   ... --query part=block                                                  visitor and passers-by in one block of the city
import { BoxGeometry, CylinderGeometry, Matrix4, Mesh, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu';
import { createHero } from '../people/hero.js';
import { createCrowd } from '../people/crowd.js';
import { CHOICES, DEFAULT_LOOK } from '../people/outfit.js';
import { Ground } from '../people/crowd/ground.js';
import { ARMS, SQUARE, STREET, along } from '../world/plan.js';
import { placesOf } from '../world/placement.js';
import { BED } from '../world/trees/pits.js';

const VIEWS = {
  hero: {
    third: { cam: [0.35, 2.1, -3.2], look: [0, 1.15, 0.6], fov: 47, follow: 2.5 },
    running: { cam: [2.6, 1.5, 2.6], look: [0, 1.0, 0.2], fov: 42, follow: 5.6 },
    face: { cam: [40.05, 1.70, 0.80], look: [40, 1.665, 0], fov: 32, meet: true },
    faceB: { cam: [44.05, 1.62, 0.80], look: [44, 1.575, 0], fov: 32, meet: true },
    editor: { cam: [40.35, 1.45, 2.7], look: [40, 0.98, 0], fov: 42, meet: true },
    editorB: { cam: [44.35, 1.40, 2.6], look: [44, 0.94, 0], fov: 42, meet: true },
    behind: { cam: [40.55, 1.75, -1.25], look: [40, 1.45, 0], fov: 38 },
    steps: { cam: [23.6, 1.5, 7.6], look: [23.6, 0.85, 0], fov: 42, steps: Math.PI / 2 },
    heels: { cam: [21.6, 0.9, 3.0], look: [21.6, 0.32, 0], fov: 42, steps: Math.PI },
    waving: { cam: [50.3, 1.5, 2.6], look: [50, 1.2, 0], fov: 42 },
  },
  clothes: {
    front: { cam: [3.4, 1.5, 6.4], look: [3.4, 0.92, 0], fov: 44 },
    back: { cam: [3.4, 1.6, -6.4], look: [3.4, 0.92, 0], fov: 44 },
    frontB: { cam: [3.4, 1.5, 18.4], look: [3.4, 0.92, 12], fov: 44 },
    backB: { cam: [3.4, 1.6, 5.6], look: [3.4, 0.92, 12], fov: 44 },
    chest: { cam: [3.35, 1.45, 1.9], look: [3.35, 1.18, 0], fov: 44 },
    chestB: { cam: [3.35, 1.40, 13.9], look: [3.35, 1.12, 12], fov: 44 },
    neckHoodie: { cam: [0.2, 1.62, 0.95], look: [0, 1.46, 0], fov: 40 },
    neckJumper: { cam: [2.95, 1.62, 0.95], look: [2.91, 1.46, 0], fov: 40 },
    neckCoat: { cam: [3.98, 1.55, 1.05], look: [3.88, 1.40, 0], fov: 44 },
    neckJacket: { cam: [5.9, 1.55, 1.05], look: [5.82, 1.40, 0], fov: 44 },
  },
  looks: {
    tones: { cam: [3.4, 1.75, 4.5], look: [3.4, 1.25, 0], fov: 46 },
    shade: { cam: [3.4, 1.75, -4.5], look: [3.4, 1.25, 0], fov: 46 },
    hair: { cam: [0.9, 1.75, 15.55], look: [0.9, 1.60, 14], fov: 42 },
    hair2: { cam: [2.9, 1.75, 15.55], look: [2.9, 1.58, 14], fov: 42 },
    hairBack: { cam: [0.9, 1.80, 12.45], look: [0.9, 1.60, 14], fov: 42 },
    hairBack2: { cam: [2.9, 1.80, 12.45], look: [2.9, 1.58, 14], fov: 42 },
    hats: { cam: [0.62, 1.75, 29.45], look: [0.62, 1.64, 28], fov: 42 },
    hats2: { cam: [2.6, 1.70, 29.45], look: [2.6, 1.58, 28], fov: 42 },
    hatsSide: { cam: [-1.35, 1.72, 28.5], look: [0.6, 1.62, 28], fov: 36 },
  },
  // `person`: the camera stands in front of the first passer-by of that kind. --query "part=crowd&who=2" takes the third, "part=crowd&from=side,ahead,height,aim" moves the camera
  crowd: {
    sidewalk: { cam: [8.6, 1.7, -34], look: [7.7, 1.35, -60], fov: 47 },
    across: { cam: [-7.6, 1.7, -46], look: [7.6, 1.2, -41], fov: 47 },
    far: { cam: [3.0, 1.75, -26], look: [3.0, 1.2, -80], fov: 40 },
    post: { cam: [5.2, 1.75, -38.2], look: [6.9, 1.35, -44], fov: 47 },
    walking: { person: 'walk', from: [-0.75, 2.6], fov: 40 },
    talking: { person: 'chat', from: [2.1, 1.5, 1.62, 1.28], fov: 40 },
    phone: { person: 'phone', from: [0.66, 2.1, 1.65, 1.26], fov: 40 },
    sitting: { person: 'seat', from: [0.7, 2.2], fov: 40 },
    square: { cam: [5.5, 1.75, 16], look: [-4, 1.2, -10], fov: 47 },
  },
  block: {
    third: { hero: [8.35, -30, Math.PI], walk: 1.45, chase: true, fov: 47 },
    square: { hero: [1.5, 8, Math.PI + 0.25], walk: 0, chase: true, fov: 47 },
    sidewalk: { hero: [8.4, -31, Math.PI], cam: [8.2, 1.7, -34], look: [7.7, 1.5, -60], fov: 47 },
    across: { hero: [-7.8, -46, 1.2], cam: [-7.2, 1.7, -47], look: [8, 1.5, -42], fov: 47 },
    post: { hero: [9.0, -41.0, Math.PI + 0.55], cam: [8.75, 1.7, -37.3], look: [7.35, 1.3, -44], fov: 47 },
    far: { hero: [8.4, -31, Math.PI], cam: [2.2, 1.75, -22], look: [1.2, 1.5, -70], fov: 40 },
    walking: { hero: [8.3, -44, Math.PI], person: 'walk', from: [-0.75, 2.6], fov: 40 },
    talking: { hero: [8.3, -44, Math.PI], person: 'chat', from: [2.1, 1.5, 1.62, 1.28], fov: 40 },
    window: { hero: [8.3, -44, Math.PI], person: 'window', from: [1.7, -1.3], fov: 44 },
  },
};
const PARTS = { hero, clothes, looks, crowd, block };
const part = () => new URLSearchParams(globalThis.location?.search || '').get('part') || 'hero';
export const views = Object.fromEntries(Object.entries(VIEWS[part()] || VIEWS.hero).map(([k, v]) => [k, { cam: [0, 1.7, 14], look: [0, 1.5, 0], ...v }]));
export const ground = !['crowd', 'block'].includes(part());

export default async function lab(ctx) {
  if (ground) { // one thing that stands still, out of sight: without any, the engine never draws its map of still things and reads an empty one
    const post = new Mesh(new BoxGeometry(0.2, 1, 0.2), new MeshStandardNodeMaterial());
    post.position.set(-60, 0.5, -60); post.castShadow = true; ctx.scene.add(post);
  }
  return (PARTS[part()] || hero)(ctx);
}

const at = (figure, x, z = 0, turn = 0) => { figure.group.position.set(x, 0, z); figure.group.rotation.y = turn; return figure; };

async function hero({ scene, camera, materials, query }) {
  const look = { ...DEFAULT_LOOK, ...Object.fromEntries([...query].filter(([k]) => k in CHOICES)) };
  const make = async (x, z, turn, more = {}) => { const h = at(await createHero({ look: { ...look, ...more }, materials, seed: `h${x}` }), x, z, turn); scene.add(h.group); return h; };
  const walker = await make(0), still = await make(40), other = await make(44, 0, 0, { body: 'b', hair: 'long', hairColour: '#4a3120', skin: '#c89573', topStyle: 'coat', top: '#8a6a45', eyes: '#5b6b3a' }), waver = await make(50);
  // Eight moments of one step, each figure walked there from standing still.
  const steps = [];
  for (let i = 0; i < 8; i++) {
    const h = await make(20 + i * 1.05), speed = i < 4 ? 1.5 : 2.5;
    for (let f = 0; f < 110 + i * 7; f++) { h.move({ speed, turn: 0 }); h.group.position.z += speed / 60; h.update(1 / 60); }
    h.group.position.z = 0;
    h.update(0); // from now on nobody moves: the last frame has to show the same pose, or the edges stay rough
    steps.push(h);
  }
  let view = VIEWS.hero.third, waving = 9;
  return {
    onView(v) { view = v; walker.group.position.set(0, 0, 0); for (const h of steps) { h.group.visible = Boolean(v.steps); h.group.rotation.y = v.steps || 0; } },
    update(dt) {
      const speed = view.follow || 0;
      walker.group.position.z += speed * dt;
      walker.move({ speed, turn: 0 });
      walker.update(dt);
      if (view.follow) { const z = walker.group.position.z; camera.position.set(view.cam[0], view.cam[1], view.cam[2] + z); camera.lookAt(view.look[0], view.look[1], view.look[2] + z); }
      for (const h of [still, other]) { h.lookAt(view.meet ? camera.position : null); h.move({ speed: 0, turn: 0 }); h.update(dt); }
      waving += dt;
      if (waving > 2.2) { waver.play('wave'); waving = 0; }
      waver.lookAt(camera.position); waver.move({ speed: 0, turn: 0 }); waver.update(dt);
    },
  };
}

/** Many figures that only stand there. */
function row({ scene, materials }) {
  const all = [];
  return {
    all, update(dt) { for (const h of all) h.update(dt); },
    async stand(look, x, z, turn = 0) { const h = at(await createHero({ look: { ...DEFAULT_LOOK, ...look }, materials, seed: `l${x}${z}` }), x, z, turn); scene.add(h.group); all.push(h); return h; },
  };
}

async function clothes(ctx) {
  const r = row(ctx), { skin, hairColour, top, bottom, shoes } = CHOICES;
  for (const [n, body] of ['a', 'b'].entries()) for (const [i, { id }] of CHOICES.topStyle.entries()) for (const [k, bottomStyle] of ['jeans', 'chinos'].entries()) {
    const j = i * 2 + k;
    await r.stand({ body, topStyle: id, bottomStyle, hair: n ? ['bob', 'long', 'curls', 'crop'][i] : ['crop', 'sweep', 'curls', 'buzz'][i], skin: skin[(j * 5 + n * 3) % 12], hairColour: hairColour[(j + n) % 5], top: top[(j * 3 + n * 2) % top.length], bottom: bottomStyle === 'jeans' ? bottom[i % 3] : bottom[3 + (i % 3)], shoes: shoes[j % 5] }, j * 0.97, n * 12, (j % 3 - 1) * 0.3);
  }
  return r;
}

async function looks(ctx) {
  const r = row(ctx), { skin, hair, hairColour, top, bottom } = CHOICES;
  for (const [i, tone] of skin.entries()) await r.stand({ body: i % 2 ? 'b' : 'a', skin: tone, hairColour: hairColour[i % 3], top: top[i % top.length], bottom: bottom[i % bottom.length], hair: ['crop', 'bob', 'sweep', 'curls'][i % 4], topStyle: ['hoodie', 'sweater', 'puffer', 'coat'][i % 4] }, i * 0.62, 0, 0.15);
  for (const [i, { id }] of hair.entries()) await r.stand({ body: 'ababaab'[i], hair: id, hairColour: hairColour[(i * 2 + 1) % hairColour.length], skin: skin[(i * 5) % 12], top: top[(i * 3) % top.length] }, i * 0.66, 14, i % 2 ? 0.4 : -0.4);
  const extras = [{ hat: 'beanie', beard: 'short', hair: 'crop' }, { hat: 'cap', hair: 'crop', glasses: 'round' }, { glasses: 'square', beard: 'stubble', hair: 'sweep' }, { body: 'b', hat: 'beanie', hair: 'long', hatColour: CHOICES.hatColour[1] }, { body: 'b', glasses: 'round', hair: 'bob' }, { body: 'b', hat: 'cap', hair: 'long', hatColour: CHOICES.hatColour[5] }];
  for (const [i, look] of extras.entries()) await r.stand({ skin: skin[(i * 7 + 2) % 12], hairColour: hairColour[(i * 2) % 7], top: top[(i * 4 + 1) % top.length], ...look }, i * 0.66, 28, 0);
  return r;
}

/** Moves the camera and the visitor for the views above; `hero` may be missing. solid: Ground with what could stand between the camera and a passer-by */
function direct({ camera, query }, crowd, figure = null, inView = () => true, solid = null) {
  const visitor = new Vector3(), from = query.get('from')?.split(',').map(Number);
  let view = null, seen = null;
  const before = (p) => {
    const x = Math.sin(p.heading), z = Math.cos(p.heading), [side, ahead, height = 1.7, aim = p.state === 'sit' ? 0.85 : 1.22] = from || view.from;
    return { eye: [p.x + x * ahead + z * side, height, p.z + z * ahead - x * side], aim };
  };
  const clear = (p) => {
    const [x, , z] = before(p).eye, others = crowd.people.filter((q) => q !== p);
    for (let t = 0; t < 0.8; t += 0.05) {
      const u = x + (p.x - x) * t, v = z + (p.z - z) * t;
      if ((solid && !solid.free(u, v, 0.15)) || others.some((q) => Math.hypot(q.x - u, q.z - v) < 0.4)) return false;
    }
    return true;
  };
  const kind = (p) => (p.state === 'walk' ? (p.path && !p.phoning && !p.meeting && p.speed > 1 ? 'walk' : '') : p.spot?.kind);
  const step = (dt) => {
    if (view.hero && view.walk) visitor.z -= view.walk * dt;
    if (figure) { figure.group.position.copy(visitor); figure.group.rotation.y = view.hero[2]; figure.move({ speed: view.walk || 0, turn: 0 }); figure.update(dt); }
    crowd.update(dt, 0, visitor);
  };
  return {
    onView(v) {
      view = v; seen = null;
      if (v.hero) visitor.set(v.hero[0], STREET.height, v.hero[1]); else if (v.person) visitor.set(4, STREET.height, v.person === 'seat' ? 2 : -44); else visitor.set(v.cam[0], STREET.height, v.cam[2] + (v.cam[2] > 0 ? 1.5 : 0));
      for (let k = 0; k < 8; k++) { // a visitor who jumps finds everybody somewhere else: until somebody does what this view is about
        for (let i = 0; i < 150; i++) step(1 / 60); // everybody has been out for a while
        if (!v.person || crowd.people.some((p) => kind(p) === v.person && inView(p) && clear(p))) break;
        visitor.x += k % 2 ? 7 : -7;
      }
    },
    update(dt) {
      if (!view) return;
      step(dt);
      if (view.chase) { const [, , h] = view.hero, x = Math.sin(h), z = Math.cos(h); camera.position.set(visitor.x - x * 3.2 - z * 0.35, 2.1, visitor.z - z * 3.2 + x * 0.35); camera.lookAt(visitor.x + x * 2, 1.4, visitor.z + z * 2); }
      if (view.person) {
        const pick = (fits) => crowd.people.filter((p) => kind(p) === view.person && !p.leader && fits(p)).sort((a, b) => a.i - b.i)[Number(query.get('who') || 0)];
        seen ||= pick((p) => inView(p) && clear(p)) || pick(inView) || pick(clear) || crowd.people[0];
        const { eye, aim } = before(seen);
        camera.position.set(...eye); camera.lookAt(seen.x, aim, seen.z);
      }
    },
  };
}

/** Sidewalks, a square and plain walls, true to the plan but without anything on them. */
function plainStreets(scene) {
  const slab = (w, h, d, x, y, z, color) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshStandardNodeMaterial({ color, roughness: 0.92 })); m.position.set(x, y, z); m.receiveShadow = m.castShadow = true; scene.add(m); };
  slab(300, 0.1, 300, 0, -0.05, 0, 0x55534f);
  slab(SQUARE.half * 2, 0.15, SQUARE.half * 2, 0, 0.075, 0, 0x8f8b83);
  for (const [id, a] of Object.entries(ARMS)) for (const side of [1, -1]) {
    const middle = along(id, a.length / 2, side * 7.7), wall = along(id, a.length / 2 + 6.5, side * 16.5), turned = Math.abs(a.dir.x) > 0.5;
    slab(turned ? a.length : 4.6, 0.15, turned ? 4.6 : a.length, middle.x, 0.075, middle.z, 0x8f8b83);
    slab(turned ? a.length - 13 : 13, 11, turned ? 13 : a.length - 13, wall.x, 5.5, wall.z, side > 0 ? 0x86695a : 0x9a9184);
  }
  // The rims round the trees on the square, for those who sit.
  for (const { matrix: { elements: e } } of placesOf('tree').filter((p) => p.bed)) {
    const rim = new Mesh(new CylinderGeometry(BED.radius, BED.radius, BED.seat, 48), new MeshStandardNodeMaterial({ color: 0x9c978d, roughness: 0.9 }));
    rim.position.set(e[12], STREET.height + BED.seat / 2, e[14]); rim.castShadow = rim.receiveShadow = true; scene.add(rim);
  }
}

async function crowd(ctx) {
  plainStreets(ctx.scene);
  const all = await createCrowd({ count: Number(ctx.query.get('people') || 48), materials: ctx.materials });
  ctx.scene.add(all.group);
  // A blank panel where the city has posts.
  const panel = new Mesh(new BoxGeometry(1.18, 2.1, 0.06), new MeshStandardNodeMaterial({ color: 0xd8d6cf, roughness: 0.5 }));
  panel.position.set(6.75, 1.55, -44); panel.castShadow = true; ctx.scene.add(panel);
  all.gather(new Matrix4().makeTranslation(6.75, 1.7, -43.96), 6);
  return direct(ctx, all);
}

async function block(ctx) {
  const { buildCity } = await import('../world/city.js'), { open } = await import('../world/plan.js');
  const near = ({ matrix: { elements: e } }) => Math.abs(e[12]) < 40 && e[14] < 30 && e[14] > -75;
  const city = await buildCity({ ...ctx, lots: near, places: near });
  const [all, figure] = await Promise.all([createCrowd({ count: Number(ctx.query.get('people') || 48), obstacles: city.obstacles, region: open, materials: ctx.materials }), createHero({ look: { ...DEFAULT_LOOK, ...Object.fromEntries([...ctx.query].filter(([k]) => k in CHOICES)) }, materials: ctx.materials })]);
  ctx.scene.add(all.group, figure.group);
  city.pages.filter((p) => p.kind === 'post').slice(0, 5).forEach((p, i) => all.gather(p.matrix, [5, 3, 4, 2, 3][i]));
  const directed = direct(ctx, all, figure, (p) => Math.abs(p.x) < 34 && p.z < 24 && p.z > -68, new Ground(city.obstacles, () => true)); // where this lab has houses
  return { onView: directed.onView, update(dt, t) { city.update(dt, t); directed.update(dt); } };
}
