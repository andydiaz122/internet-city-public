// What Robin Vale, who does not exist, has done with other people who do not exist either (npm start -- --vault demo).
// Addresses under .example belong to nobody, so "Go in" finds nobody there. A world to try is started by hand, see README.md.
import { createIdentity } from '../../server/vault/identity.mjs';
import { signed } from './protocol.js';

const DAY = 86_400_000;
/** Somebody with a key of their own, made up on the spot. */
function invented() { let kept = null; return createIdentity({ one: () => kept, put: ({ value }) => { kept = value; return true; } }).at('invented'); }

export function demo(now) {
  const day = (ago) => new Date(now - ago * DAY).toISOString(), corner = 'wss://corner.example', harbour = 'wss://harbour.example', keeper = invented(), robin = invented();
  const look = { hair: 'curls', topStyle: 'coat', bottomStyle: 'chinos', glasses: 'round' }, receipt = signed(keeper, 'receipt', { what: 'forgotten', world: keeper.id, name: 'The Invented Harbour', id: robin.id, at: now - 9 * DAY, days: 30 });
  const met = (name, line, value) => ({ kind: 'met', id: invented().id, source: 'others', value: { name, line, world: corner, muted: false, shut: false, friend: false, ...value } });
  return [
    { kind: 'world', id: corner, source: 'others', value: { address: corner, name: 'The Invented Corner', key: invented().id, since: day(40), last: day(2), how: 'walk', card: { name: 'Robin', look, line: 'Looks at doors for a living' } } },
    { kind: 'world', id: harbour, source: 'others', value: { address: harbour, name: 'The Invented Harbour', key: keeper.id, since: day(60), last: day(9), how: 'walk', card: { name: 'R.', look, line: '' }, left: day(9), receipt: { ...receipt, at: day(9), days: 30 } } },
    met('Invented Juno', 'Knows every bench', { friend: true }),
    met('Invented Moss', 'Explains everything twice', { muted: true }),
    met('Invented Tilda', '', { shut: true }),
    { kind: 'sent', id: 'world/invented', source: 'walking', value: { to: `The Invented Corner (${corner})`, what: 'Your internet address and your card: the name Robin, your figure and clothes, the sentence "Looks at doors for a living". Also that you know one person there and have shut the door on one. Then where you walk, and 4 things you said', why: 'You went in' } },
  ];
}
