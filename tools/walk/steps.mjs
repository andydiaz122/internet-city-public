// What the robot does in the city. Every walk starts on the square of a fresh browser; every step is one thing a visitor would
// do and check. [what is true afterwards, seconds it may take, how]. The returned text goes into the report.
import http from 'node:http';
import { must } from './robot.mjs';

const away = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const BIKE = /bikearoundnyc\.com|bikenyc\.netlify\.app/; // the first sends its visitors on to the second
const one = (n) => Math.round(n * 10) / 10;

/** How often the browser asked for a picture and how often the city drew one, both per second. */
const pace = (r) => r.ev(`new Promise((ok) => {
  const from = performance.now(), before = city.engine.frame;
  let asked = 0;
  const tick = (now) => { asked++; const s = (now - from) / 1000; if (s < 1.5) requestAnimationFrame(tick); else ok({ asked: asked / s, drawn: (city.engine.frame - before) / s }); };
  requestAnimationFrame(tick);
})`);

/** A little program on this computer, as somebody might be writing one: a button that counts, and a page that grabs the keyboard
 *  all the time. It keeps a list of who has asked it for what. */
function counter() {
  const greedy = '<!doctype html><title>Greedy</title><input><script>const a=document.querySelector("input");setInterval(()=>{window.focus();a.focus()},100);a.oninput=()=>{document.title=a.value}</script>';
  const page = '<!doctype html><title>A counter</title><style>body{margin:0;display:grid;place-items:center;height:100vh;background:#f3efe4}button{font:18vmin Georgia,serif;padding:.2em .7em}</style><button onclick="this.textContent=++n">0</button><script>let n=0</script>';
  const program = {
    port: 0, asked: [],
    async start() {
      program.server = http.createServer((question, answer) => { program.asked.push(`${question.url} ${question.headers['sec-fetch-dest'] || question.headers['user-agent'] || 'nobody'}`); const text = { '/': page, '/greedy': greedy }[question.url]; answer.writeHead(text ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' }).end(text); });
      await new Promise((ok, no) => { program.server.once('error', no).listen(program.port, '127.0.0.1', ok); });
      program.port = program.server.address().port;
    },
    stop: () => new Promise((ok) => { program.server.close(ok); program.server.closeAllConnections(); }),
  };
  return program;
}

export const WALKS = {
  opening: {
    about: 'the first minute of somebody who has never been here',
    query: '', wait: null,
    steps: [
      ['The first page is there at once', 6, async (r) => { await r.until("document.querySelector('#arrival h1')?.textContent === 'The Internet'", 5000); await r.shot('opening-1-page'); }],
      ['Its one link appears when the city is ready', 90, async (r) => { await r.until("document.querySelector('#step-outside')", 90_000); }],
      ['A click on it leads outside', 30, async (r) => {
        await r.say('Step outside', '#arrival');
        for (const i of [2, 3, 4, 5]) { await r.sleep(i === 2 ? 1300 : 2000); await r.shot(`opening-${i}`); }
        await r.until('city.listening', 20_000);
        await r.sleep(400);
        await r.shot('opening-6-square');
        const gaps = await r.ev("performance.getEntriesByType('long-animation-frame').map((e) => Math.round(e.duration)).filter((d) => d > 100)");
        return gaps.length ? `long pictures: ${gaps.join(', ')} ms` : 'no picture took longer than 100 ms';
      }],
      ['W walks', 6, async (r) => { const from = await r.where(); await r.hold(['w'], 1400); const d = away(from, await r.where()); must(d > 1.2, `only ${one(d)} m in 1.4 s`); return `${one(d)} m in 1.4 s`; }],
      ['Shift runs', 6, async (r) => { const from = await r.where(); await r.hold(['Shift', 's'], 1400); const d = away(from, await r.where()); must(d > 3.4, `only ${one(d)} m in 1.4 s`); return `${one(d)} m in 1.4 s`; }],
      ['Dragging looks around', 5, async (r) => { const from = await r.ev('city.rig.yaw'); await r.drag([900, 300], [560, 310]); await r.sleep(300); const d = Math.abs(await r.ev('city.rig.yaw') - from); must(d > 0.25, `the view turned by ${d.toFixed(2)}`); return `${Math.round((d * 180) / Math.PI)}°`; }],
      ['A click on the ground walks there', 14, async (r) => {
        const goal = await r.ev('(() => { const f = city.rig.forward(), p = city.walker.position; return [p.x + f.x * 5, p.y, p.z + f.z * 5]; })()'), spot = await r.seenAt(goal);
        must(spot, 'the ground five metres ahead is not in the picture');
        await r.click(...spot);
        await r.until(`Math.hypot(city.walker.position.x - ${goal[0]}, city.walker.position.z - ${goal[2]}) < 0.9`, 11_000);
      }],
      ['The address line says where you are', 3, async (r) => { const text = await r.ev("document.querySelector('.here .where')?.innerText"); must(/square|internet/i.test(text || ''), `it says "${text}"`); return text; }],
    ],
  },

  bike: {
    about: 'the example from the request: bikearoundnyc.com plugged into the city',
    steps: [
      ['Its address, typed, opens it in its shop', 45, async (r) => { await r.go('bikearoundnyc.com'); await r.opened(40_000); await r.shot('bike-1-inside'); return r.words(); }],
      ['The real site runs in the window', 40, async (r) => {
        const seen = await r.inFrame(BIKE, "document.readyState !== 'loading' && document.body && ({ title: document.title, size: [innerWidth, innerHeight], canvas: document.querySelectorAll('canvas').length })", 25_000);
        must(seen.canvas > 0, 'there is no 3D picture in it');
        const rect = await r.pageRect();
        return `"${seen.title}", ${seen.size.join(' × ')} px shown on ${Math.round(rect.w)} × ${Math.round(rect.h)}, ${seen.canvas} canvas`;
      }],
      ['It gets mouse and keyboard', 20, async (r) => {
        await r.inFrame(BIKE, "window.__heard = [], addEventListener('keydown', (e) => window.__heard.push(e.code), true), addEventListener('pointerdown', (e) => window.__heard.push('pointer'), true), true");
        const rect = await r.pageRect();
        await r.click(rect.x + rect.w / 2, rect.y + rect.h * 0.62);
        await r.sleep(500);
        const from = await r.where();
        await r.hold(['w'], 900);
        const heard = await r.inFrame(BIKE, 'window.__heard.length && window.__heard.slice(0, 6)');
        must(heard.includes('pointer') && heard.includes('KeyW'), `the page heard ${heard.join(', ')}`);
        must(away(from, await r.where()) < 0.05, 'the visitor on the street walked too');
        await r.sleep(2500);
        await r.shot('bike-2-riding');
        return heard.join(', ');
      }],
      ['It can fill the window', 12, async (r) => {
        await r.say('Fill the window');
        await r.sleep(1600);
        const rect = await r.pageRect(), [w, h] = await r.ev('[innerWidth, innerHeight]');
        await r.shot('bike-3-filled');
        must(rect.w > w * 0.97 && rect.h > h * 0.9, `it covers ${Math.round((100 * rect.w) / w)} % × ${Math.round((100 * rect.h) / h)} %`);
        await r.say('Show the street');
        await r.sleep(900);
      }],
      ['"Step outside" works while the page has the keyboard', 10, async (r) => {
        const rect = await r.pageRect();
        await r.click(rect.x + rect.w / 2, rect.y + rect.h / 2);
        await r.sleep(300);
        must(await r.ev("document.activeElement?.tagName === 'IFRAME'"), 'the page did not have the keyboard');
        await r.say('Step outside');
        await r.until('city.listening && !city.travel.inside', 4000);
        await r.sleep(1200);
        await r.shot('bike-4-outside');
      }],
      ['The visitor walks again and its door is purple now', 6, async (r) => { const from = await r.where(); await r.hold(['s'], 900); must(away(from, await r.where()) > 0.6, 'the keys do not walk'); await r.hold(['w'], 900); must(await r.ev("city.memory.hasVisited('bikenyc')"), 'the city has forgotten the visit'); }],
      ['E goes in again, a click on the street beside it comes out', 25, async (r) => {
        await r.until("city.ui.key && document.querySelector('#interface .facing')?.innerText.includes('Step inside')", 6000);
        await r.press('e');
        await r.opened(20_000);
        const rect = await r.pageRect();
        must(rect.x > 24, 'no street is left beside the page');
        await r.click(rect.x / 2, rect.y + rect.h / 2);
        await r.until('city.listening && !city.travel.inside', 4000);
      }],
    ],
  },

  ride: {
    about: "the visitor's own bicycle",
    steps: [
      ['B brings it, and you get on', 12, async (r) => { await r.press('b'); await r.sleep(900); await r.shot('ride-1-getting-on'); await r.until('city.walker.riding && city.walker.bike.seat === 1', 9000); }],
      ['W rides, twice as fast as walking feet', 12, async (r) => {
        const from = await r.where(), hold = r.hold(['w'], 3200);
        await r.sleep(2300);
        await r.shot('ride-2-street');
        const top = await r.ev('city.walker.speed');
        await hold;
        must(top > 4, `only ${one(top)} m/s after 2.3 s`);
        return `${one(top)} m/s after 2.3 s, ${one(away(from, await r.where()))} m`;
      }],
      ['It leans into a curve', 9, async (r) => {
        const hold = r.hold(['w', 'a'], 1500), leans = [];
        for (let i = 0; i < 5; i++) { await r.sleep(220); leans.push(await r.ev('city.walker.bike.lean')); if (i === 2) await r.shot('ride-3-curve'); }
        await hold;
        const most = Math.min(...leans);
        must(most < -0.1, `it leaned by ${most.toFixed(2)}`); // a left curve leans to the left, which is negative
        return `${Math.round((-most * 180) / Math.PI)}°`;
      }],
      ['Without a key it rolls out, and a foot comes down', 14, async (r) => { await r.until('city.walker.speed < 0.05 && city.walker.bike.foot > 0.95', 12_000); await r.shot('ride-4-waiting'); }],
      ['Shift sprints', 12, async (r) => { const hold = r.hold(['Shift', 's'], 4200); await r.sleep(3900); const top = await r.ev('city.walker.speed'); await r.shot('ride-5-sprint'); await hold; must(top > 6.5, `only ${one(top)} m/s`); return `${one(top)} m/s`; }],
      ['A click on a door rides there, gets off and goes in', 60, async (r) => { await r.click(...await r.nearest('door')); await r.opened(55_000); must(!(await r.ev('city.walker.riding')), 'the visitor rode into the building'); return r.words(); }],
      ['The bicycle stands outside where it was left', 14, async (r) => {
        await r.say('Step outside');
        await r.until('city.listening && !city.travel.inside', 5000);
        await r.sleep(900);
        const left = await r.ev('city.walker.bike.here && Math.hypot(city.walker.position.x - city.walker.bike.x, city.walker.position.z - city.walker.bike.z)');
        await r.shot('ride-6-parked');
        must(left !== false && left < 9, `it is ${left} m away`);
        return `${one(left)} m from the door`;
      }],
      ['B walks to it and gets on again, Escape gets off', 22, async (r) => {
        await r.press('b');
        await r.until('city.walker.riding && city.walker.bike.seat === 1', 14_000);
        await r.press('Escape');
        await r.until('!city.walker.riding', 5000);
        const from = await r.where();
        await r.hold(['s'], 900);
        must(away(from, await r.where()) > 0.6, 'the keys do not walk');
        await r.shot('ride-7-on-foot');
      }],
    ],
  },

  years: {
    about: 'the same address in other years',
    steps: [
      ['A page inside Wikipedia opens live', 40, async (r) => { await r.go('en.wikipedia.org/wiki/Web_browser'); await r.opened(30_000); return r.inFrame(/wikipedia\.org\/wiki\/Web_browser/, 'document.title'); }],
      ['The dial leads to 2006', 45, async (r) => {
        await r.say('Earlier years');
        await r.say('2006', '#ui-years').catch(() => r.say('06', '#ui-years'));
        await r.until("/web\\.archive\\.org\\/web\\/2006/.test(city.travel.inside?.pane.content.url || '')", 25_000);
        await r.until('city.travel.inside?.run?.isReady && city.pages.used.run.opacity === 1', 20_000);
        const text = await r.inFrame(/web\.archive\.org\/web\/2006.*Web_browser/, "document.body && document.body.innerText.trim().length > 200 && document.body.innerText.trim().slice(0, 60)", 25_000);
        await r.sleep(1500);
        await r.shot('years-2006');
        return text.replace(/\s+/g, ' ');
      }],
      ['Today comes back, on the same page', 30, async (r) => { await r.say('today', '#ui-years'); await r.until("city.travel.inside?.run?.isReady && /wikipedia\\.org\\/wiki\\/Web_browser$/.test(city.travel.inside.pane.content.url) && !city.travel.inside.pane.content.year", 25_000); }],
      ['Outside, the window shows the front page again', 8, async (r) => { await r.say('Step outside'); await r.until('city.listening', 4000); must(await r.ev("[...city.things.all].find((t) => t.site === 'wikipedia').pane.content.url.endsWith('Main_Page')"), 'another page still hangs there'); await r.sleep(500); await r.shot('years-outside'); }],
    ],
  },

  cinema: {
    about: 'films, in the player of the site they come from',
    steps: [
      ['The picture house shows its programme', 40, async (r) => {
        await r.go('the picture house');
        await r.opened(30_000);
        await r.until("[...document.querySelectorAll('#pages .paper img')].filter((i) => i.complete && i.naturalWidth > 100).length === 11", 20_000);
        await r.shot('cinema-1-programme');
      }],
      ['A click on a title plays the film', 40, async (r) => {
        await r.say('Me at the zoo', '#pages');
        const film = await r.inFrame(/youtube-nocookie\.com\/embed\/jNQXAC9IVRw/, "(() => { const v = document.querySelector('video'); return v && v.currentTime > 1 && ({ at: v.currentTime, long: v.duration }); })()", 30_000);
        await r.shot('cinema-2-film');
        return `${one(film.at)} of ${one(film.long)} s`;
      }],
      ['Back leads to the programme', 15, async (r) => { await r.say('Back'); await r.until("document.querySelectorAll('#pages .paper img').length === 11 && city.pages.used?.run.opacity === 1", 10_000); }],
      ['Words are looked for on YouTube itself', 60, async (r) => {
        const field = await r.ev("(() => { const b = document.querySelector('#pages input').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()");
        await r.click(...field);
        await r.type('engelbart demo 1968');
        await r.press('Enter');
        await r.until("/results/.test(city.travel.inside?.run?.info?.url || '')", 45_000);
        await r.sleep(4000);
        await r.shot('cinema-3-search');
      }],
      ['A film found there plays in the same window, in YouTube’s own player', 60, async (r) => {
        const rect = await r.pageRect();
        for (const [x, y] of [[0.42, 0.36], [0.42, 0.55], [0.3, 0.3]]) { // the pictures of the first results
          await r.click(rect.x + rect.w * x, rect.y + rect.h * y);
          if (await r.until("/youtube-nocookie\\.com\\/embed/.test(city.travel.inside?.pane.content.url || '')", 12_000).then(() => true, () => false)) break;
        }
        const at = await r.inFrame(/youtube-nocookie\.com\/embed/, "(document.querySelector('video')?.currentTime || 0) > 0.5 && document.querySelector('video').currentTime", 20_000);
        await r.shot('cinema-4-found');
        return `${one(at)} s in, ${await r.ev('city.travel.inside.address')}`;
      }],
      ['The address of a film, typed anywhere, plays it here', 45, async (r) => {
        await r.say('Step outside');
        await r.until('city.listening', 5000);
        await r.go('youtu.be/yJDv-zdhzMY?t=30'); // half a minute: YouTube does not start later than that for a robot, not even on a page of its own
        const at = await r.inFrame(/embed\/yJDv-zdhzMY/, "(document.querySelector('video')?.currentTime || 0) > 30 && document.querySelector('video').currentTime", 35_000);
        await r.shot('cinema-5-demo');
        return `${one(at)} s in`;
      }],
      ['Outside, the programme hangs in the window again', 10, async (r) => { await r.say('Step outside'); await r.until("city.listening && [...city.things.all].find((t) => t.site === 'youtube').pane.content.title === 'The Picture House'", 6000); await r.sleep(900); await r.shot('cinema-6-outside'); }],
    ],
  },

  stream: {
    about: 'a site that refuses frames, through the private browser',
    steps: [
      ['Hacker News opens although it refuses frames', 60, async (r) => { await r.go('news.ycombinator.com'); await r.opened(45_000); must(await r.ev("city.travel.inside.pane.content.via === 'stream'"), 'it is not a stream'); await r.sleep(800); await r.shot('stream-1-hn'); return r.ev('city.travel.inside.run.info?.title'); }],
      ['A click in the picture follows the link', 40, async (r) => {
        await r.clickLink(/ycombinator\.com\/newest$/, { across: [0.08, 0.4], down: [0.02, 0.02] });
        await r.until("/newest/.test(city.travel.inside?.run.info?.url || '')", 20_000);
        await r.sleep(700);
        await r.shot('stream-2-newest');
      }],
      ['Back goes back', 20, async (r) => { await r.say('Back'); await r.until("!/newest/.test(city.travel.inside?.run.info?.url || 'newest')", 15_000); }],
      ['It scrolls', 12, async (r) => { const rect = await r.pageRect(); for (let i = 0; i < 5; i++) { await r.wheel(rect.x + rect.w / 2, rect.y + rect.h / 2, 160); await r.sleep(60); } await r.sleep(900); await r.shot('stream-3-scrolled'); }],
      ['Escape steps outside, and whoever comes back finds the page as they left it', 40, async (r) => {
        const seen = await r.findLink(/^https?:/, { across: [0.2, 0.2], down: [0.3, 0.9] });
        await r.shot('stream-4-link');
        await r.press('Escape');
        await r.until('city.listening && !city.travel.inside', 5000);
        await r.sleep(1600);
        await r.shot('stream-5-outside');
        const began = Date.now();
        await r.press('e');
        await r.opened(12_000);
        const open = Date.now() - began;
        await r.stillThere(seen);
        await r.shot('stream-6-inside-again');
        return `inside again after ${one(open / 1000)} s, ${seen.link.slice(0, 60)} is where it was`;
      }],
      ['A link that asks for a new window leads to a building, and Back to where it was found', 90, async (r) => {
        const seen = await r.findLink(/^https?:\/\/(?!news\.ycombinator)/, { across: [0.2, 0.2], down: [0.3, 0.9] }), began = Date.now();
        await r.click(seen.x, seen.y, process.platform === 'darwin' ? 4 : 2);
        await r.until("city.travel.inside && city.travel.inside.thing.site !== 'hackernews' && city.pages.used?.run.opacity === 1", 45_000);
        const open = Date.now() - began;
        await r.sleep(900);
        await r.shot('stream-7-new-window');
        await r.say('Back');
        await r.until("city.travel.inside?.thing.site === 'hackernews' && city.pages.used?.run.opacity === 1 && city.pages.used.arrived", 20_000);
        await r.stillThere(seen);
        return `${seen.link.slice(0, 70)}: there after ${one(open / 1000)} s`;
      }],
      ['Plain words search the web', 60, async (r) => {
        await r.outside();
        await r.go('history of the hyperlink');
        await r.opened(50_000);
        await r.sleep(1200);
        await r.shot('stream-8-search');
        return r.ev('city.travel.inside.run.info?.url');
      }],
      ['A click on the first thing found opens it in its own house', 60, async (r) => {
        const link = await r.clickLink(/^https?:/, { across: [0.14, 0.14], down: [0.27, 0.8] }), began = Date.now();
        await r.until("city.travel.inside && city.travel.inside.thing.site !== 'bing.com' && city.pages.used?.run.opacity === 1", 30_000);
        const open = Date.now() - began;
        await r.sleep(900);
        await r.shot('stream-9-found');
        return `${link.slice(0, 80)}: open after ${one(open / 1000)} s in the house of ${await r.ev('city.travel.inside.thing.site')}, ${await r.ev('city.travel.inside.pane.content.via')}`;
      }],
      ['Back leads to what was found', 30, async (r) => {
        await r.say('Back');
        await r.until("city.travel.inside?.thing.site === 'bing.com' && /search\\?q=history/.test(city.travel.inside.run?.info?.url || '') && city.pages.used?.run.opacity === 1", 20_000);
      }],
    ],
  },

  building: {
    about: 'an address the city has never heard of',
    steps: [
      ['A house is built for it while you watch', 70, async (r) => {
        const began = Date.now();
        await r.go('lobste.rs');
        await r.until("[...city.additions.standing.values()].some((a) => /lobste/.test(a.url))", 12_000);
        const starts = Date.now() - began;
        for (const i of [1, 2, 3]) { await r.sleep(900); await r.shot(`building-${i}`); }
        await r.opened(30_000);
        const inside = Date.now() - began;
        await r.shot('building-4-inside');
        return `${await r.ev('[...city.additions.standing.values()].map((a) => `${a.name} on ${a.lot.id}`).join()')}: rises after ${one(starts / 1000)} s, open after ${one(inside / 1000)} s`;
      }],
      ['While somebody reads, the street is drawn half as often, and not at all behind a page that fills the window', 25, async (r) => {
        const beside = await pace(r);
        must(beside.drawn > 0 && beside.drawn < beside.asked * 0.6, `${one(beside.drawn)} pictures in ${one(beside.asked)}`);
        await r.say('Fill the window');
        await r.sleep(1600);
        const behind = await pace(r);
        must(behind.drawn === 0, `${one(behind.drawn)} pictures a second that nobody can see`);
        await r.say('Show the street');
        await r.sleep(900);
        return `${one(beside.drawn)} of ${one(beside.asked)} a second beside the page, ${behind.drawn} behind it`;
      }],
      ['A walk away and back finds it', 20, async (r) => { await r.press('Escape'); await r.outside(); await r.sleep(500); await r.shot('building-5-street'); must((await r.words()).includes('lobste'), 'its door says nothing'); }],
      ['A site that refuses frames gets its house just as fast', 70, async (r) => {
        const began = Date.now();
        await r.go('nasa.gov');
        await r.until("[...city.additions.standing.values()].some((a) => /nasa/.test(a.url))", 12_000);
        const starts = Date.now() - began;
        await r.opened(50_000);
        await r.sleep(500);
        await r.shot('building-6-refuses-frames');
        return `rises after ${one(starts / 1000)} s, open after ${one((Date.now() - began) / 1000)} s`;
      }],
      ['It still stands after closing the browser window', 90, async (r) => {
        await r.page.send('Page.reload');
        await r.sleep(1500);
        await r.until('window.city?.ready && city.listening', 80_000);
        must(await r.ev("['lobste', 'nasa'].every((name) => [...city.additions.standing.values()].some((a) => a.url.includes(name)))"), 'it is gone');
      }],
      ['Somebody\'s name builds them a house', 60, async (r) => {
        await r.go('@pfrazee.com');
        await r.opened(45_000);
        await r.sleep(800);
        await r.shot('building-7-profile');
        return r.ev('city.travel.inside.pane.content.title');
      }],
      ['"Forget everything" clears the lots again', 20, async (r) => {
        await r.outside();
        await r.press('/');
        await r.sleep(200);
        await r.say('Settings');
        await r.sleep(200);
        await r.say('Forget everything');
        await r.say('Forget it all');
        await r.until('city.additions.standing.size === 0 && city.memory.get("built").length === 0', 6000);
      }],
    ],
  },

  refusals: {
    about: 'addresses that cannot be opened here must say so and lead on',
    expected: /status of 40[04] .*\/api\/site\?/, // that is what the city's own program answers to them
    steps: [
      ['The New York Times says that it can only be opened in your browser', 45, async (r) => {
        const began = Date.now(), says = "(document.querySelector('#pages .paper')?.innerText || '').replace(/\\s+/g, ' ').slice(0, 220)";
        await r.go('nytimes.com');
        await r.until(`/in your browser/i.test(${says})`, 40_000);
        const after = Date.now() - began;
        await r.sleep(1200);
        await r.shot('refusals-1-nyt');
        return `after ${one(after / 1000)} s: ${await r.ev(says)}`;
      }],
      ['X has a desk instead of a page', 25, async (r) => { await r.outside(); await r.go('x.com'); await r.opened(20_000); await r.sleep(600); await r.shot('refusals-2-x'); return r.ev("document.querySelector('#pages .paper').innerText.replace(/\\s+/g, ' ').slice(0, 160)"); }],
      ['An address that does not exist gets a sentence', 30, async (r) => { await r.outside(); await r.go('this-site-does-not-exist-4711.com'); await r.until("document.querySelector('#interface').innerText.length > 40 && /not|no /i.test(document.querySelector('#interface').innerText)", 25_000); await r.sleep(300); await r.shot('refusals-3-nowhere'); return r.words(); }],
      ['An address at home stays shut, and no search engine hears of it', 30, async (r) => {
        const said = [], before = await r.ev('city.additions.standing.size');
        for (const address of ['http://192.168.0.1/', '192.168.0.1/admin?token=1', 'nas:5000/photos']) {
          await r.outside();
          await r.go(address);
          await r.until("/not opened|private network|usual web ports/.test(document.querySelector('.notes')?.innerText || '')", 5000);
          said.push(await r.ev("document.querySelector('.notes').innerText.replace(/\\s+/g, ' ').trim()"));
        }
        await r.sleep(2500);
        must(await r.ev('city.additions.standing.size') === before && !(await r.ev('city.travel.inside')), 'something was built or opened');
        await r.shot('refusals-4-private');
        return said.join(' | ');
      }],
    ],
  },

  program: {
    about: "a program on the visitor's own computer",
    steps: [
      ['Where no program answers nothing is built', 12, async (r) => {
        r.program = counter();
        await r.program.start(); // a port that is free for sure: it has just been given back
        await r.program.stop();
        await r.go(`localhost:${r.program.port}`);
        await r.until("/Nothing answers at localhost/.test(document.querySelector('.notes')?.innerText || '')", 5000);
        await r.sleep(300);
        must(!(await r.ev('city.additions.standing.size')), 'something was built');
        await r.shot('program-1-nobody');
        return r.ev("document.querySelector('.notes').innerText.replace(/\\s+/g, ' ').trim()");
      }],
      ['One that runs gets a workshop on Localhost Lane and works in its window', 40, async (r) => {
        const began = Date.now(), where = new RegExp(`localhost:${r.program.port}`);
        await r.program.start();
        await r.go(`localhost:${r.program.port}`);
        await r.until('city.additions.standing.size === 1', 5000);
        await r.sleep(1700);
        await r.shot('program-2-rises');
        await r.opened(25_000);
        const after = Date.now() - began, { x, y, w, h } = await r.pageRect();
        await r.sleep(300); // nobody clicks in the very moment in which a page appears, and Chrome would lose that click
        for (let i = 0; i < 3; i++) { await r.click(x + w / 2, y + h / 2); await r.sleep(120); }
        await r.inFrame(where, "document.querySelector('button').textContent === '3'", 4000);
        await r.sleep(300);
        await r.shot('program-3-inside');
        const lot = await r.ev('[...city.additions.standing.values()][0].lot.id');
        must(/^localhost-/.test(lot), `it stands on ${lot}`);
        must(r.program.asked.every((q) => /^\/ iframe$/.test(q)), `it was asked: ${r.program.asked.join(', ')}`);
        return `${lot}, open after ${one(after / 1000)} s, asked ${r.program.asked.length} times and only by the frame`;
      }],
      ['Its window names it', 12, async (r) => {
        await r.outside();
        await r.sleep(1800);
        await r.shot('program-4-street');
        must((await r.words()).includes(`localhost:${r.program.port}`), 'its door says nothing');
      }],
      ['A page that grabs the keyboard has it only while somebody is inside', 40, async (r) => {
        await r.go(`localhost:${r.program.port}/greedy`);
        await r.opened(15_000);
        await r.sleep(400);
        await r.keys('m'); // M is the map, but not for somebody who is in a page: the first key only hands the keyboard over
        await r.sleep(300);
        must(!(await r.ev('city.ui.panel')), 'a letter typed in a page opened a slip of the city');
        await r.keys('hello');
        await r.inFrame(/\/greedy$/, "document.title === 'hello'", 4000);
        await r.outside();
        await r.sleep(400);
        const from = await r.where();
        await r.hold(['s'], 1400);
        const d = away(from, await r.where());
        must(d > 1.2, `S walked only ${one(d)} m in 1.4 s`);
        return `${one(d)} m in 1.4 s`;
      }],
      ['When it has been stopped a paper says so, and trying again finds it', 40, async (r) => {
        const paper = "(document.querySelector('#pages .paper')?.innerText || '').replace(/\\s+/g, ' ')";
        await r.program.stop();
        await r.press('e');
        await r.until(`/No program answers here/.test(${paper})`, 8000);
        await r.sleep(1300);
        await r.shot('program-5-stopped');
        const said = await r.ev(paper);
        await r.program.start();
        await r.say('try again', '#pages');
        await r.until("city.travel.inside?.run?.view && !document.querySelector('#pages .paper')", 8000);
        await r.opened(15_000);
        await r.inFrame(new RegExp(`localhost:${r.program.port}`), "document.title === 'A counter'", 6000);
        return said;
      }],
      ['It still stands after closing the browser window', 90, async (r) => {
        await r.page.send('Page.reload');
        await r.sleep(1500);
        await r.until('window.city?.ready && city.listening', 80_000);
        must(await r.ev(`[...city.additions.standing.values()].some((a) => a.key === 'localhost:${r.program.port}')`), 'it is gone');
        const before = r.program.asked.length;
        await r.sleep(1500);
        must(r.program.asked.length === before, 'it was asked although nobody is inside');
      }],
    ],
  },

  posts: {
    about: 'posts and people of X, Bluesky and the others',
    steps: [
      ['The Timeline shows what is said today', 40, async (r) => {
        await r.go('The Timeline');
        await r.until("city.listening && /timeline/i.test(document.querySelector('.here .where')?.innerText || '')", 10_000);
        await r.until("[...city.things.all].filter((t) => t.kind === 'post' && t.pane.post).length >= 8", 25_000);
        await r.sleep(2500);
        await r.shot('posts-1-timeline');
        return r.ev("[...city.things.all].filter((t) => t.kind === 'post' && t.pane.post).map((t) => t.pane.post.source).reduce((n, s) => ({ ...n, [s]: (n[s] || 0) + 1 }), {})").then(JSON.stringify);
      }],
      ['A year, typed, leads to its stone', 20, async (r) => {
        await r.go('2012');
        await r.until("city.listening && /2012/.test(document.querySelector('.here .where')?.innerText || '')", 10_000);
        await r.sleep(1200);
        await r.shot('posts-5-year');
        const said = await r.ev("document.querySelector('.here .where').innerText.replace(/\\s+/g, ' ')"), from = await r.where();
        await r.hold(['Shift', 'w'], 5000);
        const d = away(from, await r.where());
        must(d > 24, `running on along the sidewalk got only ${one(d)} m far in 5 s`);
        await r.shot('posts-6-further-back');
        const there = await r.ev("document.querySelector('.here .where').innerText.replace(/\\s+/g, ' ')");
        await r.go('The Timeline');
        await r.until("city.listening && city.engine.camera.position.distanceTo(city.walker.position) < 8", 10_000);
        await r.sleep(900);
        return `${said}; ${one(d)} m further in 5 s: ${there}`;
      }],
      ['A click on a poster walks there and opens it', 45, async (r) => {
        const spot = await r.nearest('post');
        await r.click(...spot);
        await r.opened(35_000);
        await r.sleep(500);
        await r.shot('posts-2-reading');
        return r.ev("city.travel.inside.pane.content.title");
      }],
      ['The first post ever goes up on the big screen', 50, async (r) => {
        await r.outside();
        await r.go('https://x.com/jack/status/20');
        await r.until("/status\\/20$/.test([...city.things.all].find((t) => t.kind === 'screen').pane.post?.url || '')", 25_000);
        const text = await r.inFrame(/platform\.twitter\.com.*id=20&/, "document.body?.innerText.includes('twttr') && document.body.innerText.replace(/\\s+/g, ' ').slice(0, 120)", 25_000);
        await r.sleep(1000);
        await r.shot('posts-3-first-post');
        return text;
      }],
      ['The way into the past ends in 2006', 25, async (r) => {
        await r.ev("city.look([[1.4, 1.75, -118], [-3.4, 2, -140], 46])");
        await r.sleep(4000);
        await r.shot('posts-4-far-end');
        await r.ev('city.look(null)');
      }],
    ],
  },

  slips: {
    about: 'map, wardrobe, talk, help and settings',
    steps: [
      ['M lays the map down, a door on it leads there', 40, async (r) => {
        await r.press('m');
        await r.until("city.ui.panel === 'map'", 3000);
        await r.sleep(500);
        await r.shot('slips-1-map');
        const spot = await r.ev(`(() => { const lot = [...city.things.all].find((t) => t.site === 'hackernews').door.lot.id, g = document.querySelector('svg.sheet [data-lot="' + lot + '"]'), b = g.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
        await r.click(...spot);
        await r.sleep(300);
        await r.shot('slips-2-map-door');
        await r.say('Walk there');
        await r.until("(() => { const t = [...city.things.all].find((x) => x.site === 'hackernews'); return Math.hypot(city.walker.position.x - t.stand.x, city.walker.position.z - t.stand.z) < 1.2; })()", 30_000);
      }],
      ['C opens the wardrobe, other clothes are put on', 30, async (r) => {
        await r.press('c');
        await r.until("city.ui.panel === 'wardrobe'", 3000);
        await r.sleep(1600);
        await r.shot('slips-3-wardrobe');
        const before = JSON.stringify(await r.ev('city.memory.get("look")'));
        const spot = await r.ev("(() => { const b = [...document.querySelectorAll('#interface [role=radio], #interface .slip button, #interface input[type=radio] + *')].filter((e) => e.getClientRects().length && e.getAttribute('aria-checked') !== 'true' && !/done|close/i.test(e.textContent)); const e = b[Math.floor(b.length / 2)]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()");
        must(spot, 'there is nothing to choose');
        await r.click(...spot);
        await r.sleep(1800);
        must(JSON.stringify(await r.ev('city.memory.get("look")')) !== before, 'the look did not change');
        await r.shot('slips-4-dressed');
        await r.say('Done');
        await r.until('city.listening', 4000);
      }],
      ['T says something', 12, async (r) => { await r.press('t'); await r.until("city.ui.panel === 'talk'", 3000); await r.type('Hello, internet.'); await r.press('Enter'); await r.until("/Hello, internet/.test(document.querySelector('.said')?.innerText || '')", 3000); await r.shot('slips-5-talk'); }],
      ['H explains the keys', 8, async (r) => { await r.press('h'); await r.until("city.ui.panel === 'help'", 3000); await r.sleep(250); await r.shot('slips-6-help'); await r.press('Escape'); await r.until('!city.ui.panel', 3000); }],
      ['The picture can be made simpler', 12, async (r) => { await r.press('/'); await r.sleep(200); await r.say('Settings'); await r.sleep(200); await r.shot('slips-7-settings'); await r.say('Simple'); await r.until("city.memory.get('settings').quality === 'low'", 3000); await r.say('Finest'); await r.press('Escape'); await r.until('city.listening', 3000); }],
      ['The arrow keys choose a suggestion', 25, async (r) => { await r.press('/'); await r.sleep(200); await r.type('wiki'); await r.sleep(200); await r.shot('slips-8-suggestions'); const rows = await r.ev("[...document.querySelectorAll('.list .row')].map((e) => e.innerText.replace(/\\s+/g, ' '))"); must(rows.length > 1 && /wikipedia/i.test(rows.join()), rows.join(' | ')); await r.press('ArrowDown'); await r.press('ArrowUp'); await r.press('Escape'); await r.until('city.listening', 3000); return rows.slice(0, 3).join(' | '); }],
    ],
  },

  web: {
    about: 'links painted on the pavement',
    steps: [
      ['A line on the road says where it leads', 25, async (r) => {
        await r.go('.com Street');
        await r.until("city.listening && city.engine.camera.position.distanceTo(city.walker.position) < 8", 10_000);
        await r.sleep(900);
        const all = await r.ev(`(() => {
          const seen = [];
          for (let y = innerHeight * 0.45; y < innerHeight * 0.95; y += 9) for (let x = innerWidth * 0.05; x < innerWidth * 0.95; x += 9) { const f = city.things.pick(x, y, innerWidth, innerHeight); if (f?.line && !seen.some((s) => s.site === f.thing.site)) seen.push({ site: f.thing.site, x, y }); }
          return seen;
        })()`);
        must(all.length >= 3, `only ${all.length} lines can be pointed at from here`);
        r.chosen = all.find(({ site }) => ['excalidraw', 'pudding', 'spotify', 'openstreetmap', 'win98', 'xkcd', 'arena', 'nullschool'].includes(site)) || all[0];
        await r.moveTo(r.chosen.x, r.chosen.y);
        await r.until("getComputedStyle(city.engine.canvas).cursor === 'pointer'", 3000);
        await r.sleep(500);
        await r.shot('web-1-pointing');
        return `${r.chosen.site}: ${(await r.words()).slice(0, 90)}; ${all.length} lines in sight`;
      }],
      ['A click on it leads through its door', 45, async (r) => {
        await r.click(r.chosen.x, r.chosen.y);
        await r.opened(40_000);
        const site = await r.ev('city.travel.inside.thing.site');
        must(site === r.chosen.site, `it led to ${site}`);
        await r.shot('web-2-inside');
        return r.ev('city.travel.inside.pane.content.url');
      }],
      ['Afterwards the line is purple', 12, async (r) => {
        await r.outside();
        await r.sleep(600);
        await r.ev(`(() => { const { stand, door } = [...city.things.all].find((t) => t.site === ${JSON.stringify(r.chosen.site)}), before = (x, y, z) => stand.clone().set(x, y, z).applyMatrix4(door.at).toArray(); city.look([before(3.5, 3.2, 8.5), before(-0.6, 0, 1.4), 58]); })()`);
        await r.sleep(1200);
        await r.shot('web-3-visited');
        await r.ev('city.look(null)');
      }],
      ['The bold line of the post leads to the bike shop', 45, async (r) => {
        await r.go('square');
        await r.until("city.listening && city.engine.camera.position.distanceTo(city.walker.position) < 8", 10_000);
        await r.sleep(900);
        const spot = await r.ev(`(() => { for (let y = innerHeight * 0.4; y < innerHeight * 0.95; y += 6) for (let x = 6; x < innerWidth; x += 6) { const f = city.things.pick(x, y, innerWidth, innerHeight); if (f?.line && f.thing.site === 'bikenyc') return [x, y]; } return null; })()`);
        must(spot, 'the line cannot be pointed at from here');
        await r.click(...spot);
        await r.opened(40_000);
        must(await r.ev("city.travel.inside.thing.site === 'bikenyc'"), 'it led somewhere else');
      }],
    ],
  },

  company: {
    about: 'a second visitor',
    steps: [
      ['Two windows see each other', 100, async (r) => {
        r.other = await r.second();
        for (const [who, page] of [['the first', r.page], ['the second', r.other.page]]) await page.until('city.presence.people.size === 1', 15_000).catch(() => { throw new Error(`${who} is alone`); });
      }],
      ['Where one walks, the other sees them walk', 25, async (r) => {
        const seen = () => r.ev('[...city.presence.people.values()].map((p) => [p.position.x, 0, p.position.z])[0]'), from = await seen();
        await r.other.hold(['a'], 1600);
        await r.sleep(700);
        const d = away(from, await seen()), real = await r.other.where(), shown = await seen();
        must(d > 1.2, `the other one moved ${one(d)} m`);
        must(away(real, shown) < 1, `shown ${one(away(real, shown))} m beside the true place`);
        await r.shot('company-1');
      }],
      ['What one says, the other reads', 15, async (r) => { await r.other.press('t'); await r.sleep(300); await r.other.type('Is anybody here?'); await r.other.press('Enter'); await r.until("/Is anybody here/.test(document.querySelector('.said')?.innerText || '')", 5000); await r.shot('company-2-talk'); }],
      ['Who leaves is gone', 15, async (r) => { await r.other.page.close(); await r.until('city.presence.people.size === 0', 12_000); }],
    ],
  },

  again: {
    about: 'the program behind the page is stopped and started again while somebody is in the city',
    expected: /ERR_CONNECTION_REFUSED|connection establishment/, // what the browser says while nobody answers
    steps: [
      ['Somebody reads Hacker News in the private browser', 60, async (r) => { await r.go('news.ycombinator.com'); await r.opened(45_000); await r.sleep(5500); }],
      ['The program ends, and the page in use says so', 25, async (r) => {
        await r.halt();
        await r.until("city.travel.inside.run.view.info.state === 'failed'", 15_000);
        await r.sleep(300);
        await r.shot('again-1-stopped');
        return r.ev('city.travel.inside.run.view.info.message');
      }],
      ['Started again, "Try again" is enough', 45, async (r) => {
        await r.startAgain();
        const began = Date.now();
        await r.say('Try again', '#pages');
        await r.until("city.travel.inside.run.view.info.state === 'ready'", 40_000);
        await r.sleep(400);
        await r.shot('again-2-ready');
        return `there after ${one((Date.now() - began) / 1000)} s`;
      }],
      ['An address nobody has asked for yet is looked up as well', 45, async (r) => { await r.outside(); await r.go('lobste.rs'); await r.opened(40_000); return r.ev('city.travel.inside.pane.content.title'); }],
      ['Other people can be seen again', 45, async (r) => { await r.until("city.presence.state === 'open' && city.presence.me.id !== null", 40_000); }],
    ],
  },
};
