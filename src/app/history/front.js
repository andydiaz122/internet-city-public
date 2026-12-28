// The front of a house as a drawing on paper, from the same description the house itself is built from. In centimetres.
import { GROUND_FLOOR, totalHeight } from '../../world/plan.js';
import { doorOf } from '../../world/shopfronts/layout.js';
import { lookOf } from '../../world/shopfronts/trades.js';
import { VISITED } from '../../geometry/colour.js';

const INK = '#1d1b18', GLASS = '#71848f', LIT = '#e8d3a0', STONE = '#b9b4aa';
const ABOVE = 110, BELOW = 150; // paper over the roof, and pavement before the house

/** @returns {{wide:number, high:number, shapes:[string, object, string?][]}} SVG elements: name, attributes, text */
export function drawFront(spec) {
  const look = lookOf(spec), { wall, trim } = spec.colours, wide = spec.width * 100, roof = totalHeight(spec) * 100, ground = roof + ABOVE, shapes = [];
  const rect = (x, up, w, h, fill, more) => shapes.push(['rect', { x: Math.round(x), y: Math.round(ground - up - h), width: Math.round(w), height: Math.round(h), fill, stroke: INK, 'stroke-width': 6, ...more }]);
  const line = (d, stroke, width) => shapes.push(['path', { d, stroke, 'stroke-width': width, fill: 'none' }]);

  rect(0, 0, wide, roof, wall);
  const broad = spec.style === 'modern', count = Math.max(2, Math.round(spec.width / (broad ? 2.6 : 1.9))), bay = wide / count, glass = bay * (broad ? 0.86 : 0.5), storey = spec.floorHeight * 100;
  for (let floor = 0; floor < spec.floors - 1; floor++) for (let i = 0; i < count; i++) {
    const x = bay * (i + 0.5) - glass / 2, up = GROUND_FLOOR * 100 + storey * floor + 75, tall = storey * (broad ? 0.72 : 0.56);
    if (!broad) rect(x - 14, up - 16, glass + 28, tall + 34, trim);
    rect(x, up, glass, tall, (floor * 5 + i * 3 + spec.floors) % 7 ? GLASS : LIT); // here and there somebody is at home
    line(`M${Math.round(x)} ${Math.round(ground - up - tall / 2)}h${Math.round(glass)}`, INK, 6);
  }
  rect(-22, roof - 34, wide + 44, 40, trim);
  rect(-38, roof + 6, wide + 76, 26, trim);

  const at = wide / 2 + doorOf(spec, look) * 100, step = spec.ground === 'stoop' ? 90 : 0, sign = spec.sign || spec.name;
  if (spec.ground === 'stoop') for (let i = 1; i < count; i++) { const x = bay * (i - 0.5); if (Math.abs(x - at) > 130) rect(x - 45, 130, 90, 170, GLASS); }
  else {
    rect(0, 0, wide, 330, spec.ground === 'landmark' ? trim : look.paint);
    const panes = Math.max(2, Math.round(spec.width / 2.2)), pane = wide / panes;
    for (let i = 0; i < panes; i++) if (Math.abs(pane * (i + 0.5) - at) > pane * 0.55) rect(pane * i + 18, 55, pane - 36, 245, spec.ground === 'garage' ? STONE : LIT);
    if (spec.ground === 'landmark') for (let i = 0; i <= panes; i++) rect(Math.min(wide - 44, Math.max(0, pane * i - 22)), 0, 44, 330, trim);
    rect(0, 330, wide, 78, spec.ground === 'landmark' ? trim : look.board);
    if (sign) shapes.push(['text', { x: Math.round(wide / 2), y: Math.round(ground - 350), 'text-anchor': 'middle', 'font-family': '"Gill Sans",Futura,"Trebuchet MS",sans-serif', 'font-weight': 600, 'font-size': Math.round(Math.min(56, (wide * 0.88) / (sign.length * 0.66))), 'letter-spacing': 3, fill: look.lettering.ink }, sign]);
    if (look.awning || spec.colours.awning) for (let i = 0, n = Math.round(wide / 45), w = wide / n; i < n; i++) shapes.push(['path', { d: `M${Math.round(i * w)} ${ground - 330}h${Math.round(w)}v95q${Math.round(-w / 2)} 26 ${Math.round(-w)} 0z`, fill: i % 2 ? '#efe6cf' : look.awningColour, stroke: INK, 'stroke-width': 4 }]);
  }
  for (let i = 0; i * 30 < step; i++) rect(at - 85 - 18 * (step / 30 - i), i * 30, 170 + 36 * (step / 30 - i), 30, trim);
  rect(at - 62, step, 124, 236, trim);
  rect(at - 50, step, 100, 222, look.door);
  shapes.push(['circle', { cx: Math.round(at + 34), cy: Math.round(ground - step - 100), r: 7, fill: '#d9b45a' }]);
  // The pavement, and on it the line that led here: purple, as every link somebody has used.
  line(`M-60 ${ground}H${wide + 60}`, INK, 10);
  line(`M${Math.round(at)} ${ground + 6}v60q0 60 -60 60H-60`, VISITED, 20);
  return { wide: wide + 120, high: ground + BELOW, shapes };
}
