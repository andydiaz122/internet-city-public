# How the web plugs into the city

The city is a page served by a small program on the visitor's own computer. That program (Node 22, no packages) looks up
sites, takes pictures of pages, streams the ones that refuse to be framed, reads public feeds and connects visitors.

    npm start  ->  node server/main.mjs --open  ->  http://127.0.0.1:4646/?door=<word>  ->  http://127.0.0.1:4646
    npm run app  ->  node server/app.mjs  ->  the same city in a window of its own, in which every site runs live (see "The app")

## The three ways a site can appear (`via`)
- `live`: the site allows framing. The real page runs in a frame behind the canvas and shows through the shop window.
- `stream`: the site refuses frames. A private headless Chrome on this computer opens it; its picture is shown and
  clicks, scrolling and typing are passed on. Separate throwaway profile, no saved logins. A page that begins with a robot check is not
  loaded, and one that shows it later is left at once: the visitor reads why and gets the way to their own browser.
- `outside`: the site refuses frames and also refuses an automated browser (x.com, nytimes.com, reddit.com), or needs a
  login. The door opens it in the visitor's normal browser. We never try to look like something we are not, never solve
  or avoid robot checks, never proxy pages to strip their framing rules, and never read pages of X, Instagram, TikTok or Reddit for data.

Before a page is opened, its window shows a still picture of it (`/api/shot`), so a street of closed shops still looks alive.
Only one heavy page runs live at a time.

## From an address to a building
1. `readAddress(text)` says what somebody typed. Whatever is written like an address (`scheme://`, `192.168.0.1`, `nas:5000`, anything
   with a password) never becomes words for a search engine, even if it cannot be opened: it may name a machine at home. The
   server refuses it with a sentence. Plain words are looked up with Bing, whose page is a building like any other ("Search").
2. A new address is asked about **quickly**: `/api/site?url=…&quick=yes` does not wait for the private browser's verdict, which can take
   twelve seconds. The answer then says `via: 'stream', unsure: true`. The building rises at once; `contents.certain(info)` asks again
   patiently, and `travel` corrects the window if the verdict was no. Its page may load while the building still rises
   (`pane.hidden`), but nothing is shown before it stands.
3. Every slow answer in `src/app/travel.js` passes through `still(…)`. If the visitor has meanwhile asked for something else, the
   older wish ends there with `OVERTAKEN` and changes nothing.

## Programs on this computer
`localhost:3000`, `127.0.0.1:8765/page` or `http://[::]:8000/`, typed by the visitor, is another program on this computer (`isProgram(url)`, intent `local`). It has a
garage on Localhost Lane, and the program runs behind its roller door. The usual ports (3000, 5173, 8000, 8080, 8501, 8888) have theirs from the start;
its door goes up when somebody knocks, because the city never looks for programs by itself. The city's own ports (4646, 4647 and the one it runs on) are home.
- **Our server never reads such a program.** `/api/local?port=` opens a connection, closes it again and says whether anybody answered (`server/listens.mjs`).
  Everything else is between the program and the visitor's browser, which keeps sites apart from each other. `urlPolicy.mjs` knows no exception.
- **Only the visitor leads there.** A mere address can make a program do things (`localhost:3000/delete?id=1`), and the city loads pages before anybody asks for them. So a
  link on a page, a sheet or a post, and an address after `#`, never open one; the note says that its address can be typed. Exceptions: the visitor's own list
  of houses, and a program that opens a page of its own.
- Its window shows a paper from the street. Before somebody steps inside, `knock` asks whether the program still answers; if not, the paper says so and offers to try again.
- Many programs forbid frames for pages with an `X-Frame-Options` or `frame-ancestors` header. In a browser tab Chrome then says so in the window; in the app they open.

## Where links lead
- A link in the same window stays in the same window, as in every browser. A link that wants a **new window** leads to its own building
  (`opened` from a frame of the app or from the private browser), and "Back" leads from there to the page as it was left (`inside.from`).
  The private browser only tells where such a link leads; the page with the link stays as it is. What a form sends to a new window cannot
  be told as an address, so its answer comes in the same page.
- **A door shows its page as the visitor left it. A typed address shows that address**, also when its page had moved on (`toFront` in travel.js).
- `whereTo(link)` takes the counter out of Bing's result links. `houseOf(url)` knows second addresses (twitter.com, youtu.be, www., m.).
- `meaning(link, sheet)` is for links on our own sheets whose address says too little: the network's name leads to the network's page about
  this post, a Mastodon author to a house. `follow(link, meaning(link, sheet))` goes there.
- A small window a page opens for a sign-in (`new_popup`, app only) lies on the page as a sheet with its host name and "Close".

## Who has the keyboard
A framed page can call `focus()` at any time, and then the city would hear no key any more. Three rules together prevent that (`src/web/pages.js`):
- A page nobody is in is `inert`: Tab and screen readers pass it by. (Chrome still lets its scripts take the keyboard.)
- `allow` ends with `focus-without-user-activation 'none'`: a page nobody has touched cannot take the keyboard. After the last click in it that right
  lasts about five seconds.
- A page that has the keyboard all the same although nobody is in it becomes a picture again until somebody steps inside (`noThieves`).
Whoever steps inside has not used the page yet, so Escape still leads out, and `/`, `?` and Tab still belong to the city. The first click in the page or
any other key hands the keyboard over (`pages.takeKeys`). From then on the page's keys are its own and the city hears none, not even Escape. That is why
"Step outside" always stands outside the page. The key that hands over is lost to a framed page: the browser sends it to whoever had the keyboard when it went
down, and nobody can type into a page of another site. A streamed page loses nothing.

## Pictures in the windows
A page keeps its colours in the street. Everything in the picture goes through the film curve of `src/engine/grade.js`, so a still is first put through its
inverse (`ungrade`): white paper is 88 % bright (`PAPER`), and the change from the still to the running page is hardly seen. Whoever changes `EXPOSURE`
looks at `src/lab/pages.lab.js` again. A post shorter than its sheet has its year printed below it (`src/web/yearBelow.js`), on the still and on the running page at the same spot. While somebody reads the post its frame is narrower, its lines break elsewhere, and X's frame says how tall it has become (`tall` in `onInfo`): then the year makes room or goes.
What counts as a finished page is decided in `server/localBrowser/settle.mjs`: a curtain (a loader, a progress bar, a canvas that covers half the window) gets
up to 16 more seconds, and a page on which nothing is found is empty only if a small picture of it is almost one colour. Pictures of old copies at the
Internet Archive are kept for 90 days, because they do not change; all others for a day. When the Archive answers "too many requests", nobody asks it for ten minutes.

A window asks for its picture when somebody comes near (`/api/shot`). If that fails for a reason that may pass (`PASSING` in pages.js: busy, timeout, a closing browser …) it
asks again after 20, 60 and 180 seconds. Other reasons are final. Our own papers have a `version()`: when it changes, their picture is made again.

## When a page does not come
The words of the failure hang in the window, with the ways that are left: "Try again" for what may pass, "Open this page in your browser" where the site itself has
decided (`contents.troubled`). A content may name another one to hang instead: `otherwise` (the search does: Bing in a frame when the private browser is turned away).

## Pages that rest
A page somebody has used stays open when they step outside, at most five (`LEFT_OPEN`), the oldest is closed first. It rests out of sight and
costs nothing: `view.rest(true)` moves an `<iframe>` completely outside the visible area, because only then does Chrome stop its drawing, and hides
a `<controlledframe>`. A page of the private browser stands still there. Three can be alive at once; a fourth takes the place of the one that has rested longest, and
after half an hour a page is put away. Whoever comes back to such a page gets it afresh, at the address where it was. An `<iframe>` cannot be silenced, so it is kept only while the visitor stays within earshot (14 m), and only if it is
`heavy`: a 3D world of its own, known from the directory or found by `watchSpeed`. While a heavy page is used the city itself stops drawing
(`engine.resting`) and keeps its clock.

## The app
`npm run app` opens the city as an Isolated Web App in the installed Chrome, with a profile of its own. There `ANY_SITE` (src/web/frame.js) is true and
every site fills a `<controlledframe>`, a browser view of its own.
- It needs Chrome's developer switches and may stop working with an update of Chrome. Nothing else depends on it.
- The files come through `server/app/door.mjs`: a second port that answers only Chrome's own loader (no Origin, no navigation, GET) and hands out the city's
  page, a manifest without camera, microphone and location, and `/outside?url=`, which opens http(s) addresses in the usual browser.
- A program can write whatever that loader writes. So on a Mac the door also asks the system, once for each connection, which program is at the other end
  (`server/app/caller.mjs`, with `lsof`), and lets in only the Chrome with the window's own profile and the helpers it has started. Whoever cannot be identified
  is refused. There is never more than one look at a time, and it answers for all connections that were waiting when it began, so a crowd of strangers neither keeps
  the computer busy nor holds up the window. A look took about 30 ms on a busy computer (median, with two small programs in place of Chrome).
  **On other systems this check is missing**, and the terminal says so: while the window is open there, any program that poses as it can read the answers of the
  city and make it forget everything.
- That loader sends neither cookies nor POST. Everything under `/api/` is therefore a GET, and websockets are admitted by the window's own origin.
- Chrome's rules for such apps forbid inline scripts, `eval`, `innerHTML` and workers without a Trusted Types policy. Keep it that way in the whole city.
- Controlled Frame would let us put scripts into any page, also where the visitor is signed in. **We never do.** No `executeScript`, `addContentScripts`,
  `insertCSS`, `setUserAgentOverride`. The city reads addresses, goes back and forth, and takes one picture for the window, which stays in memory.
- Logins stay in the app's own profile (`persist:city`). "Forget everything" empties it (`forgetSites()`).

## Forgetting
"Forget everything" clears the page's own memory, takes the added houses down, empties the app's cookie jar and asks `/api/forget`: the server drops its answers, empties
`.cache/`, ends the private browser with its cookies (`parts.renew`; the next question starts it afresh) and writes down a new secret for the city's own cookie
(`changeDoorSecret`): whoever has heard the old one stays outside from the next start on. The city that is open keeps its own. Then every open page is loaded again. What framed sites have
stored in the visitor's own Chrome belongs to that browser; the city cannot reach it.

## When the program is started again
A city with a vault keeps the secret of its cookie too (see "Security rules"), so a page that is still open simply goes on. With `--vault none` and `demo`, and after
"Forget everything", the next start has a new one. Then the page is turned away with a 403 without words, and `ask` in `src/web/api.js` says which address lets it in
again: asking for the start page brings no session any more. `renew` asks for its head, which only counts the time of the cookie anew. A websocket does not say why it
was turned away; the line to the other visitors and the pages of the private browser therefore do that before every try after the first.

## Other people
The server speaks first (`ready`), then the page says `hello`. Everything that comes is cleaned by the rules in `src/web/presence/rules.js`, which the page applies as well.
`say` and `wave` return `{ok, message}`; `onNote(fn({code: 'lost'|'back'|'full', message}))` tells what a visitor should know about the line; `onJoin(fn(person, already))`
says whether somebody was here before us; `state` is `connecting`, `open`, `waiting` or `closed`.

## Security rules
- Listens on 127.0.0.1, and at the same port of [::1], where every browser gets a 403: "localhost" leads there first, and another account that listened there would hear
  the word of whoever writes the address with that name. A port that somebody else has at one of the two is left to them (`server/port.mjs`). Every request must carry
  `Host: 127.0.0.1:<port>`; `localhost` is refused like any other name. Every `/api/` request and websocket needs the session cookie (random,
  `HttpOnly; SameSite=Strict`), and a same-origin `Origin` or `Sec-Fetch-Site: same-origin`. Everything else gets 403 without detail.
- 127.0.0.1 belongs to every account and every program of the computer, so the start page gives the cookie only to whoever knows the word: 128 random bits, new at
  every start, at the end of the address that is printed (`/?door=<word>`). The right word is answered with a 303 to the same address without it, and with the cookie.
  With the cookie `/` gives the page and renews it. With neither it gives a 403 and a page without a script that says how to get in. On a Mac the address goes to
  the browser through the input of `osascript`, because every account can read with which words a program was started; on Linux `xdg-open` shows it there for a moment.
- A city with a vault writes two files beside the key of the vault, where only the visitor's account can read (`server/doorKeys.mjs`): `door.cookie`, the secret of the
  cookie for the next start, and `door-<port>.word`, the word and the secret of the city that is open. So the same browser is let in for 180 days after the last visit,
  and a second `npm start` can open the city that is there already. The second file goes when the city closes; "Forget everything" puts a new secret into the first.
  A secret from a place where another account could write is not taken, and the folder is shut to the others. `--vault none` and `demo` write nothing down.
  `start()` gets the folder from outside (`doorFolder`); without it nothing is read or written.
- A second start leads the browser only to a city that answers the word with the secret from that file. Whatever else says at that port that it is the city may be
  another account's, or a stranger that waits for the cookie, so no address is printed for it.
- Cookies belong to a host and not to a port. A program on another port of 127.0.0.1 that the visitor opens in the same browser is sent the city's cookie, and so is
  one that takes the city's port while the city is closed. With it that program can ask the city for everything, also after later starts, until the secret is changed.
  Nothing here protects against that, nor against a program under the visitor's own name.
- `server/urlPolicy.mjs` checks every address before anything opens it: http or https, no user info, ports 80 and 443 only,
  at most 2048 characters, no control characters, no IP literals, no localhost names, and after DNS lookup no private,
  loopback, link-local, carrier, multicast or reserved address (v4 and v6), and none in a network this computer is part of (with v6 the /56 around its own address, because a home has several nets). The checked IP is the one connected to. Redirects are
  followed by hand, at most 5, each one checked again. Time limit 8 s, size limit 3 MB for pages.
  The facts about a site are read from the first megabyte (`firstPart`). A site whose certificate is expired, self-signed or somebody else's is not opened (`unproven`).
- The private Chrome reaches the internet only through `server/policyProxy.mjs`, a proxy on 127.0.0.1 that applies the same policy to
  every connection (pages, pictures, sockets, redirects) and connects to the address it checked. Loopback goes through it too, and is refused.
  Chrome is driven over a pipe (`--remote-debugging-pipe`), never over an open port, and downloads, dialogs, device access and pop-up windows are off.
- Frames never get camera, microphone, location or payment. `allow="autoplay *; fullscreen *; gamepad *; encrypted-media *; picture-in-picture *; clipboard-write *; accelerometer *; gyroscope *"`,
  sandbox without `allow-top-navigation`.
- Nothing about the visitor or this project is sent to any site: plain User-Agent, no contact details. No keys are used.
- Text from the web is shown with textContent or drawn on a canvas, never inserted as HTML.
- Cached pictures and feeds live in `.cache/` (gitignored), at most 500 MB, oldest removed first.

## Server modules
| file | exports |
|---|---|
| server/main.mjs | starts everything; `start({port, vault, doorFolder}) -> {url, entry, cookie, port, already, kept, close()}`; `entry`: the address with the word; `cookie`: `name=secret`, for programs that need no browser; `already`: something at that address says it is the city, and `entry` and `cookie` are null unless it is the one `doorFolder` knows; `kept`: the next start will know the cookie |
| server/security.mjs | the word and the session cookie, host and origin checks, response headers |
| server/doorKeys.mjs | the secret of the cookie, and what opens the city that is running, as files beside the key of the vault |
| server/port.mjs | finds a port that is free at 127.0.0.1 and at [::1], or the city that is open there |
| server/websocket.mjs | DONE. `accept(req, socket, head, {maxMessage}) -> {send(string or Buffer), onMessage(fn(data, isBinary)), onClose(fn(code)), close(code, reason), buffered, open}`; nothing is read before `onMessage` was called, and an error in a listener closes only its own line |
| server/urlPolicy.mjs | DONE. `checkUrl(text) -> URL` (throws `PolicyError` with `code`), `resolvePublic(host) -> {address, family}`, `isPublicAddress(address)` |
| server/fetch.mjs | DONE. `safeFetch(url, {timeout, maxBytes, firstPart, headers, redirects, headersOnly}) -> {status, headers, url, body}`, `fetchJson(url, options)`; throws `FetchError` with `code` |
| server/siteInfo.mjs | `siteInfo(url, {quick}) -> SiteInfo` |
| server/archive.mjs | `createArchive({fetchJson, cache}) -> {copy(url, year) -> {url, date, year}}`: the Internet Archive's copy closest to the middle of a year |
| server/app.mjs, server/app/ | the city as an app: `startApp({port, door, folder, say, show})`, `removeApp()`; `door.mjs`, `caller.mjs` (which program is at the other end), `chrome.mjs` |
| server/policyProxy.mjs | `createPolicyProxy({checkUrl, resolvePublic}) -> Promise<{port, close()}>`: the private browser's only way out |
| server/localBrowser.mjs | `createLocalBrowser({checkUrl, resolvePublic, cacheDir, idle?, rest?, log?}) -> {shot({url,width,height}) -> {file, contentHeight, title}, probe(url) -> {ok, reason, message, title}, attach(ws, {url,width,height}), pid, close()}`; `cacheDir` is the folder of the pictures, `idle` ms until a Chrome nobody needs ends, `rest` ms until an unused page is put away |
| server/feeds/index.mjs | `createFeeds({fetchJson, safeFetch, cacheDir, policy}) -> {feed(source, params) -> {posts}, post(url) -> Post, profile(of) -> Profile}` |
| server/images.mjs | `createImages({safeFetch, cacheDir}) -> {get(url) -> {type, body}}`: PNG, JPEG, GIF, WebP, AVIF only, checked by their first bytes, at most 6 MB |
| server/presence.mjs | `createPresence() -> {attach(ws), close()}` |
| server/listens.mjs | `listens(port) -> Promise<boolean>` |

## Routes
- `GET /` the city; `/assets/*`, `/dist/*` files
- `GET /api/site?url=&quick=yes` SiteInfo; `quick` as described above
- `GET /api/shot?url=&w=&h=` JPEG (cached, 1 day); header `x-content-height`: how tall the page's content is in CSS pixels
- `GET /api/feed/<source>?limit=&of=` `{posts: Post[]}` for bluesky, hackernews, mastodon; `of` is one person's posts instead of the general feed
- `GET /api/archive?url=&year=` `{url, date, year}`
- `GET /api/post?url=` Post
- `GET /api/profile?of=` Profile (`x:jack`, `bluesky:bsky.app`, `mastodon:Gargron@mastodon.social`, `github:torvalds`)
- `GET /api/local?port=` `{answers: boolean}`; `GET /api/forget` `{ok: true}`
- `GET /api/image?url=` one picture (avatars, post pictures, site icons), so that a canvas may use it
- `WS /api/stream?url=&w=&h=`; `WS /api/presence`
Errors are JSON `{error: {code, message}}` with a message a visitor can read.

## Shapes
```
SiteInfo { url, host, title, name, description, via: 'live'|'stream'|'outside', reason, colour: '#rrggbb'|null, icon: url|null, status,
           unsure?: true }                 // name: what the site calls itself, for the sign; unsure: only after a quick question
Post     { id, source: 'x'|'bluesky'|'hackernews'|'mastodon', url, author: {name, handle, url, avatar|null}, text, time (ISO)|null,
           counts: {likes?, reposts?, replies?, points?}, links: [{url, text}], images: [{url, alt, width?, height?}],
           embed: {url, width}|null,       // embed: official frame of the post (X)
           lang?, title?, card?: {url, title, description, image}, quote?: Post, note?, cut?: true }
           // each only when there is something to say. title: the beginning of the text when that is a heading; card: the page a post
           // announces; note: a sentence of ours about what this sheet cannot show; cut: the network gave only the beginning.
           // links[].at: where the words of the link stand in the text; images[].film: true for the still of a film
Profile  { id, source, name, handle, url, avatar|null, banner|null, bio, counts: {followers?, following?, posts?}, links: [{url,text}], posts: Post[], note? }
Content  { url, title, via, element?, picture?, address?, year?, years?, waiting?, waits?, heavy?, referrer?, otherwise?, yearBelow? }   // what hangs in a window: src/web/pages.js
```
A `time` may be a day without a clock time ("2006-03-21"); it is then shown as that day everywhere on earth. GitHub counts are `stars` and `forks`.
Real posts and profiles only ever come from official public interfaces: X through `publish.twitter.com/oembed` and
`platform.twitter.com/embed/Tweet.html`, Bluesky through `public.api.bsky.app` / `api.bsky.app`, Hacker News through its Firebase interface,
Mastodon through its public interface, GitHub through `api.github.com`. We never write posts for real people.

## Client modules
| file | exports |
|---|---|
| src/web/address.js | `readAddress(text) -> Intent`: what somebody typed in the address bar means; `houseOf(url)`, `isProgram(url)`, `whereTo(link)`, `meaning(link, sheet)` |
| src/web/api.js | `site(url, {quick})`, `archive(url, year)`, `outside(url)` (app only), `listens(url)`, `forget()`, `shot(url,{width,height}) -> {bitmap, contentHeight}`, `imageUrl(url)`, `feed(source, params)`, `post(url)`, `profile(of)`, `socket(path)`, `renew()`; errors are `ApiError` with `code` and a readable `message` |
| src/web/timeline.js | `TIMELINE`: the real posts that stand on The Timeline, `[{ year, date, url }]`, each checked with the official interface |
| src/web/stream.js | `createStream({url, width, height}) -> {element, ready, keeps, info, onInfo(fn), setActive(on), navigate(url), back(), forward(), reload(), resize(width, height), rest(on), picture(), close()}`: like a frame, but the page is a picture from the private browser. `info` also has `link` (under the pointer), `blocked` and, once, `opened` |
| src/web/frame.js | `createFrame({url, title, referrer, waiting}) -> {element, ready, keeps, info, onInfo(fn), setActive(on), navigate(url), back(), reload(), rest(on), picture(), close()}`: `<iframe>` in a browser, `<controlledframe>` in the app |
| src/web/cards.js | `cardElement(post, {onLink}) -> HTMLElement`, `drawCard(post, {width, height}) -> Promise<HTMLCanvasElement>`, `profileElement(profile, {onLink})`, `drawProfile(profile, {width, height})` |
| src/web/presence.js | `createPresence({connect, name, look}) -> {people: Map, me, state, move(place), say(text), wave(), rename(name), dress(look), onJoin(fn), onLeave(fn), onSay(fn), onWave(fn), onNote(fn), close()}`: `connect(path, again)` |
| src/people/visitors.js | `createVisitors({presence, camera, terrain}) -> {group, update(dt, t), near(position, distance), close()}`: the other visitors as figures with names and speech |
| src/audio/index.js | `createSound() -> {start(), update({position, heading, place, speed, inside}), step(surface, speed), play(name, {position, volume}), set({on, volume})}` |
| src/ui/index.js | see INTERFACE.md |
| src/web/pages.js | every window: `addPane({kind, matrix, width, height})`, `setContent(pane, content)` for what usually hangs there, `hang(pane, content)` for a guest and `hang(pane, null)` for its end |
| src/web/sites.js | the directory: 40 sites with their way in, `copy` for shops that keep an old copy, `heavy` for 3D worlds, `reason` where a site stays shut |
| src/app/travel.js | going, stepping in and out, back, years, new buildings. `src/app/contents.js` decides what hangs in a window, `src/app/posts.js` what hangs in the street |

Intent: `{kind:'site', url, id?}`, `{kind:'profile', source, handle}`, `{kind:'post', url}`, `{kind:'place', id, year?, at?}`, `{kind:'local', url}`, `{kind:'search', query}`.
