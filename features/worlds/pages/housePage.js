// internet://home/worlds/house: for somebody who has a website. They say what its house should look like, and get the file that says so.
// Nothing of it is kept or sent: it is a sheet to write on and a text to copy.
import { GOODS, LIMITS, MATERIALS, PATH, paint, readHouse } from '../house.js';

export const ADDRESS = 'internet://home/worlds/house';
const BUILT_OF = { brick: 'Brick', painted: 'Painted plaster', stone: 'Stone', iron: 'Cast iron', steel: 'Steel and glass', warehouse: 'A brick warehouse' };
const EXAMPLE = { name: 'The Invented Bakery', line: 'Bread that nobody has baked', material: 'brick', colour: '#8a5f4b', awning: '#2f5d50', window: 'bread', links: 'The Invented Mill https://mill.example', stall: 'Rye loaf, two pounds https://bakery.example/rye\nRolls' };

/** "The Invented Mill https://mill.example" -> { name, url } */
const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => { const [, name, url] = /^(.*?)\s*(https?:\/\/\S+)?$/.exec(line); return { name, ...(url && { url }) }; });

/** @param {object} city see docs/FEATURES.md  @param {{copy?:(text:string)=>Promise<void>}} o */
export function createHousePage(city, { copy = async (text) => navigator.clipboard.writeText(text) } = {}) {
  let draft = {}, news = '';
  const set = (more) => { draft = { ...draft, ...more }; news = ''; sheet.redraw(); };
  /** What is typed, in the words of the file, and then what a city makes of it: so nobody copies something that would not be read. */
  function file() {
    const { links = '', stall = '', awning = '', ...rest } = draft, none = /^none$/i.test(awning.trim());
    const said = lines(links), things = lines(stall), house = readHouse({ ...rest, awning: none ? false : awning, links: said, stall: things });
    const lost = [said.length > LIMITS.links && `Only the first ${LIMITS.links} houses are read.`, things.length > LIMITS.stall && `Only the first ${LIMITS.stall} things are read.`,
      said.slice(0, LIMITS.links).length > (house?.links?.length ?? 0) && 'A house you point to needs a name and an address that begins with https://.',
      things.some(({ url }, i) => url && i < LIMITS.stall && !house?.stall?.some((thing) => thing.url && thing.name === things[i].name.slice(0, LIMITS.name))) && 'An address behind a thing has to begin with https://.'].filter(Boolean);
    return { house, lost, text: house && JSON.stringify(house, null, 2) };
  }
  const colour = (k, label, key, hint) => k.field({ label, value: draft[key] ?? '', placeholder: EXAMPLE[key], most: 9, hint, onInput: (text) => set({ [key]: text }) });
  /** What became of a colour, if it is not the one that was asked for. */
  function toned(k, key, house) {
    const asked = (draft[key] ?? '').trim();
    if (!asked || /^none$/i.test(asked)) return null;
    if (!paint(asked)) return k.small(`"${asked}" is not a colour this page can read. It takes # and six digits or letters from a to f.`);
    return house[key] !== asked.toLowerCase() && k.small(`${asked} is louder, darker or brighter than the houses here. It becomes ${house[key]}.`);
  }

  const sheet = city.sheet({
    title: 'A house for your website', address: ADDRESS,
    draw(k) {
      const { house, lost, text } = file(), pick = (label, key, options, hint) => k.choice({ label, hint, options, value: draft[key] ?? null, onPick: (id) => set({ [key]: id }) });
      return [
        k.large('Every website that somebody opens in this city gets a house. If one of them is yours, you can say what its house looks like.'),
        k.p('You put one small file on your website. A city that builds your house asks for it and reads it as plain text. Whatever it does not say, the city makes up, as it does for everybody else.'),
        k.columns([
          k.heading('Your house'),
          k.field({ label: 'Name over the door', value: draft.name ?? '', placeholder: EXAMPLE.name, most: LIMITS.name, onInput: (name) => set({ name }) }),
          k.field({ label: 'One line about it', value: draft.line ?? '', placeholder: EXAMPLE.line, most: LIMITS.line, onInput: (line) => set({ line }) }),
          pick('Built of', 'material', Object.keys(MATERIALS).map((id) => ({ id, name: BUILT_OF[id] }))),
          colour(k, 'Colour of the front', 'colour', 'As on the web: # and six digits.'), house && toned(k, 'colour', house),
          colour(k, 'Colour of the awning', 'awning', 'The woodwork round the window takes it too. Write none for a house without an awning.'), house && toned(k, 'awning', house),
          pick('In the window', 'window', Object.keys(GOODS).map((id) => ({ id, name: id.charAt(0).toUpperCase() + id.slice(1) }))),
          k.field({ label: 'Houses you point to', lines: 3, value: draft.links ?? '', placeholder: EXAMPLE.links, hint: `A name and an https address, one to a line, ${LIMITS.links} at most.`, onInput: (links) => set({ links }) }),
          k.field({ label: 'Things for a stall', lines: 3, value: draft.stall ?? '', placeholder: EXAMPLE.stall, hint: `One to a line, ${LIMITS.stall} at most. An https address behind it if there is one.`, onInput: (stall) => set({ stall }) }),
          k.list([k.link('Fill in an example', () => { draft = { ...EXAMPLE }; news = ''; sheet.redraw(); }), Object.keys(draft).length > 0 && k.link('Empty the sheet', () => { draft = {}; news = ''; sheet.redraw(); })].filter(Boolean)),
        ], [
          k.heading('Your file'),
          text ? [k.quote(text), ...lost.map((sentence) => k.small(sentence)), k.p(k.link('Copy it', () => copy(text).then(() => { news = 'It is copied.'; }, () => { news = 'The browser does not let this page copy. Select the text and copy it yourself.'; }).then(() => sheet.redraw()))), k.news(news)]
            : k.p(k.quiet('It is written here while you fill in the sheet.')),
          k.heading('Where it goes'),
          k.p('Put it on your website under this address, without a login before it:'), k.quote(`https://your-website.example${PATH}`),
          k.p(`Then type the address of your website into the line at the top. The house is built when it is opened for the first time; one that stands already stays as it is. A file may have ${LIMITS.bytes / 1024} kB.`),
          k.p('So far this city uses the name, the line, the material, the colours and the window. It reads the houses you point to and the things for a stall, but does not show them yet.'),
          k.heading('What you learn from it'),
          k.p('A city that looks for the file asks your website like any other visitor: you see an internet address, but not whose city it is or what they do in it.'),
        ]),
      ].flat();
    },
  });
  return { sheet, file, fill: set };
}
