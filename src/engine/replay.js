// Draws what never moves by playing back its commands.
//
// three goes through every mesh for every picture and spends a hundredth of a millisecond on each. The city has two thousand in
// view, and it is that, not the graphics chip, that made its pictures slow. But nothing about a house changes from one picture to
// the next. Only the camera does, and all meshes read its numbers from one place. So the commands for a row of houses are recorded
// once, as a WebGPU render bundle, and played back from then on.
//
// For the meshes in a group given to `add` this means:
// - They must not move, hide, or change their material. The group itself may be hidden; before it moves, `drop` it.
// - A number in a material that changes with time must lie where all meshes read it: uniform(0).setGroup(renderGroup).
// - See-through ones are not recorded. They are drawn last and sorted, as ever.
//
// three (0.187, pinned in package.json) has such recordings, but asks every mesh in them for news all the same, plays them after
// the glass, and never skips one that is out of view. The functions replaced below put that right.
import { Box3, RenderObjectRefreshType } from 'three/webgpu';

const { NONE, SHARED, FULL } = RenderObjectRefreshType;
const ROUND = 101; // pictures within which every recorded mesh is looked at once, in case something about it did change
const REGULAR = 3; // times a camera has to look before recording is worth it: the shadow map of the whole city is drawn once

export function createReplay({ renderer, scene, camera }) {
  const { backend, drawingPipeline, _nodes: nodes } = renderer;
  const stills = new Map(), looks = new WeakMap(), known = new WeakMap(), seenTo = new WeakMap();
  const project = drawingPipeline.project, needsRefresh = nodes.needsRefresh, renderBundles = renderer._renderBundles;
  let on = false, drawnAt = '', picture = -1, turn = 0;

  /** @param {Group} group of meshes that stand still */
  function add(group) {
    group.updateWorldMatrix(true, true);
    const all = group.children, solid = all.filter((o) => !o.material.transparent);
    stills.set(group, { all, solid, glass: all.filter((o) => !solid.includes(o)), box: new Box3().setFromObject(group) });
    Object.assign(group, { static: true, version: (group.version || 0) + 1 });
    group.updateMatrixWorld = () => {}; // three looks through all of them three times per picture otherwise
  }
  function drop(group) { if (stills.delete(group)) delete group.updateMatrixWorld; }

  /** Everything is recorded anew when it next comes into view. */
  function again() { for (const group of stills.keys()) group.version++; }

  // three asks this for the scene and then for everything in it, to find out what has to be drawn.
  drawingPipeline.project = function (object, view, ...rest) {
    if (object === scene) look(view);
    const still = on && stills.get(object);
    if (!still) { project.call(this, object, view, ...rest); return; }
    if (!object.visible || !this._frustum.intersectsBox(still.box)) return;
    const play = looks.get(view) > REGULAR;
    if (play) Object.assign(object, { isBundleGroup: true, children: still.solid });
    project.call(this, object, view, ...rest);
    if (!play) return;
    Object.assign(object, { isBundleGroup: false, children: still.all });
    for (const mesh of still.glass) project.call(this, mesh, view, ...rest);
  };

  function look(view) {
    looks.set(view, (looks.get(view) || 0) + 1);
    if (view !== camera) return;
    // In a picture of another size the shadows in corners lie in a new texture, and the recordings still name the old one.
    const { width, height } = renderer.getRenderTarget() || renderer.domElement, now = `${width} ${height}`;
    if (now !== drawnAt) { drawnAt = now; again(); }
  }

  // Has anything changed about this mesh? For a recorded one: no. But of all that share the camera's numbers, or the shadow map,
  // the first one in every picture has to bring them up to date.
  nodes.needsRefresh = function (item) {
    const { bundle } = item;
    if (!on || !stills.has(bundle) || renderer._currentRenderBundle) return needsRefresh.call(this, item);
    const { renderId, frameId } = this.nodeFrame;
    item.camera = renderer._currentRenderContext.camera; // the shadow maps share their items; each remembers only who drew it last
    let mine = known.get(item);
    if (mine?.version !== bundle.version) known.set(item, mine = { version: bundle.version, needs: needsOf(item), groups: groupsOf(item) });
    if (picture !== frameId) { picture = frameId; turn = frameId % ROUND; }
    if (turn-- === 0) {
      turn = ROUND - 1;
      if (groupsOf(item).some((g, i) => g !== mine.groups[i])) bundle.version++;
      return FULL;
    }
    let news = NONE;
    for (const need of mine.needs) if (seenTo.get(need) !== renderId) { seenTo.set(need, renderId); news = SHARED; }
    return news;
  };

  /** What the shader of this mesh has in common with others and wants fresh in every picture. */
  function needsOf(item) {
    const { updateBeforeNodes, updateAfterNodes } = item.getNodeBuilderState();
    return [
      ...item.getBindings().filter((group) => group.bindings[0].groupNode.shared),
      ...updateBeforeNodes.filter((node) => node.getUpdateBeforeType() !== 'object'),
      ...updateAfterNodes.filter((node) => node.getUpdateAfterType() !== 'object'),
    ];
  }
  const groupsOf = (item) => item.getBindings().map((group) => backend.get(group).group);

  // three plays recordings when everything else is drawn. Glass would then vanish behind the house it stands in front of.
  renderer._renderBundles = function (bundles, ...rest) {
    renderBundles.call(this, bundles, ...rest);
    const data = backend.get(this._currentRenderContext);
    data.currentPass.executeBundles(data.renderBundles);
    data.renderBundles = [];
    backend._resetRenderContextData(data); // playing a recording makes the chip forget what was set
  };

  function start() {
    // three paints the sky over whatever is there and relies on being first. Now it has to look where something stands already.
    const { material } = renderer._background.get(scene).backgroundMesh;
    material.depthTest = true;
    material.needsUpdate = true;
    on = true;
    again();
  }

  return { add, drop, again, start, stop() { on = false; } };
}
