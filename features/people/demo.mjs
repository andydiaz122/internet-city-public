// Two organisations and two persons that do not exist, for the vault of an invented visitor and for pictures. Nobody on the network is asked about them.
const DAY = 864e5;
const someone = (handle, name, organisation, fields, about, posts, now, claimed = false) => ({
  kind: 'person', source: 'you', id: `invented:${handle}`, value: { name, accounts: [{ network: 'invented', handle }], fields, note: 'Invented for the demonstration. This profile does not exist.', profile: { organisation, claimed, about, posts: posts.map(([days, text]) => ({ time: new Date(now - days * DAY).toISOString(), text })) } },
});
/** @param {number} now @returns {object[]} entries for the vault */
export const demo = (now = Date.now()) => [
  someone('lantern.museum', 'Invented Museum of Lanterns', true, ['history', 'museums'], 'An invented museum. It does not exist, and neither do its lanterns.', [
    [1, 'A lighthouse lamp turns so slowly because it floats in a bath of mercury. One finger is enough to move two tonnes of glass.'],
    [3, 'Why do old street lanterns have a crossbar? It is where the lamplighter leaned his ladder.'],
    [6, 'Our oldest lantern is made of horn, not glass. The word was once written lanthorn, and some say that is why.'],
  ], now),
  someone('slow.trains', 'Invented Society for Slow Trains', true, ['travel', 'history'], 'An invented society of people who are in no hurry.', [
    [2, 'The slowest express in the world takes eight hours for 291 kilometres. Nobody on board seems to mind.'],
    [4, 'A timetable is a promise with numbers in it.'],
    [9, 'Most railway clocks stop for a second and a half at every full minute, so that all of them jump together.'],
  ], now),
  someone('ada.example', 'Ada Example', false, ['space'], 'Invented. Looks at the sky and writes down what it does.', [
    [1, 'Venus was so bright this week that a neighbour asked me whether it was a drone.'],
    [2, 'The Moon moves away from us by about the width of a thumbnail every six months.'],
    [5, 'I have looked at Saturn a hundred times and it still looks like a sticker on the lens.'],
  ], now),
  someone('tom.placeholder', 'Tom Placeholder', false, ['language'], 'Invented. Collects words that nobody needs.', [
    [2, 'The day after tomorrow once had a word of its own in English. It was overmorrow, and we let it go.'],
    [7, 'Every language has a word for the noise a dog makes, and no two dogs agree.'],
  ], now, true),
];
