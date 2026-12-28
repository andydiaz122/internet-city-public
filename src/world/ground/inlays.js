// Brass let into the stone: the years of the Timeline, a stud for every month, plates at the drains.
import { INLAYS } from './shaders/atlas.js';
import { KERB, PAVING, ROAD, YEAR, drains, years } from './layout.js';

export function layYears(decals) {
  const list = years(), inner = ROAD + KERB + 0.02, outer = 9.98, y = PAVING + 0.0012;
  for (const side of [1, -1]) list.forEach(({ s }, i) => {
    const digits = INLAYS.year(i), middle = side * (inner + outer) / 2, width = outer - inner;
    decals.lay(digits, side * YEAR.t, s, YEAR.height * digits.aspect * 1.35, YEAR.height * 1.35, { y });
    for (const edge of [-1, 1]) decals.lay(INLAYS.bar, middle, s + edge * (YEAR.width / 2 - 0.035), width, 0.024, { y });
    const next = list[i + 1];
    if (next) for (let m = 1; m < 12; m++) decals.dome(INLAYS.stud, side * YEAR.t, s + ((next.s - s) * m) / 12, 0.02, { y: PAVING + 0.0045 });
  });
}

export function layPlates(decals, armId) {
  for (const { s, side } of drains(armId)) decals.lay(INLAYS.plate, side * (ROAD + KERB * 0.52), s, 0.54, 0.18, { y: PAVING + 0.0005, angle: side > 0 ? Math.PI / 2 : -Math.PI / 2 });
}
