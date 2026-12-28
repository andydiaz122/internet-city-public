// What a good map has at its edges: north, the scale, and what the signs mean.
import { el, svg } from '../dom.js';

export const compass = () => svg('svg', { class: 'compass', viewBox: '0 0 24 46', 'aria-hidden': 'true' },
  svg('text', { x: 12, y: 11, 'text-anchor': 'middle' }, 'N'), svg('path', { d: 'M12 44V17M8.5 24.5L12 16.5L15.5 24.5' }));

/** Two rulers on one line: metres above, time on foot below. TALL: with the white round it. WORDS: what stands to the right of the last stroke, and that white. */
export function createScale(pace) {
  const root = svg('svg', { class: 'scale', role: 'img' });
  const METRES = [1, 2, 5, 10, 25, 50, 100], QUARTERS = [60, 30, 15], SECONDS = [5, 2, 1];
  const FRACTION = { 15: '¼', 30: '½', 45: '¾' };
  return {
    root, TALL: 65, WORDS: 118,
    set(k, longest) {
      const metre = METRES.find((m) => m * k >= 60) || 100, steps = Math.max(1, Math.floor(longest / (metre * k))), wide = steps * metre * k;
      const beatsOf = (s) => Math.floor(wide / (s * pace * k) + 0.02), second = QUARTERS.find((s) => beatsOf(s) >= 2) || SECONDS.find((s) => beatsOf(s) >= 3) || 1, beats = Math.max(1, beatsOf(second));
      const above = Array.from({ length: steps + 1 }, (_, i) => i * metre), below = Array.from({ length: beats + 1 }, (_, i) => i * second);
      const time = (s) => (second >= 15 ? `${Math.floor(s / 60) || (s % 60 ? '' : '0')}${FRACTION[s % 60] || ''}` : String(s));
      const long = Math.max(wide, below.at(-1) * pace * k);
      root.setAttribute('width', Math.ceil(long + 110));
      root.setAttribute('height', 50);
      root.setAttribute('aria-label', `Scale: ${above.at(-1)} metres. On foot ${second >= 15 ? `${time(below.at(-1))} minute` : `${below.at(-1)} seconds`} are ${Math.round(below.at(-1) * pace)} metres.`);
      root.replaceChildren(
        svg('path', { d: `M8.5 25.5H${(8.5 + long).toFixed(1)}${above.map((m) => `M${(8.5 + m * k).toFixed(1)} 19V25.5`).join('')}${below.map((s) => `M${(8.5 + s * pace * k).toFixed(1)} 25.5V32`).join('')}` }),
        ...above.map((m, i) => svg('text', { x: (8.5 + m * k).toFixed(1), y: 14, 'text-anchor': 'middle' }, i === above.length - 1 ? [String(m), svg('tspan', { dx: 4 }, 'metres')] : String(m))),
        ...below.map((s, i) => svg('text', { x: (8.5 + s * pace * k).toFixed(1), y: 46, 'text-anchor': 'middle' }, i === below.length - 1 ? [time(s), svg('tspan', { dx: 4 }, second >= 15 ? 'min on foot' : 'sec on foot')] : time(s))));
      for (const last of [above.length, above.length + below.length]) { const t = root.children[last]; t.setAttribute('text-anchor', 'start'); t.setAttribute('dx', '-4'); }
    },
  };
}

// The plan's hatching follows the scale of the plan. Here the same lines are drawn at their own size.
const hatching = () => svg('pattern', { id: 'ui-hatch-sign', href: '#ui-hatch', patternTransform: 'scale(1)' });
const sign = (kind) => svg('svg', { class: `sign ${kind}`, viewBox: '0 0 22 16', 'aria-hidden': 'true' }, kind === 'quiet' && hatching(), svg('rect', { x: 2.5, y: 1.5, width: 17, height: 10 }), svg('path', { d: 'M7.5 14.5H14.5' }));
export const legend = () => el('table', { class: 'legend' }, el('tbody', {}, [
  ['open', 'A door you have not used yet'], ['visited', 'A door you have used'], ['quiet', 'No door'], ['free', 'Free. A new address is built here'],
].map(([kind, words]) => el('tr', {}, el('td', {}, sign(kind)), el('td', {}, words)))));
