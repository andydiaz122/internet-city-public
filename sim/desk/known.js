// What a file that comes from outside may hold. Nothing is taken over as it is: every value is copied into a new object, field
// by field, and only fields that are known here are copied. So nothing travels along unseen, and a file cannot reach into the
// engine by a name like "__proto__". Every name that sim/check.js knows is here (a test looks for missing ones); what stands here and
// is unknown there is refused there.
import { apart } from '../hearing.js';
import { plain } from './words.js';

const freeze = Object.freeze;
/** So much of everything is enough for any room, and more is no room. */
export const LIMITS = freeze({ text: 150000, line: 900, id: 60, few: 12, many: 60, ties: 40, moments: 8, webs: 3, lives: 4, points: 280, heard: 60, knows: 100, keys: 80, layers: 3, deep: 4 });

/** Field by field, what may stand there. Words in capitals are shapes of their own, below. */
export const SHAPES = freeze({
  room: { format: 'id', id: 'id', title: 'text', language: 'id', invented: 'flag', about: 'text', called: 'text', purpose: 'id', for: 'ids', does: 'ids', not: 'texts', you: 'YOU', place: 'PLACE', people: 'PEOPLE', cast: 'CAST', parts: '[part]', no: 'id', tense: 'flag', patience: 'number', lingers: 'number',
    warmth: 'numbers', trust: 'numbers', temper: 'TEMPERS', given: 'FLAGS', matter: 'MATTER', wish: 'WISH', moments: 'MOMENTS', toSay: '[said]', toKnow: '[needed]', guess: '[guess]', asks: '[question]', vary: '[variation]', after: 'NEXT', notes: 'text' },
  web: { format: 'id', id: 'id', title: 'text', language: 'id', invented: 'flag', cast: 'PARTS', before: 'texts', known: 'texts', undecided: 'texts', names: 'names', it: 'texts', heard: '[heard]', points: '[point]', matter: 'MATTER', wish: 'WISH', secrets: '[secret]', notes: 'text' },
  life: { format: 'id', id: 'id', name: 'text', invented: 'flag', adult: 'flag', age: 'number', they: 'id', is: 'text', actor: 'ACTOR', look: 'WORDS', voice: 'WORDS', temper: 'numbers', reacts: 'LINES', back: 'texts', resume: 'texts', lines: 'LINES', touch: 'LINES', knows: '[knows]', others: 'OTHERS', notes: 'text' },
  person: { id: 'id', life: 'id', manner: 'id', name: 'text', age: 'number', they: 'id', is: 'text', actor: 'ACTOR', look: 'WORDS', voice: 'WORDS', temper: 'numbers', reacts: 'LINES', back: 'texts', resume: 'texts', lines: 'LINES', touch: 'LINES', knows: '[knows]', others: 'OTHERS' },
  heard: { id: 'id', act: 'id', asks: 'flag', means: 'text', like: 'names', on: 'id', about: 'ids', pleases: 'ids', offends: 'ids', reason: 'id', wants: 'id', back: 'texts', notes: 'ids', must: 'flag', alone: 'flag' },
  point: { id: 'id', who: 'id', to: 'id', act: 'id', asks: 'flag', on: 'id', says: 'texts', cold: 'texts', again: 'texts', repeats: 'flag', re: 'ids', own: 'ids', opens: 'IDS_OR_FLAG', first: 'flag', closes: 'flag', agenda: 'number', after: 'ids', not: 'ids', late: 'number', when: 'WHEN', chance: 'number', often: 'flag', second: 'flag',
    lastSpeaker: 'flag', now: 'flag', holds: 'flag', confirms: 'flag', asksBack: 'flag', ack: 'flag', answers: 'flag', idle: 'flag', arm: 'WORDS', pull: 'number', more: 'numbers', minded: 'number', mood: 'id', depth: 'number', thinks: 'text', tells: 'text', notes: 'ids', does: 'text', yes: 'id', no: 'id', listensFor: 'ids', expects: 'ids', final: 'flag',
    denies: 'id', ends: 'TEXT_OR_FLAG', asked: 'ASKED', renews: 'flag' },
  knows: { id: 'id', like: 'names', says: 'texts', again: 'texts', on: 'id', asked: 'ASKED', trust: 'number', dodge: 'texts', guards: 'text', secret: 'flag', told: 'LINES', depth: 'number', mood: 'id', thinks: 'text', tells: 'text', notes: 'ids' },
  actor: { talks: 'texts', known: 'texts', avoids: 'texts', sounds: 'texts', kept: '[kept]' }, kept: { note: 'id', is: 'text', words: 'names' },
  line: { says: 'texts', asked: 'ASKED', thinks: 'text', depth: 'number', mood: 'id', when: 'WHEN', notes: 'ids', act: 'id', to: 'id', after: 'ids', not: 'ids', pull: 'number' },
  when: { warmth: 'range', trust: 'range', strain: 'range', interest: 'range', wish: 'range', turn: 'range', seconds: 'range', together: 'range', said: 'range', pushed: 'range', noise: 'range', others: 'range', quiet: 'range', rung: 'ids', notes: 'ids', without: 'ids', tired: 'flag', you: 'LAST' },
  last: { act: 'ids', words: 'range', depth: 'range', tone: 'range', links: 'flag', has: 'ids', lacks: 'ids', without: 'ids' },
  secret: { id: 'id', words: 'names' }, part: { webs: 'ids', begins: 'id', seconds: 'number', people: 'PEOPLE', cut: 'CUT' }, cut: { text: 'text', hour: 'number' }, you: { seat: 'text', seated: 'flag', role: 'text', task: 'text' },
  place: { set: 'id', hour: 'number', noise: 'number', listeners: 'number', clock: 'number', about: 'text' }, said: { heard: 'id', is: 'text' }, needed: { who: 'id', is: 'text', heard: 'ids', asked: 'ids' }, guess: { count: 'id', ask: 'text', only: 'id' },
  question: { id: 'id', ask: 'text', choices: '[choice]', card: 'id' }, choice: { id: 'id', says: 'text', set: 'SET' }, variation: { id: 'id', title: 'text', unwanted: 'flag', evening: 'flag', set: 'SET' }, next: { room: 'id', says: 'text' },
  matter: { who: 'id', stance: 'number', varies: 'number', reasons: 'numbers' }, wish: { who: 'id', base: 'number' }, cast: { life: 'id', is: 'text', they: 'id' }, moment: { id: 'id', times: 'number', plain: 'flag', after: 'REMARK' }, remark: { act: 'ids', words: 'number', asked: 'flag', without: 'ids', marks: 'ids' },
});

const HOLDS = freeze({ text: 'a text', id: 'one short name', flag: 'true or false', number: 'a number', texts: 'a list of texts', names: 'a list of texts', ids: 'a list of short names', range: 'two numbers, [from, to]', numbers: 'names with numbers' });
const BAD = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
const isMap = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const keyIsFine = (key) => key.length <= LIMITS.keys && /^[\p{L}\p{N}@:./ _-]+$/u.test(key) && !key.split('.').some((part) => BAD.has(part));

/** Copies a foreign value into a known shape. `note(level, at, says, todo)` hears of everything that was left out. The rooms of the town are larger than what comes from outside may be. */
export function copier(note, limits = LIMITS) {
  const wrongKind = (at, kind) => void note('wrong', at, `Here belongs ${HOLDS[kind] ?? 'an object with fields'}.`, 'Look at the example and write it in the same way.');
  const text = (value, at) => (typeof value !== 'string' ? wrongKind(at, 'text') : value.length > limits.line ? void note('wrong', at, `This text has ${value.length} characters.`, `Say it in at most ${limits.line}, and a line in one breath.`) : plain(value));
  const list = (value, at, most, one) => {
    if (!Array.isArray(value)) return wrongKind(at, 'texts');
    if (value.length > most) note('wrong', at, `${value.length} of these are too many.`, `Give at most ${most}.`);
    return value.slice(0, most).map((item, i) => one(item, `${at} ${item?.id ?? i + 1}`)).filter((item) => item !== undefined);
  };
  /** One of a kind may stand by itself or in a list. */
  const some = (value, at, most, one) => (Array.isArray(value) ? list(value, at, most, one) : one(value, at));
  const map = (value, at, one) => {
    if (!isMap(value)) return wrongKind(at, 'map');
    const good = Object.keys(value).filter((key) => keyIsFine(key) || void note('wrong', at, `"${String(key).slice(0, 40)}" is no name for a field.`, 'Leave it out.')).slice(0, limits.keys);
    return Object.fromEntries(good.map((key) => [key, one(value[key], `${at} ${key}`)]).filter(([, copy]) => copy !== undefined));
  };
  const scalar = (value, at, depth = 0) => (typeof value === 'string' ? text(value, at) : typeof value === 'boolean' || Number.isFinite(value) ? value : isMap(value) && depth < limits.deep ? map(value, at, (inner, where) => scalar(inner, where, depth + 1)) : Array.isArray(value) && depth < limits.deep ? list(value, at, limits.few, (inner, where) => scalar(inner, where, depth + 1)) : wrongKind(at, 'text'));
  const line = (value, at, depth) => (isMap(value) ? object('line', value, at, depth) : text(value, at));
  const lines = (value, at, depth) => (Array.isArray(value) ? list(value, at, limits.few, (one, where) => line(one, where, depth)) : line(value, at, depth));

  const plainKinds = {
    text, id: (value, at) => (typeof value === 'string' && value.length <= limits.id * 2 ? plain(value) : wrongKind(at, 'id')), flag: (value, at) => (typeof value === 'boolean' ? value : wrongKind(at, 'flag')),
    number: (value, at) => (Number.isFinite(value) ? value : wrongKind(at, 'number')), texts: (value, at) => some(value, at, limits.few, text), names: (value, at) => some(value, at, limits.many, text), ids: (value, at) => some(value, at, limits.ties, plainId),
    range: (value, at) => (Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) ? [...value] : wrongKind(at, 'range')), numbers: (value, at) => map(value, at, (one, where) => plainKinds.number(one, where)),
  };
  function plainId(value, at) { return plainKinds.id(value, at); }
  const special = {
    WORDS: scalar, SET: (value, at) => map(value, at, scalar), FLAGS: (value, at) => map(value, at, plainKinds.flag), TEMPERS: (value, at) => map(value, at, plainKinds.numbers), LINES: (value, at, depth) => map(value, at, (one, where) => lines(one, where, depth)),
    IDS_OR_FLAG: (value, at) => (value === true || value === false ? value : plainKinds.ids(value, at)), TEXT_OR_FLAG: (value, at) => (typeof value === 'boolean' ? value : text(value, at)),
    ASKED: (value, at, depth) => (depth >= limits.layers ? void note('weak', at, 'More layers below each other than anybody asks for.', 'It was left out.') : map(value, at, (one, where) => lines(one, where, depth + 1))),
    CAST: (value, at) => map(value, at, (one, where) => map(one, where, plainId)), PARTS: (value, at) => map(value, at, (one, where) => object('cast', one, where)), PEOPLE: (value, at) => list(value, at, limits.few, (one, where) => (isMap(one) ? object('person', one, where) : plainId(one, where))),
    MOMENTS: (value, at) => list(value, at, limits.moments, (one, where) => (isMap(one) ? object('moment', one, where) : plainId(one, where))), LAST: (value, at) => object('last', value, at), REMARK: (value, at) => object('remark', value, at),
    YOU: (value, at) => object('you', value, at), PLACE: (value, at) => object('place', value, at), CUT: (value, at) => object('cut', value, at), ACTOR: (value, at) => object('actor', value, at),
    OTHERS: (value, at, depth) => map(value, at, (one, where) => (isMap(one) ? object('knows', one, where, depth) : plainKinds.texts(one, where))), NEXT: (value, at) => object('next', value, at), WHEN: (value, at) => object('when', value, at), MATTER: (value, at) => object('matter', value, at), WISH: (value, at) => object('wish', value, at),
  };
  const mostOf = { point: limits.points, heard: limits.heard, knows: limits.knows };

  function unknown(kind, key, at) {
    const near = Object.keys(SHAPES[kind]).find((name) => name !== key && key.length > 2 && apart(key.toLowerCase(), name.toLowerCase(), 2) <= (name.length > 5 ? 2 : 1));
    if (near) note('wrong', at, `There is no field "${key.slice(0, 40)}" here.`, `Probably "${near}" is meant.`);
    else note('weak', at, `There is no field "${key.slice(0, 40)}" here. It was left out.`, 'Leave it out.');
  }
  function object(kind, value, at, depth = 0) {
    if (!isMap(value)) return wrongKind(at, 'map');
    const shape = SHAPES[kind];
    for (const key of Object.keys(value)) if (!Object.hasOwn(shape, key)) unknown(kind, key, at);
    const copies = Object.keys(shape).filter((key) => Object.hasOwn(value, key) && value[key] !== null).map((key) => {
      const type = shape[key];
      const where = `${at}, ${key}`;
      if (type.startsWith('[')) { const one = type.slice(1, -1); return [key, list(value[key], where, mostOf[one] ?? limits.few, (item, place) => object(one, item, place, depth))]; }
      return [key, (plainKinds[type] ?? special[type])(value[key], where, depth)];
    });
    const copy = Object.fromEntries(copies.filter(([, one]) => one !== undefined));
    // In a point a text by itself is the name of a small line that everybody has; whoever writes "says": "Hello." means the words.
    return kind === 'point' && typeof copy.says === 'string' && copy.who !== '*' ? { ...copy, says: [copy.says] } : copy;
  }
  return object;
}
