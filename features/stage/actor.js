// Somebody invented on the stage: a body like that of the visitors, that stands or sits, looks at whoever it talks with, and moves its mouth.
import { Vector3 } from 'three/webgpu';
import { createFigures } from '../../src/people/visitors/figure.js';
import { compileBeside } from '../../src/people/visitors/compile.js';
import { SEATS } from './cast.js';

/** How wide the mouth stands open, 0 to 1, after so many seconds of speaking: syllables, words, and now and then a breath. */
export const mouthAt = (t) => { const word = 0.55 + 0.45 * Math.sin(t * 5.1 + Math.sin(t * 1.7)); return Math.max(0, Math.min(1, (0.25 + 0.75 * Math.abs(Math.sin(t * 13.4 + Math.sin(t * 3.1)))) * word * (Math.sin(t * 1.13) > -0.93 ? 1 : 0.1))); };

/** Who sits is carried like somebody on a bicycle that stands: hips on the seat, feet flat before it, hands on a table or on the knees (src/people/hero.js).
 *  At a table somebody sits forward on the chair (`at` in cast.js), so that the edge is 0.38 m before them and the hands lie on the wood. */
const STILL = { seat: 1, effort: -0.7, crank: 0, speed: 0, side: 0, along: 0, steer: 0, lean: 0, foot: 0 };
export function seated(seat, hands) {
  const y = SEATS[seat], table = hands === 'table', grip = table ? [0.17, 0.772, 0.53] : [0.13, y + 0.17, 0.4];
  return { bike: STILL, contacts: { saddle: [0, y - 0.03, -0.02], pedals: [[0.12, 0.005, 0.44], [-0.12, 0.005, 0.4]], grips: [grip, [-grip[0], grip[1], grip[2]]], bars: [[-0.55, 0, 0.83], [0.55, 0, 0.83]] } };
}

const AWAY = /\b(looks (at|to|into|past|elsewhere)|reads|writes|makes a note|turns? (a page|the|his back)|wipes|sweep|hums|typing|scrolls|weighs|down)\b/i, DOWN = /\b(reads|writes|note|laptop|page|cup|folder|table|paper|wipes|sweep|weighs|down)\b/i;
/** Where somebody looks while they do what the script says: at what lies before them, aside, or at the one they talk with. */
export const glance = (gesture) => (!AWAY.test(gesture) || /looks (at you|up)/i.test(gesture) ? null : DOWN.test(gesture) ? 'down' : 'aside');

export function createActors({ group, materials }) {
  const compiling = compileBeside((object) => { for (let o = object; o; o = o.parent) if (o === group) return true; return false; }), figures = createFigures({ group, materials, compiling });
  const there = new Set();
  /** @param {{look:object, name:string, at:Vector3, heading:number, seat?:string, hands?:string, down?:boolean}} o */
  function enter(o) {
    const figure = figures.figure(o.look, o.name), ride = o.seat ? seated(o.seat, o.hands) : null;
    const actor = { ...o, figure, ride, tall: o.seat ? 1.24 : (Number(o.look.height) || 1.8) * 0.94, speaking: false, spoken: 0, elsewhere: 0, where: o.down ? 'down' : null };
    there.add(actor);
    return {
      get ready() { return Boolean(figure.hero); }, name: o.name, at: o.at, get tall() { return actor.tall; },
      speak(on) { actor.speaking = on; actor.spoken = 0; if (on && !ride) figure.play('talk'); },
      /** Looks away for a moment, as the script says. */
      glance(where, seconds = 1.7) { actor.where = where ?? actor.where; actor.elsewhere = where ? seconds : 0; },
      leave() { there.delete(actor); figure.leave(); },
    };
  }
  const point = new Vector3();
  return {
    enter, compiling,
    /** @param {Vector3} eyes  of the visitor */
    update(dt, t, eyes) {
      for (const actor of there) {
        const { figure, at, heading, ride } = actor, { hero } = figure;
        if (!hero) continue;
        figure.unpack(t);
        hero.group.visible = true;
        hero.group.position.copy(at);
        hero.group.rotation.set(0, heading, 0);
        hero.move({ speed: 0, turn: 0, ride });
        actor.elsewhere = Math.max(0, actor.elsewhere - dt);
        const where = actor.elsewhere || actor.down || actor.away ? actor.where ?? (actor.away ? 'aside' : null) : null, s = Math.sin(heading), c = Math.cos(heading);
        if (where === 'down') point.set(at.x + s * 0.7, at.y + 0.72, at.z + c * 0.7); else if (where === 'aside') point.set(at.x + s * 2 + c * 1.9, at.y + 1.35, at.z + c * 2 - s * 1.9); else point.copy(eyes);
        hero.lookAt(point);
        actor.spoken += dt;
        hero.speak(actor.speaking ? mouthAt(actor.spoken) : 0);
        hero.update(dt, t);
      }
    },
  };
}
