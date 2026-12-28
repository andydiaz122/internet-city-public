# Building the Internet City: rules for everyone who makes a piece of it

The city is a browser. Sites are buildings, links are doors, posts stand on the street, profiles are houses.
The visitor walks through it in third person at late-afternoon sun in autumn. The minimum quality bar is
https://bikenyc.netlify.app/ ; reference pictures are listed at the end. Look at them before you start and
again before you say you are done.

## Ownership
Edit only the files your task names. Everything else is read-only: if you need a change in a shared file, say so in
your final report. New helper files go next to your own file (for example `src/world/facades/cornices.js`).
Never edit `assets/surfaces/*` or `src/materials/recipes/*` files that are not yours. No downloads, no new packages.

## Frames and units
- Metres. x east, y up, z south. The roadway is y = 0; sidewalks and the square are y = 0.15.
- A building's own frame: origin at the middle of its front on the paving, front plane z = 0, street on +z, the
  building goes back to z = -depth. Seen from the street, +x is to the right. The same rule holds for furniture:
  +z is its front.
- Shop floor: y 0 to `GROUND_FLOOR` (4.2). The facade kit takes over at 4.2 and goes to `totalHeight(spec)`.
- Sidewalk: from the kerb at 5.7 m to the building line at 10 m from the middle of the street. Keep 7.4 to 9.4 free for walking.
- `src/world/plan.js` is the map, `src/world/placement.js` says where every tree, lamp and van stands.

## Making geometry
`src/geometry/shapes.js`: `box` (with `bevel`), `moulding` (sweep a profile), `wallWithOpenings` (real holes with
deep sides, square or arched), `tube`, `turned`, and `Mesher` for anything else. uv is in METRES everywhere, so
brick is the same size on every wall. Add your own shapes in your own folder if these do not fit.

`src/geometry/batch.js`: `batch.add(materialName, geometry, { x, y, z, rx, ry, rz, s, tint, grime })`. Everything ends
up merged into one mesh per material per street chunk. So: use few material names, vary with `tint`, `grime` and uv
offset. `tint` is linear colour: always `linear('#hex')`. `batch.at({x,y,z,ry})` gives the same batch in a moved frame.
Reuse geometries (cache them at module level); the same city is always built from the same seed (`ctx.rng`, `random(seed)`),
never `Math.random()`.

Repeated moving or very detailed things (trees, people) use their own InstancedMesh.

## Materials
`materials.get(name)`. Names that exist (see `assets/surfaces/*/surface.json`):
- walls: brick (neutral, tint sets the brick colour, mortar keeps its own), brick_red, brick_painted (tint = paint),
  limestone, brownstone, stucco (tint), stone_trim, concrete
- wood, metal, cloth: wood_painted (tint), wood_varnished, metal_painted (tint), iron, brass, steel, copper_patina, fabric (tint)
- ground: asphalt, sidewalk, granite, cobble, brick_paving, paving_stone, soil, grass, road_paint, roof
- special shaders live in `src/materials/recipes/<topic>.js` as `export default { name(kit) { return material } }`; `kit`
  has `standard(options)`, `load(url)`, `noise`, `clouds(metres)`, `paint`, `grime`.
Paint-like surfaces are near white, so the tint IS the paint colour. `grime` 0..1 adds dirt; use it under sills, at the
foot of walls, on ledges.
- signs and lettering: `ctx.signs.add(batch, {width, height, x, y, z, ry, lit}, (g, w, h) => {...})` draws with a 2D canvas
  (units are centimetres). Use fonts that ship with macOS (Gill Sans, Futura, Didot, Bodoni 72, Copperplate, Rockwell,
  Avenir Next, Optima, American Typewriter, SignPainter, Snell Roundhand, DIN Condensed...). Choose the face that shop would choose.

## Pieces you may call
- `addPlants(batch, {kind:'windowbox'|'pot'|'planter'|'hedge'|'ivy', length, height, width, size, seed, x, y, z, ry})` from
  `src/world/plants.js` (a plain stand-in until the tree builder finishes; call it, do not copy it).

## Colour law
`#0000EE`, the blue of an unvisited link, is reserved for things you can enter or follow: door steps, enamel address
plates, the lines and words on the pavement. Nothing decorative may use it.

## The web on the pavement
`src/world/web.js` paints a line from the compass on the square to every door, and before the door the site's address, which the line
underlines. The lines of a street lie in the middle of the road, those of the farthest doors innermost, so none crosses another; empty lots
have their place among them already. They need the sidewalk free from 7.35 to 9.4 m, and a gap of 0.8 m between trees, benches and lamps
within 3 m of each door. `tests/web.test.mjs` says so when a new piece of furniture stands in the way.

## The two quarters
Localhost Lane ends at the gate of **The Rehearsal** (a studio lot), .org Street at the arch of **The Walled Gardens** with **The Registry** behind them.
Where their walls, gates, stage, tables and pages are stands in `src/world/quarters/plan.js`, which the server reads as well; `rehearsal.js` and `gardens.js`
build them with the pieces of `kit.js` (`wall`, `pier`, `block`). Everything lies level with the paving. The plan keeps people out of the outer walls
(`openQuarter`), everything inside needs a `block(x, z, w, d, { top })`; with a `top` the camera keeps clear of it too.
`city.panes` names the places where a page can hang: `goal`, `branches`, `sign`, `registry`, `garden-1` … `garden-6`.
`ways.add(footprint)` returns a function that takes the footprint out again: that is how the gate of a garden opens.
Trees with `wild: true` stand in the grass, without a pit. `tests/quarters.test.mjs` walks into every garden.

## Walking past things
Whatever stands on the ground needs a footprint, or people walk through it (`obstacles` of its builder, collected in `src/world/ways.js`; grid 0.5 m, a body is
0.64 m wide). Somebody who holds W is led round it: `ways.round(p, dx, dz, ahead)` gives the shortest way past on either side, at most 2 m aside in the
streets and 0.7 m on the square, or null where there is none. The way of the hand stays as it was (`walker.course`), so the camera does not swing.
`src/player/sight.js` knows what is tall enough to stand between the camera and the visitor (trunks, lamps, poster cases, cars, vans …).
A new kind of tall thing goes there as well; otherwise the camera ends up behind it. `npm run walk -- posts` runs along a whole sidewalk.

## Taste
- Real depth: window reveals, projecting sills, cornices that throw shadows. No facade may read as a flat texture.
- Variation with a reason: age, repairs, a replaced window, one lit lamp. Not random noise.
- Nothing floats, nothing intersects, nothing is perfectly clean or perfectly new.
- Jokes about the internet are welcome when they are small, dry and look like real street objects.
- Names of real companies appear as plain text only. Never copy a logo. Never invent posts, quotes or reviews by real people.

## Budgets (whole city, 60 frames a second at 2560x1440 on an M4 Pro)
Row building: facade up to 14k triangles, ground floor up to 9k. Landmarks up to 40k. All trees together up to 1.2M on
screen. A person up to 6k, the hero up to 40k. A lamp 3k, a van 12k. Everything opaque unless it must be glass.

## What stands still is recorded
Whatever never moves is described to the graphics chip once and played back in every frame (`src/engine/replay.js`). A group takes part when its
builder returns it as `still`. In such a group a mesh must never move, change its material, or be hidden with `visible = false` (the shadow of the whole city
walks the scene by that flag). A number in a shader that changes from picture to picture needs `.setGroup(renderGroup)`, otherwise the recording keeps its first
value. Additions to a street record their part again by themselves. The recorder overrides inner functions of three.js 0.187.0: that version is
pinned, and before it changes `npm run same` has to pass. It holds the world still in eight situations, draws it both ways and compares the pixels.

## Sharpness gives way before the frame rate
`src/engine/sharpness.js` lowers the inner resolution in steps when frames take longer than 19.5 ms for four seconds. Never fix slowness by
making a picture smaller elsewhere; find out where the time goes with `npm run speed -- --what`, alone, with no other program drawing.

## Looking at your work
`node tools/lab.mjs src/world/yourthing.lab.js --sheet` renders every view the lab file names, in the real engine and light,
into `docs/shots/lab/<name>/`, and prints browser errors. Useful: `--view name`, `--cam x,y,z --look x,y,z --fov n --name n`,
`--size 1920x1080`, `--perf`. Then open the picture with the Read tool and judge it like an art director who wants to
reject it. Render at eye height (1.7 m) from the sidewalk, close (1 to 2 m), across the street, and from 40 m away.
`node tools/lab.mjs src/lab/city.lab.js --query part=block --sheet --out docs/shots/lab/<yourname>-block` shows your piece in the
street among the others' work in progress (if somebody's file is briefly broken, wait a minute and retry).
Renders queue for the graphics chip; waiting a little is normal. Never start more than one render at a time.

`node tools/mirror.mjs --invent "takes back 60 of 100 when doubted, 25 otherwise" --plays 20` shows the page of the mirror for an
invented visitor; `--prove` counts how often it says something wrong about visitors with whom nothing is the matter.

The public build draws the visitor and residents in `src/people/hero.js` and passers-by in `src/people/crowd/bodies.js`. The town sets clothing and mannerisms in `src/town/figures/looks.js`. Check the poses with `node --test tests/publicHero.test.mjs tests/crowd.test.mjs`.
