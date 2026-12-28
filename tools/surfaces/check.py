"""python3 tools/surfaces/check.py        Looks for faults in the finished files of assets/surfaces that are easy to miss by eye."""
import json
import sys

import numpy as np
from PIL import Image

from output import LUMINANCE, SURFACES

LIMIT = 60e6
NEAR_WHITE = ('brick_painted', 'glazed_tile', 'stucco', 'wood_painted', 'metal_painted', 'fabric')


def read(folder, file):
    return np.asarray(Image.open(folder / file).convert('RGB'), np.float32) / 255


def seam(picture):
    """The step across the opposite edges compared with the strongest one inside the picture (often a joint). 1 or less is seamless."""
    worst = 0
    for axis in (0, 1):
        step = np.abs(np.diff(picture, axis=axis)).mean((1 - axis, 2))
        across = np.abs(np.take(picture, 0, axis) - np.take(picture, -1, axis)).mean()
        worst = max(worst, across / step.max())
    return worst


def buried(info, unit_share):
    """The unit that shows the most joint material on its face. Blocks that sit deep must not vanish behind their mortar."""
    n, (w, h), bond = unit_share.shape[0], info['unit'], info.get('bond', 0)
    at = (np.arange(n) + 0.5) * info['tile'] / n
    x, y = np.meshgrid(at, info['tile'] - at)
    row = np.floor(y / h).astype(int)
    along = x / w - (row % 2) * bond
    column = np.floor(along).astype(int) % round(info['tile'] / w)
    u, v = (along - np.floor(along) - 0.5) * w, y - (row + 0.5) * h
    inside = (np.abs(u) < w * 0.35) & (np.abs(v) < h * 0.35)
    number = (row * round(info['tile'] / w) + column)[inside]
    joint = np.bincount(number, 1 - unit_share[inside]) / np.bincount(number)
    return joint.max()


def faults(folder):
    info = json.loads((folder / 'surface.json').read_text())
    maps = {k: read(folder, info[k]) for k in ('albedo', 'normal', 'orm') if k in info}
    for name, picture in maps.items():
        if seam(picture) > 1.2:
            yield f'{name} does not meet itself at the edge ({seam(picture):.2f})'
    if 'average' not in info:
        return
    if folder.name in NEAR_WHITE and not 0.86 <= np.dot(info['average'], LUMINANCE) <= 0.93:
        yield f'should average 0.9, is {np.dot(info["average"], LUMINANCE):.3f}'
    # With a tint mask the blue channel also counts lime, rust and chips, so only the stones can be judged.
    if 'unit' in info and 'orm' in maps and not info.get('tintMask') and buried(info, maps['orm'][..., 2]) > 0.04:
        yield f"a unit is {buried(info, maps['orm'][..., 2]):.0%} covered by its joint"


def main():
    folders = sorted(f for f in SURFACES.iterdir() if (f / 'surface.json').exists())
    size = sum(p.stat().st_size for p in SURFACES.rglob('*') if p.is_file())
    found = [f'{f.name}: {fault}' for f in folders for fault in faults(f)]
    if size > LIMIT:
        found.append(f'{size / 1e6:.1f} MB is more than {LIMIT / 1e6:.0f}')
    print('\n'.join(found) or 'no faults', f'\n{len(folders)} surfaces, {size / 1e6:.1f} MB')
    return 1 if found else 0


if __name__ == '__main__':
    sys.exit(main())
