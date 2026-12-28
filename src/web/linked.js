// Which of the city's own sites link to each other. Read once from their front pages; the wires between the houses (world/wires.js) hang by it.
// Never asked: x.com, reddit.com, youtube.com, nytimes.com, stackoverflow.com, lichess.org, slowroads.io and the six old copies. Some of
// them are the other end of a link all the same.
export const LINKED = {
  read: '2026-12-23',
  pairs: [
    ['xkcd', 'x'], ['xkcd', 'nytimes'], ['weather', 'openstreetmap'], ['hackernews', 'github'], ['arena', 'x'], ['nyan', 'x'], ['arxiv', 'github'], ['arxiv', 'youtube'],
    ['bruno', 'threejs'], ['bruno', 'x'], ['bruno', 'github'], ['bruno', 'youtube'], ['threejs', 'github'], ['threejs', 'stackoverflow'], ['threejs', 'x'], ['threejs', 'youtube'],
    ['threejs', 'messenger'], ['threejs', 'slowroads'], ['nullschool', 'youtube'], ['nullschool', 'wikipedia'], ['mdn', 'github'], ['mdn', 'x'], ['nasa', 'x'], ['nasa', 'youtube'],
    ['pixels', 'x'], ['github', 'youtube'], ['poolsuite', 'x'], ['poolsuite', 'arena'], ['spotify', 'x'],
  ],
};
