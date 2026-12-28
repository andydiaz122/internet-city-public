// Every surface in the city, by name: materials.get('limestone').
// Nobody edits this file to add one:
//   assets/surfaces/<name>/surface.json   a photographed or generated surface (see docs/BUILDING.md)
//   src/materials/recipes/<topic>.js      special shaders: export default { name(kit) { return material } }
import { MeshStandardNodeMaterial, NormalRGPacking, RepeatWrapping, SRGBColorSpace, NoColorSpace, Texture } from 'three/webgpu';
import {
  Fn, attribute, float, mix, normalMap, normalWorldGeometry, positionWorld, select, smoothstep, texture, uv, vec2, vec3,
} from 'three/tsl';
import surfaces from 'virtual:surfaces';
import recipes from 'virtual:recipes';
import { createNoise } from './noise.js';

export async function createMaterials() {
  const cache = new Map(), textures = new Map(), pending = new Set();
  const noise = createNoise();

  /** A repeating texture. It fills in when the image arrives; await materials.ready() before taking pictures. */
  function load(url, { srgb = false, repeat = true } = {}) {
    if (textures.has(url)) return textures.get(url);
    const t = new Texture();
    t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    // How the graphics chip may pack it (see engine/press.js). A cut-out keeps other numbers in every channel, so it stays as it is.
    if (!srgb && repeat) t.userData.press = url.endsWith('normal.jpg') ? 'relief' : 'colour';
    textures.set(url, t);
    const job = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.blob(); })
      .then((blob) => createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
      .then((image) => { t.image = image; t.needsUpdate = true; })
      .catch((e) => console.error(`texture failed: ${e.message}`))
      .finally(() => pending.delete(job));
    pending.add(job);
    return t;
  }

  // Coordinates on the surface as a whole, so one noise lookup breaks up repetition on walls and floors alike.
  const across = select(normalWorldGeometry.y.abs().greaterThan(0.7), positionWorld.xz, vec2(positionWorld.x.add(positionWorld.z), positionWorld.y));
  const clouds = (metres) => texture(noise, across.div(metres));

  /** Tint and dirt painted on the vertices by Batch: { tint: vec3 (linear), grime: float }. */
  const paint = Fn(() => { const c = attribute('color', 'vec4'); return c.rgb.mul(c.rgb).mul(2); })();
  const grime = attribute('color', 'vec4').a;

  /** The look shared by nearly everything: texture x tint x weathering. Options are the fields of surface.json. */
  function standard(o = {}, base = MeshStandardNodeMaterial) {
    const m = new base();
    const at = uv().div(o.tile || 1);
    const orm = o.orm ? texture(o.orm, at) : null;
    const mask = o.tintMask && orm ? orm.b : float(1);
    const own = o.albedo ? texture(o.albedo, at).rgb : vec3(...(o.colour || [0.8, 0.8, 0.8]));
    const wear = o.weather ?? 1;
    const broad = clouds(19).r.toVar(), medium = clouds(3.1).g.toVar();
    // Dirt gathers where the builder asked for it and always a little where walls meet the ground.
    const splash = smoothstep(0.75, 0.1, positionWorld.y.add(medium.mul(0.35))).mul(select(normalWorldGeometry.y.abs().lessThan(0.5), 0.34, 0)).mul(wear);
    const dirt = smoothstep(0.15, 0.85, grime.mul(1.35).add(medium.sub(0.5).mul(grime.mul(1.4).min(0.8)))).max(splash).clamp(0, 1).toVar();
    const variation = mix(1 - 0.13 * wear, 1 + 0.13 * wear, broad).mul(mix(1 - 0.07 * wear, 1 + 0.07 * wear, medium));
    m.colorNode = own.mul(mix(vec3(1), paint, mask)).mul(variation).mul(mix(vec3(1), vec3(0.4, 0.35, 0.3), dirt));
    const rough = (o.roughnessMap ? texture(o.roughnessMap, at).g : orm ? orm.g : float(1)).mul(o.roughness ?? 1);
    m.roughnessNode = mix(rough, float(0.95), dirt.mul(0.6)).clamp(0.04, 1);
    m.metalnessNode = float(o.metalness ?? 0).mul(float(1).sub(dirt.mul(0.7)));
    if (orm) m.aoNode = orm.r;
    if (o.normal) m.normalNode = normalMap(texture(o.normal, at), vec2(o.normalScale ?? 1));
    return m;
  }

  function fromSurface(name) {
    const s = surfaces[name], dir = `/assets/surfaces/${name}/`;
    const map = (file, srgb) => (file ? load(dir + file, { srgb }) : null);
    return standard({ ...s, albedo: map(s.albedo, true), normal: map(s.normal), orm: map(s.orm), roughnessMap: map(s.roughnessMap) });
  }

  const kit = { load, noise, clouds, across, paint, grime, standard, surfaces };

  function get(name) {
    if (cache.has(name)) return cache.get(name);
    let m;
    if (recipes[name]) m = recipes[name](kit);
    else if (surfaces[name]) m = fromSurface(name);
    else {
      console.error(`No material called "${name}". Known: ${names().join(', ')}`);
      m = new MeshStandardNodeMaterial({ color: 0xff00ff });
    }
    if (m.normalNode && 'unpackNormalMode' in m.normalNode) m.normalNode.unpackNormalMode = NormalRGPacking; // x and y are all that is kept of a normal map
    m.name = name;
    cache.set(name, m);
    return m;
  }
  const names = () => [...new Set([...Object.keys(surfaces), ...Object.keys(recipes)])].sort();

  /** For materials made at run time, such as the sign sheets. */
  const define = (name, material) => { material.name = name; cache.set(name, material); };

  return { get, define, names, kit, noise, async ready() { while (pending.size) await Promise.all([...pending]); } };
}
