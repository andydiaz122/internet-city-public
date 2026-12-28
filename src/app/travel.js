// Going places: through doors, to addresses you type, along links. Everything that opens or closes a page goes through here.
import { Vector3 } from 'three/webgpu';
import * as api from '../web/api.js';
import { houseOf, isProgram, readAddress, whereTo } from '../web/address.js';
import { filmContent, filmOf } from '../web/cinema.js';
import { ANY_SITE } from '../web/frame.js';
import { SITES } from '../web/sites.js';
import { ARMS, SQUARE, along, placeOfYear } from '../world/plan.js';
import { GARDENS, NAMED } from '../world/quarters/plan.js';
import { frontOf, pose } from '../player/camera.js';
import { createContents, hostOf, shortName } from './contents.js';

// Where plain words are looked up. Bing lets the private browser in; DuckDuckGo, Brave, Mojeek and Ecosia show it a robot check.
// It would also let itself be framed, but most of what it finds would not, and in a frame nobody learns that a link led nowhere.
// rdr=1: without it the page loads itself a second time, and Back leads in a circle.
const SEARCH = { name: 'Search', via: 'stream', of: (words) => `https://www.bing.com/search?q=${encodeURIComponent(words)}&rdr=1` };
const FILMS = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
const YEARS = [1996, new Date().getFullYear()];
const RISE = { first: 3.4, usual: 1.4 }; // seconds: the first house is a sight, after that it fills the time its page needs to load
const WATCH = [[1, 3.3], [-1, 3.3], [1, 2.3], [-1, 2.3]]; // from where a rising house can be watched: right or left of its lot, metres before its front
const PAST_THE_STONE = 0.6; // metres: the stone with the year lies behind you, its posts before you
const isSmall = ({ width, height }) => width < 700 || height < 480; // a window in which a page would be too small to read beside the street
const BESIDE = 9; // metres from a door: whoever stands this near goes in without a jump
const OVERTAKEN = new Error('The visitor has wished for something else in the meantime.');
const asIs = (answer) => answer;

/** @param {object} city everything main.js has put together; travel only reads it */
export function createTravel(city) {
  const { engine, pages, rig, walker, ways, ui, memory, sound, things, lines, web, additions, posts, screen, crowd } = city;
  const contents = createContents({ outside, follow });
  // Where you are: { thing, pane, run, address, trail, last, before, from }. last: the address reached in this window, as far as its page tells
  // (a frame in a browser tab does not); from: the page in another house whose link brought you here.
  let inside = null;
  let turn = 0; // counts pages that were opened or left, so that a slow page never shows up in the wrong place
  let wish = 0; // counts where the visitor wanted to go, so that a slow answer never overtakes a newer wish
  let plot = null; // the empty lot somebody has just chosen for the next house

  const inner = []; // [place, (page, { walk }) => answer]: the pages behind addresses such as internet://registry/proofs, which the parts in features/ know

  const flash = document.createElement('div'); // a page turning: white for a moment, with the address on it
  flash.style.cssText = 'position:fixed;inset:0;background:#fff;color:#000;opacity:0;pointer-events:none;transition:opacity .13s linear;z-index:5;font:20px "Times New Roman",Times,serif;display:grid;place-items:center;';
  document.body.append(flash);

  /** At once, to a spot with something to look at. */
  async function jump(stand, look, label = '') {
    if (inside) leave({ quick: true });
    flash.textContent = label;
    flash.style.opacity = 1;
    await pause(150);
    walker.place(ways.nearest(stand) || stand);
    if (look) { walker.heading = Math.atan2(look.x - walker.position.x, look.z - walker.position.z); walker.faceTo(look); }
    rig.behind();
    rig.release(0);
    await pause(120);
    flash.style.opacity = 0;
  }

  const thingOf = (test) => [...things.all].find(test);
  const doorThing = (key) => thingOf((t) => t.kind === 'door' && t.site === key);
  const doorOf = (url) => { const house = houseOf(url); return house && doorThing(house.id); };

  /** What a link has to say about its way. It is out of date as soon as the visitor sets out on another. */
  let forget = () => {};
  const tellOnTheWay = (text) => { forget(); forget = ui.tell(text) || (() => {}); };
  /** For one wish: hands every answer on, until the visitor wishes for something else. */
  function journey() {
    const mine = ++wish;
    forget();
    return (answer) => { if (mine !== wish) throw OVERTAKEN; return answer; };
  }

  // ---- inside a page ----

  function report() {
    if (!inside) return ui.inside(null);
    const { pane, run, address } = inside, { content } = pane, year = content.year || null;
    // A streamed page says itself, at its foot, that its line has broken. In a frame there is only Chrome's own page then.
    const failed = run?.failed || (run?.info?.state === 'failed' && !run.view.speaks && run.info), state = failed ? 'failed' : run?.isReady && run.loaded ? 'ready' : 'loading';
    const message = failed ? failed.message || 'This page did not open.' : '';
    const wandered = run?.view && !run.info?.url && run.view.info.canGoBack; // a frame does not say where its visitor has gone, only that they have
    return ui.inside({
      address: run?.info?.url || (wandered ? new URL('/', address).href : address), title: run?.info?.title || content.title || '', via: content.via, state, message,
      canGoBack: canGoBack(), year, years: year || (content.url && content.years !== false && !pane.post) ? YEARS : null, filled: pages.filled,
    });
  }
  pages.onChange((run) => {
    if (!inside || inside.run !== run) return;
    // A page seen through the private browser has come to a film: YouTube's own player shows it, in the same window.
    if (run.info?.opened) { follow(run.info.opened); return; } // a link that wants a new window leads to a building
    const film = !ANY_SITE && filmOf(run.info?.url);
    if (!film) { if (run.info?.url) inside.last = run.info.url; report(); return; }
    const { canGoBack: found } = run.info; // among other films, for example. That page waits, where it was, for whoever comes back from the film
    if (found) run.view.back();
    setTimeout(() => { if (inside?.run === run) swap(filmContent(film), found ? [...inside.trail, here()] : inside.trail); });
  });

  /** What you are looking at, to come back to. */
  const here = () => ({ ...inside.pane.content, ...(inside.last && { url: inside.last }) });
  const canGoBack = () => Boolean(inside && (inside.run?.view?.info.canGoBack || inside.trail.length || inside.from));
  function lookInto(thing, { trail = [], before = rig.yaw, from = null } = {}) {
    const { pane } = thing;
    inside = { thing, pane, run: null, address: pane.post?.url || pane.content.address || pane.content.url, trail, last: null, before, from };
    report();
  }
  /** The page is there. One that was left open may have gone on from where it began. */
  function sitDown(run) {
    inside.run = run;
    inside.last ||= run.view?.info.url || null;
  }

  async function enter(thing) {
    const { pane } = thing;
    if (!pane || !pane.content) { sound.play('refuse', { position: thing.middle }); return { ok: false, message: 'Nothing hangs in this window yet.' }; }
    if (inside) leave({ quick: true });
    const mine = ++turn;
    walker.stop();
    const answers = await knock(pane, () => enter(thing));
    if (mine !== turn) return { ok: false };
    city.rollers?.open(thing.site, true);
    remember(thing);
    const far = Math.hypot(walker.position.x - thing.stand.x, walker.position.z - thing.stand.z);
    if ((thing.kind === 'door' || thing.kind === 'desk') && far > 0.6) walker.goTo(thing.stand, { face: thing.middle });
    sound.play(thing.kind === 'door' ? 'door' : 'paper', { position: thing.middle });
    lookInto(thing);
    inside.answers = answers;
    const room = thing.room ?? (thing.kind === 'screen' ? 13 : thing.kind === 'door' ? 2.9 : 2.4);
    const run = pages.enter(pane, { filled: ['door', 'desk'].includes(thing.kind) && isSmall(engine.size) });
    const arrived = rig.show(() => frontOf(pane, engine.camera.aspect, { fill: 0.85, room, shift: 0.022 }), thing.kind === 'screen' ? 1.5 : 0.95);
    run.then((r) => { if (mine === turn && inside) sitDown(r); });
    await arrived;
    if (mine !== turn || !inside) return { ok: false };
    pages.activate();
    const r = await run;
    if (mine !== turn || !inside) return { ok: false };
    report();
    return { ok: r.failed ? await instead(r) : true };
  }

  /** A page did not come. What was meant for that case hangs there now, or else a paper that says what has happened.
   *  @returns {Promise<boolean>} whether there is a page all the same */
  async function instead({ pane, content, failed }) {
    const { trail } = inside, usual = !pane.usual;
    if (content.otherwise) return swap(content.otherwise, trail);
    await swap(contents.troubled({ url: content.url, name: content.title }, failed, () => swap(usual ? null : content, trail)), trail);
    return false;
  }

  /** A program on this computer may not be running just now. Then a paper says so, where Chrome would show a page about its own troubles.
   *  @returns {Promise<boolean>} whether somebody is there */
  async function knock(pane, again) {
    const { url } = pane.content;
    if (!isProgram(url) || await api.listens(url).catch(() => true)) return true;
    pages.hang(pane, contents.silent(url, again));
    return false;
  }

  /** Another page in the window you are looking into; null is the usual one. Stepping outside brings the usual one back. */
  async function swap(content, trail = []) {
    const { pane, thing, before, from, answers } = inside, mine = ++turn, { filled } = pages;
    pages.leave();
    pages.hang(pane, content);
    lookInto(thing, { trail, before, from });
    inside.answers = answers;
    const run = await pages.enter(pane, { filled });
    if (mine !== turn || !inside) return false;
    sitDown(run);
    pages.activate();
    report();
    return run.failed ? instead(run) : true;
  }

  function leave({ quick = false } = {}) {
    if (!inside) return;
    turn++;
    engine.calm = engine.resting = false;
    const { before, pane, thing, answers } = inside;
    inside = null;
    if (!answers) city.rollers?.open(thing.site, false); // a garage in which something runs stays open
    pages.leave();
    pages.hang(pane, null);
    if (corrected.has(pane)) { pages.setContent(pane, contents.usual(corrected.get(pane))); corrected.delete(pane); }
    ui.inside(null);
    if (quick) return;
    sound.play('outside');
    rig.turn(before);
    rig.release(0.85);
  }

  function remember(thing) {
    if (thing.kind !== 'door') return;
    const site = SITES[thing.site];
    if (!site) return;
    memory.visit({ key: thing.site, url: site.url, name: site.name, lot: thing.door.lot.id });
    city.markVisited(thing.door);
    city.reportTown();
    const built = additions.find(thing.site);
    if (built) { built.used = true; built.lastVisit = performance.now(); }
  }

  /** Shows the same address as it was in another year, from the Internet Archive. `null` is today. */
  async function year(n) {
    if (!inside) return { ok: false };
    const { pane, address } = inside, { content } = pane, usual = pane.usual?.content || content;
    const today = content.today || (content.year ? null : here()); // a shop with an old copy does not know the page of today yet
    if (n && n === usual.year) return { ok: await swap(null) };
    if (!n && today) return { ok: await swap(today) };
    const also = { address, year: n, today };
    swap({ ...contents.waiting(address, n), ...also });
    const mine = turn;
    let next, ok = true;
    try { next = await (n ? contents.inYear(address, n) : contents.today(address)); } catch (error) { ok = false; next = contents.failed(address, error); }
    if (mine !== turn || !inside) return { ok: false };
    if (n && ok && Math.abs(next.found - n) > 1) ui.tell(`The closest copy is from ${next.found}.`);
    return { ok: await swap({ ...next, ...also }) && ok };
  }

  function back() {
    if (!canGoBack()) return;
    const { run, trail, from } = inside;
    if (run?.view?.info.canGoBack) run.view.back();
    else if (trail.length) swap(trail.at(-1), trail.slice(0, -1));
    else { backTo(from); return; }
    report();
  }
  async function backTo({ thing, content, address, last, from }) {
    if (things.all.has(thing)) await toPage(thing, content, { asLeft: true }); else await go(readAddress(address)); // its house may have been pulled down
    if (inside?.thing !== thing) return;
    const { view, again } = inside.run || {};
    if (!content && last && view?.keeps && !again) view.navigate(last); // it has been closed meanwhile, because others were opened
    inside.from = from;
    report();
  }
  function reload() {
    inside?.run?.view?.reload();
  }

  // ---- going to an address ----

  /** @param intent from readAddress  @param {{walk?:boolean, enter?:boolean}} o */
  async function go(intent, { walk = false } = {}) {
    if (!intent) return { ok: false, message: 'Type an address, a name or a word.' };
    if (plot?.until < performance.now()) plot = null;
    const still = journey();
    try {
      if (intent.kind === 'place') return await toPlace(intent, walk);
      if (intent.kind === 'site') return await toSite(intent.url, intent.id, { walk, still });
      if (intent.kind === 'profile') return await toProfile(intent, { walk, still });
      if (intent.kind === 'post') return await toPost(intent.url, { walk, still });
      if (intent.kind === 'local') return await toProgram(intent.url, { walk, still });
      return await toSearch(intent.query, { walk, still });
    } catch (error) { return error === OVERTAKEN ? { ok: false } : { ok: false, message: error.message || 'That did not work.' }; } finally { plot = null; }
  }

  /** The square, home, a quarter, or a street: its beginning, `at` metres up, or where a year begins on The Timeline. */
  async function toPlace({ id, at, year, page }, walk) {
    if (page) return toInner(id, page, walk);
    if (id === 'home') return toHome(walk);
    if (NAMED[id]) return toQuarter(NAMED[id], at, walk);
    const arm = ARMS[id], s = arm && Math.min(year ? placeOfYear(year) + PAST_THE_STONE : at ?? 5, arm.length - 3);
    const [stand, look] = arm ? [along(id, s, 7.9), along(id, s + 55, 7.9)] : [new Vector3(0, 0, 14), new Vector3(0, 0, -20)];
    if (walk) return walkTo(stand, look);
    await jump(stand, look, arm ? [arm.name, year].filter(Boolean).join(', ') : 'X Square');
    return { ok: true };
  }

  /** Home: beside the door and not before it. There your page, the door and the library next to them are in the picture together. */
  async function toHome(walk) {
    const { stand, middle, pane } = doorThing('home'), axis = (n) => new Vector3().setFromMatrixColumn(pane.matrix, n);
    const at = stand.clone().addScaledVector(axis(0), -2.6).addScaledVector(axis(2), 0.8), look = new Vector3().setFromMatrixPosition(pane.matrix).lerp(middle, engine.camera.aspect > 1 ? 0.5 : 0);
    if (walk) return walkTo(at, look);
    await jump(at, look, SITES.home.name);
    return { ok: true };
  }

  /** Into a quarter behind the streets, or before the gate of the garden with this number. */
  async function toQuarter(quarter, number, walk) {
    const plot = quarter === GARDENS && GARDENS.plots[number - 1], { stand, look } = plot ? { stand: [plot.gate.x, plot.side * 0.6], look: [plot.gate.x, plot.table[1]] } : quarter.arrive;
    const [from, to] = [stand, look].map(([x, z]) => new Vector3(x, 0, z));
    if (walk) return walkTo(from, to);
    await jump(from, to, quarter.name);
    return { ok: true };
  }

  async function toInner(id, page, walk) {
    for (const [place, open] of inner) if (place === id) { const answer = await open(page, { walk }); if (answer) return answer; }
    return { ok: false, message: `There is no page “${page.slice(0, 60)}” at ${NAMED[id]?.name || 'your place'}.` };
  }

  async function walkTo(stand, look) {
    if (inside) leave();
    lines.clear();
    lines.draw(walker.position, stand);
    sound.play('line');
    ui.town({ line: null });
    const ok = await walker.goTo(stand, { run: walker.position.distanceTo(stand) > 25, face: look });
    return ok ? { ok: true } : { ok: false };
  }

  /** To a door, and through it unless you walk there. */
  async function toDoor(thing, { walk = false } = {}) {
    if (!thing) return { ok: false, message: 'That door does not exist.' };
    if (walk) return walkTo(thing.stand, thing.middle);
    if (walker.position.distanceTo(thing.stand) > BESIDE) await jump(thing.stand, thing.pane ? new Vector3().setFromMatrixPosition(thing.pane.matrix) : thing.middle, thing.name || SITES[thing.site]?.name);
    return enter(thing);
  }

  /** To one page of a house that stands: from inside like turning a page, from anywhere else through its door.
   *  @param content what hangs in its window for you, null for the usual page  @param {{walk?:boolean, asLeft?:boolean}} o  asLeft: the
   *    page as it was when you left it, however far you had gone in it. Whoever types an address wants to see that address */
  async function toPage(thing, content, { walk = false, asLeft = false } = {}) {
    if (inside?.thing === thing && !walk) {
      const { pane, run } = inside, { view } = run || {};
      if (!content && !pane.usual) { if (!asLeft) view?.navigate(pane.content.url); return { ok: true }; }
      if (view && content?.url && !content.element && (ANY_SITE || (content.via === 'stream' && pane.content.via === 'stream'))) { view.navigate(content.url); return { ok: true }; }
      const ok = await swap(content, [...inside.trail, here()]);
      if (ok && !content && !asLeft) toFront();
      return { ok };
    }
    if (inside) leave({ quick: !walk });
    if (thing.pane) pages.hang(thing.pane, content);
    const answer = await toDoor(thing, { walk });
    if (answer.ok && !walk && !content && !asLeft) toFront();
    return answer;
  }
  /** Turns the usual page of this window back to where it begins, should somebody have gone on in it before. */
  function toFront() {
    const { run, pane, last } = inside;
    if (run?.again && last && new URL(last).href !== new URL(pane.content.url).href) run.view.navigate(pane.content.url);
  }

  async function toSite(url, id, { walk = false, still = asIs } = {}) {
    const known = id ? doorThing(id) : doorOf(url);
    if (known) return toPage(known, still(await contents.at(SITES[known.site], url)), { walk });
    const info = still(await contents.ask(url)), again = doorOf(info.url); // the address may have sent us to a site that has a house
    if (again) return toPage(again, still(await contents.at(SITES[again.site], info.url)), { walk });
    return toPage(await houseFor(info, { still }), null, { walk });
  }

  /** Our own program only finds out whether another one answers there. Everything else is between that one and this browser. */
  async function toProgram(url, { walk, still }) {
    const name = hostOf(url);
    let thing = doorOf(url); // the usual ports have a garage, and at its door a paper says if nothing answers
    if (!thing && !still(await api.listens(url))) return { ok: false, message: `Nothing answers at ${name}. Start the program, then come again.` };
    thing ||= await raise({ key: name, kind: 'local', url: new URL('/', url).href, name, via: 'live', line: 'A program on this computer' }, { still });
    return toPage(thing, await contents.at(SITES[thing.site], url), { walk });
  }

  async function toSearch(words, { walk, still }) {
    const { name, via } = SEARCH, url = SEARCH.of(words), front = new URL('/', url).href; // the house is for searching, not for this one search
    const thing = doorOf(url) || await houseFor({ url: front, via }, { name, still }), otherwise = contents.usual({ url, name, via: 'live' }); // should it ever turn the private browser away, its frame still opens
    return toPage(thing, { ...contents.usual({ url, name, via }), otherwise }, { walk });
  }

  /** The desk of The Picture House: the address of a film plays it, any other YouTube address opens, words are looked for there. */
  async function films(text) {
    const intent = readAddress(text);
    try { return await toSite(intent?.id === 'youtube' ? intent.url : FILMS(text), 'youtube', { still: journey() }); } catch (error) { return error === OVERTAKEN ? { ok: false } : { ok: false, message: error.message }; }
  }

  async function toProfile({ source, handle }, { walk, still }) {
    const key = `${source}:${handle.toLowerCase()}`;
    let thing = doorThing(key);
    if (!thing) {
      const profile = still(await api.profile(`${source}:${handle}`));
      thing = await raise({ key, kind: 'profile', url: profile.url, name: profile.name || `@${handle}`, via: 'live', line: profile.bio || '', profile }, { still });
    }
    return toDoor(thing, { walk });
  }

  /** A post from an address goes up on the big screen, and you read it there at once; what it links to is painted on the ground meanwhile. */
  async function toPost(url, { walk = false, still = asIs } = {}) {
    const post = still(await api.post(url));
    posts.show(screen, post);
    const thing = thingOf((t) => t.pane === screen);
    if (walk) await walkTo(thing.stand, thing.middle); else await jump(thing.stand, new Vector3().setFromMatrixPosition(screen.matrix), post.author.name);
    followLinks(post);
    return walk ? { ok: true } : enter(thing);
  }

  const promised = new Set(); // windows that show the page of a painted link until you have been there or other links are painted
  let painting = 0;
  /** Paints the links of the post on the screen on the square, each one leading to its door. The very page that is linked hangs there. */
  async function followLinks(post) {
    const mine = ++painting;
    lines.clear();
    for (const pane of promised) if (pane !== inside?.pane) pages.hang(pane, null);
    promised.clear();
    const links = (post.links || []).filter(({ url }) => !isProgram(url)).slice(0, 2); // its page would be fetched before anybody asked for it
    for (const [i, { url }] of links.entries()) {
      const door = await doorFor(url).catch(() => null);
      if (mine !== painting) return;
      if (!door) continue;
      if (lines.draw(city.linkSpots[i], door.stand, { text: hostOf(url), seconds: 3.2, on: web?.pathTo(door.door), thing: door })) sound.play('line', { seconds: 3.2 });
      const page = door.pane && await contents.at(SITES[door.site], url).catch(() => null);
      if (mine !== painting) return;
      if (page && door !== inside?.thing) { pages.hang(door.pane, page); promised.add(door.pane); }
    }
  }
  async function doorFor(url) {
    const known = doorOf(url);
    if (known) return known;
    const info = await contents.ask(url);
    return doorOf(info.url) || houseFor(info, { wait: false });
  }

  /** A house for a site that has none. */
  function houseFor(info, { name, ...how } = {}) {
    const { url, via, reason, colour, description, house } = info, key = hostOf(url);
    contents.certain(info).then((change) => { if (change) correct(key, change); });
    return raise({ key, kind: 'site', url, name: name || house?.name || shortName(info), via, reason, colour, line: house?.line || description || '', ...(house && { house }) }, how);
  }
  /** It has turned out that a site shuts the private browser out. From now on its window says so, instead of trying in vain. */
  function correct(key, change) {
    const site = SITES[key], kept = memory.get('built').find((b) => b.key === key), pane = doorThing(key)?.pane;
    if (!site || !kept || !pane) return;
    Object.assign(site, change);
    memory.keep({ ...kept, ...change });
    if (inside?.pane !== pane) { pages.setContent(pane, contents.usual(site)); return; }
    corrected.set(pane, site); // while somebody is inside, what they see stays, unless they see nothing yet
    if (!inside.run?.isReady) swap(contents.usual(site));
  }
  const corrected = new Map(); // windows to be changed when somebody has left them

  /** Has a house built and stands the visitor where it can be watched. */
  async function raise(what, { wait = true, seconds = memory.get('built').length ? RISE.usual : RISE.first, still = asIs } = {}) {
    const addition = additions.build(plot ? { ...what, lot: plot.id } : what, { from: walker.position, seconds });
    const pane = addition.page && pages.addPane(addition.page);
    if (pane) {
      pages.setContent(pane, what.profile ? contents.profile(what.profile) : contents.usual(what));
      pane.hidden = true;
      addition.risen.then(() => { pane.hidden = false; });
    }
    const thing = things.add({ kind: 'door', site: what.key, door: addition.door, pane });
    addition.onRemove = () => { things.remove(thing); city.markVisited(addition.door, false); if (pane) { pages.setContent(pane, null); pages.panes.delete(pane); promised.delete(pane); } memory.drop(what.key); city.reportTown(); };
    memory.keep({ key: what.key, kind: what.kind, url: what.url, name: what.name, via: what.via, reason: what.reason || '', colour: what.colour || null, line: what.line || '', ...(what.house && { house: what.house }), lot: addition.lot.id });
    city.reportTown();
    if (seconds === 0) return thing;
    sound.play('build', { position: thing.middle, ...(seconds !== RISE.usual && { seconds }) }); // the usual one lies ready
    if (!wait) return thing;
    if (inside) leave({ quick: true });
    // You stand on the sidewalk and look up; the camera is behind you, low, on the side from which no tree and no lamp hides the house.
    const at = (x, y, z) => new Vector3(x, y, z).applyMatrix4(addition.lot.matrix), side = addition.lot.width / 2;
    const [from, z] = WATCH.map(([way, out]) => [way * (side + 1.9), out]).find(([x, out]) => ways.clear(at(x, 0, out), at(0, 0, 1.2))) || [side + 1.9, WATCH[0][1]], way = Math.sign(from);
    await jump(at(way * (side - 1.5), 0, z - 0.2), at(-way, 0, 0), hostOf(what.url));
    still();
    rig.show((seconds) => pose(at(from - way * seconds * 0.14, 1.2 + seconds * 0.12, z), at(-way * 1.4, 3.3 + seconds * 0.4, -0.6), 64), 0);
    await addition.risen;
    await pause(120);
    return still(thing);
  }

  /** A link in a page or in one of the city's own papers. If it leads to another house, Back leads from there to the page with the link.
   *  @param {object|null} meant an intent, when whoever drew the link knows better than its address what it stands for. Without it the link
   *    is somebody else's, and that never opens a program on this computer: a mere address can make one do things. */
  async function follow(link, meant = null) {
    const url = whereTo(link), around = inside && (inside.last || inside.address);
    const itself = isProgram(around) && hostOf(around) === hostOf(url); // a program may lead to pages of its own
    if (!meant && !itself && isProgram(url)) { ui.tell('That link leads to a program on this computer. Type its address if you want to go there.'); return; }
    const { thing, pane, run, last, from, address } = inside || {};
    const page = thing && { thing, address, from, last, content: pane.usual || (last && !run?.view?.keeps) ? here() : null };
    const slow = setTimeout(() => { if (inside?.thing === thing) tellOnTheWay(`Looking up ${hostOf(url)}…`); }, 700); // a site without a house here is asked first who it is
    const answer = await go(meant || readAddress(url), { walk: false });
    clearTimeout(slow);
    if (answer.ok) forget();
    if (answer.ok && page && inside && inside.thing !== thing) { inside.from = page; report(); city.linked?.(thing, inside.thing); }
    if (!answer.ok && answer.message) tellOnTheWay(answer.message);
  }
  function outside(url) {
    if (ANY_SITE) api.outside(url); else window.open(url, '_blank', 'noopener,noreferrer');
    ui.tell(`${hostOf(url)} is open in your browser.`);
  }

  async function use(thing) {
    if (!thing) return;
    wish++;
    if (thing.use) { await thing.use(); return; }
    if (thing.kind === 'person') { if (city.uses?.person) city.uses.person(thing.person); else ui.open('talk'); return; }
    if (thing.kind === 'bicycle') { await walker.getOn(); return; }
    if (thing.kind === 'lot') { plot = { id: thing.lot.id, until: performance.now() + 120_000 }; ui.open('address', { text: '' }); return; }
    if (thing.site === 'home') { await enter(thing); return; }
    const answer = await enter(thing);
    if (answer && !answer.ok && answer.message) ui.tell(answer.message);
  }

  /** Along a painted line to its door, at once and however long it is, as with any link. The page is as you left it. */
  async function to(thing) {
    wish++;
    const answer = thing.site === 'home' ? await toHome(false) : await toPage(thing, null, { asLeft: true });
    if (!answer.ok && answer.message) ui.tell(answer.message);
    return answer;
  }

  return {
    go, to, use, enter, leave, back, reload, year, outside, follow, films, jump, raise, followLinks, report,
    usual: contents.usual,
    /** The door of a house as things.js knows it, by its site: door('home') is the visitor's own place, whose window shows more than one page. */
    door: doorThing,
    /** To a page in a window: from inside like turning a page, from anywhere else by standing before it. content: null for what usually hangs there. */
    show: toPage,
    /** open(page, { walk }) is asked for the pages of a place, such as "proofs" of internet://registry/proofs: { ok, message }, or null when it does not know that one. */
    inner(place, open) { inner.push([place, open]); },
    fill(on) { pages.fill(on); report(); },
    get inside() { return inside; },
    square: SQUARE,
    crowd,
  };
}

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
