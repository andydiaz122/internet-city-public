// What these pages take from the rest of the talk: the desk that finds a room, the sheet, the chair opposite and the voice. All of it comes through here, so that one look says what the pages lean on.
export { gateOf } from '../../sim/desk/gate.js';
export { findRooms, noneFor } from '../../sim/desk/find.js';
export { answerWith, openingOf, questionsFor } from '../../sim/desk/questions.js';
export { briefFor } from '../../sim/desk/brief.js';
export { strip } from '../../sim/desk/strip.js';
export { repairFor, takeIn } from '../../sim/desk/take.js';
export { answered as answerIn, change as changeWish, makeWish, wishOf } from '../../sim/desk/wish.js';
export { chairOf } from '../../sim/chair.js';
export { createListener } from '../../sim/listen.js';
export { firstTime } from './sheet/keep.js';
export { openSheet } from './sheet/page.js';
export { voiceOf, voicePage } from './voice/page.js';
