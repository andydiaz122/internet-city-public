// The street map on the back of the poster cases, drawn from the same plan the city is built from.
import { ARMS, LOTS, SQUARE, STREET } from '../plan.js';
import { GARDENS, REGISTRY, REHEARSAL } from '../quarters/plan.js';
import { SITES } from '../../web/sites.js';
import { PLACES } from '../placement.js';
import { random } from '../../geometry/random.js';
import { CITY, INK, line, weathered } from './lettering.js';

const SERIF = '"Hoefler Text", Didot, Georgia, serif';
const west = GARDENS.box[0], east = SQUARE.half + ARMS.com.length;
const north = -(SQUARE.half + ARMS.timeline.length), south = REHEARSAL.box[3];
const MARGIN = 6, TOP = 27;

const scale = (w) => (w - 2 * MARGIN) / (east - west);
/** Where a place in the world lies on the map, in centimetres from its top left corner. */
export function onMap(x, z, w) { const k = scale(w); return [MARGIN + (x - west) * k, TOP + (z - north) * k]; }

const doors = LOTS.filter((l) => l.spec?.site).map((l) => ({ lot: l, name: SITES[l.spec.site].name }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));

export function drawMap(g, w, h) {
  const k = scale(w), rng = random('street map');
  const at = (x, z) => onMap(x, z, w);
  const box = (x0, z0, x1, z1) => { const [a, b] = at(x0, z0); g.fillRect(a, b, (x1 - x0) * k, (z1 - z0) * k); };
  g.fillStyle = '#efe7d3'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f3a30'; g.fillRect(0, 0, w, 20);
  line(g, 'Internet City', MARGIN, 8.4, 9.4, { font: SERIF, colour: '#f4ecd8', align: 'left' });
  line(g, 'Street map for people on foot', MARGIN, 15.6, 3.5, { colour: '#cfc6ac', align: 'left' });
  line(g, 'Sheet 1 of 1', w - MARGIN, 15.6, 3.2, { colour: '#cfc6ac', align: 'right' });

  const bottom = at(0, south)[1];
  g.save();
  g.beginPath(); g.rect(MARGIN, TOP - 3, w - 2 * MARGIN, bottom - TOP + 6); g.clip();
  g.fillStyle = '#e2d5b8'; g.fillRect(MARGIN, TOP - 3, w, h);
  g.strokeStyle = 'rgba(120,96,60,.35)'; g.lineWidth = 0.12;
  for (let i = -40; i < 90; i++) { g.beginPath(); g.moveTo(MARGIN + i * 2.2, TOP - 3); g.lineTo(MARGIN + i * 2.2 + 70, bottom + 3); g.stroke(); }
  for (const lot of LOTS) {
    const e = lot.matrix.elements, spec = lot.spec, hw = lot.width / 2, d = spec ? spec.depth : 12;
    const corner = (a, b) => at(e[0] * a + e[8] * b + e[12], e[2] * a + e[10] * b + e[14]);
    const pts = [corner(-hw, 0), corner(hw, 0), corner(hw, -d), corner(-hw, -d)];
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
    g.fillStyle = !spec ? '#efe7d3' : spec.site ? '#b4553a' : '#c3ab82'; g.fill();
    g.strokeStyle = '#6d5636'; g.lineWidth = 0.16; g.setLineDash(spec ? [] : [0.7, 0.5]); g.stroke(); g.setLineDash([]);
  }
  g.fillStyle = '#6d5636'; box(-SQUARE.half - 0.5, -SQUARE.half - 0.5, SQUARE.half + 0.5, SQUARE.half + 0.5);
  g.fillStyle = '#fbf7ea';
  box(-STREET.half, north, STREET.half, REHEARSAL.box[1]); box(GARDENS.box[2], -STREET.half, east, STREET.half); box(-SQUARE.half, -SQUARE.half, SQUARE.half, SQUARE.half);
  drawQuarters(g, k, at);
  g.fillStyle = '#7f9152';
  for (const p of PLACES) if (p.kind === 'tree' && !p.wild) {
    const [a, b] = at(p.matrix.elements[12], p.matrix.elements[14]); g.beginPath(); g.arc(a, b, 0.85, 0, 7); g.fill();
  }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 0.35; g.strokeRect(MARGIN, TOP - 3, w - 2 * MARGIN, bottom - TOP + 6);

  const street = (text, x, z, turn) => {
    const [a, b] = at(x, z); g.save(); g.translate(a, b); g.rotate(turn); line(g, text, 0, 0.1, 3.3, { font: SERIF, spacing: 0.04 }); g.restore();
  };
  street('The Timeline', 0, -92, -Math.PI / 2); street('Localhost Lane', 0, 74, -Math.PI / 2);
  street('.org Street', -80, 0, 0); street('.com Street', 80, 0, 0);
  const small = (text, x, z) => { const [a, b] = at(x, z); line(g, text, a, b, 2.6, { font: SERIF, colour: INK }); };
  small('The Rehearsal', REHEARSAL.box[2] + 28, 154); small('The Walled Gardens', (GARDENS.box[0] + GARDENS.box[2]) / 2, GARDENS.box[1] - 7); small('The Registry', GARDENS.box[0] + 25, GARDENS.box[3] + 7);
  const [sx, sy] = at(0, 0); line(g, 'X Square', sx, sy, 3.6, { font: SERIF });
  doors.forEach(({ lot }, i) => {
    const e = lot.matrix.elements, [a, b] = at(e[12] - e[8] * 6, e[14] - e[10] * 6);
    line(g, String(i + 1), a, b + 0.1, 1.9, { weight: '700', colour: '#fff6e4' });
  });

  // Compass, scale, and the directory below.
  const cx = w - 17, cy = TOP + 12;
  g.strokeStyle = INK; g.lineWidth = 0.25; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.stroke();
  g.fillStyle = INK; g.beginPath(); g.moveTo(cx, cy - 7.5); g.lineTo(cx + 1.6, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 1.6, cy); g.fill();
  line(g, 'N', cx, cy - 9.3, 3, { font: SERIF });
  line(g, '100 m, or 0.0003 ms by light', MARGIN + 50 * k + 3, bottom - 3.2, 2.1, {});
  g.fillRect(MARGIN + 3, bottom - 1.2, 100 * k, 0.5);
  const top = bottom + 10, columns = 3, rows = Math.ceil(doors.length / columns), cw = (w - 2 * MARGIN) / columns,
    step = Math.min(4.3, (h - top - 12) / rows);
  line(g, 'Doors you can open', MARGIN, bottom + 6.4, 4, { font: SERIF, align: 'left' });
  doors.forEach(({ name }, i) => {
    const x = MARGIN + Math.floor(i / columns >= 0 ? Math.floor(i / rows) : 0) * cw, y = top + (i % rows) * step + step * 0.7;
    line(g, String(i + 1), x + 3.6, y, step * 0.62, { weight: '700', colour: '#b4553a', align: 'right' });
    line(g, name.length > 23 ? `${name.slice(0, 22)}.` : name, x + 5, y, step * 0.66, { align: 'left' });
  });
  line(g, 'Distances are honest. Loading times are estimates.', w / 2, h - 4.5, 2.5, { font: CITY, colour: '#5a4a34' });
  weathered(g, w, h, rng, { folds: true, strength: 0.8 });
}

/** The studio lot and the gardens: walls as lines, what lies inside them open. */
function drawQuarters(g, k, at) {
  const plate = ([x0, z0, x1, z1], fill) => { const [a, b] = at(x0, z0); g.fillStyle = fill; g.fillRect(a, b, (x1 - x0) * k, (z1 - z0) * k); g.strokeRect(a, b, (x1 - x0) * k, (z1 - z0) * k); };
  g.strokeStyle = '#6d5636'; g.lineWidth = 0.2;
  plate(REHEARSAL.box, '#fbf7ea');
  plate(REHEARSAL.stage, '#c3ab82');
  const [x0, z0, x1, z1] = GARDENS.box;
  plate([x0, z0, x1, z1], '#cfd3a6');
  for (const p of GARDENS.plots) plate(p.box, '#dfe0bb');
  plate([GARDENS.court[0], -4, x1, 4], '#fbf7ea');
  const [a, b] = at(...REGISTRY.middle);
  g.fillStyle = '#b4553a'; g.beginPath(); g.arc(a, b, REGISTRY.radius * k, 0, 7); g.fill(); g.stroke();
}

const NOTICE = [
  ['Cookies', 'By walking past this notice you have accepted them. They are sold at the bakery.'],
  ['Pop-ups', 'Persons, stalls and windows may not pop up without a permit.'],
  ['Scrolling', 'Permitted on The Timeline at walking pace. Visitors are reminded that it has an end.'],
  ['Trolls', 'Do not feed.'],
  ['Lost property', 'Passwords handed in are reset and not returned.'],
  ['Broken links', 'Report to the office with the number 404. The office cannot be found.'],
  ['Refreshing', 'Pressing the door again does not open it faster.'],
];

export function drawNotice(g, w, h) {
  const rng = random('public notice');
  g.fillStyle = '#f1ead9'; g.fillRect(0, 0, w, h);
  g.strokeStyle = INK; g.lineWidth = 0.5; g.strokeRect(5, 5, w - 10, h - 10); g.lineWidth = 0.18; g.strokeRect(6.4, 6.4, w - 12.8, h - 12.8);
  line(g, 'PUBLIC NOTICE', w / 2, 22, 11.4, { font: '"Bodoni 72", Didot, serif', weight: '700', spacing: 0.02 });
  line(g, 'Regulations for the use of this street', w / 2, 33.5, 4.6, { font: SERIF, weight: 'italic' });
  g.fillStyle = INK; g.fillRect(w / 2 - 14, 39.5, 28, 0.35);
  let y = 50;
  NOTICE.forEach(([head, body], i) => {
    line(g, `${i + 1}.`, 12, y, 5.2, { font: SERIF, align: 'left' });
    line(g, head, 20, y, 5.4, { font: SERIF, weight: '700', align: 'left' });
    y += 6.6;
    g.font = `4.1px ${SERIF}`; g.fillStyle = INK; g.textAlign = 'left';
    let row = '';
    for (const word of body.split(' ')) {
      const next = row ? `${row} ${word}` : word;
      if (g.measureText(next).width > w - 34) { g.fillText(row, 20, y); y += 5.2; row = word; } else row = next;
    }
    g.fillText(row, 20, y); y += 10.4;
  });
  line(g, 'By order of the Office of Requests for Comments', w / 2, h - 21, 3.7, { font: SERIF, weight: 'italic' });
  line(g, 'Comments are closed.', w / 2, h - 14.6, 3.3, { font: SERIF });
  g.save(); g.translate(w - 25, h - 27); g.rotate(-0.16); g.strokeStyle = 'rgba(150,40,30,.62)'; g.lineWidth = 0.6; g.strokeRect(-14, -4.6, 28, 9.2);
  line(g, 'READ', 0, 0.2, 7, { font: 'Rockwell, serif', weight: '700', colour: 'rgba(150,40,30,.62)', spacing: 0.12 }); g.restore();
  weathered(g, w, h, rng, { folds: true });
}
