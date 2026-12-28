// Skins of a shell (see createShell): two sides, front, back and roof. Neighbours share the points of their common
// border, so no daylight shows between them, and any window can be cut out of any of them.
import { join, patch, sheet } from './sheet.js';

const CORNER = Math.PI / 4;

/** @param o base: how far the walls go below the shell's own foot (metres); rises: heights of extra points up the posts (share of
 *           the wall); along, across: where the border has points (share of the half length or width, from CORNER to CORNER);
 *           turn: shares of the half width, rising, where a back wall that stays flat for long bends into the sides. The back
 *           then ends at the first of them and `corners` makes the bend. */
export function cutSkins(shell, { base = 0.05, rises = [0.3, 0.5, 0.7], along = [0.62, 0.32, 0, -0.32, -0.62], across = [0.62, 0.32, 0, -0.32, -0.62],
  bottom = null, turn = [] } = {}) {
  const rows = [...(base ? [-base] : []), 0, ...rises.map(shell.rowOf), shell.edge];
  const post = (t) => rows.map((w) => shell.byAngle(t, w)), rim = (t) => shell.byAngle(t, shell.edge);
  const sideT = [CORNER, ...along.map(shell.alongAngle), -CORNER];
  const tail = turn.length ? [...[...turn].reverse(), ...across.filter((k) => Math.abs(k) < turn[0]), ...turn.map((k) => -k)] : across;
  const endT = (end) => [CORNER, ...(end < 0 ? tail : across).map((k) => shell.acrossAngle(k, end)), Math.PI - CORNER];
  const zy = ([, y, z]) => [z, y], xy = ([x, y]) => [x, y];

  const front = post(CORNER), back = post(-CORNER);
  const floor = bottom || [0, 1, 2, 3, 4, 5].map((i) => [back[0][2] + ((front[0][2] - back[0][2]) * i) / 6, back[0][1]]);
  const side = [...floor, ...(bottom ? front.slice(1) : front).map(zy), ...sideT.slice(1, -1).map((t) => zy(rim(t))),
    ...[...back].reverse().slice(0, -1).map(zy)];
  const wall = (end) => {
    const from = end < 0 && turn.length ? shell.acrossAngle(turn[0], end) : CORNER, e = post(end * from), x = e[0][0];
    const over = endT(end).filter((t) => t > from + 1e-6 && t < Math.PI - from - 1e-6);
    return [...[0, 1, 2, 3].map((i) => [-x + (x * i) / 2, e[0][1]]), ...e.map(xy), ...over.map((t) => xy(rim(end * t))),
      ...[...e].reverse().slice(0, -1).map(([a, y]) => [-a, y])];
  };
  // Angles of all border points, once round, falling.
  const ring = [...endT(1), ...sideT, ...endT(-1).map((t) => -t), ...sideT.map((t) => -Math.PI - t)];
  const round = [...new Set(ring.map((t) => +(((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).toFixed(9)))].sort((a, b) => b - a);
  const closed = [...round, round[0] - 2 * Math.PI];
  return {
    side: (o) => patch(shell.side, side, { flip: true, ...o }),
    front: (o) => patch(shell.screen(1), wall(1), o),
    back: (o) => patch(shell.screen(-1), wall(-1), { flip: true, ...o }),
    corners() {
      const ts = endT(-1).slice(0, turn.length + 1), uv = (t, w) => xy(shell.byAngle(t, w));
      return join([ts.map((t) => -t), ts.map((t) => t - Math.PI).reverse()].map((us) => [sheet((t, w) => shell.byAngle(t, w), us, rows, { uv })]));
    },
    /** shares: rings of the roof from the rim (first) to the middle. */
    roof: (shares, o) => sheet((t, w) => shell.byAngle(t, w), closed, [shell.edge, ...shares.map((p) => Math.acos(p ** (shell.m / 2)))], o),
    lining: (drop, shares) => sheet((t, w) => { const p = shell.byAngle(t, w); return [p[0] * 0.97, p[1] - drop, p[2]]; },
      closed.filter((_, i) => !(i % 2) || i === closed.length - 1), [shell.edge, ...shares.map((p) => Math.acos(p ** (shell.m / 2)))],
      { flip: true }),
  };
}
