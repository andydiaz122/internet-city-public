# Other people

The city is a program on one's own computer, so nobody else is in it. A **world** is a small meeting place that anybody can run. It passes on where people walk and what they say, keeps closed envelopes for clubs, and knows of a visitor only what they show it: a card with a name, one sentence and how their figure looks, and whom of the people they met there they keep as a friend or have shut out. The page talks only to its own server; that one talks to the world. To every world the visitor is another person, with another key.

In the city: `internet://home/worlds`, or the book on the stand in front of your own house. What it looks like when somebody is there: go in twice, from two cities, or let invented people in as shown below.

## Run a world

Node 22 or newer, and the folder of the city. No packages, no accounts, no database.

    node features/worlds/world.mjs --name "The Corner"

It listens on 127.0.0.1, port 8790, and on nothing else. So the address `127.0.0.1:8790` works in the city on the same computer, and nobody else can come in. To have somebody there while you try it:

    node features/worlds/tools/crowd.mjs --stay 4

Four invented people walk round the square until you press Ctrl+C. (Five with a card from one address are let in. More: start the world with `--per-address 50`.)

| | |
|---|---|
| `--port 8790` | where it listens, always on 127.0.0.1 |
| `--name "…"` | what cities show, 40 letters |
| `--folder …` | where its own key and the envelopes lie; `~/.internet-city-world` unless you say otherwise |
| `--proxies 1` | how many programs stand before it, see below |
| `--per-address 5` | how many from one internet address: so many people with a card, as many who only look, and as many mailboxes of clubs |
| `--most 1000` | how many people at once, with those who only look and the mailboxes of the clubs |

## Let others in

Cities go into a world only over a closed line, `wss://`, on the usual port 443, and only to public addresses. So you need a computer that is on the internet, a name that leads to it, and a program with a certificate in front of the world. With Caddy, which gets the certificate by itself, this is the whole Caddyfile:

    city.example {
        reverse_proxy 127.0.0.1:8790
    }

and the world is started with `--proxies 1`. That matters: without it everybody seems to come from the same address, and the sixth visitor with a card is turned away. With nginx, the block for the name needs these lines:

    location / {
        proxy_pass http://127.0.0.1:8790;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 120s;
        access_log off;
    }

The world writes no log of who was there. The program in front of it may, unless you tell it not to (`access_log off`; Caddy keeps none unless asked).

Tried so far: a small TLS program written for the purpose, on one computer. Neither Caddy nor nginx has been tried with it, and neither has a world on the open internet.

Whoever opens the address in a browser gets a page that says what this world keeps and how to come in. Keep `key.json` in the folder: cities remember the key and refuse to send anything when another one answers.

## What it keeps, and what it could see

It keeps its own key and the envelopes, up to 30 days, 1,000 in a box, 64 kB each, 2 GB in all. Cards, places, words and the doors that people have shut are in its memory while they are there. The friends somebody names when they come in are used once, to choose a street, and then dropped. For an hour it also remembers, in memory alone, how many envelopes a key and an address have left, and for as many seconds as `--per-address` says that somebody has come in with a card from an address, because the limits below need both. Whoever runs a world sees the internet addresses of its visitors, as with every website, and could change the program. That is why the city asks before a card goes out, and says so.

The visitor finds in their own city what has gone to a world (`internet://home/vault`, "What has left this computer"): each visit, with the number of friends and shut doors that went along; each day on which it was only asked who is there; each signed "forget me"; and for each day how many boxes of envelopes were asked for. Cards, shut doors, envelopes and a "forget me" are written down before they go, and if that fails, they do not go. The list goes on while a source is paused. That somebody was only asked is written down right after, because before that nobody knows whether anybody is there.

Limits: 40 people share a street, 8 of these seats are kept for friends of those inside. What is said is heard within 12 metres. For each visitor 2 sentences a second, a wave a second, 600 envelopes or 16 MB an hour; for an address five times that. Whoever sends nonsense or too much is put out.

From one address, people with a card, people who only look and the mailboxes of clubs do not take each other's places. When more want to look on from there than may, the one who has looked longest makes room and is told so. Somebody with a card is never put out for another. As many come in with a card at once as may be there together from one address, then one a second, because a whole street is told of everybody who comes and goes. How many look on it is told six times a second at most.

A line that says nothing has 4 seconds, and a limit of its own: 200 from one address, 1,000 in all. When there are more, the oldest of them gives way, so nobody is turned away because of them. Measured on 23 and 24 December 2026 on one computer, with other programs running:

| what somebody tries | what comes of it |
|---|---|
| 1,220 lines that say nothing, from one address, up to 1,000 a second | 200 are held; five visitors from the same address who say hello in the middle of it all get in, in 0.1 to 0.9 seconds; about 15 kB for each line |
| 530 lines from seven addresses, each with an unfinished message of 98 kB | 79 MB, and nothing is left of it 5 seconds later |
| to ask for a full box 300 times and never read an answer | 8 MB; the next answer is made only when the last is on its way, and after 30 seconds the line ends |
| "are you there?" without end | 100 answers, then the line ends |
| 3,000 people who only look, from one address, all within a second, whether they stay or go | somebody in the street is told a number, 2 to 5 times in all |
| to come in with a card and go again, 60 times a second, 25 seconds long | somebody in the street hears of 29 of these 1,500 visits, and stays. Without the limit their own city hung up after 6 seconds, because the world said too much |

What this does not stop:

- Somebody with many addresses. Thirty that come and go at the same moment still empty a street; twenty did not.
- One program at an address that others share, such as a school or a mobile network. Five keys of its own cost it nothing, and with them it keeps everybody else there from going in with a card, or their clubs from their mailboxes, for as long as it stays. One that comes in with a card and goes again without end does the same with a single key: it uses up what may come in from there, and of eight others with a card who tried meanwhile none got in. They can still look on; but if it looks on again and again, it puts them out again and again. `--per-address` helps many honest people behind one address, not against such a program.

## What it costs

Made-up visitors, all of them walking all the time, on the computer the world runs on (Apple silicon, Node 22, 23 December 2026). `node features/worlds/tools/crowd.mjs` prints this table; it takes about a minute.

| people | bytes a second to each visitor | processor of the world, % of one core | from step to picture, ms: half / 95 of 100 | memory, MB |
|---:|---:|---:|---:|---:|
| 40 | 1365 | 1.4 | 140 / 150 | 66 |
| 200 | 1551 | 2.3 | 140 / 150 | 80 |
| 600 | 1583 | 5.6 | 140 / 150 | 102 |

The delay is almost all intention: everybody is drawn 150 ms late, so that a bundle of steps that comes a little later leaves no gap. The way through the internet comes on top. Other programs were running on that computer at the same time, so take the processor time as a rough number.

600 people are 19 streets, not one: a visitor sees at most 39 others. More in one street would need seats that are numbered for each reader anew, which nothing here does.

## A house for a website

Whoever has a website can say what its house looks like, with one small file at `/.well-known/internet-city.json` on that website. `internet://home/worlds/house` writes it while one fills in a sheet. This is all it can hold, and all of it is optional:

    {
      "name": "The Invented Bakery",            over the door, 40 letters
      "line": "Bread that nobody has baked",    90 letters
      "material": "brick",                      brick, painted, stone, iron, steel, warehouse
      "colour": "#8a5f4b",                      of the front
      "awning": "#2f5d50",                      and the woodwork; false for none
      "window": "bread",                        books, paper, newspapers, pictures, maps, toys, records, bicycles, computers, phones, clothes, glasses, bread, groceries, chess
      "links": [{ "name": "The Invented Mill", "url": "https://mill.example/" }],                     8 other houses
      "stall": [{ "name": "Rye loaf", "line": "Two pounds", "url": "https://bakery.example/rye" }]    12 things
    }

The city asks for it once a day, when it reads the page of a website for which it needs a house: 8 kB, 2.5 seconds, no redirects, and not if the website has refused the page. `house.js` takes each field by itself and leaves out what does not fit. A colour that is louder, darker or brighter than the houses in the street is toned down. Links and the stall are read and passed on (`info.house.links`, `info.house.stall`), but nothing in the city shows them yet.

## For other parts of the city

Parts that live on several computers write to each other through a world (docs/FEATURES.md):

    const { mail } = await feature('worlds');
    const number = await mail.post({ world, box }, bytes, { what, why });
    const letters = await mail.read({ world, box }, after);          // [{ number, bytes }], oldest first
    const stop = mail.follow({ world, box }, ({ number, bytes }) => …);

`follow` begins after the last envelope that `read` has given, so nothing falls between the two; without a `read` it begins with now. After a break it delivers what came meanwhile, each envelope once. What goes wrong is thrown with a `code`: `not_joined`, `box`, `size`, `often`, `room`, `gone`, `timeout`, or what the line says. A world that has left out an envelope cannot be told from one that never got it: whoever needs to know numbers their own messages inside the envelope.

## Where things are

| | |
|---|---|
| `world.mjs`, `world/` | the world: its door, its streets, its boxes, its page |
| `server.mjs`, `city/` | the city's own server: the line to a world, the visit, the mailbox |
| `page.js`, `pages/`, `book.js` | what the visitor sees |
| `house.js` | the file in which a website says what its house looks like |
| `protocol.js`, `packets.js`, `near.js` | what goes over the line |
| `tools/crowd.mjs` | made-up visitors |
