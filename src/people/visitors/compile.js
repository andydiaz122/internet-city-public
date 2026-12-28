// Before the graphics chip can draw a new kind of thing it compiles a program for it. For a coat that this computer has never
// drawn that takes a second or two, and the whole city would stand still. The chip can also do it beside the drawing: three then
// leaves the thing out of the picture until its program is ready, but asks for that only in compileAsync(), which changes the
// settings of the renderer under the pictures drawn meanwhile. So the things that belong to us ask for it here, one by one.

/** @param {(object:Object3D)=>boolean} ours which things may be missing from the picture for a moment
 *  @returns {{watch(renderer):void, readonly busy:boolean, close():void}} busy: something of ours is still being compiled */
export function compileBeside(ours) {
  let backend = null, usual = null, mine = null, open = 0;
  return {
    get busy() { return open > 0; },
    watch(renderer) {
      if (backend || typeof renderer?.backend?.createRenderPipeline !== 'function') return;
      ({ backend } = renderer);
      usual = backend.createRenderPipeline;
      // promises: null means at once; a list means beside the drawing, and is filled with what there is to wait for
      mine = (thing, promises) => {
        if (promises || !ours(thing.object)) { usual.call(backend, thing, promises); return; }
        const waiting = [];
        usual.call(backend, thing, waiting);
        open++;
        Promise.allSettled(waiting).then(() => { open--; });
      };
      backend.createRenderPipeline = mine;
    },
    close() { if (backend?.createRenderPipeline === mine) backend.createRenderPipeline = usual; },
  };
}
