# The interface of the city

The city replaces the browser window. Almost everything a browser does happens in the street: a page opens by stepping
through a door, "back" is stepping outside, a door you have used has a purple step instead of a blue one, an address you
type becomes a building, every door has a blue line on the pavement that starts at the compass on the square and ends at its step,
with the address written before it as the underlined word, and turns purple once you have been there. What is left for the screen itself
is one line of text and a few slips of paper.

## Look
Unstyled HTML, typeset with great care. The world is rich, so the text on top of it is the plainest thing the web ever
had: Times on white, links underlined in `#0000EE`, visited links `#551A8B`, `<hr>`, `<kbd>`, real tables. It must feel
like a decision, not like a missing stylesheet: exact spacing, one text size and one small size, real typographic quotes and dashes,
numbers that line up, generous margins, and slips of paper that sit quietly in the late afternoon light.
- Font: `"Times New Roman", Times, serif`. Fixed-width only for typed addresses: `Courier, monospace` is allowed there.
- Paper: `#fff`, ink `#000`, second ink `#555`. Square corners. A hairline or a very small soft shadow so the paper lifts off the
  world. No blur, no glass, no gradients, no pills, no coloured panels, no icons where a word is short enough, no emoji.
- Blue means: you can go there or do this. Nothing else is blue. Every action is a link, not a button shape (use real
  `<button>` elements styled as links, so keyboards and screen readers work).
- Motion: short (120 to 200 ms), only opacity and transform, none when the visitor prefers reduced motion.
- Words: plain and short, in the voice of a calm sign. "Step inside", "Step outside", "Go", "Look around". Never "Error 403";
  say what happened and what can be done: "x.com does not let other pages show it. Open it in your browser."
- Nothing may cover the middle of the picture while you walk. While walking you see one address line at the top and, only when
  you face something, one line at the bottom left, exactly where browsers used to show where a link goes.

## Parts
1. **Address line** (top centre). Shows where you stand as an address, e.g. `internet://square`, `internet://timeline/2023`,
   `https://bikearoundnyc.com` when you are in its doorway. `/` or Cmd+K (Ctrl+K) or a click turns it into a text field with suggestions
   under it: matching sites of the city (name, address, line), places, "Go to <address>" for anything that looks like one, the
   person behind an `@handle`, and for plain words "Look up … in the library" (Wikipedia) and "Search the web for …". A year ("2012") is a
   place on The Timeline, and the city's own addresses (`internet://timeline/2012`, `internet://.com/45`) lead where they say. So do those of the small town
   (`internet://town/bar`): there one walks to the house, and from the big city they lead to the town. Arrow keys, Enter, Esc.
   Enter with nothing chosen does what the first row says: that is what `readAddress(text)` (src/web/address.js) makes of the text, but where that is
   only a search and the name or address of something in the city begins with these letters ("wikip"), it is that, with the search below it. Ranking happens on every key and must feel instant.
2. **Facing line** (bottom left). `E  Step inside  Bike Around NYC — bikearoundnyc.com`. For a post also the links in it, each one a link.
3. **Page line**: when a page is open, the address line belongs to the page: its address, "Step outside", "Back", "Fill the window",
   "Open in your browser", and for old pages a year dial (a row of years from 1996 to today). It must be impossible to get stuck: once a
   framed page has the keyboard, our page receives no keys at all, so "Step outside" is always visible, large enough to hit, and
   outside the page's rectangle.
   Back walks through the page's own history first, then through what hung in this window before, then to the building the visitor came from.
   Escape goes one step back at a time: first an open slip, then the filled window, then the page. A key that is held down counts once.
   In a small window (narrower than 700 or lower than 480 pixels) a page fills the window from the start.
   A page that is known to take long says so on itself ("This page is slow today. It may still be on its way."), and the note goes when the page is there.
4. **Map** (M): a printed paper map of the city, drawn from `city.lots`: streets, every building as its true footprint, names of
   sites set like a real map, the square, the trees, the painted lines in blue and purple, your position as an arrow, other people,
   visited doors purple, unvisited blue outlines, empty lots dotted. Click a building: "Walk there" / "Go there now". This is a chance to make something beautiful.
5. **Wardrobe** (C): how you look. `choices` is a plain object: every key is a group, every group a list of either `{id, name}` or `'#hex'`
   colours; draw whatever keys there are. The world shows the real figure beside the slip while it is open, so the slip stays on one side.
   Also the visitor's name. Changes apply at once.
6. **Talk** (T): one text field; what people say appears as a few lines that fade, newest at the bottom, bottom left above the facing line.
   Where people sit with the visitor and listen, the field lies there all the time and says who waits for an answer. T or a click takes it up, Enter says
   what stands there and leaves the field open for the next sentence; Enter in an empty field, or Escape, gives the keys back.
7. **Notes**: short messages from the city, at most two at a time, optionally with one action.
8. **Help** (H or ?): the keys, on one slip. On the first visit the most important ones appear as one line and go away as soon as they were used.
9. **Card**: a slip at the side for whom or what somebody has before them: a poster, a figure, a gate, a talk on the stage. What stands on it comes from
   the parts in `features/`. One at a time. As long as there is something to write in on it, no letter is taken for a key of the city.
10. **The others**: whoever is really in the city and cannot be made out in the picture has a slip with their name at its edge: "Robin, 40 m →". At most
   three, the nearest first. Black, because there is nothing to click. `ui.people([{ id, name, x, z, shows? }], { camera, you })`.
11. **Settings**: sound, picture quality (three words, not numbers), reduced motion, "Forget everything" (visited doors, buildings you added).

## Code
`src/ui/index.js` and your own files beside it, `src/ui/style.css` (imported as text and put in one `<style>` element). No framework.
```js
const ui = createInterface({ root, sites, city: { lots, arms, square, street, trees: [{ x, z }], pace }, choices, look, name, actions, first, touch })
```
`root` covers the window above the canvas and lets pointer events through except on your own elements. `pace` (metres a second, for the scale of the
map) may be left out. `first`: show the first words, for somebody who has never been here; in a place without a map they go by themselves after ten seconds. `touch`: words to tap instead of keys; without it the
kind of pointer decides.

The world tells the interface (cheap to call every frame; compare before touching the page):
```
ui.here({ address, place, within })                 where you stand; within: in a house, so nobody has to be told how one steps inside
ui.facing(null | { kind: 'door'|'desk'|'post'|'person'|'mirror'|'sign', verb, title, line, address, via, links: [{ url, text, visited } | { act, text }], near })
                                                     near: false when the mouse only points at it from afar; then it is a line to read. 1 to 9 choose a link;
                                                     one with `act` goes nowhere but asks the thing itself to do something: actions.act(act)
ui.inside(null | { address, title, via: 'live'|'stream', state: 'loading'|'ready'|'failed', message, canGoBack, year: number|null, years: [from, to]|null, filled })
ui.you({ x, z, heading })    ui.people([{ id, name, x, z }])
ui.town({ visited: [lotId], built: [{ lot: lotId, url, title, intent }], line: [{ x, z }]|null, web: [{ lot: lotId, points: [{ x, z }] }] })
                                                     intent: where a house of a person leads; line: a way to set in bold; web: the painted lines
ui.heard({ name, text, mine })                       in a place without a map only the last sentence lies there, for six seconds: one looks at people there, not at paper
ui.listeners(null | { to })                          people who sit with the visitor and hear what is said; to: the name of whoever waits for an answer, or null
ui.tell(text, { action: { label, run }, stay })
ui.settings({ sound: boolean, quality: 'low'|'medium'|'high', calm: boolean })
ui.look(look)    ui.name(text)
// Optional face controls below are used only in the interface demo.
ui.face({ busy, worn, lines, photos: [{ src, width, yaw, eyes: [x, y], mouth: [x, y] }], changed, groups: [{ name, sliders: [{ id, words, from, to, step, value, own }] }]|null })
                                                     the visitor's own face. busy: words while photos are read, or ''; lines: what is wrong with them;
                                                     changed: somebody has corrected it; groups: the sliders, once actions.face('correct', true) has asked for them;
                                                     own: where the photos have put it; a photo may be one from the side: yaw < 0 where the nose points to the left in it, and the mouth is said straight below the eyes
ui.beside(null | { x, y, width, height, tall, eyes }) where the photo hangs that the figure is compared with, in pixels: tall from the eyes to the mouth, eyes how far down
ui.card(sheet.card | null)                            lays a card at the side, see src/web/sheet.js; null takes it away
ui.pages(whose, [{ name, line, address }])           pages of a part that the address line can suggest
ui.show(on)                                          hides everything (during the opening)
ui.open('address'|'map'|'wardrobe'|'talk'|'help'|'settings', { text, forget })    ui.close()    ui.panel (name or null)
ui.room -> { top, bottom, right }                    pixels of the window that the interface needs at its edges
ui.typing                                            true while keys belong to the interface
ui.touch                                             true where it is used with fingers: then no keys are named
ui.key(event) -> boolean                             the world offers every keydown here first; true = handled
```
The interface asks the world:
```
actions.go(intent, { walk }) -> Promise<{ ok, message }>     Intent as returned by readAddress (a place may have `year` or `at`); walk: on foot instead of at once
actions.use()  act(id)  leave()  back()  reload()  fill(on)  year(number|null)  outside(url)
actions.say(text)  wave()  look(look)  name(text)  wardrobe(on)  setting(name, value)  forget()
actions.writes(on)                                           only while somebody listens (ui.listeners): the visitor has begun to write, or nothing stands there any more
actions.face('read', files)  face('correct', on)  face('slide', { id, value })  face('undo')  face('off')
actions.face('head', { turned, photo } | null)               only the head, turned by so many degrees, beside a photo or alone; null: the whole figure again
```
Every action may fail; a returned `message` is shown as a note.
`say` and `wave` may be `ok` and still have a message ("Nobody else is in the city right now.").
A text field outside the interface counts as part of a page: letters typed there never open a slip.
