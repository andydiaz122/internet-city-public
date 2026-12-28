// The card in words, and what goes along with it: exactly what a world gets of a visitor, so that nobody has to guess it before they say yes.
import { CHOICES, whole } from '../../src/people/outfit.js';

const nameOf = (part, id) => CHOICES[part]?.find?.((c) => c.id === id)?.name?.toLowerCase() ?? '';
/** "Hoodie, jeans, short hair, round glasses" */
export function clothesIn(look) {
  const { topStyle, bottomStyle, hair, beard, glasses, hat } = whole(look);
  const words = [nameOf('topStyle', topStyle), nameOf('bottomStyle', bottomStyle), hair === 'none' ? 'no hair' : `${nameOf('hair', hair)}${/^(short|long|swept back)$/.test(nameOf('hair', hair)) ? ' hair' : ''}`, beard === 'none' ? '' : nameOf('beard', beard), glasses === 'none' ? '' : `${nameOf('glasses', glasses)} glasses`, hat === 'none' ? '' : nameOf('hat', hat)].filter(Boolean).join(', ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
/** Do the others see something else than the visitor does? */
export const sameLook = (a, b) => { const [one, two] = [whole(a), whole(b)]; return Object.keys(one).every((part) => one[part] === two[part]); };
export const dayOf = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const timeOf = (iso) => `${dayOf(iso)}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
const SMALL = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
/** "Three people are" */
export const peopleAre = (n) => (n === 0 ? 'Nobody is' : n === 1 ? 'One person is' : `${SMALL[n] || n} people are`);
/** @param {boolean} [others] is there anybody with a card as well? */
export const lookOn = (n, others = true) => (n === 1 ? `${others ? 'One more looks' : 'Somebody looks'} on without a card.` : `${SMALL[n] || n} ${others ? 'more ' : ''}look on without a card.`);
const some = (n) => (n === 1 ? 'one' : String(n)), folk = (n) => (n === 1 ? 'one person' : `${n} people`);
/** Whom the visitor knows in a world, of which it gets the keys: "that you know 2 people there and have shut the door on one"; '' for nobody.
 *  @param {{friends:number, shut:number}} counts  @param {boolean} [reasons]  also what the world needs it for */
export function alongIn({ friends, shut }, reasons = false) {
  const know = friends && `that you know ${folk(friends)} there${reasons ? ', so that it puts you in the same street' : ''}`;
  const doors = shut && `${friends && !reasons ? '' : 'that you '}have shut the door on ${friends ? some(shut) : `${folk(shut)} there`}${reasons ? ', so that it keeps you apart' : ''}`;
  return [know, doors].filter(Boolean).join(reasons ? ', and ' : ' and ');
}
