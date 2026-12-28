// Builds the quarters behind the ends of the streets and joins what they return.
import { Group } from 'three/webgpu';
import { buildGardens } from './gardens.js';
import { buildRehearsal } from './rehearsal.js';

/** Called by buildCity with its own materials and sign sheets, before the light is baked.
 *  @returns {{group:Group, still:Group[], obstacles:{matrix, w, d, top?}[], panes:Record<string, {kind:'shop'|'post'|'screen', matrix:Matrix4, width:number, height:number}>, update:(dt:number, t:number)=>void}}
 *  still: groups in which nothing ever moves. panes: where a page can hang, as pages.addPane takes it: goal, branches, sign (The Rehearsal), registry,
 *  garden-1 … garden-6. Of each kind one page runs at a time, so the kinds are dealt out such that neighbours do not put each other out. */
export function buildQuarters(ctx) {
  const parts = [buildRehearsal(ctx), buildGardens(ctx)], group = new Group();
  group.name = 'quarters';
  group.add(...parts.flatMap((p) => p.still));
  return {
    group, still: parts.flatMap((p) => p.still), obstacles: parts.flatMap((p) => p.obstacles), panes: Object.assign({}, ...parts.map((p) => p.panes)),
    update(dt, t) { for (const p of parts) p.update(dt, t); },
  };
}
