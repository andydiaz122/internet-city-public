// What the tests of the stage stand on: the data, a kit that notes down what is drawn, and a city in which nothing is real.
import fs from 'node:fs';
import { Group, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { looseMe } from '../../../src/app/me/loose.js';
import { createLamps } from '../set.js';
import { createPlay } from '../play.js';

const read = (name) => JSON.parse(fs.readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));
export const file = read('scenes.json'), bill = read('playbill.json'), harder = read('harder.json');
export const sceneOf = (id) => file.scenes.find((s) => s.id === id);

/** A kit for sheets that draws nothing: every part is { is, words, … }, and the links can be followed by their words. */
export function drawing(draw) {
  const words = (x) => (Array.isArray(x) ? x.map(words).join('') : x === null || x === undefined || x === false ? '' : typeof x === 'object' ? x.words : String(x));
  const part = (is) => (...children) => ({ is, children, words: words(children) });
  const k = {
    ...Object.fromEntries(['heading', 'p', 'large', 'small', 'quiet', 'strong', 'quote', 'rule', 'box', 'columns', 'list', 'steps', 'news'].map((is) => [is, part(is)])),
    table: (rows) => ({ is: 'table', children: rows, words: words(rows) }),
    link: (text, to) => ({ is: 'link', name: text, to, words: text }),
    range: (o) => ({ is: 'range', to: o, words: o.label ?? '' }),
    field: (o) => ({ is: 'field', name: o.label.trim(), to: o, words: o.label }),
    check: (o) => ({ is: 'check', name: o.label, to: o, words: `${o.label} ${o.note ?? ''}` }),
    choice: (o) => ({ is: 'choice', name: o.label, to: o, words: `${o.label} ${o.options.map((x) => x.name).join(' ')}` }),
    svg: (tag, attributes, ...children) => ({ is: 'svg', tag, attributes, children, words: children.flat().map(words).join(' ') }),
  };
  const parts = [draw(k)].flat(9).filter(Boolean), all = [];
  (function walk(list) { for (const x of [list].flat(9)) if (x && typeof x === 'object') { all.push(x); walk(x.children ?? []); } })(parts);
  const named = (is) => new Map(all.filter((x) => x.is === is).map((x) => [x.name, x.to]));
  return { text: parts.map(words).join('\n'), all, links: named('link'), fields: named('field'), checks: named('check'), choices: named('choice'), order: all.filter((x) => x.name).map((x) => x.name) };
}

/** A city with a visitor who is wherever they are sent, or who gets stuck. The card that lies there is `city.lying`. */
export function pretend({ stuck = false, calm = false, me }) {
  const said = { cards: 0, notes: [], sounds: [], left: 0, shots: 0, solid: 0, outside: [] };
  const walker = { position: new Vector3(-3, 0.15, 127), heading: 0, goTo: (spot) => (stuck ? new Promise(() => {}) : (walker.position.copy(spot), Promise.resolve(true))), place(p) { walker.position.copy(p); }, faceTo() {} };
  const city = {
    said, walker, me, lying: null, calm: () => calm, hero: { play() {} }, camera: new PerspectiveCamera(),
    materials: { get: () => new MeshBasicMaterial() },
    ui: { get panel() { return city.lying ? 'card' : null; }, card(next) { const old = city.lying; city.lying = next; if (next) said.cards++; if (old && old !== next) old.closed?.(); }, tell: (text, o) => said.notes.push([text, o]) },
    rig: { show() { said.shots++; }, release() { said.left++; }, behind() {} },
    ways: { add() { said.solid++; return () => { said.solid--; }; } },
    sound: { play: (name) => said.sounds.push(name) },
    travel: { inside: null, leave() {}, outside: (url) => said.outside.push(url), follow() {} },
    sheet: (o) => ({ card: { title: o.title, closed: o.closed, draw: () => drawing(o.draw) }, redraw() {}, content: o }),
  };
  return city;
}

/** The stage in that city, and the hands of a visitor. */
export async function stand(options = {}) {
  globalThis.innerWidth = options.width ?? 1600; globalThis.innerHeight = options.height ?? 900;
  const city = pretend({ ...options, me: options.me ?? await looseMe(options.kept) }), shown = [], people = new Set(), over = [], opened = [], spoken = [], group = new Group(), idle = new Group(), lamps = createLamps(), dusk = { dark: false, fall(quick) { this.dark = true; this.quick = quick; }, lift() { this.dark = false; } };
  const actors = { enter(o) { const one = { ...o, ready: options.ready ?? true, tall: 1.6, talks: false, speak(on) { one.talks = on; }, glance() {}, leave() { people.delete(one); } }; people.add(one); return one; } };
  const voice = { say: (line, name) => { spoken.push([name, line]); return false; }, stop() {} };
  const play = createPlay({ city, file, harder, bill, actors, group, idle, lamps, dusk, voice, subtitle: { show: (x) => shown.push(x) }, settings: { hard: options.hard ?? {}, aloud: true }, done: (id, state) => over.push([id, state]), open: (id) => opened.push(id) });
  const breathe = () => new Promise((ok) => { setImmediate(ok); });
  const run = async (seconds) => { for (let t = 0; t < seconds; t += 0.1) { play.update(0.1); if (!(Math.round(t * 10) % 20)) await breathe(); } await breathe(); };
  const card = () => city.lying?.draw() ?? null;
  return {
    city, play, shown, people, over, opened, spoken, group, idle, lamps, dusk, card, run, breathe,
    press(words) { const to = card()?.links.get(words); if (!to) throw new Error(`"${words}" is not on the card: ${[...(card()?.links.keys() ?? [])].join(' | ')}`); to(); },
    async begin(id) { play.begin(id); await breathe(); await run(0.3); },
    /** Until the visitor may speak or the talk is over. */
    async turn(most = 60) { for (let i = 0; i < most * 10; i++) { const s = play.state; if (!s || s.turn || s.mode !== 'talk') return s; play.update(0.1); if (!(i % 20)) await breathe(); } throw new Error('Nobody gives the word to the visitor.'); },
    say(text) { play.act.say(text); },
  };
}
