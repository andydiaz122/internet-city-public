import test from 'node:test';
import assert from 'node:assert/strict';
import { DataTexture, SRGBColorSpace, Texture } from 'three/webgpu';
import { packed } from '../src/engine/light/volume.js';
import { createPress } from '../src/engine/press.js';

globalThis.GPUTextureUsage ??= { TEXTURE_BINDING: 4, COPY_DST: 2 };
globalThis.GPUBufferUsage ??= { STORAGE: 128, COPY_SRC: 4 };

/** Pretends to be three with a graphics chip that keeps an account of its textures. */
function pretendRenderer({ packs = true } = {}) {
  const alive = new Set(), copies = [], known = new Map();
  const make = ({ size, mipLevelCount = 1, format }) => {
    const [width, height, depthOrArrayLayers = 1] = Array.isArray(size) ? size : [size.width, size.height, size.depthOrArrayLayers];
    const t = { width, height, depthOrArrayLayers, mipLevelCount, format, createView: (o) => ({ of: t, ...o }), destroy() { alive.delete(t); } };
    alive.add(t);
    return t;
  };
  const pass = { setPipeline() {}, setBindGroup() {}, dispatchWorkgroups() {}, end() {} };
  const device = {
    features: new Set(packs ? ['texture-compression-bc'] : []), queue: { submit() {} }, createTexture: make, createShaderModule: () => ({}), createBindGroup: (o) => o,
    createComputePipeline: ({ compute }) => ({ ...compute, getBindGroupLayout: () => ({}) }), createBuffer: ({ size }) => ({ size, destroy() {} }),
    createCommandEncoder: () => ({ beginComputePass: () => pass, copyBufferToTexture: (from, to, size) => copies.push({ from, to, size }), copyTextureToTexture: (from, to, size) => copies.push({ from, to, size }), finish() {} }),
  };
  const backend = {
    device, updates: [], get(t) { if (!known.has(t)) known.set(t, {}); return known.get(t); },
    updateTexture(t) { this.updates.push(this.get(t).texture.format); }, generateMipmaps(t) { this.textureUtils.generateMipmaps(t); }, textureUtils: { generateMipmaps() {} },
  };
  /** What three does with a picture that is new, or has changed. */
  const send = (texture, width = 2048, height = 1024, format = texture.colorSpace === SRGBColorSpace ? 'rgba8unorm-srgb' : 'rgba8unorm') => {
    const data = backend.get(texture);
    if (!data.texture) data.texture = make(data.textureDescriptorGPU = { size: { width, height, depthOrArrayLayers: 1 }, mipLevelCount: Math.log2(Math.max(width, height)) + 1, format });
    backend.updateTexture(texture);
    backend.generateMipmaps(texture);
    return data.texture;
  };
  /** What three does after it has painted into a target: the smaller sizes, and it asks nobody else about them. */
  const paint = (texture, width, height) => {
    backend.get(texture).texture ??= make({ size: [width, height], mipLevelCount: Math.log2(width) + 1, format: 'rgba8unorm' });
    backend.textureUtils.generateMipmaps(texture);
  };
  return { renderer: { backend }, send, paint, alive, copies };
}
const picture = (o) => Object.assign(new Texture(), o);
const asks = (press) => Object.assign(picture(), { userData: { press } });

test('a large picture for the eye is packed without being asked, numbers only if somebody says so', () => {
  const { renderer, send, alive } = pretendRenderer();
  createPress(renderer);
  assert.equal(send(picture({ colorSpace: SRGBColorSpace })).format, 'bc7-rgba-unorm-srgb');
  assert.equal(send(picture({ colorSpace: SRGBColorSpace, userData: { press: false } })).format, 'rgba8unorm-srgb');
  assert.equal(send(asks('colour')).format, 'bc7-rgba-unorm');
  assert.equal(send(asks('relief')).format, 'bc5-rg-unorm');
  assert.equal(send(picture()).format, 'rgba8unorm', 'four different numbers would not survive it');
  assert.equal(send(new DataTexture()).format, 'rgba8unorm');
  assert.equal(send(picture({ colorSpace: SRGBColorSpace }), 256, 256).format, 'rgba8unorm-srgb', 'too small to matter');
  assert.equal(send(picture({ colorSpace: SRGBColorSpace }), 1344, 1594).format, 'rgba8unorm-srgb', 'its edge would cut through a block');
  assert.equal(alive.size, 8, 'the whole ones are given back');
});

test('every smaller size is packed as well, in whole blocks', () => {
  const { renderer, send, copies } = pretendRenderer();
  createPress(renderer);
  const t = send(picture({ colorSpace: SRGBColorSpace }), 1024, 512);
  assert.equal(t.mipLevelCount, 11);
  assert.deepEqual(copies.map(({ to, size }) => [to.mipLevel, ...size]), [[0, 1024, 512], [1, 512, 256], [2, 256, 128], [3, 128, 64], [4, 64, 32], [5, 32, 16], [6, 16, 8], [7, 8, 4], [8, 4, 4], [9, 4, 4], [10, 4, 4]]);
  for (const { from } of copies) assert.deepEqual([from.bytesPerRow % 256, from.offset % 256], [0, 0]);
});

test('a picture that changes comes whole and is packed into the very same place, for the recordings know that place', () => {
  const { renderer, send, alive } = pretendRenderer();
  createPress(renderer);
  const sheet = picture({ colorSpace: SRGBColorSpace }), first = send(sheet);
  assert.equal(send(sheet), first);
  assert.deepEqual(renderer.backend.updates, ['rgba8unorm-srgb', 'rgba8unorm-srgb'], 'nobody can paint into a packed one');
  assert.deepEqual([...alive], [first]);
});

test('where few pixels are drawn the largest size stays away, but not from a page: its letters need it', () => {
  const { renderer, send } = pretendRenderer(), press = createPress(renderer);
  press.coarse = true;
  const wall = send(picture({ colorSpace: SRGBColorSpace })), page = send(picture({ colorSpace: SRGBColorSpace, userData: { press: 'page' } }));
  assert.deepEqual([wall.width, wall.height, wall.mipLevelCount], [1024, 512, 11]);
  assert.deepEqual([page.width, page.height], [2048, 1024]);
  const numbers = send(picture());
  assert.deepEqual([numbers.format, numbers.width, numbers.height, numbers.mipLevelCount], ['rgba8unorm', 1024, 512, 11], 'what cannot be packed as well');
});

test('what was painted on the chip itself gives up its largest size once nobody paints there any more', () => {
  const { renderer, paint, alive } = pretendRenderer(), press = createPress(renderer), stones = picture({ isRenderTargetTexture: true }), small = picture({ isRenderTargetTexture: true });
  const at = (texture) => { const { width, height, format } = renderer.backend.get(texture).texture; return [width, height, format]; };
  press.settle();
  paint(stones, 2048, 2048);
  press.settle();
  assert.deepEqual(at(stones), [2048, 2048, 'rgba8unorm'], 'a chip with room keeps it whole');
  press.coarse = true;
  paint(stones, 2048, 2048); paint(small, 256, 256);
  assert.deepEqual(at(stones), [2048, 2048, 'rgba8unorm'], 'it may still be painted on');
  press.settle();
  assert.deepEqual([at(stones), at(small)], [[1024, 1024, 'rgba8unorm'], [256, 256, 'rgba8unorm']]);
  assert.equal(alive.size, 2);
});

test('a chip that cannot read packed pictures keeps the whole ones', () => {
  const { renderer, send, alive } = pretendRenderer({ packs: false });
  createPress(renderer);
  assert.equal(send(picture({ colorSpace: SRGBColorSpace })).format, 'rgba8unorm-srgb');
  assert.equal(alive.size, 1);
  assert.doesNotThrow(() => createPress({ backend: {} }).light(picture()), 'three without WebGPU has no device at all');
});

test('three amounts of light in 32 bits come back within a third of a per cent of the strongest', () => {
  const back = (n) => [n & 511, (n >>> 9) & 511, (n >>> 18) & 511].map((v) => v * 2 ** ((n >>> 27) - 24));
  for (const light of [[0, 0, 0], [1, 1, 1], [0.031, 0.2, 7.9], [3.999, 4, 4.001], [511.6, 2, 0.1], [1e-4, 2e-4, 3e-5], [60000, 1, 0]]) {
    const most = Math.max(...light, 2 ** -16), got = back(packed(...light));
    got.forEach((v, i) => assert.ok(Math.abs(v - light[i]) <= most / 300, `${light} came back as ${got}`));
  }
});
