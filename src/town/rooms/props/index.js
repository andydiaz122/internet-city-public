// Everything a room can be furnished with, by the name that rooms.js uses. A thing is a function (kit, options, room), see Kit in ../sets/build.js.
import home from './home.js';
import kitchen from './kitchen.js';
import meeting from './meeting.js';
import office from './office.js';
import seats from './seats.js';
import shell from './shell.js';
import small from './small.js';
import views from './views.js';

export const THINGS = { ...shell, ...seats, ...office, ...meeting, ...kitchen, ...home, ...small, ...views };
