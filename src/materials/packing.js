// Packs rectangles of all sizes onto a square sheet, one after the other as they come. What is taken has an upper edge like the
// roofs of a street; a new piece goes where its own top ends lowest and the least room is lost under it.
//
//   const sheet = createPacking(4096, 6);      // side of the sheet and the free strip around every piece, in pixels
//   sheet.place(300, 120)                      // -> {x, y}, or null if there is no room left for it
export function createPacking(size, gap) {
  let edge = [{ x: gap, y: gap, w: size - gap }]; // from left to right without holes; y = first free row

  /** Where a piece of this size would lie if it began at the step `i` of the edge. */
  function lieAt(i, w, h) {
    const { x } = edge[i];
    if (x + w > size) return null;
    let y = 0, last = i;
    for (let width = 0; width < w; last++) { y = Math.max(y, edge[last].y); width += edge[last].w; }
    if (y + h > size) return null;
    let lost = 0, left = w;
    for (let k = i; k < last; k++) { const under = Math.min(left, edge[k].w); lost += (y - edge[k].y) * under; left -= under; }
    return { x, y, cost: y + h + lost / w };
  }

  function take({ x, y }, w, h) {
    const right = x + w, steps = [];
    const add = (step) => { const before = steps.at(-1); if (before?.y === step.y) before.w += step.w; else steps.push(step); };
    for (const s of edge) if (s.x < x) add({ ...s, w: Math.min(s.w, x - s.x) });
    add({ x, y: y + h, w });
    for (const s of edge) { const end = s.x + s.w, from = Math.max(s.x, right); if (end > from) add({ x: from, y: s.y, w: end - from }); }
    edge = steps;
  }

  return {
    place(width, height) {
      const w = width + gap, h = height + gap;
      let best = null;
      for (let i = 0; i < edge.length; i++) { const here = lieAt(i, w, h); if (here && (!best || here.cost < best.cost)) best = here; }
      if (!best) return null;
      take(best, w, h);
      return { x: best.x, y: best.y };
    },
  };
}
