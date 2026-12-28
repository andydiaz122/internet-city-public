// What a page tells of a play: one row for everything that somebody at the table would have heard or seen. A row is never
// changed later, so whoever has the page read out hears each of them once.
import { VISITOR } from '../../sim/table.js';

export const listed = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** The ways in which the word is free for the visitor. The guess at the door counts them, so nobody may have to see a face for it. */
const OPENINGS = {
  'asked you': (name) => `${name} looks at you and waits.`,
  'asked all': (name) => `${name} looks round the table.`,
  glance: (name) => `${name} looks at you.`,
};
const DEEDS = { 'sits-down': 'You sit down.', 'gets-up': 'You get up.', laughs: 'You laugh.', nods: 'You nod.' };
/** A pause that somebody would feel. When a remark is passed over the others go on at once, and there is nothing to tell. */
const PAUSES = new Set(['nobody starts', 'moment']);
/** The words of a private remark are not kept, so after the page was loaded again they are not there. */
const NOT_KEPT = 'Something private. Its words were not kept.';

const TELLS = {
  line: ({ who, text }, { name }) => ({ kind: who === VISITOR ? 'yours' : 'says', name: name(who), text: text ?? NOT_KEPT }),
  reaction: ({ who, text }, { name }) => ({ kind: 'throws-in', name: name(who), text }),
  laugh: ({ who }, { name }) => ({ kind: 'seen', text: `${listed(who.map(name))} ${who.length > 1 ? 'laugh' : 'laughs'}.` }),
  opening: ({ why, who }, { name, alone }) => (OPENINGS[why] && !alone ? { kind: 'seen', text: OPENINGS[why](name(who)) } : null), // between two everything is meant for the visitor
  lapse: ({ why }) => (PAUSES.has(why) ? { kind: 'seen', text: 'Nobody says anything.' } : null),
  silence: () => ({ kind: 'seen', text: 'You say nothing.' }),
  deed: ({ what }) => (DEEDS[what] ? { kind: 'seen', text: DEEDS[what] } : null),
};

/** @param {object} event  from sim/  @param {{names:Record<string,string>, alone:boolean}} o  alone: only one other person is there
 *  @returns {{id:number, kind:'says'|'yours'|'throws-in'|'seen', name?:string, text:string}|null} null for what a page leaves out, such as a nod */
export function rowOf(event, { names, alone = false }) {
  const row = TELLS[event.kind]?.(event, { alone, name: (id) => (id === VISITOR ? 'You' : names[id] ?? id) });
  return row ? Object.freeze({ id: event.id, ...row }) : null;
}

const NUMBERS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
/** 21 is "nine in the evening", 23.5 "half past eleven at night". */
export function hourInWords(hour) {
  const whole = Math.floor(hour) % 24, part = whole < 12 ? 'in the morning' : whole < 18 ? 'in the afternoon' : whole < 22 ? 'in the evening' : 'at night';
  return `${hour % 1 >= 0.5 ? 'half past ' : ''}${NUMBERS[whole % 12]} ${part}`;
}
const SETS = { bar: 'A bar', office: 'An office', meeting: 'A meeting room', kitchen: 'A kitchen', bakery: 'A bakery', home: 'A room at home' };
/** What somebody sees who comes in: "A bar, nine in the evening. Ines, Tobin and Margo sit there." */
export const sceneInWords = ({ set, hour, noise, people }) => `${SETS[set] ?? 'A room'}, ${hourInWords(hour)}.${noise > 0.6 ? ' It is loud.' : ''} ${listed(people.map(({ name }) => name))} ${people.length > 1 ? 'sit' : 'sits'} there.`;
