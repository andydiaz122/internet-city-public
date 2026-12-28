// How many pixels are really drawn. The picture is put together from the last few frames, so on a screen with fine pixels two
// thirds of them in each direction look like all of them and cost half. When the chip cannot keep up, fewer are drawn.
const ENOUGH = 2.3e6; // pixels, about 1950 x 1180
const LEAST = 0.5; // share in each direction; below it the thin strokes of letters break up
const LATE = 19.5, PATIENCE = 4; // ms per picture that are too many, and the seconds they are put up with
const STEP = 0.8;

/** @param {object} engine  @param {'low'|'medium'|'high'} setting as few as possible, as many as the eye and the chip can use, all */
export function createSharpness(engine, setting) {
  let enough = ENOUGH, shown = 0, late = 0, since = 0;
  if (engine.press) engine.press.coarse = setting === 'low'; // a chip that needs this has little room as well
  const pixels = () => { const { width, height } = engine.renderer.domElement; return width * height; };

  function share() {
    if (setting === 'high') return 1;
    if (setting === 'low') return LEAST;
    return Math.min(1, Math.max(LEAST, Math.round(Math.sqrt(enough / pixels()) * 50) / 50));
  }
  function apply() {
    const now = share();
    if (now === shown) return;
    shown = now;
    engine.pipeline.setScale(now);
  }
  apply();

  return {
    get share() { return shown; },
    set(value) { setting = value; enough = ENOUGH; late = 0; apply(); },
    /** @param {boolean} alone  false while a whole site runs in a shop window: slow pictures may be its fault, not the city's */
    update(real, alone = true) {
      since += real;
      if (since < 0.5) return;
      apply(); // the window may have another size
      const slow = alone && setting === 'medium' && shown > LEAST && engine.frameTimes.length > 60 && engine.stats().msMean > LATE;
      late = slow ? late + since : 0;
      since = 0;
      if (late < PATIENCE) return;
      enough = pixels() * shown * shown * STEP;
      late = 0;
      engine.frameTimes.length = 0;
      apply();
    },
  };
}
