// Pictures at a quarter of their size on the graphics chip.
//
// A wall of brick is a picture of 2048 x 2048, 22 MB with its smaller sizes, and the city has dozens of them. Every chip can read
// pictures that were packed in blocks of 4 x 4 pixels, 16 bytes each, while it draws, and at no cost. The files stay what they are:
// right after three has sent a picture to the chip and drawn its smaller sizes, the chip packs it itself.
//
//   a picture for the eye (sRGB)          is packed without being asked. texture.userData.press = false: leave it alone
//   texture.userData.press = 'colour'     numbers that go together, such as roughness and the shade in the joints
//   texture.userData.press = 'relief'     a normal map. Only x and y are kept, each with steps of its own; read it with NormalRGPacking
//
// Colours are BC7 in its sixth mode: one line through the colours of a block with sixteen places on it. On the city's own walls
// that is 44 to 54 dB, which nobody sees. A line cannot follow the two free axes of a normal map (28 dB), so
// those are BC5: a line for each. Where the chip knows neither, pictures stay whole.
//
// press.light(texture) does the same for a painted picture of lights, such as the sky: nine bits for each colour and one exponent for
// all three, where half floats take twice the room.
const LEAST = 512 * 512; // smaller ones are not worth it
const ROW = 256; // bytes: a copy from a buffer wants its rows to begin at multiples of this
const BLOCK = 16; // bytes

const CODE = /* wgsl */`
override TO_SRGB: bool = false;
@group(0) @binding(0) var picture: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> blocks: array<vec4u>;
var<private> texel: array<vec4f, 16>;
var<private> place: array<u32, 16>;
const STEP = array<f32, 16>(0, .0625, .140625, .203125, .265625, .328125, .40625, .46875, .53125, .59375, .671875, .734375, .796875, .859375, .9375, 1);

fn read(corner: vec2u) {
  let last = textureDimensions(picture) - 1;
  for (var i = 0u; i < 16; i++) {
    var c = textureLoad(picture, min(corner + vec2u(i % 4, i / 4), last), 0);
    if (TO_SRGB) { c = vec4f(select(1.055 * pow(c.rgb, vec3f(1 / 2.4)) - .055, c.rgb * 12.92, c.rgb <= vec3f(.0031308)), c.a); }
    texel[i] = c;
  }
}
fn put(id: vec2u, block: vec4u) {
  let across = (textureDimensions(picture).x + 3) / 4;
  let row = (across + ${ROW / BLOCK - 1}) / ${ROW / BLOCK} * ${ROW / BLOCK};
  blocks[id.y * row + id.x] = block;
}
fn outside(id: vec2u) -> bool { return any(id * 4 >= textureDimensions(picture)); }

// Seven bits for each number of an end, and an eighth, the lowest, that all four share.
fn end(e: vec4f) -> vec4u {
  let c = clamp(e, vec4f(0), vec4f(1)) * 255;
  let even = clamp(round(c / 2), vec4f(0), vec4f(127)) * 2;
  let odd = clamp(round((c - 1) / 2), vec4f(0), vec4f(127)) * 2 + 1;
  return vec4u(select(odd, even, dot(even - c, even - c) <= dot(odd - c, odd - c)));
}

@compute @workgroup_size(8, 8) fn colour(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id.xy)) { return; }
  read(id.xy * 4);
  var middle = vec4f(0); var ink = vec4f(0);
  for (var i = 0u; i < 16; i++) { ink += vec4f(texel[i].rgb * texel[i].a, texel[i].a); }
  // What is quite clear has no colour of its own: with that of the lettering beside it the block lies on one line.
  for (var i = 0u; i < 16; i++) { if (texel[i].a == 0 && ink.a > 0) { texel[i] = vec4f(ink.rgb / ink.a, 0); } middle += texel[i] / 16; }
  var spread = mat4x4f();
  for (var i = 0u; i < 16; i++) { let d = texel[i] - middle; spread += mat4x4f(d * d.x, d * d.y, d * d.z, d * d.w); }
  var along = sqrt(vec4f(spread[0].x, spread[1].y, spread[2].z, spread[3].w)) + 1e-6;
  for (var k = 0; k < 5; k++) { along = spread * along; along /= max(length(along), 1e-12); }
  var low = 0f; var high = 0f;
  for (var i = 0u; i < 16; i++) { let t = dot(texel[i] - middle, along); low = min(low, t); high = max(high, t); }
  var one = middle + along * low; var two = middle + along * high;
  var best = 1e9; var a = vec4u(0); var b = vec4u(0); var kept: array<u32, 16>;
  for (var turn = 0; turn < 3; turn++) {
    let p = end(one); let q = end(two);
    let x = vec4f(p) / 255; let line = vec4f(q) / 255 - x; let long = max(dot(line, line), 1e-9);
    var wrong = 0f; var aa = 0f; var ab = 0f; var bb = 0f; var ax = vec4f(0); var bx = vec4f(0);
    for (var i = 0u; i < 16; i++) {
      place[i] = u32(clamp(round(dot(texel[i] - x, line) / long * 15), 0, 15));
      let w = STEP[place[i]]; let off = x + line * w - texel[i];
      wrong += dot(off, off); aa += (1 - w) * (1 - w); ab += w * (1 - w); bb += w * w; ax += (1 - w) * texel[i]; bx += w * texel[i];
    }
    if (wrong < best) { best = wrong; a = p; b = q; kept = place; }
    let whole = aa * bb - ab * ab;
    if (abs(whole) < 1e-6) { break; }
    one = (ax * bb - bx * ab) / whole; two = (bx * aa - ax * ab) / whole; // the ends that suit these places best
  }
  if (kept[0] > 7) { let c = a; a = b; b = c; for (var i = 0u; i < 16; i++) { kept[i] = 15 - kept[i]; } } // the first place has no room for its highest bit
  let s = a >> vec4u(1); let t = b >> vec4u(1);
  var block = vec4u(64 | (s.r << 7) | (t.r << 14) | (s.g << 21) | (t.g << 28), (t.g >> 4) | (s.b << 3) | (t.b << 10) | (s.a << 17) | (t.a << 24) | ((a.r & 1) << 31), (b.r & 1) | (kept[0] << 1), 0);
  for (var i = 1u; i < 16; i++) { block[2 + i / 8] |= kept[i] << (4 * (i % 8)); }
  put(id.xy, block);
}

fn axis(n: u32) -> vec2u {
  var low = 1f; var high = 0f;
  for (var i = 0u; i < 16; i++) { low = min(low, texel[i][n]); high = max(high, texel[i][n]); }
  var one = high; var two = low; var best = 1e9; var kept = vec2u(0);
  for (var turn = 0; turn < 3; turn++) {
    let p = clamp(round(one * 255), 0, 255); let q = clamp(round(two * 255), 0, 255);
    if (p <= q) { if (turn == 0) { kept = vec2u(u32(p) | (u32(p) << 8), 0); } break; }
    var wrong = 0f; var aa = 0f; var ab = 0f; var bb = 0f; var ax = 0f; var bx = 0f; var words = vec2u(u32(p) | (u32(q) << 8), 0);
    for (var i = 0u; i < 16; i++) {
      let x = texel[i][n]; let s = clamp(round((p - x * 255) / (p - q) * 7), 0, 7); let w = s / 7; let off = mix(p, q, w) / 255 - x;
      wrong += off * off; aa += (1 - w) * (1 - w); ab += w * (1 - w); bb += w * w; ax += (1 - w) * x; bx += w * x;
      let code = select(select(u32(s) + 1, 1u, s == 7), 0u, s == 0); // the two ends come first, then the steps between them
      let bit = 16 + 3 * i; let shift = bit % 32;
      words[bit / 32] |= code << shift;
      if (shift > 29) { words[1] |= code >> (32 - shift); }
    }
    if (wrong < best) { best = wrong; kept = words; }
    let whole = aa * bb - ab * ab;
    if (abs(whole) < 1e-6) { break; }
    one = clamp((ax * bb - bx * ab) / whole, 0, 1); two = clamp((bx * aa - ax * ab) / whole, 0, 1);
  }
  return kept;
}

@compute @workgroup_size(8, 8) fn light(@builtin(global_invocation_id) id: vec3u) {
  if (outside(vec2u(id.x, id.y / 4))) { return; }
  var four: vec4u;
  for (var i = 0u; i < 4; i++) {
    let at = vec2u(id.x * 4 + i, id.y);
    let c = clamp(textureLoad(picture, at, 0).rgb, vec3f(0), vec3f(65000));
    let more = floor(log2(max(max(c.r, c.g), max(c.b, 1.6e-5)))) + 16;
    let grain = fract(52.9829189 * fract(dot(vec2f(at), vec2f(.06711056, .00583715)))) - .5; // a slow blue must not fall into steps
    let n = vec3u(clamp(round(c / exp2(more - 24) + grain), vec3f(0), vec3f(511)));
    four[i] = n.r | (n.g << 9) | (n.b << 18) | (u32(more) << 27);
  }
  put(id.xy, four);
}

@compute @workgroup_size(8, 8) fn relief(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id.xy)) { return; }
  read(id.xy * 4);
  // In the smaller sizes these are averages and too short. The shader works z out again, and that is right only for a length of one.
  for (var i = 0u; i < 16; i++) { let n = texel[i].xyz * 2 - 1; texel[i] = vec4f(n / max(length(n), 1e-4) * .5 + .5, 0); }
  put(id.xy, vec4u(axis(0), axis(1)));
}`;

/** From here on every large picture that `renderer` sends to the graphics chip is packed there.
 *  @returns {{coarse:boolean, light:(texture:Texture)=>void, settle:()=>void}} coarse = true: for a chip with little room. The largest size
 *    of every picture that comes from then on stays away, but not from a page ('page'), whose letters need it; settle() does the
 *    same to what was painted on the chip itself, once nobody paints there any more */
export function createPress(renderer) {
  const { backend } = renderer, { device } = backend, press = { coarse: false, light() {}, settle() {} };
  if (!device) return press;
  const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST, packs = device.features.has('texture-compression-bc');
  const module = device.createShaderModule({ label: 'press', code: CODE });
  const make = (entryPoint, constants = {}) => device.createComputePipeline({ label: `press ${entryPoint}`, layout: 'auto', compute: { module, entryPoint, constants } });
  const colour = packs && make('colour'), eye = packs && make('colour', { TO_SRGB: 1 }), relief = packs && make('relief');
  const { textureUtils, updateTexture, generateMipmaps } = backend, painted = new Set();

  function kindOf(texture, { format, size: { width, height } }) {
    if (!packs || width % 8 || height % 8 || texture.isDataTexture) return null;
    const { press: asked } = texture.userData;
    if (format === 'rgba8unorm-srgb') return asked === false ? null : { pipeline: eye, format: 'bc7-rgba-unorm-srgb' };
    if (format !== 'rgba8unorm' || !asked) return null;
    return asked === 'relief' ? { pipeline: relief, format: 'bc5-rg-unorm' } : { pipeline: colour, format: 'bc7-rgba-unorm' };
  }

  /** @param {number} skip  how many of the largest sizes to leave out */
  function replace(texture, kind, skip) {
    const data = backend.get(texture), raw = data.texture;
    data.skip = skip;
    data.packed ||= device.createTexture({ label: texture.name, format: kind?.format ?? raw.format, usage, size: [raw.width >> skip, raw.height >> skip], mipLevelCount: raw.mipLevelCount - skip });
    if (kind) pack(raw, data.packed, kind.pipeline, skip);
    else copy(raw, data.packed, skip);
    data.texture = data.packed;
    raw.destroy();
  }

  // A picture that changes after it was packed, such as a sheet of signs, comes whole again, and is packed into the same place:
  // the recordings in replay.js know that place.
  backend.updateTexture = function (texture, options) {
    const data = this.get(texture);
    if (data.packed) data.texture = device.createTexture(data.textureDescriptorGPU);
    updateTexture.call(this, texture, options);
  };

  backend.generateMipmaps = function (texture, ...rest) {
    generateMipmaps.call(this, texture, ...rest);
    const { textureDescriptorGPU: made, packed, skip } = this.get(texture);
    if (!made || made.size.depthOrArrayLayers > 1 || made.size.width * made.size.height < LEAST) return;
    const kind = kindOf(texture, made), less = packed ? skip : Number(press.coarse && texture.userData.press !== 'page');
    if (kind || less) replace(texture, kind, less);
  };

  const { generateMipmaps: shrink } = textureUtils;
  textureUtils.generateMipmaps = function (texture, ...rest) {
    shrink.call(this, texture, ...rest);
    if (texture.isRenderTargetTexture) painted.add(texture);
  };
  press.settle = () => {
    for (const texture of press.coarse ? painted : []) {
      const { width, height, depthOrArrayLayers } = backend.get(texture).texture;
      if (depthOrArrayLayers === 1 && width * height >= LEAST) replace(texture, null, 1);
    }
    painted.clear();
  };

  press.light = (texture) => {
    const data = backend.get(texture), raw = data.texture;
    data.texture = device.createTexture({ label: texture.name, format: 'rgb9e5ufloat', usage, size: [raw.width, raw.height, raw.depthOrArrayLayers] });
    pack(raw, data.texture, make('light'));
    raw.destroy();
  };

  function copy(raw, small, skip) {
    const commands = device.createCommandEncoder({ label: 'press' });
    for (let mipLevel = 0; mipLevel < small.mipLevelCount; mipLevel++) {
      commands.copyTextureToTexture({ texture: raw, mipLevel: mipLevel + skip }, { texture: small, mipLevel }, [Math.max(1, small.width >> mipLevel), Math.max(1, small.height >> mipLevel)]);
    }
    device.queue.submit([commands.finish()]);
  }

  function pack(raw, packed, pipeline, skip = 0) {
    const tall = packed.format.startsWith('bc') ? 4 : 1, parts = []; // rows of pixels in a row of blocks; across it is always four pixels
    let bytes = 0;
    for (let layer = 0; layer < packed.depthOrArrayLayers; layer++) for (let level = 0; level < packed.mipLevelCount; level++) {
      const across = Math.ceil(Math.max(1, packed.width >> level) / 4), down = Math.ceil(Math.max(1, packed.height >> level) / tall), row = Math.ceil((across * BLOCK) / ROW) * ROW;
      parts.push({ layer, level, across, down, row, offset: bytes });
      bytes += row * down;
    }
    const buffer = device.createBuffer({ label: 'press', size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const commands = device.createCommandEncoder({ label: 'press' }), pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    for (const { layer, level, across, down, row, offset } of parts) {
      pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
        { binding: 0, resource: raw.createView({ dimension: '2d', baseMipLevel: level + skip, mipLevelCount: 1, baseArrayLayer: layer, arrayLayerCount: 1 }) },
        { binding: 1, resource: { buffer, offset, size: row * down } },
      ] }));
      pass.dispatchWorkgroups(Math.ceil(across / 8), Math.ceil(down / 8));
    }
    pass.end();
    for (const { layer, level, across, down, row, offset } of parts) commands.copyBufferToTexture({ buffer, offset, bytesPerRow: row }, { texture: packed, mipLevel: level, origin: [0, 0, layer] }, [across * 4, down * tall]);
    device.queue.submit([commands.finish()]);
    buffer.destroy();
  }
  return press;
}
