# Parts of the city

Whatever goes beyond streets, houses and the web lives in a folder of its own: `features/goals`, `features/clubs`, … A part can be left out, broken or half finished, and the rest of the city goes on. So anybody can add one without knowing the whole city.

```
features/<name>/          small letters, digits and hyphens
  page.js                 what it does in the city          (optional)
  town.js                 what it does in the town          (optional)
  server.mjs              what it does on the server        (optional)
  data/                   the only folder that is served    /features/<name>/data/<file>
  demo.mjs                what it adds to the vault of an invented visitor (--vault demo)
  tests/*.test.mjs        run by npm test
  *.lab.js                an own page for looking at one thing: node tools/lab.mjs features/<name>/x.lab.js
  anything.js             modules. Without imports from the city they are pure, and other parts may import them
```

`npm start -- --vault none` opens the city in your browser. There `http://127.0.0.1:4646/?features=goals,you` starts only these two, `?features=none` none. A part that does not bundle is skipped with a line in the terminal; one that throws is stopped with a line in the console.

## In the city: page.js

```js
export async function create(city) {
  let kept = 0;
  const sheet = city.sheet({
    title: 'The desk', address: 'internet://registry/desk',
    draw: (k) => [k.p(`Asked ${kept} times.`), k.link('Ask again', () => { kept++; sheet.redraw(); })],
  });
  city.pages.setContent(city.panes.registry, sheet.content);
  const desk = city.things.add({ kind: 'desk', pane: city.panes.registry, name: 'the desk', about: () => ({ verb: 'Ask', title: 'The desk' }) });
  city.travel.inner('registry', (page, { walk }) => (page === 'desk' ? city.travel.show(desk, sheet.content, { walk }) : null));
  city.home({ text: 'The desk', note: 'nobody has asked yet', run: () => city.travel.follow('internet://registry/desk') });
  return {};
}
```

`create` may return `{ group, still, update(dt, t, real) }`: `group` is anything to be drawn; `still` is a list of flat groups whose children are meshes that never move, hide or change (they are recorded once and cost almost nothing); `update` is called for every picture, `dt` in seconds. The city opens without a part that needs more than 4 s, and takes it in later. So **`create` never waits for the network**: hang up something that says so, and fill it when the answer is there.

What `city` holds:

| | |
|---|---|
| `name`, `data(file)` | its own name; a file of its `data/` as JSON, or as a Blob if it is none |
| `ask(word, query, { limit })`, `talk(query)` | its own server half: a question, a websocket |
| `sheet(options)` | a page of paper to write and click on, see below |
| `me` | what the visitor has let the city know, see The vault |
| `panes` | boards that wait for a page: `goal`, `branches`, `sign` (The Rehearsal), `registry`, `garden-1` … `garden-6` |
| `pages` | `addPane({ kind, matrix, width, height, near, far, pageWidth })`, `setContent(pane, content)`. Of each kind (`screen`, `shop`, `post`) one page runs at a time, the others show pictures |
| `things` | what one can walk up to and use |
| `travel` | `follow(address)`, `show(thing, content, { walk })`, `inner(place, open)`, `door('home')` |
| `ui` | `card(sheet.card)` lays a slip at the side, `card(null)` takes it away; `tell(words)` says one sentence; `pages(name, [{ name, line, address }])` adds suggestions to the address line; `touch` is true where there are fingers and no keys to be named |
| `home({ text, note, run, order })` | a line on the visitor's own page. `text` and `note` may be getters: every two seconds the city looks whether they say something else, and draws the page again. With `draw(kit)` the line draws itself and stands above the links |
| `uses.person = (person) => …` | instead of "talk", when the visitor turns to somebody |
| `uses.say(text)`, `uses.wave()`, `uses.people()` | set by `worlds`: what the visitor says or waves goes there first, and `null` leaves it to the windows on this computer. `say` gives `{ ok, text }` or `{ ok: false, message }`; `people` gives more names for the map, `[{ id, name, x, z }]` |
| `walker`, `rig`, `camera`, `ways` | the visitor, the camera, where one can walk: `ways.add(footprint)` puts something in the way and returns what takes it out again, `ways.free(x, z, r)`, `ways.pushOut`, `ways.height(x, z)` |
| `hero`, `visitors`, `presence`, `crowd` | the figure, the others, the passers-by |
| `scene`, `materials`, `engine`, `lots`, `sound`, `lines`, `web` | for whoever builds something (docs/BUILDING.md) |
| `calm()`, `listening()` | true for visitors who want little movement; true while the keyboard belongs to the walk |

**Things.** `things.add({ kind: 'desk', … })` with a `pane`, or with `at: () => Vector3` for something without a page, which may walk about. `about(near)` says what stands in the line at the bottom: `{ verb, title, line, address, links }`, or null while there is nothing to do. E opens the pane, or calls `use()` if there is one. `behind: true` offers it as well to somebody who has their back to it. `links` are `{ url, text }` or `{ act: 'join', text }`, chosen with 1 to 9; the second kind calls `act('join')`. `stand`, `reach` (2.9 m) and `size` (the radius for the mouse, for things without a pane) can be set.

**Addresses.** Every page of a part has one, `internet://<place>/<words>`, where the place is `home`, `rehearsal`, `gardens` or `registry`. So it can be typed, linked, bookmarked and gone back to. An address shows something. It never changes anything, because any page of the web may link to it.

**Sheets.** `draw(k)` returns what stands on the paper, and is called again after `redraw()`; whoever is typing, dragging or reading notices nothing. The kit `k` has `heading, p, large, small, quiet, strong, quote, rule, box, columns, list, steps, table, link, field, choice, slider, check, files, image, range, news, svg` (src/web/sheet.js says what each takes). The same drawing is the picture seen from the street, so it must not depend on anything but the state. `sheet.content` goes into a pane, `sheet.card` on a card. In a narrow window notes wait while a card lies there: give the answer on the card, with `k.news`.

**How things look and speak** is in docs/INTERFACE.md: black on white, Times, links blue, every action a link, no icons, no exclamation marks, no praise. Numbers about people are ranges, name their source, and say "I do not know" where nobody has counted.

## In the town: town.js

`/town` is a second page: one square, five houses, and a few people one can sit down with. A part that has something to do there brings a `town.js` beside its `page.js`, or instead of it. It exports the same `create(city)` and gets the same gifts; each half goes into its own page only. What belongs to the plan of the city is missing in the town: `crowd`, `visitors`, `presence`, `lines` and `web` are `null`, `lots` and `panes` are empty, and there is no map. `home(…)` puts its line on the sheet on the visitor's desk.

Three gifts exist only here. `town` is the square with its `doors` (and what is written on it: `board(text)`, `plate(text)`), `rooms` are `bar`, `home` and `set`, and `place` lets the visitor sit down with people:

```js
const place = await city.place.enter({ set: 'bar', table: 'round', people: [{ id: 'ines', look, seat: 'round-1' }], you: { seat: 'round-5' } });
const ines = place.people.get('ines');   // she speaks, looks, smiles: src/town/figures/table.js
await place.you.sit();                   // walks to the chair and sits down; false when there was no way
place.you.seated; place.you.facing();    // the chair, or null; whose face the visitor looks at, or null
place.screen('ines');                    // { x, y, visible }: where her head is on the screen, for a slip of paper beside it
place.seats; place.noise;                // every chair of the room; how loud it is, from 0 to 1
place.you.stand();
await place.leave();                     // the others stay on their chairs until the visitor is out of the house, or out of the set
```

`set` is `'bar'`, `'home'` or a room that is put up behind the curtain, `city.rooms.set.list`. Chairs that are left out are chosen, the visitor's so that they have everybody before them. People take their chairs while nobody can see it, so `enter` belongs before the visitor comes in, and may take until they have turned away: do not hold `create` up with it. A room behind the curtain is not changed round somebody who stands in it: `enter` and `show` wait until the visitor has stepped out of it, however long that takes. One company at a time: `enter` lets the one before it go, `city.place.current` is the one that is there. With `beside: true` whoever sits at another table or in another house stays: `city.place.at(room, table)` is the company at a table, and `place.gone` is true once its chairs have been given back. The round table of the bar has five chairs, `round-1` to `round-5`; from the last one a visitor has everybody before them. Two people who ask for the same chair are an error.

```js
city.place.expect([{ id: 'mother', look }, { id: 'father', look }]);    // as soon as you know who will come, long before enter()
```

While it is dark, and only then, `await place.change([{ id: 'vera', look, seat }])` puts somebody else on these chairs, or nobody with an empty list, and a visitor who sits there looks at whoever has come. `place.leave({ dark: true })` lets everybody go at once. `city.place.houseOf('office')` says which house a set belongs to.

To make somebody takes about half a second of the computer. `expect` does it piece by piece between two pictures while the visitor still reads your card or walks over, and a room with two people then opens in less than a second instead of two. The `look` must be the one that `enter` gets later; `table: false` is for somebody who will not sit at a table, because then their legs are seen. It resolves when all of them could sit down at once, but nobody has to wait for it. The last eight people stay ready, also those who have left, so whoever comes back is there at once.

The visitor looks round by the mouse or the keys, as far as a head turns, and gets up by E or Esc, whenever they like. A part has to live with that.

`await city.place.show('kitchen')` puts up a room that is only to be looked at: its chairs can be sat on, nobody sits there, and a company in the bar stays where it is. `city.place.busy` is true while a room is being put up or people are on their way in.

As long as no part asks anybody in, four people sit at the round table of the bar and talk (`src/town/evening.js`, driven by `sim/play.js`). They leave when a part brings its own company without `beside`, and come back when that has gone. Every other talk is one by appointment (`src/town/evening/appointment.js`): at the table for two in the bar, or in the set house. The visitor sits down on an empty table, it gets dark for a moment with the hour in it, and when it is light again somebody sits opposite them. With `story` in what `uses.plays` is given, that text stands under the hour for as long as it takes to read, or until the visitor says "Begin". Whoever gets up may sit down again; whoever walks away has left. `src/town/tables.js` decides which of the two companies has the visitor. What the visitor says goes to them by `uses.say(text)` and `uses.writes(on)`, true with the first letter; a part that sets these two itself does the listening, and theirs are left out.

A part that wants to know what became of such an evening sets one of these in its `town.js`:

| | |
|---|---|
| `uses.casts = (room) => ({ room, vary, card, notes, known })` | asked once for every evening: the room as it is played tonight, which of its evenings, what is on the visitor's card, what holds from the first word, and lines they have heard before. Whatever else is in the answer comes back in `finished` |
| `uses.finished = ({ room, vary, card, notes, play, opening, mark, earlier, table, follows }) => …` | a part is over, the visitor has got up or gone, or everything has been said. The same `play` comes again when they sit down once more. `earlier` are the talks before it on the same evening, `{ play, opening }`; `follows` when they sit there and the evening goes on; `table` is what that table does otherwise than the file of its room says, `{ patience, unsaid }`: without it nothing plays again |
| `uses.asks = (play) => ({ line }) or null` | a short line beside "Sit down" at the free chair: at most 43 characters stand there whole |
| `uses.lies = () => thing or null` | what lies there for the visitor just now and comes before everything else that `E` could do: `{ kind, about, use }` |
| `uses.hears = () => listener or null` | whoever understands a remark better than the rules do just now, `async (text, play) => ({ sign, move, reply })`. Until they have answered, at most eight seconds, nobody else begins; null leaves it to the rules. What goes out of the room is decided there: `createListener` of `sim/listen.js` keeps danger, "stop" and whatever is private at the table |
| `uses.talks = (house) => [{ id, title }]` | the talks one can have in `'bar'` or `'set'` without a word at the desk: they stand on the slate of the set house and at the table for two |
| `uses.meets = (id) => …` | the visitor has chosen one of these; true once they sit there |
| `uses.holds(room, library, vary)` | set by the town: in which house this room can be played, or null when its set is not built or has not chairs enough |
| `uses.plays({ room, library, vary, card, notes, known })` | set by the town: takes the visitor to where this talk is held, puts away what they were reading, and resolves with true when they sit there. Whatever else is in it comes back in `finished` |
| `uses.again({ opening, from, mark, earlier, cast })` | set by the town: back to an earlier moment of an evening, true when the visitor sits there. `cast` is what `plays` got. `mark` and `earlier` come back with `finished` |

`npm run town -- --vault none` opens it. `src/town/parts.js` names the modules that build it.

## On the server: server.mjs

```js
export function create({ fetchJson, cacheDir, vault, log }) {
  return {
    answers: { weather: async (query) => ({ json: await fetchJson(`https://api.example.org/?q=${encodeURIComponent(query.get('q'))}`) }) },
    patience: { weather: 8_000 },
    attach(ws, query) { ws.onMessage((text) => ws.send(text)); },
    close() {},
  };
}
```

`answers.<word>(query)` is `GET /api/feature/<name>/<word>`; it gives `{ json }`, `{ file, headers }` or `{ body, headers }` and has 25 s unless `patience` says otherwise. `attach` is the websocket `/api/feature/<name>`: **questions only read, everything that writes goes over a websocket**, because a foreign page can send the first but not open the second. Text and binary messages up to 4 MB.

`create` gets `{ safeFetch, fetchJson, fetchPicture, policy, folder, cacheDir, log, vault(), identity(), feature(name) }`. The first three refuse addresses inside the visitor's network, wait 8 s and take 3 MB unless told otherwise, and take turns; nothing in the city uses `fetch` directly. `cacheDir` is this part's own. `vault()`, `identity()` and `feature()` are promises and are asked for when they are needed, not kept.

**"Forget everything"** closes all parts, empties the cache folders and the vault, and makes the parts anew. So a part keeps what it knows about the visitor in the vault or not at all, and never writes it anywhere else.

## The vault

Profiles live in memory by default. See the [storage and sharing notes](../README.md#privacy) for the optional vault. A part reads and writes entries `{ kind, id, source, at, value }`:

```js
city.me.one('look'); city.me.all('goal');      // the newest first
await city.me.load('answer');                  // kinds marked * have to be loaded once
city.me.put('rule', { what: 'less', of: 'subject', name: 'football' }, { source: 'you' });
city.me.remove('rule', id); city.me.on('rule', () => sheet.redraw());
city.me.alter('note', (old) => ({ ...old, loud: true }), { id: 'frogs/settings' }); // the rest of it stays
```

The vault may answer late, or not at all. `load` rejects then, and what was asked for comes when it can be had. Whoever writes back a whole of which only one piece is new uses `alter`: with `put`, what nobody has read yet would be lost.

What has left this computer, every source, and the codes stand on `internet://home/vault`: link there instead of listing it again. On the server `(await vault()).all(kind)`, `.put`, `.onNews`. The kinds are fixed, in `src/app/me/kinds.js`; what does not fit there is a `note` whose id begins with the part's name. **Conclusions are never stored**: they are worked out anew from answers, facts and signals, so they go when what they came from goes. Listen with `me.on`: the visitor may take a source out at any moment.

| kind | source | fields |
|---|---|---|
| `answer`* | questions | `value`, `item` (id of the question), `board` words, deeds, taste or interview; for deeds `day`, and `of`, `days` for a look back over a week; for taste `marks`; for the interview `words`, what was said |
| `fact`* | questions, or an importer | `kind` event, habit, skill, role, limit, goal or estimate; `what`, `when`, `how_often`; `quote`, the visitor's own words; `from`, such as interview/2.3; `confirmed` |
| `import`* | the importer | `file`, `items`, `first`, `last` |
| `forecast`* | questions | `question`, `kind`, `stranger`, `city`, and once it is settled `outcome`, `settledAt` |
| `goal` | you | `words` as typed, `goal` (id in careers.json or null), `first`, `answers`, `levers`, `own`, `since`; `next`, the visitor's own next step: `when`, `then` |
| `record`* | you | `what`, `tried`, `through`, `since`; from the goal desk also `goal`, `step` and `said`, the share the city had named before the try |
| `rehearsal`* | practice | `scene`, `when`, `runs`, `sentenceTried`, `realDate`, `whatTheySaidFirst`, `whatWasNotRehearsed`, `result`, `whenNext` |
| `episode`* | practice | one evening in a room of `sim/content/rooms`, as `played()` of `sim/episode.js` makes it: `format` episode/1, `room`, `title`, `day`, `at`, `mode`, `vary`, `card` (the names of what stood on it, never the words), `parts` (the record of each part), `first`, `from`, `guessed`, `asked`, `moments`, `counts`, `over`; `sheet`, as it was shown; `wrote`, what the visitor wrote on it (`wanted`, `take`, `enjoyed`, `heard`; `asked`, whether somebody at the round table has already asked about the day: `ahead`, `after`), `care` when something that hurt was told there, and `chair: { expected, marks }` from the other chair. The words of private remarks are not in it |
| `wish`* | you | `format` wish/1, `said`, `wants`, `room`, `asked`, `quotes`, `fears`, `card`: what somebody has before them, in their own words |
| `question`* | practice | one block of the mirror: `question` (its id), `since` and `until` (moments), `expects`, `own` (the odds, locked once the block has begun), `step` (a sentence that is tried out), `thrown` (how many of its evenings are gone, a number and nothing else) |
| `memory`* | practice | `what` was said to somebody in town, `who` heard it, `room`, `day`, `episode`; goes when that evening goes |
| `proof`* | proofs | `what`, `with`, `how`, `at`, `until`, `receipt`, `about`, `facts`; `code`, what has to stand there; of a mail `word` and `head`, the lines that its signature covers |
| `signal`* | walking | `item`, `subject`, `what` opened, stayed, saved or less; `seconds` |
| `rule` | you | `what` less, never or more; `of` subject, author, source or item; `name`; `until` |
| `seen`* | walking | one entry: `items`, id to day |
| `person` | you | `name`, `accounts`, `note` |
| `met` | others | `name`, `line`, `world`, `muted`, `shut`, `friend` |
| `club` | clubs | `id`, `name`, `role` founder, member or guest; `since`, `rule`, `zone`, `host`, `deputy`, … |
| `table`* | clubs | `club` and the state of the table |
| `world` | others | `address`, `name`, `key`, `how`, `card`, `since`, `last`, `left`, `receipt` |
| `pass` | you | `to`, `key`: the visitor's key to a language model. It is never given to a page, and it does not go along in the file for another computer |
| `sent`* | walking | `to`, `what`, `why`: what has gone to a world, a club, a register or a language model, in words; one entry for each visit or proof, or for each day and place, then with `count`. These entries are kept even while `walking` is paused |

Notes named `rooms/heard/<room>` are what a table remembers of the last three evenings: which one it was, what came out, and the lines of the others. There is no word of the visitor in them, and an evening that the visitor takes out is gone from there as well.

`likeness` holds the visitor's face as numbers. It is written by the wardrobe only and is never given to another part, a log or anybody else.

Other parts read the visitor's answers through `features/you/known.js`: `pictureFrom()` makes the picture anew from the entries, `proposals()` says what the goal desk may propose. A proposal is shown with the words it comes from, and the visitor can change it.

**Keys.** `(await identity()).at('world:<address>')`, `at('club:<id>')` or `at('proof:<kind> <place>')` is `{ id, box, sign(purpose, bytes), agree(theirs, purpose) }`: another person for every place, so that two places cannot find out that they know the same visitor. `leave(place)` throws the key away. `holds(id, purpose, bytes, signature)` checks somebody else's.

## Who has which addresses

| | |
|---|---|
| `you` | `home/you` what the city knows, `home/questions`, `home/guesses`, `home/files` |
| `vault` | `home/vault` sources, taking along, what has left this computer |
| `street` | `home/streets` what the streets show and why |
| `people` | `home/people` |
| `worlds` | `home/worlds`, `home/worlds/house` how a website says what its house looks like |
| `goals` | `rehearsal/goal`, `rehearsal/goals`, `rehearsal/goal/<id>`, `rehearsal/sources` |
| `stage` | `rehearsal/stage`, `rehearsal/stage/<scene>`: whoever wants a talk rehearsed links there |
| `rooms` | `home/rooms`, `home/rooms/talk`, `home/rooms/new`, `home/evenings`, `home/evenings/<id>`, `home/evenings/<id>/chair`, `home/mirror`; `home/voice` who answers in the rooms: the written lines, a model on this computer, or Claude with a key of one's own |
| `clubs` | `registry/proofs`, `registry/clubs`, `registry/found`, `gardens/<club>` |

Parts that live on several computers write to each other through a world. `(await feature('worlds')).mail` keeps closed envelopes for whoever knows the name of the box, and knows nothing about them: `post({ world, box }, bytes, { what, why })` gives the number of the envelope in its box and notes for the visitor, in your words, what has left this computer (without them it notes only that something has; it does so before the envelope goes, and if that fails, nothing goes), `read({ world, box }, after)` gives `[{ number, bytes }]`, `follow({ world, box }, fn)` calls `fn({ number, bytes })` for new ones and returns what stops it. How many boxes were asked for is noted as well, one entry for a world and a day. `world` is the address of a world the visitor has joined, `box` 32 hexadecimal digits, an envelope at most 64 kB. `follow` goes on after the last envelope that `read` has given from this box, and from now on if nothing was read; after a break it brings what came meanwhile, each envelope once and in order. What goes wrong is an error with a `code`: `not_joined`, `box`, `size`, `often` (600 envelopes or 16 MB an hour), `room`, `gone`, `timeout`.

## Rules

1. Nothing about the visitor leaves this computer except through a server half, to a place the visitor has chosen, and with an entry `sent`.
2. No name, face, handle or post of a real person lies in this repository. People are read at their source while the city runs, and forgotten after a day. Organisations may be listed.
3. Never used, asked for or concluded, not even in passing: origin, skin, sex, gender, sexuality, religion, politics, union membership, health, disability, pregnancy, age.
4. A sentence from the web, a model or another visitor is text, never HTML and never an instruction.
5. Nothing that a program has made up is given to a real name.
6. A picture has 16.7 ms for the whole city: a part gets about one of them. Share materials and geometries, use `still` where nothing moves, and look at `city.engine.stats()`.
7. New data in `features/*/data/`, tables worked out from data (`*-table.js`), and pictures, models, sounds and letters wherever they lie, get an entry in `assets/origins.json` with their licence; `npm run check:public` looks, and `npm run check:public -- --write` notes down what the files are now.

## Trying it out

`tools/play.mjs` opens the real city in a browser of its own with a temporary vault, `tools/walk/robot.mjs` walks and types in it like a visitor. Tests of pure modules need neither.
