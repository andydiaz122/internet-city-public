// For visitors.lab.js: plays the server's part inside the page, so that the real presence.js and visitors.js can be looked at
// without a second visitor. A scene is a list of { name, at: [x, z], look, heading, say, wave, walk: [toX, toZ], speed }.
export function createPretendStreet() {
  let page = null, people = [], ids = 0, joined = [];
  const heard = {};
  const now = () => performance.now();
  const tell = (message) => heard.message?.forEach((fn) => fn({ data: JSON.stringify({ now: now(), ...message }) }));

  const placeOf = (p) => {
    if (!p.walk) return [p.at[0], 0, p.at[1], p.heading || 0, 0, 0];
    const [dx, dz] = [p.walk[0] - p.at[0], p.walk[1] - p.at[1]], length = Math.hypot(dx, dz), speed = p.speed || 1.4;
    const gone = ((now() - p.since) / 1000) * speed, back = Math.floor(gone / length) % 2, k = gone % length, s = back ? -1 : 1; // there and back again
    const along = back ? length - k : k;
    return [p.at[0] + (dx / length) * along, 0, p.at[1] + (dz / length) * along, Math.atan2(dx * s, dz * s), (dx / length) * speed * s, (dz / length) * speed * s];
  };
  const describe = (p) => ({ id: p.id, name: p.name, look: p.look || {}, age: 0, at: placeOf(p) });

  setInterval(() => {
    if (!page) return;
    const walkers = people.filter((p) => p.walk && joined.includes(p));
    if (walkers.length) tell({ type: 'news', move: walkers.map((p) => [p.id, 0, ...placeOf(p)]) });
  }, 1000 / 12);

  return {
    connect() {
      setTimeout(() => tell({ type: 'ready' }), 0);
      page = {
        readyState: 1,
        addEventListener(kind, fn) { (heard[kind] ??= []).push(fn); },
        send(text) { if (JSON.parse(text).type === 'hello') tell({ type: 'welcome', id: 'me', name: 'Me', people: people.map(describe) }); },
        close() { page = null; },
      };
      return page;
    },
    /** Everybody goes, others come. */
    play(scene) {
      const leave = joined.map((p) => p.id);
      people = scene.map((p) => ({ ...p, id: `p${ids++}`, since: now() }));
      joined = people;
      tell({ type: 'news', ...(leave.length ? { leave } : {}), join: people.map(describe) });
    },
    /** They say and do what the scene wants. */
    begin() {
      const say = people.flatMap((p) => [p.say || []].flat().map((text) => [p.id, text])), wave = people.filter((p) => p.wave).map((p) => p.id);
      if (say.length || wave.length) tell({ type: 'news', say, wave });
    },
    /** One more comes. @returns {string} id */
    join(person) {
      const p = { ...person, id: `p${ids++}`, since: now() };
      people = [...people, p];
      joined = people;
      tell({ type: 'news', join: [describe(p)] });
      return p.id;
    },
    say(id, text) { tell({ type: 'news', say: [[id, text]] }); },
  };
}
