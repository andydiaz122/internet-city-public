// The example in the brief: right in its form, and over in less than a minute, as the brief says. It goes through the same
// check as any other answer (a test does that), so what a stranger copies from it is right.
export const EXAMPLE = Object.freeze({
  room: {
    format: 'room/1', id: 'the-ladder', title: 'The ladder', invented: true, purpose: 'ask', about: 'A neighbour has had your ladder for a year.',
    you: { role: 'whoever lent it', task: 'Ask for your ladder.' }, place: { set: 'home', hour: 18 }, people: ['bram'],
    cast: { 'his-ladder': { neighbour: 'bram' } }, parts: [{ webs: ['his-ladder'], begins: 'his-ladder' }], tense: true,
    toSay: [{ heard: 'his-ladder/give-it-back', is: 'that you want the ladder back' }],
    vary: [{ id: 'bad-day', title: 'He has had a bad day', unwanted: true, set: { 'temper.bram': { touchy: 0.7, talk: -0.4 } } }],
  },
  webs: [{
    format: 'web/1', id: 'his-ladder', title: 'A borrowed ladder', language: 'en', invented: true, it: ['ladder'], cast: { neighbour: { life: 'bram', is: 'has borrowed it', they: 'he' } },
    heard: [
      { id: 'give-it-back', act: 'request', means: 'asks for the ladder', like: ['Can I have my ladder back?', 'I need the ladder again.', 'Please return it this week.'] },
      { id: 'a-year', act: 'tell', means: 'says how long it has been', like: ["You've had it for a year.", 'That was last spring.', 'It has been twelve months.'] },
    ],
    points: [
      { id: 'the-noise', who: 'neighbour', to: 'you', first: true, says: ["You're here about the noise."], thinks: 'Or about the ladder.' },
      { id: 'the-roof', who: 'neighbour', to: 'you', act: 'dodge', re: ['you:give-it-back'], says: ["I'm in the middle of the roof with it."], again: ['The roof, as I said.'], asked: { when: 'When it stops raining. So, in May.', more: ["I've done four rows. It took two of us to hold it.", { says: "There were two of us then. She holds other people's ladders now.", depth: 1, mood: 'soft' }] } },
      { id: 'counting', who: 'neighbour', to: 'you', act: 'object', re: ['you:a-year'], says: ["You've been counting."], thinks: 'So have I.' },
      { id: 'which-day', who: 'neighbour', to: 'you', act: 'ask', asks: true, own: ['the-roof', 'counting'], says: ['Which day do you need it?'] },
      { id: 'saturday', who: 'neighbour', to: 'you', act: 'agree', re: ['@answer:which-day'], says: ['Then come at nine, and bring gloves.'] },
      { id: 'the-gutter', who: 'neighbour', to: 'you', opens: true, says: ['Your gutter hangs, by the way. I can see it from up there.'] },
      { id: 'his-view', who: 'neighbour', to: 'you', re: ['@view'], says: ['A ladder belongs to whoever is standing on it.'], mood: 'joke' },
      { id: 'rain', who: 'neighbour', to: 'you', act: 'close', closes: true, ends: true, says: ["It's starting again. I have to cover the hole."] },
    ],
  }],
  lives: [{
    format: 'life/1', id: 'bram', name: 'Bram', invented: true, adult: true, age: 52, they: 'he', is: 'lives next door', temper: { kind: 0.1, touchy: 0.4, talk: 0.2 },
    lines: { doubts: ['Is that so?', 'Since when?'], neutral: ['Right.'], helps: ['Spit it out, I have wet shoes.'], 'said-no': ['I said no.'] },
  }],
});

const flat = (value) => (Array.isArray(value) ? `[${value.map(flat).join(', ')}]` : value && typeof value === 'object' ? `{${Object.entries(value).map(([key, inner]) => `"${key}": ${flat(inner)}`).join(', ')}}` : JSON.stringify(value));
/** JSON with one point in each line: as short as it gets while somebody can still read it. */
export function printed({ room, webs, lives }) {
  const web = ({ heard, points, ...rest }) => `${flat(rest).slice(0, -1)},\n "heard": [\n  ${heard.map(flat).join(',\n  ')}],\n "points": [\n  ${points.map(flat).join(',\n  ')}]}`;
  return `{"room": ${flat(room)},\n"webs": [${webs.map(web).join(',\n')}],\n"lives": [${lives.map(flat).join(',\n')}]}`;
}
