"""A quick look without the browser: every surface close by in sun, close by in shade, and repeated 4 x 4 as from afar.
   python3 tools/surfaces/preview.py brick limestone --out DIR
The light and the film curve copy src/engine/sky.js and grade.js closely enough to judge contrast; the lab has the last word."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

from output import LUMINANCE, SURFACES, linear

SUN = np.array([-0.542, 0.542, 0.643])  # on paving: x right, y away, z up
SUN_ON_WALL = np.array([-0.542, 0.643, 0.542])
SUN_LIGHT = 4.7 * linear('#ffdfb8') / np.pi
SHADE_LIGHT = np.array([0.36, 0.40, 0.50])
FLOORS = {'asphalt', 'sidewalk', 'brick_paving', 'grass', 'cobble', 'paving_stone', 'bluestone', 'soil', 'road_paint', 'roof', 'granite'}

TO_2020 = np.array([[0.6274, 0.0691, 0.0164], [0.3293, 0.9195, 0.0880], [0.0433, 0.0113, 0.8956]])
FROM_2020 = np.array([[1.6605, -0.1246, -0.0182], [-0.5876, 1.1329, -0.1006], [-0.0728, -0.0083, 1.1187]])
INSET = np.array([[0.856627, 0.137319, 0.111898], [0.095121, 0.761242, 0.076799], [0.048252, 0.101439, 0.811302]])
OUTSET = np.array([[1.1271, -0.14133, -0.14133], [-0.110607, 1.157824, -0.110607], [-0.016494, -0.016494, 1.251936]])


def film(light):
    c = (light * 1.5) @ TO_2020 @ INSET
    c = np.clip((np.log2(np.maximum(c, 1e-10)) + 12.47393) / (4.026069 + 12.47393), 0, 1)
    c = 15.5 * c ** 6 - 40.14 * c ** 5 + 31.96 * c ** 4 - 6.868 * c ** 3 + 0.4298 * c ** 2 + 0.1191 * c - 0.00232
    c = np.maximum(c, 0) ** 1.18
    grey = (c @ [0.2126, 0.7152, 0.0722])[..., None]
    c = grey + (c - grey) * 1.18
    t = np.clip((grey - 0.1) / 0.65, 0, 1)
    t = t * t * (3 - 2 * t)
    c = c * (np.array([0.985, 1, 1.02]) * (1 - t) + np.array([1.02, 1, 0.975]) * t)
    c = np.clip((np.maximum(c @ OUTSET, 0) ** 2.2) @ FROM_2020, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def read(name, size=None):
    folder = SURFACES / name
    info = json.loads((folder / 'surface.json').read_text())

    def image(key):
        if key not in info:
            return None
        im = Image.open(folder / info[key]).convert('RGB')
        return im if size is None else im.resize((size, size), Image.Resampling.BOX)
    albedo = image('albedo')
    if albedo is None:
        return info, None
    n = albedo.size[0]
    normal, orm, rough = image('normal'), image('orm'), image('roughnessMap')
    orm = orm.resize((n, n)) if orm is not None else None
    a = linear(np.asarray(albedo) / 255)
    m = np.asarray(normal, np.float32) / 127.5 - 1
    m[..., :2] *= info.get('normalScale', 1)
    m /= np.linalg.norm(m, axis=-1, keepdims=True)
    o = np.asarray(orm, np.float32) / 255 if orm is not None else np.stack([np.ones((n, n))] + [np.asarray(rough)[..., 0] / 255] * 2, -1)
    return info, (a, m, o)


def lit(maps, info, tint=None, sun=None, shade=1.0):
    albedo, normal, orm = maps
    albedo = albedo * info.get('gain', 1) if tint is None else albedo
    if tint is not None:
        mask = np.clip((orm[..., 2:3] / np.maximum((albedo @ LUMINANCE)[..., None], 0.004) - 0.03) / 0.92, 0, 1) if info.get('tintMask') else 1
        albedo = albedo * info.get('gain', 1) * (1 + (linear(tint) - 1) * mask)
    metal = info.get('metalness', 0)
    light = albedo * SHADE_LIGHT * shade * orm[..., :1] * (0.75 + 0.25 * normal[..., 2:3])
    if sun is not None:
        facing = np.clip(normal @ sun, 0, 1)[..., None]
        half = (sun + [0, 0, 1]) / np.linalg.norm(sun + [0, 0, 1])
        alpha = np.clip(orm[..., 1:2] * info.get('roughness', 1), 0.05, 1) ** 2
        nh = np.clip(normal @ half, 0, 1)[..., None]
        gloss = alpha ** 2 / (np.pi * (nh ** 2 * (alpha ** 2 - 1) + 1) ** 2) * 0.25
        light = light + SUN_LIGHT * facing * (albedo * (1 - metal) + np.pi * gloss * (0.04 * (1 - metal) + albedo * metal))
    return light


def sheet(name, tint=None, view=0.75, pixels=800):
    """Three pictures side by side: sun and shade at about 1 m (`view` metres high), and the repeat from afar."""
    info, maps = read(name)
    if maps is None:
        return None
    sun = SUN if name in FLOORS else SUN_ON_WALL
    n, tile = maps[0].shape[0], info.get('tile', 1)
    want = max(8, int(n * view / tile))
    idx = np.arange(want) % n
    near = tuple(m[np.ix_(idx, idx)] for m in maps)
    size = (pixels, pixels)

    def shot(light, box=size):
        return Image.fromarray((film(light) * 255).astype(np.uint8)).resize(box, Image.Resampling.LANCZOS)
    out = Image.new('RGB', (pixels * 3, pixels))
    out.paste(shot(lit(near, info, tint, sun)), (0, 0))
    out.paste(shot(lit(near, info, tint)), (pixels, 0))
    quarter = pixels // 4
    step = max(1, n // (quarter * 2))
    small = tuple(m[:n // step * step, :n // step * step].reshape(n // step, step, n // step, step, 3).mean((1, 3)) for m in maps)
    far = shot(lit(small, info, tint, sun), (quarter, quarter))
    for i in range(4):
        for j in range(4):
            out.paste(far, (pixels * 2 + i * quarter, j * quarter))
    return out


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('names', nargs='+')
    p.add_argument('--out', required=True)
    p.add_argument('--tint')
    p.add_argument('--view', type=float, default=0.75)
    p.add_argument('--pixels', type=int, default=800)
    a = p.parse_args()
    Path(a.out).mkdir(parents=True, exist_ok=True)
    for name in a.names:
        s = sheet(name, a.tint, a.view, a.pixels)
        if s is not None:
            path = Path(a.out) / f'{name}{a.tint.replace("#", "-") if a.tint else ""}.jpg'
            s.save(path, quality=90)
            print(path)
