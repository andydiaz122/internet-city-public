// The same scene, a little harder. scene.js knows the way through a talk; this only adds what happens beside it: a call, a second glass, a clock.

/** What data/harder.json has for a scene: the choices, the scene as it was written first. */
export const choicesFor = (file, id) => [{ id: 'written', name: 'As it was written' }, ...(file?.scenes?.[id] ?? []).map(({ id: which, name }) => ({ id: which, name }))];

/** @param {object|undefined} file data/harder.json  @param {{id:string, counterpart:{name:string}, beats:object[]}} scene  @param {string} which one of choicesFor
 *  @returns {null|{silent:boolean, away:boolean, seconds:number|null, hurry:object|null, hurried(beat:string):boolean, opening(beat:string, say:object[]):object[], after(n:number):object[]}} */
export function createHarder(file, scene, which) {
  const own = file?.scenes?.[scene.id]?.find((v) => v.id === which);
  if (!own) return null;
  const said = (list) => (list ?? []).map(({ line = '', do: gesture = '', wait = 0.8 }) => Object.freeze({ who: 'counterpart', name: scene.counterpart.name, line, do: gesture, wait }));
  const asked = new Set(), first = scene.beats[0].id;
  return Object.freeze({
    silent: Boolean(own.silent), away: Boolean(own.away), seconds: own.seconds ?? null,
    hurry: own.hurry ? { after: own.hurry.after, say: said([{ ...own.hurry, wait: 0 }])[0] } : null,
    /** Whether somebody was hurried at this place before: once is enough. */
    hurried: (beat) => { if (asked.has(beat)) return true; asked.add(beat); return false; },
    /** What is said first. Whoever goes on from the middle has heard the harder part of it. */
    opening: (beat, say) => (beat === first ? [...said(own.before), ...(own.opening ? [...said([own.opening]), ...say.slice(1)] : say)] : say),
    after: (n) => said(own.after?.[n]),
  });
}
