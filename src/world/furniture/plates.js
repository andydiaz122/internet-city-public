// Number plates: every vehicle has an address on the local network.
import { INK, line } from './lettering.js';
import { stamp } from './prefab.js';

export function numberPlate(ctx, number) {
  return stamp(ctx, `plate ${number}`, { width: 0.5, height: 0.112, sharpness: 420 }, (g, w, h) => {
    g.fillStyle = '#ddd5bd'; g.beginPath(); g.roundRect(0, 0, w, h, 1); g.fill();
    g.strokeStyle = INK; g.lineWidth = 0.28; g.beginPath(); g.roundRect(0.6, 0.6, w - 1.2, h - 1.2, 0.7); g.stroke();
    line(g, number, w / 2, h / 2 + 0.45, 7.6,
      { font: '"DIN Condensed", "DIN Alternate", sans-serif', weight: '700', spacing: 0.09, colour: '#23221f' });
    line(g, 'INTERNET CITY', w / 2, 1.75, 1.1, { font: '"DIN Condensed", sans-serif', weight: '700', spacing: 0.2, colour: '#6b2a1f' });
  });
}
