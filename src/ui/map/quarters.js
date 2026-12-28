// The quarters behind the ends of the streets, seen from above. One enters them like a house, so they are drawn like houses, with everything open to
// the sky inside: the stage and the way across the studio lot, the plots of the gardens.
const n = (v) => +v.toFixed(2);
const line = (...points) => `M${points.map((p) => p.map(n).join(' ')).join('L')}`;
const corners = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const round = ([x, z], r) => Array.from({ length: 32 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 16), z + r * Math.sin((i * Math.PI) / 16)]);

/** One entry per quarter, of the same kind as a house with a door (footprints.js), and `inner`: the lines inside it. `label`: where its name stands, level, whatever the scale. */
export function quarterDoors({ rehearsal, gardens, registry } = {}) {
  const doors = [];
  const add = (q, points, step, stand, inner, label) => {
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...zs), bottom: Math.max(...zs) };
    doors.push({ lot: { id: q.id, arm: q.arm }, corners: points, box, middle: [(box.left + box.right) / 2, (box.top + box.bottom) / 2], step, stand, inner, label, door: { name: q.name, line: q.line, url: `internet://${q.id}`, visited: false } });
  };
  if (rehearsal) {
    const { gate, stage: [x0, z0, x1, z1], way, goal } = rehearsal;
    add(rehearsal, corners(rehearsal.box), [[-gate.half, gate.z - 0.7], [gate.half, gate.z - 0.7]], rehearsal.arrive.stand,
      line([x0, z0], [x0, z1], [x1, z1], [x1, z0]) + [-1, 1].map((s) => line([way.x + s * way.half, way.from], [way.x + s * way.half, way.to])).join('') + `${line(...corners(goal))}Z`,
      { x: rehearsal.box[2] + 3, z: 153, anchor: 'start' });
  }
  if (gardens) {
    const { plots } = gardens, west = plots.at(-1).box[0] - 0.5, [, , east] = gardens.box, far = plots[1].box[3] + 0.5;
    const inner = plots.map(({ box: [a, b, c, d], gate, side }) => {
      const [near, back] = side > 0 ? [b, d] : [d, b];
      return line([gate.x - gate.half, near], [a, near], [a, back], [c, back], [c, near], [gate.x + gate.half, near]);
    }).join('');
    add(gardens, corners([west, -far, east, far]), [[east + 0.7, -4], [east + 0.7, 4]], gardens.arrive.stand, inner, { x: (west + east) / 2 - 8, z: -far - 6.5, anchor: 'middle' });
  }
  if (registry) add(registry, round(registry.middle, registry.radius), [[registry.middle[0] + registry.radius + 0.7, -1.3], [registry.middle[0] + registry.radius + 0.7, 1.3]], registry.arrive.stand, '', { x: registry.middle[0], z: registry.radius + 6, anchor: 'middle' });
  return doors;
}
