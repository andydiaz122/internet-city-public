// Small invented rooms for the tests of these pages: one person, a list of questions, two parts, something to say. The people and subjects are those of the engine's own tests.
import * as small from '../../../tests/sim/smallRoom.mjs';
import { library as town } from '../../../sim/content/library.js';

const place = { set: 'office', hour: 10, noise: 0, listeners: 0 };
export const aKey = { format: 'room/1', id: 'a-key', title: 'A key for the workshop', about: 'Nell has the only key.', purpose: 'ask', invented: true, language: 'en', place, people: ['nell'], cast: { 'the-key': { owner: 'nell' } }, parts: [{ webs: ['the-key'] }], no: 'stands',
  you: { role: 'somebody who works there', task: 'Ask her for a key.' }, toSay: [{ is: 'that you want a key of your own', heard: 'the-key/a-key' }], guess: [{ count: 'words-before', ask: 'How many words will you say before you ask for the key?' }, { count: 'sorry', ask: 'How often will you say sorry?' }] };
export const questions = { ...aKey, id: 'three-questions', title: 'Three questions', about: 'One person asks, you answer.', purpose: 'be-examined', cast: { 'the-questions': { asks: 'nell' } }, parts: [{ webs: ['the-questions'] }], toSay: undefined, guess: undefined };
export const twoParts = { ...aKey, id: 'two-parts', title: 'The stove, and then the clock', about: 'Two people at work, and an hour later.', purpose: 'get-to-know', people: ['nell', 'arno'], cast: { 'the-stove': { boss: 'nell', hand: 'arno' }, 'the-clock': { owner: 'nell', hand: 'arno' } }, toSay: undefined, guess: undefined,
  parts: [{ webs: ['the-stove'], begins: 'the-stove' }, { webs: ['the-clock'], begins: 'the-clock', cut: { text: 'An hour later. The stove is out.' } }], you: { task: 'Stand with them.' } };

const all = { ...town, lives: { ...town.lives, ...small.library.lives }, webs: { ...town.webs, ...small.library.webs }, rooms: { ...town.rooms, 'a-key': aKey, 'three-questions': questions, 'two-parts': twoParts } };
export const library = Object.freeze(all);
export const bar = small.smallBar(town);
