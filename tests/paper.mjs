// A canvas for Node: it can be written on, and whoever reads it back finds one solid block where the letters are.
const size = (text) => ({ width: text.length * 10, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 9, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 1 });
const context = (canvas) => {
  const kept = { canvas }, known = {
    measureText: size, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
    getImageData: (x, y, w, h) => { const data = new Uint8ClampedArray(w * h * 4); for (let j = Math.floor(h * 0.25); j < h * 0.75; j++) for (let i = Math.floor(w * 0.25); i < w * 0.75; i++) data.fill(255, (j * w + i) * 4, (j * w + i) * 4 + 4); return { data, width: w, height: h }; },
  };
  return new Proxy(kept, { get: (o, k) => known[k] ?? o[k] ?? (() => {}), set: (o, k, v) => { o[k] = v; return true; } });
};
globalThis.document ??= { createElement: () => { const canvas = { width: 300, height: 150, style: {} }; canvas.getContext = () => (canvas.g ??= context(canvas)); return canvas; } };
